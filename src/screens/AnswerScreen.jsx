import { useState } from 'react'

export default function AnswerScreen({ socket, playerId, isHost, lobbyData, myAnswerId, onAnswerSubmit }) {
  const [answer, setAnswer] = useState('')
  const [submitted, setSubmitted] = useState(!!myAnswerId)
  const [starting, setStarting] = useState(false)
  const [err, setErr] = useState('')

  const { question, players } = lobbyData
  const answered = players.filter(p => p.hasAnswered)
  const total = players.length
  const myPlayer = players.find(p => p.id === playerId)
  const iAlreadyAnswered = myPlayer?.hasAnswered || !!myAnswerId

  const submit = () => {
    if (!answer.trim()) return setErr('Type your answer first.')
    setErr('')
    socket.emit('submit-answer', { answer: answer.trim() }, res => {
      if (res.ok) {
        setSubmitted(true)
        onAnswerSubmit(res.answerId)
      } else {
        setErr('Failed to submit. Try again.')
      }
    })
  }

  const startAllocation = () => {
    setStarting(true)
    socket.emit('start-allocation', {}, res => {
      setStarting(false)
      if (!res.ok) setErr(res.error || 'Need at least 2 answers.')
    })
  }

  const progressPct = total > 0 ? Math.round((answered.length / total) * 100) : 0

  return (
    <div className="screen" style={{ position: 'relative' }}>
      <div className="glow-bg" />

      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 460 }}>

        {/* Phase chip + question */}
        <div className="animate-in" style={{ textAlign: 'center', marginBottom: 36 }}>
          <div className="phase-chip" style={{ background: 'var(--violet-dim)', color: 'var(--violet)', margin: '0 auto 18px', width: 'fit-content' }}>
            ✏️ Answer Time
          </div>
          <p className="label" style={{ marginBottom: 8 }}>The Topic is</p>
          <h2 className="heading-lg" style={{ color: 'var(--gold)' }}>"{question}"</h2>
          <p style={{ color: 'var(--text-2)', marginTop: 10, fontSize: '0.92rem' }}>
            Your answer is completely anonymous.
          </p>
        </div>

        {/* Answer input */}
        <div className="card animate-in" style={{ animationDelay: '0.1s', marginBottom: 16 }}>
          {!iAlreadyAnswered ? (
            <>
              <label className="label" style={{ display: 'block', marginBottom: 12 }}>Your Answer</label>
              <textarea
                className="input"
                style={{ resize: 'none', minHeight: 90, lineHeight: 1.5 }}
                placeholder={`What's your "${question}"?`}
                value={answer}
                onChange={e => { setAnswer(e.target.value); setErr('') }}
                maxLength={120}
                autoFocus
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 16 }}>
                <span style={{ color: 'var(--text-3)', fontSize: '0.78rem' }}>{answer.length}/120</span>
              </div>
              {err && <p style={{ color: 'var(--primary)', fontSize: '0.82rem', fontWeight: 600, marginBottom: 12 }}>{err}</p>}
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={submit} disabled={!answer.trim()}>
                Submit Anonymously →
              </button>
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: '8px 0' }}>
              <div style={{ fontSize: '2.4rem', marginBottom: 10 }}>✅</div>
              <p style={{ fontWeight: 700, color: 'var(--mint)', fontSize: '1.05rem' }}>Answer locked in!</p>
              <p style={{ color: 'var(--text-2)', marginTop: 6, fontSize: '0.88rem' }}>
                Waiting for the host to start the matching phase.
              </p>
            </div>
          )}
        </div>

        {/* Progress */}
        <div className="card animate-in" style={{ animationDelay: '0.18s', marginBottom: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <span className="label">Responses</span>
            <span style={{ fontWeight: 700, color: 'var(--text)', fontSize: '0.95rem' }}>
              {answered.length} / {total}
            </span>
          </div>
          <div style={{ height: 8, background: 'var(--surface-2)', borderRadius: 4, overflow: 'hidden' }}>
            <div
              style={{
                height: '100%',
                width: `${progressPct}%`,
                background: `linear-gradient(90deg, var(--violet), var(--primary))`,
                borderRadius: 4,
                transition: 'width 0.5s var(--ease-smooth)',
              }}
            />
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 14 }}>
            {players.map((p, i) => (
              <div
                key={p.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '5px 12px',
                  background: p.hasAnswered ? 'var(--mint-dim)' : 'var(--surface-2)',
                  border: `1px solid ${p.hasAnswered ? 'var(--mint)' : 'var(--border)'}`,
                  borderRadius: 'var(--radius-full)',
                  fontSize: '0.82rem', fontWeight: 600,
                  transition: 'all 0.3s var(--ease-smooth)',
                }}
              >
                <span style={{ fontSize: '0.7rem' }}>{p.hasAnswered ? '✓' : '…'}</span>
                {p.name}
              </div>
            ))}
          </div>
        </div>

        {/* Host: start allocation */}
        {isHost && (
          <div className="animate-in" style={{ animationDelay: '0.25s' }}>
            {err && <p style={{ color: 'var(--primary)', fontSize: '0.82rem', fontWeight: 600, marginBottom: 10, textAlign: 'center' }}>{err}</p>}
            <button
              className="btn btn-gold"
              style={{ width: '100%' }}
              onClick={startAllocation}
              disabled={starting || answered.length < 2}
            >
              {starting ? 'Starting…' : answered.length < 2 ? 'Waiting for more answers…' : `Start Matching Phase →`}
            </button>
            {answered.length >= 2 && answered.length < total && (
              <p style={{ color: 'var(--text-3)', fontSize: '0.78rem', textAlign: 'center', marginTop: 8 }}>
                Not everyone has answered yet — you can still start.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
