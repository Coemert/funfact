import express from 'express'
import { createServer } from 'http'
import { Server } from 'socket.io'
import { fileURLToPath } from 'url'
import path from 'path'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const httpServer = createServer(app)
const io = new Server(httpServer, { cors: { origin: '*' } })
const PORT = process.env.PORT || 3001

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')))
  app.get('*', (_, res) => res.sendFile(path.join(__dirname, 'dist/index.html')))
}

// ── State ────────────────────────────────────────────────────
const lobbies = new Map()
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const genCode = () => Array.from({ length: 6 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join('')
const genId = () => Math.random().toString(36).slice(2, 11)

function sanitize(lobby, forPlayerId = null) {
  const players = [...lobby.players.values()].map(p => ({
    id: p.id, name: p.name, isHost: p.isHost,
    isConnected: p.isConnected,
    hasAnswered: lobby.answers.has(p.id),
    hasAllocated: lobby.allocations.has(p.id),
  }))

  const out = {
    code: lobby.code, state: lobby.state, question: lobby.question,
    players, hostId: lobby.hostPlayerId,
  }

  if (lobby.state === 'allocating' || lobby.state === 'results') {
    const order = lobby.answerOrder ?? [...lobby.answers.keys()]
    out.answerBubbles = order.map(pid => ({
      id: lobby.answerIdMap.get(pid),
      text: lobby.answers.get(pid),
      isOwn: pid === forPlayerId,
    }))
  }

  if (lobby.state === 'results') {
    out.revealIndex = lobby.revealIndex ?? 0
    out.results = calcResults(lobby)
  }

  return out
}

function calcResults(lobby) {
  const aidToPid = new Map([...lobby.answerIdMap.entries()].map(([p, a]) => [a, p]))
  const scores = new Map()
  const guessesCorrect = new Map()

  for (const [allocatorId, guesses] of lobby.allocations) {
    let score = 0
    for (const [answerId, guessedId] of guesses) {
      const actualId = aidToPid.get(answerId)
      if (!actualId || actualId === allocatorId) continue
      // Exact ID match OR same answer text (handles duplicate answers fairly)
      const correct = actualId === guessedId ||
        (guessedId && lobby.answers.get(actualId) === lobby.answers.get(guessedId))
      if (correct) {
        score++
        guessesCorrect.set(answerId, (guessesCorrect.get(answerId) || 0) + 1)
      }
    }
    scores.set(allocatorId, score)
  }

  const answerReveal = [...lobby.answers.entries()].map(([pid, text]) => {
    const aid = lobby.answerIdMap.get(pid)
    return {
      answerId: aid, text,
      ownerId: pid, ownerName: lobby.players.get(pid)?.name ?? '?',
      correctGuesses: guessesCorrect.get(aid) || 0,
      totalGuessers: lobby.allocations.size,
    }
  })

  const ranking = [...scores.entries()]
    .map(([pid, score]) => ({ playerId: pid, name: lobby.players.get(pid)?.name ?? '?', score }))
    .sort((a, b) => b.score - a.score)

  return { answerReveal, ranking, maxPossible: Math.max(0, lobby.answers.size - 1) }
}

// ── Events ───────────────────────────────────────────────────
io.on('connection', socket => {
  socket.on('create-lobby', ({ name }, cb) => {
    let code
    do { code = genCode() } while (lobbies.has(code))
    const playerId = genId()
    const lobby = {
      code, hostPlayerId: playerId, state: 'lobby', question: null,
      players: new Map([[playerId, { id: playerId, name, socketId: socket.id, isHost: true, isConnected: true }]]),
      answers: new Map(), answerIdMap: new Map(), allocations: new Map(),
    }
    lobbies.set(code, lobby)
    socket.join(code)
    socket.data = { playerId, lobbyCode: code }
    cb({ ok: true, code, playerId, lobby: sanitize(lobby, playerId) })
  })

  socket.on('join-lobby', ({ name, code, playerId: existingId }, cb) => {
    const uCode = (code ?? '').trim().toUpperCase()
    const lobby = lobbies.get(uCode)
    if (!lobby) return cb({ ok: false, error: 'Lobby not found. Check the code and try again.' })

    if (existingId && lobby.players.has(existingId)) {
      const p = lobby.players.get(existingId)
      p.socketId = socket.id; p.isConnected = true
      socket.join(uCode)
      socket.data = { playerId: existingId, lobbyCode: uCode }
      io.to(uCode).emit('lobby-update', sanitize(lobby))
      return cb({ ok: true, playerId: existingId, isHost: p.isHost, lobby: sanitize(lobby, existingId) })
    }

    if (lobby.state === 'results') return cb({ ok: false, error: 'This game has already ended.' })

    const playerId = genId()
    lobby.players.set(playerId, { id: playerId, name, socketId: socket.id, isHost: false, isConnected: true })
    socket.join(uCode)
    socket.data = { playerId, lobbyCode: uCode }
    io.to(uCode).emit('lobby-update', sanitize(lobby))
    cb({ ok: true, code: uCode, playerId, isHost: false, lobby: sanitize(lobby, playerId) })
  })

  socket.on('set-question', ({ question }, cb) => {
    const { playerId, lobbyCode } = socket.data ?? {}
    const lobby = lobbies.get(lobbyCode)
    if (!lobby || lobby.hostPlayerId !== playerId) return cb?.({ ok: false })
    Object.assign(lobby, {
      question: question.trim(), state: 'answering', answerOrder: null,
      answers: new Map(), answerIdMap: new Map(), allocations: new Map(),
    })
    io.to(lobbyCode).emit('lobby-update', sanitize(lobby))
    cb?.({ ok: true })
  })

  socket.on('submit-answer', ({ answer }, cb) => {
    const { playerId, lobbyCode } = socket.data ?? {}
    const lobby = lobbies.get(lobbyCode)
    if (!lobby || lobby.state !== 'answering') return cb?.({ ok: false })
    const answerId = genId()
    lobby.answers.set(playerId, answer.trim())
    lobby.answerIdMap.set(playerId, answerId)
    io.to(lobbyCode).emit('lobby-update', sanitize(lobby))
    cb?.({ ok: true, answerId })
  })

  socket.on('start-allocation', (_, cb) => {
    const { playerId, lobbyCode } = socket.data ?? {}
    const lobby = lobbies.get(lobbyCode)
    if (!lobby || lobby.hostPlayerId !== playerId) return cb?.({ ok: false })
    if (lobby.answers.size < 2) return cb?.({ ok: false, error: 'Need at least 2 answers to start.' })
    lobby.state = 'allocating'
    // Shuffle answer order once so it doesn't correlate with player join order
    const pids = [...lobby.answers.keys()]
    for (let i = pids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pids[i], pids[j]] = [pids[j], pids[i]]
    }
    lobby.answerOrder = pids
    io.to(lobbyCode).emit('lobby-update', sanitize(lobby))
    cb?.({ ok: true })
  })

  socket.on('submit-allocation', ({ allocation }, cb) => {
    const { playerId, lobbyCode } = socket.data ?? {}
    const lobby = lobbies.get(lobbyCode)
    if (!lobby || lobby.state !== 'allocating') return cb?.({ ok: false })
    lobby.allocations.set(playerId, new Map(Object.entries(allocation)))
    io.to(lobbyCode).emit('lobby-update', sanitize(lobby))
    cb?.({ ok: true })
  })

  socket.on('show-results', (_, cb) => {
    const { playerId, lobbyCode } = socket.data ?? {}
    const lobby = lobbies.get(lobbyCode)
    if (!lobby || lobby.hostPlayerId !== playerId) return cb?.({ ok: false })
    lobby.state = 'results'
    lobby.revealIndex = 0
    io.to(lobbyCode).emit('lobby-update', sanitize(lobby))
    cb?.({ ok: true })
  })

  socket.on('reveal-next', (_, cb) => {
    const { playerId, lobbyCode } = socket.data ?? {}
    const lobby = lobbies.get(lobbyCode)
    if (!lobby || lobby.hostPlayerId !== playerId) return cb?.({ ok: false })
    lobby.revealIndex = Math.min((lobby.revealIndex ?? 0) + 1, lobby.answers.size)
    io.to(lobbyCode).emit('lobby-update', sanitize(lobby))
    cb?.({ ok: true })
  })

  socket.on('new-round', (_, cb) => {
    const { playerId, lobbyCode } = socket.data ?? {}
    const lobby = lobbies.get(lobbyCode)
    if (!lobby || lobby.hostPlayerId !== playerId) return cb?.({ ok: false })
    Object.assign(lobby, {
      state: 'lobby', question: null, revealIndex: 0, answerOrder: null,
      answers: new Map(), answerIdMap: new Map(), allocations: new Map(),
    })
    io.to(lobbyCode).emit('lobby-update', sanitize(lobby))
    cb?.({ ok: true })
  })

  socket.on('disconnect', () => {
    const { playerId, lobbyCode } = socket.data ?? {}
    if (!playerId) return
    const lobby = lobbies.get(lobbyCode)
    const p = lobby?.players.get(playerId)
    if (p) { p.isConnected = false; io.to(lobbyCode).emit('lobby-update', sanitize(lobby)) }
  })
})

httpServer.listen(PORT, () => console.log(`FunFact server ready on :${PORT}`))
