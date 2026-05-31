import { useState, useEffect, useRef, useCallback } from 'react'

const FLOAT_ANIMS = ['float-a', 'float-b', 'float-c', 'float-d']
const FLOAT_DURATIONS = [9, 11, 8, 12, 10, 9.5, 11.5]
const FLOAT_DELAYS = [0, -2.5, -5, -1.5, -7, -3.5, -4]

function getBubbleAnim(i) {
  return {
    animationName: FLOAT_ANIMS[i % FLOAT_ANIMS.length],
    animationDuration: `${FLOAT_DURATIONS[i % FLOAT_DURATIONS.length]}s`,
    animationDelay: `${FLOAT_DELAYS[i % FLOAT_DELAYS.length]}s`,
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  }
}

export default function AllocationScreen({ socket, playerId, isHost, lobbyData, myAnswerId }) {
  const { question, players, answerBubbles } = lobbyData

  // assignments: { [answerId]: playerId }
  const [assignments, setAssignments] = useState({})
  const [dragging, setDragging] = useState(null) // { playerId, x, y }
  const [hover, setHover] = useState(null)        // answerId being hovered
  const [submitted, setSubmitted] = useState(false)
  const [starting, setStarting] = useState(false)
  const [err, setErr] = useState('')

  const draggingRef = useRef(null)
  const hoverRef = useRef(null)
  const answerBubbleRefs = useRef({}) // answerId -> DOM el

  const myPlayer = players.find(p => p.id === playerId)
  const iAlreadySubmitted = myPlayer?.hasAllocated || submitted
  // myAnswerId comes from the submit-answer callback and is reliable across broadcasts
  const ownBubble = answerBubbles?.find(b => b.id === myAnswerId)
  const ownBubbleIdRef = useRef(ownBubble?.id)
  ownBubbleIdRef.current = ownBubble?.id

  // Only other players' names are draggable — no self-assignment
  const draggablePlayers = players.filter(p => p.id !== playerId)
  // Only non-own answer bubbles count toward the match target
  const matchTarget = (answerBubbles?.length ?? 0) - (ownBubble ? 1 : 0)

  const allocated = lobbyData.players.filter(p => p.hasAllocated).length
  const total = lobbyData.players.length

  // Pointer event handlers
  const startDrag = useCallback((e, pid) => {
    if (iAlreadySubmitted) return
    e.preventDefault()
    const state = { playerId: pid, x: e.clientX, y: e.clientY }
    draggingRef.current = state
    setDragging(state)
  }, [iAlreadySubmitted])

  useEffect(() => {
    const onMove = (e) => {
      if (!draggingRef.current) return
      draggingRef.current = { ...draggingRef.current, x: e.clientX, y: e.clientY }
      setDragging({ ...draggingRef.current })

      let found = null
      for (const [aid, el] of Object.entries(answerBubbleRefs.current)) {
        if (!el) continue
        const r = el.getBoundingClientRect()
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
          found = aid; break
        }
      }
      hoverRef.current = found
      setHover(found)
    }

    const onUp = () => {
      if (draggingRef.current && hoverRef.current && hoverRef.current !== ownBubbleIdRef.current) {
        const pid = draggingRef.current.playerId
        const aid = hoverRef.current
        setAssignments(prev => {
          const next = { ...prev }
          for (const k of Object.keys(next)) { if (next[k] === pid) delete next[k] }
          next[aid] = pid
          return next
        })
      }
      draggingRef.current = null
      hoverRef.current = null
      setDragging(null)
      setHover(null)
    }

    document.addEventListener('pointermove', onMove)
    document.addEventListener('pointerup', onUp)
    document.addEventListener('pointercancel', onUp)
    return () => {
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onUp)
    }
  }, []) // register once — all live state accessed via refs

  const removeAssignment = (aid) => {
    if (iAlreadySubmitted) return
    setAssignments(prev => {
      const next = { ...prev }
      delete next[aid]
      return next
    })
  }

  const submitAllocation = () => {
    setErr('')
    socket.emit('submit-allocation', { allocation: assignments }, res => {
      if (res.ok) setSubmitted(true)
      else setErr('Failed to submit. Try again.')
    })
  }

  const showResults = () => {
    setStarting(true)
    socket.emit('show-results', {}, res => {
      setStarting(false)
      if (!res.ok) setErr('Something went wrong.')
    })
  }

  const assignedPids = new Set(Object.values(assignments))

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)', position: 'relative', overflow: 'hidden' }}>
      <div className="glow-bg" />

      {/* Header */}
      <div style={{ position: 'relative', zIndex: 2, padding: '20px 24px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <div className="phase-chip" style={{ background: 'var(--gold-dim)', color: 'var(--gold)' }}>
          🎯 Match Time
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="label" style={{ marginBottom: 2 }}>Who said what?</p>
          <h2 className="heading-md" style={{ color: 'var(--gold)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>"{question}"</h2>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-3)', fontWeight: 600 }}>
            {allocated}/{total} submitted
          </div>
        </div>
      </div>

      {/* Main — two column layout */}
      <div style={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', overflow: 'hidden', minHeight: 0 }}>

        {/* LEFT: Answer bubbles */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '28px 16px 100px 24px', overflowX: 'visible' }}>
          <p className="label" style={{ marginBottom: 16, paddingLeft: 4 }}>Answers — drag names here</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {answerBubbles?.map((bubble, i) => {
              const assignedPlayerId = assignments[bubble.id]
              const assignedPlayer = assignedPlayerId ? players.find(p => p.id === assignedPlayerId) : null
              const isOwn = bubble.id === myAnswerId
              const isHovered = hover === bubble.id && dragging && !isOwn

              return (
                <div
                  key={bubble.id}
                  ref={el => {
                    // Own bubble is not a drop target — don't register it
                    if (!isOwn) answerBubbleRefs.current[bubble.id] = el
                    else delete answerBubbleRefs.current[bubble.id]
                  }}
                  data-answer-id={isOwn ? undefined : bubble.id}
                  style={{
                    ...getBubbleAnim(i),
                    position: 'relative',
                    padding: '18px 20px',
                    background: isHovered
                      ? 'var(--primary-dim)'
                      : isOwn
                        ? 'rgba(139,92,246,0.07)'
                        : 'var(--surface)',
                    border: `1.5px solid ${isHovered ? 'var(--primary)' : isOwn ? 'rgba(139,92,246,0.3)' : assignedPlayer ? 'var(--mint)' : 'var(--border-2)'}`,
                    borderRadius: 'var(--radius)',
                    opacity: isOwn ? 0.7 : 1,
                    transition: 'background 0.2s, border-color 0.2s, box-shadow 0.2s',
                    boxShadow: isHovered ? '0 0 0 3px var(--primary-glow)' : assignedPlayer ? '0 0 0 2px rgba(0,217,165,0.15)' : 'none',
                    cursor: 'default',
                  }}
                >
                  {isOwn && (
                    <div style={{ position: 'absolute', top: -10, left: 14, background: 'var(--violet)', color: 'white', fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.1em', padding: '2px 8px', borderRadius: 4, textTransform: 'uppercase' }}>
                      Your answer
                    </div>
                  )}
                  <p style={{ fontWeight: 600, fontSize: '1.05rem', color: isOwn ? 'var(--text-2)' : 'var(--text)', lineHeight: 1.4 }}>
                    {bubble.text}
                  </p>

                  {!isOwn && (assignedPlayer ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 10 }}>
                      <div
                        style={{
                          display: 'flex', alignItems: 'center', gap: 6,
                          padding: '5px 12px',
                          background: 'var(--mint-dim)',
                          border: '1px solid var(--mint)',
                          borderRadius: 'var(--radius-full)',
                          fontSize: '0.82rem', fontWeight: 700, color: 'var(--mint)',
                          cursor: iAlreadySubmitted ? 'default' : 'pointer',
                        }}
                        onClick={() => removeAssignment(bubble.id)}
                      >
                        {assignedPlayer.name}
                        {!iAlreadySubmitted && <span style={{ opacity: 0.6, fontSize: '0.75rem' }}>✕</span>}
                      </div>
                    </div>
                  ) : (
                    <div style={{ marginTop: 10, fontSize: '0.78rem', color: 'var(--text-3)', fontStyle: 'italic' }}>
                      {isHovered ? '⬇ Drop here' : 'Drag a name here…'}
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        </div>

        {/* RIGHT: Name chips */}
        <div style={{ width: 170, flexShrink: 0, padding: '24px 16px 24px 8px', borderLeft: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 0 }}>
          <p className="label" style={{ marginBottom: 14 }}>Team</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', overflowX: 'visible', paddingTop: 4 }}>
            {draggablePlayers.map((p, i) => {
              const isAssigned = assignedPids.has(p.id)
              const isDraggingThis = dragging?.playerId === p.id
              return (
                <div
                  key={p.id}
                  onPointerDown={e => startDrag(e, p.id)}
                  style={{
                    ...getBubbleAnim(i + 3),
                    padding: '10px 14px',
                    background: isDraggingThis ? 'transparent' : isAssigned ? 'var(--surface-2)' : 'var(--surface-3)',
                    border: `1.5px solid ${isAssigned ? 'var(--border)' : isDraggingThis ? 'transparent' : 'var(--border-2)'}`,
                    borderRadius: 'var(--radius-full)',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    color: isAssigned ? 'var(--text-3)' : 'var(--text)',
                    cursor: iAlreadySubmitted ? 'default' : 'grab',
                    userSelect: 'none',
                    touchAction: 'none',
                    opacity: isDraggingThis ? 0.35 : 1,
                    transition: 'opacity 0.15s, background 0.2s, color 0.2s',
                    textDecoration: isAssigned ? 'line-through' : 'none',
                  }}
                >
                  {p.name}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Ghost bubble follows cursor */}
      {dragging && (
        <div
          style={{
            position: 'fixed',
            left: dragging.x - 50,
            top: dragging.y - 20,
            pointerEvents: 'none',
            zIndex: 9999,
            padding: '9px 18px',
            background: 'var(--primary)',
            color: 'white',
            borderRadius: 'var(--radius-full)',
            fontSize: '0.85rem',
            fontWeight: 700,
            boxShadow: '0 8px 24px var(--primary-glow)',
            transform: 'rotate(-3deg) scale(1.05)',
            whiteSpace: 'nowrap',
          }}
        >
          {players.find(p => p.id === dragging.playerId)?.name}
        </div>
      )}

      {/* Bottom bar */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 10,
        padding: '16px 20px',
        background: 'rgba(7,7,27,0.92)',
        backdropFilter: 'blur(16px)',
        borderTop: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
      }}>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-2)' }}>
          {iAlreadySubmitted
            ? <span style={{ color: 'var(--mint)', fontWeight: 700 }}>✓ Guesses locked in! Waiting for host…</span>
            : <span>{Object.keys(assignments).length} / {matchTarget} matched</span>
          }
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          {err && <span style={{ color: 'var(--primary)', fontSize: '0.82rem', fontWeight: 600 }}>{err}</span>}
          {!iAlreadySubmitted && (
            <button
              className="btn btn-primary"
              onClick={submitAllocation}
              disabled={Object.keys(assignments).length === 0}
            >
              Lock In Guesses →
            </button>
          )}
          {isHost && (
            <button
              className="btn btn-gold"
              onClick={showResults}
              disabled={starting}
            >
              {starting ? 'Revealing…' : `Reveal Results${allocated < total ? ` (${allocated}/${total})` : ''} →`}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
