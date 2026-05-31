import { useState } from 'react'

export default function LobbyScreen({ socket, playerId, isHost, lobbyData, onLeave }) {
  const [copied, setCopied] = useState(false)
  const [question, setQuestion] = useState('')
  const [questionError, setQuestionError] = useState('')
  const [starting, setStarting] = useState(false)

  const { code, players } = lobbyData
  const link = `${window.location.origin}/?code=${code}`

  const copyLink = () => {
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    })
  }

  const startGame = () => {
    if (!question.trim()) return setQuestionError('Set a topic or question first.')
    setStarting(true); setQuestionError('')
    socket.emit('set-question', { question: question.trim() }, res => {
      setStarting(false)
      if (!res.ok) setQuestionError('Something went wrong.')
    })
  }

  const onlinePlayers = players.filter(p => p.isConnected)
  const offlinePlayers = players.filter(p => !p.isConnected)

  return (
    <div className="screen" style={{ position: 'relative' }}>
      <div className="glow-bg" />

      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 500 }}>

        {/* Header */}
        <div className="animate-in" style={{ textAlign: 'center', marginBottom: 32 }}>
          <div className="phase-chip" style={{ background: 'var(--mint-dim)', color: 'var(--mint)', margin: '0 auto 16px', width: 'fit-content' }}>
            ● Waiting Room
          </div>
          <h2 className="heading-lg">Share the code</h2>
          <p style={{ color: 'var(--text-2)', marginTop: 8 }}>Everyone joins before the round begins.</p>
        </div>

        {/* Code card */}
        <div className="animate-in" style={{ animationDelay: '0.08s' }}>
          <div className="card" style={{ textAlign: 'center', marginBottom: 16 }}>
            <p className="label" style={{ marginBottom: 12 }}>Lobby Code</p>
            <div
              className="code-text"
              style={{
                fontSize: 'clamp(2.2rem, 8vw, 3.2rem)',
                color: 'var(--gold)',
                letterSpacing: '0.22em',
                lineHeight: 1,
                marginBottom: 20,
              }}
            >
              {code}
            </div>

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-secondary" style={{ flex: 1, fontSize: '0.85rem' }} onClick={copyLink}>
                {copied ? '✓ Copied!' : '🔗 Copy Link'}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                style={{ fontSize: '0.8rem' }}
                onClick={() => {
                  navigator.share?.({ title: 'FunFact Lobby', url: link }) ?? copyLink()
                }}
              >
                Share
              </button>
            </div>
          </div>
        </div>

        {/* Players */}
        <div className="card animate-in" style={{ marginBottom: 16, animationDelay: '0.15s' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <span className="label">Players — {players.length}</span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>{onlinePlayers.length} online</span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {players.map((p, i) => (
              <div
                key={p.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '7px 14px',
                  background: p.id === playerId ? 'var(--primary-dim)' : 'var(--surface-2)',
                  border: `1px solid ${p.id === playerId ? 'var(--primary)' : 'var(--border)'}`,
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  animation: 'pop-in 0.3s var(--ease-bounce) both',
                  animationDelay: `${i * 0.05}s`,
                }}
              >
                <span className={`player-dot ${p.isConnected ? 'online' : 'offline'}`} />
                {p.name}
                {p.isHost && <span style={{ fontSize: '0.7rem', color: 'var(--gold)', fontWeight: 700 }}>HOST</span>}
                {p.id === playerId && !p.isHost && <span style={{ fontSize: '0.7rem', color: 'var(--text-3)' }}>you</span>}
              </div>
            ))}
          </div>
        </div>

        {/* Host controls */}
        {isHost && (
          <div className="card animate-in" style={{ animationDelay: '0.22s' }}>
            <p className="label" style={{ marginBottom: 14 }}>Set the question</p>
            <input
              className="input"
              placeholder='e.g. "Favorite Food" or "Dream destination"'
              value={question}
              onChange={e => { setQuestion(e.target.value); setQuestionError('') }}
              onKeyDown={e => e.key === 'Enter' && startGame()}
              maxLength={80}
              style={{ marginBottom: 14 }}
            />
            {questionError && (
              <p style={{ color: 'var(--primary)', fontSize: '0.82rem', fontWeight: 600, marginBottom: 12 }}>{questionError}</p>
            )}
            <button className="btn btn-primary" style={{ width: '100%' }} disabled={starting || players.length < 2} onClick={startGame}>
              {starting ? 'Starting…' : `Start Round → ${players.length < 2 ? '(need 2+ players)' : ''}`}
            </button>
          </div>
        )}

        {!isHost && (
          <div className="animate-in" style={{ textAlign: 'center', animationDelay: '0.22s' }}>
            <p style={{ color: 'var(--text-3)', fontSize: '0.9rem', marginBottom: 16 }}>
              Waiting for the host to start the round…
            </p>
          </div>
        )}

        <button className="btn btn-ghost btn-sm no-print animate-in" style={{ width: '100%', marginTop: 12, animationDelay: '0.3s' }} onClick={onLeave}>
          Leave Lobby
        </button>
      </div>
    </div>
  )
}
