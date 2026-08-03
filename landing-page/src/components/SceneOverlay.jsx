import { useState, useEffect, useRef } from 'react'

export default function SceneOverlay({ scene, stats, onSceneChange, theme, onToggleTheme }) {
  const [animClass, setAnimClass] = useState('overlay-enter')

  useEffect(() => {
    setAnimClass('overlay-exit')
    const timer = setTimeout(() => setAnimClass('overlay-enter'), 300)
    return () => clearTimeout(timer)
  }, [scene])

  const scenes = [
    { id: 'overview', label: 'OVERVIEW', icon: '◉' },
    { id: 'problem', label: 'PROBLEM', icon: '⚠' },
    { id: 'solution', label: 'SOLUTION', icon: '◈' },
    { id: 'control', label: 'CONTROL', icon: '⬡' },
    { id: 'dashboard', label: 'METRICS', icon: '▣' },
  ]

  const sceneContent = {
    overview: {
      title: "The future of parking is not space.",
      titleHighlight: "It's intelligence.",
      subtitle: "ParkOS v2.0 — Real-time AI parking infrastructure",
      description: "Watch the simulation below. Cars enter through the blue gate, find available slots using A* pathfinding, park, and eventually leave through the purple exit. Every movement is computed in real-time.",
    },
    problem: {
      title: "Parking isn't broken.",
      titleHighlight: "It's unmanaged.",
      subtitle: "Notice the congestion building",
      description: "We've increased the spawn rate. Watch how quickly the lot fills up, cars circle for slots, and the system degrades. This is what unmanaged parking looks like — chaos.",
    },
    solution: {
      title: "Intelligence.",
      titleHighlight: "Applied.",
      subtitle: "Order from chaos — in real time",
      description: "ParkOS routes every vehicle to its optimal slot. No circling. No confusion. Click any green slot to manually park a car, or click an occupied slot to free it.",
    },
    control: {
      title: "You are the",
      titleHighlight: "operator.",
      subtitle: "Click slots to control the simulation",
      description: "Green dashed slots are empty — click to route a car there. Orange slots are occupied — click to release. Watch the dashboard stats update in real-time as you manage the lot.",
    },
    dashboard: {
      title: "Numbers that",
      titleHighlight: "speak.",
      subtitle: "Live performance metrics",
      description: "Every parked car generates revenue. Every empty slot is potential. The system tracks everything — occupancy, throughput, and earnings — all computed live.",
    },
  }

  const content = sceneContent[scene] || sceneContent.overview

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 'var(--z-panels)',
      pointerEvents: 'none',
      display: 'flex',
      flexDirection: 'column',
    }}>
      {/* ---- TOP NAV BAR ---- */}
      <nav style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 24px',
        pointerEvents: 'auto',
      }}>
        {/* Logo */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}>
          <div style={{
            width: '32px',
            height: '32px',
            borderRadius: '8px',
            background: 'var(--gradient-accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            fontWeight: 900,
            color: '#000',
          }}>
            P
          </div>
          <div style={{
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            fontSize: '1.1rem',
            color: 'var(--accent-primary)',
            letterSpacing: '0.05em',
          }}>
            PARK<span style={{ color: 'var(--text-primary)' }}>OS</span>
            <span style={{
              fontSize: '0.5rem',
              color: 'var(--text-muted)',
              verticalAlign: 'super',
              marginLeft: '2px',
            }}>v2.0</span>
          </div>
        </div>

        {/* Scene tabs */}
        <div style={{
          display: 'flex',
          gap: '2px',
          background: 'var(--bg-glass)',
          backdropFilter: 'var(--glass-blur)',
          WebkitBackdropFilter: 'var(--glass-blur)',
          borderRadius: 'var(--radius-full)',
          border: 'var(--glass-border)',
          padding: '4px',
        }}>
          {scenes.map(s => (
            <button
              key={s.id}
              onClick={() => onSceneChange(s.id)}
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.62rem',
                letterSpacing: '0.1em',
                padding: '8px 14px',
                borderRadius: 'var(--radius-full)',
                border: 'none',
                background: scene === s.id
                  ? 'rgba(0, 255, 136, 0.12)'
                  : 'transparent',
                color: scene === s.id
                  ? 'var(--accent-primary)'
                  : 'var(--text-muted)',
                transition: 'all 0.3s ease',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                whiteSpace: 'nowrap',
              }}
            >
              <span style={{ fontSize: '0.8rem' }}>{s.icon}</span>
              {s.label}
            </button>
          ))}
        </div>

        {/* Theme toggle + Status */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.65rem',
            color: 'var(--accent-primary)',
          }}>
            <div style={{
              width: '6px', height: '6px',
              borderRadius: '50%',
              background: 'var(--accent-primary)',
              animation: 'pulse-glow 2s infinite',
            }} />
            LIVE
          </div>
          <button
            onClick={onToggleTheme}
            style={{
              background: 'var(--bg-glass)',
              backdropFilter: 'var(--glass-blur)',
              WebkitBackdropFilter: 'var(--glass-blur)',
              border: 'var(--glass-border)',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent-primary)',
              fontSize: '1rem',
              transition: 'all 0.4s ease',
            }}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>
        </div>
      </nav>

      {/* ---- LEFT CONTENT PANEL ---- */}
      <div style={{
        position: 'absolute',
        left: '24px',
        top: '50%',
        transform: 'translateY(-50%)',
        maxWidth: '380px',
        pointerEvents: 'auto',
        animation: `fadeInUp 0.6s ease both`,
      }}
      key={scene} // Force re-render on scene change
      >
        <div className="glass-panel" style={{
          padding: '32px',
          borderRadius: 'var(--radius-xl)',
        }}>
          {/* Scene indicator */}
          <div className="label" style={{ marginBottom: '12px' }}>
            {scenes.find(s => s.id === scene)?.icon} {scenes.find(s => s.id === scene)?.label}
          </div>

          <h1 style={{
            fontSize: 'clamp(1.6rem, 3vw, 2.2rem)',
            fontWeight: 800,
            lineHeight: 1.15,
            marginBottom: '16px',
            letterSpacing: '-0.02em',
          }}>
            {content.title}{' '}
            <span className="neon-text">{content.titleHighlight}</span>
          </h1>

          <p style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.72rem',
            color: 'var(--accent-secondary)',
            marginBottom: '12px',
            fontWeight: 500,
          }}>
            {content.subtitle}
          </p>

          <p style={{
            fontSize: '0.88rem',
            color: 'var(--text-secondary)',
            lineHeight: 1.7,
          }}>
            {content.description}
          </p>

          {/* Interaction hint for control mode */}
          {scene === 'control' && (
            <div style={{
              marginTop: '16px',
              padding: '12px 16px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(0,255,136,0.06)',
              border: '1px solid rgba(0,255,136,0.12)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.7rem',
              color: 'var(--accent-primary)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}>
              <span style={{ fontSize: '1.2rem' }}>👆</span>
              Click slots on the map to interact
            </div>
          )}
        </div>
      </div>

      {/* ---- RIGHT STATS PANEL ---- */}
      <div style={{
        position: 'absolute',
        right: '24px',
        top: '50%',
        transform: 'translateY(-50%)',
        width: '220px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        pointerEvents: 'auto',
        animation: 'fadeInUp 0.6s ease 0.2s both',
      }}>
        <StatCard
          label="OCCUPANCY"
          value={stats.total > 0 ? Math.round((stats.occupied / stats.total) * 100) : 0}
          suffix="%"
          total={stats.total}
          occupied={stats.occupied}
          type="gauge"
        />
        <StatCard
          label="AVAILABLE"
          value={stats.total - stats.occupied}
          suffix={` / ${stats.total}`}
          type="number"
          color="var(--accent-primary)"
        />
        <StatCard
          label="REVENUE"
          value={stats.revenue}
          prefix="₹"
          type="number"
          color="var(--accent-secondary)"
        />
        <StatCard
          label="CARS SERVED"
          value={stats.carsServed}
          type="number"
          color="var(--accent-warning)"
        />

        {/* System status */}
        <div className="glass-panel" style={{
          padding: '14px 16px',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.62rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '6px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>System</span>
            <span style={{ color: 'var(--accent-primary)' }}>● Online</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>Sensors</span>
            <span style={{ color: 'var(--accent-primary)' }}>{stats.total} Active</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>AI Engine</span>
            <span style={{ color: 'var(--accent-secondary)' }}>A* Pathfinder</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>Latency</span>
            <span style={{ color: 'var(--text-primary)' }}>{Math.round(Math.random() * 5 + 2)}ms</span>
          </div>
        </div>
      </div>

      {/* ---- BOTTOM BAR ---- */}
      <div style={{
        position: 'absolute',
        bottom: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: '24px',
        pointerEvents: 'auto',
      }}>
        <div className="glass-panel" style={{
          padding: '10px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
          fontFamily: 'var(--font-mono)',
          fontSize: '0.65rem',
          borderRadius: 'var(--radius-full)',
        }}>
          <span style={{ color: 'var(--text-muted)' }}>
            <span style={{ color: '#00D4FF' }}>▲</span> Entry
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            <span style={{ color: '#A855F7' }}>▼</span> Exit
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            <span style={{
              display: 'inline-block',
              width: '8px', height: '8px',
              border: '1px dashed var(--accent-primary)',
              borderRadius: '2px',
              marginRight: '4px',
              verticalAlign: 'middle',
            }} />
            Empty
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            <span style={{
              display: 'inline-block',
              width: '8px', height: '8px',
              background: 'rgba(255,136,0,0.3)',
              border: '1px solid rgba(255,136,0,0.5)',
              borderRadius: '2px',
              marginRight: '4px',
              verticalAlign: 'middle',
            }} />
            Occupied
          </span>
          <span style={{ color: 'var(--text-muted)' }}>© 2026 ParkOS</span>
        </div>
      </div>

      {/* Scene transition overlay */}
      <SceneTransition scene={scene} />
    </div>
  )
}

// ---- STAT CARD ----
function StatCard({ label, value, prefix = '', suffix = '', type, color, total, occupied }) {
  const [displayValue, setDisplayValue] = useState(0)
  const prevValue = useRef(0)

  useEffect(() => {
    const start = prevValue.current
    const end = value
    let frame = 0
    const totalFrames = 20

    const animate = () => {
      frame++
      const progress = frame / totalFrames
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplayValue(Math.round(start + (end - start) * eased))

      if (frame < totalFrames) {
        requestAnimationFrame(animate)
      } else {
        prevValue.current = end
      }
    }
    animate()
  }, [value])

  return (
    <div className="glass-panel" style={{
      padding: '16px',
    }}>
      <div className="label" style={{
        fontSize: '0.58rem',
        marginBottom: '8px',
        color: color || 'var(--accent-primary)',
      }}>
        {label}
      </div>

      {type === 'gauge' ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <div style={{ position: 'relative', width: '56px', height: '56px' }}>
            <svg viewBox="0 0 56 56" style={{ transform: 'rotate(-90deg)' }}>
              <circle cx="28" cy="28" r="22" fill="none"
                stroke="var(--border-subtle)" strokeWidth="4" />
              <circle cx="28" cy="28" r="22" fill="none"
                stroke={displayValue > 80 ? 'var(--accent-danger)' : color || 'var(--accent-primary)'}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${displayValue * 1.382} 138.2`}
                style={{
                  transition: 'stroke-dasharray 0.5s ease, stroke 0.5s ease',
                  filter: `drop-shadow(0 0 6px ${displayValue > 80 ? 'rgba(255,51,102,0.5)' : 'rgba(0,255,136,0.5)'})`,
                }}
              />
            </svg>
            <div style={{
              position: 'absolute', inset: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.9rem',
              fontWeight: 700,
              color: displayValue > 80 ? 'var(--accent-danger)' : 'var(--accent-primary)',
            }}>
              {displayValue}%
            </div>
          </div>
          <div style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.6rem',
            color: 'var(--text-muted)',
            lineHeight: 1.8,
          }}>
            <div>{occupied} occupied</div>
            <div>{total - occupied} free</div>
          </div>
        </div>
      ) : (
        <div style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '1.6rem',
          fontWeight: 700,
          color: color || 'var(--text-primary)',
          lineHeight: 1,
          textShadow: `0 0 20px ${color || 'var(--accent-primary)'}44`,
        }}>
          {prefix}{displayValue.toLocaleString()}{suffix}
        </div>
      )}
    </div>
  )
}

// ---- SCENE TRANSITION OVERLAY ----
function SceneTransition({ scene }) {
  const [show, setShow] = useState(false)
  const prevScene = useRef(scene)

  useEffect(() => {
    if (prevScene.current !== scene) {
      setShow(true)
      const timer = setTimeout(() => setShow(false), 600)
      prevScene.current = scene
      return () => clearTimeout(timer)
    }
  }, [scene])

  if (!show) return null

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 'var(--z-transition)',
      pointerEvents: 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}>
      {/* Horizontal wipe */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'var(--accent-primary)',
        animation: 'wipeIn 0.3s ease forwards, wipeOut 0.3s ease 0.3s forwards',
        transformOrigin: 'left',
        opacity: 0.15,
      }} />

      {/* Scan line */}
      <div style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '2px',
        background: 'var(--accent-primary)',
        boxShadow: '0 0 20px var(--accent-primary)',
        animation: 'scanLine 0.6s ease forwards',
      }} />

      <style>{`
        @keyframes wipeIn {
          from { transform: scaleX(0); }
          to { transform: scaleX(1); }
        }
        @keyframes wipeOut {
          from { transform: scaleX(1); opacity: 0.15; }
          to { transform: scaleX(0); opacity: 0; }
        }
        @keyframes scanLine {
          from { top: 0; }
          to { top: 100%; }
        }
      `}</style>
    </div>
  )
}
