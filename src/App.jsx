import { useEffect, useState, useCallback } from 'react'
import { socket } from './socket'
import HomeScreen from './screens/HomeScreen'
import LobbyScreen from './screens/LobbyScreen'
import AnswerScreen from './screens/AnswerScreen'
import AllocationScreen from './screens/AllocationScreen'
import ResultsScreen from './screens/ResultsScreen'

const LS = {
  get: k => localStorage.getItem(`ff_${k}`),
  set: (k, v) => localStorage.setItem(`ff_${k}`, v),
  clear: () => ['playerId', 'lobbyCode', 'playerName', 'answerId'].forEach(k => localStorage.removeItem(`ff_${k}`)),
}

export default function App() {
  const [playerId, setPlayerId] = useState(null)
  const [isHost, setIsHost] = useState(false)
  const [myAnswerId, setMyAnswerId] = useState(null)
  const [lobbyData, setLobbyData] = useState(null)
  const [socketReady, setSocketReady] = useState(false)

  useEffect(() => {
    socket.on('connect', () => setSocketReady(true))
    socket.on('disconnect', () => setSocketReady(false))
    socket.on('lobby-update', (data) => {
      setLobbyData(prev => {
        // New round started — clear the saved answer so AnswerScreen resets
        if (data.state === 'lobby' && prev?.state && prev.state !== 'lobby') {
          setMyAnswerId(null)
          localStorage.removeItem('ff_answerId')
        }
        return data
      })
    })

    socket.connect()

    const savedId = LS.get('playerId')
    const savedCode = LS.get('lobbyCode')
    const savedName = LS.get('playerName')
    const savedAnswerId = LS.get('answerId')

    if (savedId && savedCode && savedName) {
      const tryRejoin = () => {
        socket.emit('join-lobby', { name: savedName, code: savedCode, playerId: savedId }, res => {
          if (res.ok) {
            setPlayerId(res.playerId)
            setIsHost(res.isHost)
            setLobbyData(res.lobby)
            if (savedAnswerId) setMyAnswerId(savedAnswerId)
          } else {
            LS.clear()
          }
        })
      }
      if (socket.connected) tryRejoin()
      else socket.once('connect', tryRejoin)
    }

    return () => {
      socket.off('connect')
      socket.off('disconnect')
      socket.off('lobby-update')
    }
  }, [])

  const onJoinSuccess = useCallback(({ playerId: pid, isHost: host, lobby, answerId }) => {
    setPlayerId(pid)
    setIsHost(host)
    setLobbyData(lobby)
    LS.set('playerId', pid)
    LS.set('lobbyCode', lobby.code)
    if (answerId) { setMyAnswerId(answerId); LS.set('answerId', answerId) }
  }, [])

  const onAnswerSubmit = useCallback(answerId => {
    setMyAnswerId(answerId)
    LS.set('answerId', answerId)
  }, [])

  const onLeave = useCallback(() => {
    LS.clear()
    setLobbyData(null)
    setPlayerId(null)
    setIsHost(false)
    setMyAnswerId(null)
  }, [])

  const shared = { socket, playerId, isHost, lobbyData, myAnswerId, onJoinSuccess, onAnswerSubmit, onLeave }

  if (!lobbyData) return <HomeScreen {...shared} />
  switch (lobbyData.state) {
    case 'lobby':      return <LobbyScreen {...shared} />
    case 'answering':  return <AnswerScreen {...shared} />
    case 'allocating': return <AllocationScreen {...shared} />
    case 'results':    return <ResultsScreen {...shared} />
    default:           return <HomeScreen {...shared} />
  }
}
