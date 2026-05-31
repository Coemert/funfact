import { useState, useEffect } from 'react'

export default function HomeScreen({ socket, onJoinSuccess }) {
  const urlCode = new URLSearchParams(window.location.search).get('code') ?? ''
  const [name, setName] = useState('')
  const [code, setCode] = useState(urlCode.toUpperCase())
  const [mode, setMode] = useState(urlCode ? 'join' : null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (urlCode) setMode('join')
  }, [urlCode])

  const handleCreate = () => {
    if (!name.trim()) return setError('Enter your name first.')
    setLoading(true); setError('')
    socket.emit('create-lobby', { name: name.trim() }, res => {
      setLoading(false)
      if (res.ok) {
        window.history.replaceState({}, '', `/?code=${res.code}`)
        onJoinSuccess({ playerId: res.playerId, isHost: true, lobby: res.lobby })
      } else {
        setError('Could not create lobby. Try again.')
      }
    })
  }

  const handleJoin = () => {
    if (!name.trim()) return setError('Enter your name first.')
    if (code.trim().length < 4) return setError('Enter a valid lobby code.')
    setLoading(true); setError('')
    socket.emit('join-lobby', { name: name.trim(), code: code.trim() }, res => {
      setLoading(false)
      if (res.ok) {
        onJoinSuccess({ playerId: res.playerId, isHost: res.isHost, lobby: res.lobby })
      } else {
        setError(res.error || 'Could not join lobby.')
      }
    })
  }

  return (
    <div className="screen" style={{ position: 'relative' }}>
      <div className="glow-bg" />

      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 440 }}>

        {/* Logo */}
        <div className="animate-in" style={{ textAlign: 'center', marginBottom: 48 }}>
          <h1 className="heading-xl" style={{ color: 'var(--text)' }}>
            Fun<span style={{ color: 'var(--primary)' }}>Fact</span>
          </h1>
        </div>

        {/* Card */}
        <div className="card animate-in" style={{ animationDelay: '0.1s' }}>

          {/* Name input — always shown */}
          <div style={{ marginBottom: 20 }}>
            <label className="label" style={{ display: 'block', marginBottom: 8 }}>Your Name</label>
            <input
              className="input"
              placeholder="What should we call you?"
              value={name}
              onChange={e => { setName(e.target.value); setError('') }}
              onKeyDown={e => { if (e.key === 'Enter') mode === 'join' ? handleJoin() : mode === 'create' ? handleCreate() : null }}
              maxLength={24}
              autoFocus
            />
          </div>

          {mode === null && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 8 }}>
              <button className="btn btn-primary btn-lg" onClick={() => { if (!name.trim()) { setError('Enter your name first.'); return } setMode('create') }}>
                Host a Lobby
              </button>
              <button className="btn btn-secondary btn-lg" onClick={() => { if (!name.trim()) { setError('Enter your name first.'); return } setMode('join') }}>
                Join a Lobby
              </button>
            </div>
          )}

          {mode === 'create' && (
            <div className="pop-in">
              <div className="divider" />
              <p style={{ color: 'var(--text-2)', fontSize: '0.9rem', marginBottom: 16, lineHeight: 1.5 }}>
                You'll get a code to share with your team.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-ghost" onClick={() => setMode(null)} style={{ flexShrink: 0 }}>Back</button>
                <button className="btn btn-primary" style={{ flex: 1 }} disabled={loading} onClick={handleCreate}>
                  {loading ? 'Creating…' : 'Create Lobby →'}
                </button>
              </div>
            </div>
          )}

          {mode === 'join' && (
            <div className="pop-in">
              <div className="divider" />
              <div style={{ marginBottom: 16 }}>
                <label className="label" style={{ display: 'block', marginBottom: 8 }}>Lobby Code</label>
                <input
                  className="input input-code"
                  placeholder="ABC123"
                  value={code}
                  onChange={e => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')); setError('') }}
                  onKeyDown={e => e.key === 'Enter' && handleJoin()}
                  maxLength={6}
                />
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn btn-ghost" onClick={() => setMode(null)} style={{ flexShrink: 0 }}>Back</button>
                <button className="btn btn-primary" style={{ flex: 1 }} disabled={loading} onClick={handleJoin}>
                  {loading ? 'Joining…' : 'Join →'}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p style={{ color: 'var(--primary)', fontSize: '0.85rem', marginTop: 14, fontWeight: 600, textAlign: 'center' }}>
              {error}
            </p>
          )}
        </div>

        <p className="animate-in" style={{ textAlign: 'center', color: 'var(--text-3)', fontSize: '0.78rem', marginTop: 24, animationDelay: '0.2s' }}>
          Late arrivals welcome · Reconnects supported · Anonymous answers
        </p>
      </div>
    </div>
  )
}
