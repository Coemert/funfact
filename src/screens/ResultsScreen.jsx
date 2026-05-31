import { useRef, useState } from 'react'
import html2canvas from 'html2canvas'

const C = {
  bg: '#07071B', surface: '#0F0F30', surface2: '#181844', surface3: '#1E1E56',
  primary: '#FF5C35', gold: '#FFD23F', mint: '#00D9A5', violet: '#8B5CF6',
  text: '#F0ECFF', text2: '#C4BEDF', text3: '#6E688F',
  border: 'rgba(255,255,255,0.07)', border2: 'rgba(255,255,255,0.12)',
}

// ── Landscape PNG export card ─────────────────────────────────
function ExportCard({ question, answerReveal, exportRef }) {
  const date = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })
  const cols = answerReveal.length > 6 ? 3 : answerReveal.length > 3 ? 2 : 1

  return (
    <div ref={exportRef} style={{
      position: 'absolute', left: '-9999px', top: 0,
      width: 1400, height: 700, background: C.bg,
      fontFamily: "'Space Grotesk','Helvetica Neue',sans-serif",
      color: C.text, padding: 48, display: 'flex', flexDirection: 'column',
      gap: 0, boxSizing: 'border-box',
    }}>
      <div style={{ position: 'absolute', width: 500, height: 500, borderRadius: '50%', background: 'radial-gradient(circle,rgba(255,92,53,0.12) 0%,transparent 70%)', top: -200, right: -100, filter: 'blur(60px)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', width: 400, height: 400, borderRadius: '50%', background: 'radial-gradient(circle,rgba(139,92,246,0.1) 0%,transparent 70%)', bottom: -100, left: -80, filter: 'blur(70px)', pointerEvents: 'none' }} />

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 28, position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 16 }}>
          <span style={{ fontFamily: "'Syne',sans-serif", fontWeight: 900, fontSize: 26, letterSpacing: '-0.02em' }}>
            Fun<span style={{ color: C.primary }}>Fact</span>
          </span>
          <span style={{ color: C.text3, fontSize: 13 }}>·</span>
          <span style={{ color: C.text3, fontSize: 13, fontWeight: 500 }}>Topic</span>
          <span style={{ color: C.gold, fontSize: 19, fontWeight: 700 }}>"{question}"</span>
        </div>
        <span style={{ color: C.text3, fontSize: 12, fontWeight: 500 }}>{date}</span>
      </div>

      {/* Answers grid */}
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 12, alignContent: 'start' }}>
        {answerReveal.map(item => (
          <div key={item.answerId} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
            padding: '14px 18px', background: C.surface, border: `1px solid ${C.border2}`, borderRadius: 14,
          }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 15, color: C.text, marginBottom: 6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {item.text}
              </div>
              <span style={{ display: 'inline-block', padding: '2px 10px', background: C.surface2, border: `1px solid ${C.border}`, borderRadius: 999, fontSize: 12, fontWeight: 700, color: C.text2 }}>
                {item.ownerName}
              </span>
            </div>
            <div style={{
              display: 'flex', alignItems: 'center', gap: 5, padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700, flexShrink: 0,
              background: item.correctGuesses > 0 ? 'rgba(0,217,165,0.12)' : C.surface2,
              border: `1px solid ${item.correctGuesses > 0 ? C.mint : C.border}`,
              color: item.correctGuesses > 0 ? C.mint : C.text3,
            }}>
              {item.correctGuesses > 0 ? '✓' : '—'} {item.correctGuesses} correct
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Single-answer reveal view ─────────────────────────────────
function RevealView({ socket, isHost, question, current, index, total }) {
  const isLast = index === total - 1

  return (
    <div className="screen" style={{ position: 'relative' }}>
      <div className="glow-bg" />

      {/* Progress */}
      <div style={{ position: 'absolute', top: 24, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 8, zIndex: 2 }}>
        {Array.from({ length: total }).map((_, i) => (
          <div key={i} style={{
            width: i === index ? 24 : 8, height: 8, borderRadius: 4,
            background: i < index ? C.mint : i === index ? C.gold : C.surface3,
            transition: 'all 0.3s ease',
          }} />
        ))}
      </div>

      <div style={{ position: 'relative', zIndex: 1, width: '100%', maxWidth: 560, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0 }}>

        {/* Topic label */}
        <p className="label" style={{ marginBottom: 16, color: 'var(--text-3)' }}>
          {question}
        </p>

        {/* Main reveal card */}
        <div
          key={index}
          className="card pop-in"
          style={{
            width: '100%', textAlign: 'center', padding: '40px 36px',
            background: 'var(--surface)', border: '1px solid var(--border-2)',
            marginBottom: 28,
          }}
        >
          <h2 className="heading-lg" style={{ color: 'var(--text)', marginBottom: 28, lineHeight: 1.2 }}>
            "{current.text}"
          </h2>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 24 }}>
            <div style={{ height: 1, flex: 1, background: 'var(--border)' }} />
            <span style={{ color: 'var(--text-3)', fontSize: '0.8rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }}>said by</span>
            <div style={{ height: 1, flex: 1, background: 'var(--border)' }} />
          </div>

          <div style={{
            display: 'inline-flex', alignItems: 'center',
            padding: '10px 28px',
            background: 'var(--surface-2)',
            border: '1.5px solid var(--border-2)',
            borderRadius: 'var(--radius-full)',
            fontSize: '1.3rem', fontWeight: 800,
            fontFamily: 'var(--font-head)',
            color: 'var(--text)',
            letterSpacing: '-0.01em',
            marginBottom: 24,
          }}>
            {current.ownerName}
          </div>

          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '7px 18px',
            background: current.correctGuesses > 0 ? 'var(--mint-dim)' : 'var(--surface-2)',
            border: `1px solid ${current.correctGuesses > 0 ? 'var(--mint)' : 'var(--border)'}`,
            borderRadius: 'var(--radius-full)',
            fontSize: '0.88rem', fontWeight: 700,
            color: current.correctGuesses > 0 ? 'var(--mint)' : 'var(--text-3)',
          }}>
            {current.correctGuesses > 0
              ? `✓ ${current.correctGuesses} ${current.correctGuesses === 1 ? 'person' : 'people'} guessed this`
              : '— nobody guessed this one'}
          </div>
        </div>

        {isHost ? (
          <button
            className="btn btn-primary btn-lg"
            onClick={() => socket.emit('reveal-next')}
          >
            {isLast ? 'Show Summary →' : `Next Answer → (${index + 1}/${total})`}
          </button>
        ) : (
          <p style={{ color: 'var(--text-3)', fontSize: '0.9rem' }}>
            Waiting for host to continue…
          </p>
        )}
      </div>
    </div>
  )
}

// ── Summary + export view ─────────────────────────────────────
function SummaryView({ socket, playerId, isHost, question, answerReveal, exportRef, exporting, onExport }) {
  return (
    <>
      <div style={{ minHeight: '100vh', background: 'var(--bg)', position: 'relative', paddingBottom: 90 }}>
        <div className="glow-bg no-print" />

        <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', padding: '40px 20px 32px' }}>
          <div className="phase-chip animate-in" style={{ background: 'var(--gold-dim)', color: 'var(--gold)', margin: '0 auto 16px', width: 'fit-content' }}>
            🎉 All revealed
          </div>
          <h2 className="heading-lg animate-in" style={{ animationDelay: '0.06s' }}>Who said what?</h2>
          <p className="animate-in" style={{ color: 'var(--text-2)', marginTop: 8, fontSize: '0.95rem', animationDelay: '0.12s' }}>
            Topic: <strong style={{ color: 'var(--gold)' }}>"{question}"</strong>
          </p>
        </div>

        <div style={{ maxWidth: 680, margin: '0 auto', padding: '0 20px', position: 'relative', zIndex: 2 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {answerReveal.map((item, i) => (
              <div key={item.answerId} className="card" style={{
                display: 'flex', alignItems: 'center', gap: 16,
                animation: 'pop-in 0.4s var(--ease-bounce) both',
                animationDelay: `${i * 0.06}s`,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontWeight: 600, fontSize: '1.05rem', color: 'var(--text)', marginBottom: 6, lineHeight: 1.4 }}>
                    {item.text}
                  </p>
                  <span style={{
                    padding: '3px 10px',
                    background: item.ownerId === playerId ? 'var(--violet-dim)' : 'var(--surface-2)',
                    border: `1px solid ${item.ownerId === playerId ? 'var(--violet)' : 'var(--border)'}`,
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.8rem', fontWeight: 700,
                    color: item.ownerId === playerId ? 'var(--violet)' : 'var(--text-2)',
                  }}>
                    {item.ownerName}{item.ownerId === playerId && ' (you)'}
                  </span>
                </div>
                <div style={{
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                  padding: '5px 12px', borderRadius: 'var(--radius-full)',
                  background: item.correctGuesses > 0 ? 'var(--mint-dim)' : 'var(--surface-2)',
                  border: `1px solid ${item.correctGuesses > 0 ? 'var(--mint)' : 'var(--border)'}`,
                  fontSize: '0.8rem', fontWeight: 700, flexShrink: 0,
                  color: item.correctGuesses > 0 ? 'var(--mint)' : 'var(--text-3)',
                }}>
                  {item.correctGuesses > 0 ? '✓' : '—'} {item.correctGuesses} correct
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="no-print" style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 10,
        padding: '16px 24px',
        background: 'rgba(7,7,27,0.92)', backdropFilter: 'blur(16px)',
        borderTop: '1px solid var(--border)',
        display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap',
      }}>
        <button className="btn btn-secondary" onClick={onExport} disabled={exporting}>
          {exporting ? '⏳ Saving…' : '🖼️ Save as PNG'}
        </button>
        {isHost && (
          <button className="btn btn-primary" onClick={() => socket.emit('new-round')}>
            Play Another Round →
          </button>
        )}
      </div>
    </>
  )
}

// ── Main ──────────────────────────────────────────────────────
export default function ResultsScreen({ socket, playerId, isHost, lobbyData }) {
  const { question, results, revealIndex = 0 } = lobbyData
  const { answerReveal = [] } = results ?? {}
  const exportRef = useRef(null)
  const [exporting, setExporting] = useState(false)

  const handleExportPNG = async () => {
    if (!exportRef.current) return
    setExporting(true)
    try {
      const canvas = await html2canvas(exportRef.current, {
        scale: 2, backgroundColor: C.bg, logging: false, useCORS: true,
      })
      const url = canvas.toDataURL('image/png')
      const a = document.createElement('a')
      a.href = url
      a.download = `funfact-${(question || 'results').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
      document.body.appendChild(a); a.click(); document.body.removeChild(a)
    } finally {
      setExporting(false)
    }
  }

  const isAllRevealed = revealIndex >= answerReveal.length

  return (
    <>
      <ExportCard question={question} answerReveal={answerReveal} exportRef={exportRef} />

      {!isAllRevealed ? (
        <RevealView
          socket={socket}
          isHost={isHost}
          question={question}
          current={answerReveal[revealIndex]}
          index={revealIndex}
          total={answerReveal.length}
        />
      ) : (
        <SummaryView
          socket={socket}
          playerId={playerId}
          isHost={isHost}
          question={question}
          answerReveal={answerReveal}
          exportRef={exportRef}
          exporting={exporting}
          onExport={handleExportPNG}
        />
      )}
    </>
  )
}
