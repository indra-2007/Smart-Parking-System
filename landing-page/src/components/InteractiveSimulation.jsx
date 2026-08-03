import { useState, useRef, useEffect, useCallback } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

const ROWS = 4
const COLS = 6
const RATE_PER_HOUR = 50 // ₹50/hr

export default function InteractiveSimulation() {
  const sectionRef = useRef(null)
  const [slots, setSlots] = useState(() =>
    Array.from({ length: ROWS * COLS }, (_, i) => ({
      id: i,
      occupied: Math.random() > 0.65,
      justChanged: false,
    }))
  )
  const [revenue, setRevenue] = useState(12450)
  const [hoveredSlot, setHoveredSlot] = useState(null)

  const occupiedCount = slots.filter(s => s.occupied).length
  const totalSlots = slots.length
  const occupancyRate = Math.round((occupiedCount / totalSlots) * 100)

  // Revenue ticker
  useEffect(() => {
    const interval = setInterval(() => {
      setRevenue(prev => prev + occupiedCount * 2)
    }, 1000)
    return () => clearInterval(interval)
  }, [occupiedCount])

  const toggleSlot = useCallback((id) => {
    setSlots(prev => prev.map(s =>
      s.id === id ? { ...s, occupied: !s.occupied, justChanged: true } : s
    ))
    // Reset justChanged after animation
    setTimeout(() => {
      setSlots(prev => prev.map(s =>
        s.id === id ? { ...s, justChanged: false } : s
      ))
    }, 500)
  }, [])

  // Content animation
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo('.sim-content',
        { opacity: 0, y: 40 },
        {
          opacity: 1, y: 0,
          stagger: 0.1,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 50%',
            toggleActions: 'play none none reverse',
          }
        }
      )
    }, sectionRef)
    return () => ctx.revert()
  }, [])

  return (
    <section
      id="simulation"
      ref={sectionRef}
      className="section"
      style={{
        background: 'var(--bg-primary)',
        padding: 'var(--space-2xl) var(--space-lg)',
      }}
    >
      <div style={{
        width: '100%',
        maxWidth: '1100px',
        position: 'relative',
        zIndex: 'var(--z-content)',
      }}>
        <div className="sim-content" style={{ textAlign: 'center', marginBottom: 'var(--space-xl)' }}>
          <div className="label" style={{ marginBottom: 'var(--space-md)' }}>
            ◈ Interactive Simulation
          </div>
          <h2>
            Try it. <span className="gradient-text">Click to park.</span>
          </h2>
          <p style={{ marginTop: 'var(--space-md)', maxWidth: '500px', margin: 'var(--space-md) auto 0' }}>
            Click on any slot to park or remove a vehicle. Watch the dashboard update in real time.
          </p>
        </div>

        <div style={{
          display: 'flex',
          gap: 'var(--space-xl)',
          flexWrap: 'wrap',
          justifyContent: 'center',
          alignItems: 'flex-start',
        }}>
          {/* Parking Grid */}
          <div className="glass-panel sim-content" style={{
            padding: '24px',
            flex: '1 1 500px',
            maxWidth: '600px',
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '16px',
              paddingBottom: '12px',
              borderBottom: '1px solid var(--border-subtle)',
            }}>
              <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                PARKING LOT A — LEVEL 1
              </span>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}>
                <div style={{
                  width: '6px', height: '6px',
                  borderRadius: '50%',
                  background: '#00FF88',
                  animation: 'pulse-glow 2s infinite',
                }} />
                <span className="mono" style={{ fontSize: '0.65rem', color: 'var(--accent-primary)' }}>LIVE</span>
              </div>
            </div>

            {/* Grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${COLS}, 1fr)`,
              gap: '8px',
            }}>
              {slots.map(slot => (
                <button
                  key={slot.id}
                  className="sim-slot"
                  onClick={() => toggleSlot(slot.id)}
                  onMouseEnter={() => setHoveredSlot(slot.id)}
                  onMouseLeave={() => setHoveredSlot(null)}
                  style={{
                    aspectRatio: '1 / 1.3',
                    borderRadius: 'var(--radius-md)',
                    border: `1.5px solid ${slot.occupied
                      ? 'rgba(255, 136, 0, 0.3)'
                      : hoveredSlot === slot.id
                        ? 'var(--accent-primary)'
                        : 'rgba(0, 255, 136, 0.15)'}`,
                    background: slot.occupied
                      ? 'rgba(255, 136, 0, 0.08)'
                      : hoveredSlot === slot.id
                        ? 'rgba(0, 255, 136, 0.08)'
                        : 'rgba(0, 255, 136, 0.02)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '0.6rem',
                    color: slot.occupied ? 'var(--accent-warning)' : 'var(--text-muted)',
                    transition: 'all 0.3s cubic-bezier(0.25,0.46,0.45,0.94)',
                    transform: slot.justChanged ? 'scale(0.9)' : 'scale(1)',
                    position: 'relative',
                    overflow: 'hidden',
                  }}
                >
                  {slot.occupied && (
                    <div style={{
                      fontSize: '1.5rem',
                      marginBottom: '2px',
                      filter: 'drop-shadow(0 0 4px rgba(255,136,0,0.5))',
                    }}>
                      🚗
                    </div>
                  )}
                  <span style={{ opacity: 0.6 }}>
                    {String.fromCharCode(65 + Math.floor(slot.id / COLS))}{slot.id % COLS + 1}
                  </span>
                  {/* Glow on hover */}
                  {hoveredSlot === slot.id && !slot.occupied && (
                    <div style={{
                      position: 'absolute',
                      inset: 0,
                      background: 'radial-gradient(circle, rgba(0,255,136,0.1) 0%, transparent 70%)',
                      pointerEvents: 'none',
                    }} />
                  )}
                </button>
              ))}
            </div>

            <div style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '20px',
              marginTop: '12px',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.65rem',
              color: 'var(--text-muted)',
            }}>
              <span>🟢 Available</span>
              <span>🟠 Occupied</span>
              <span>👆 Click to toggle</span>
            </div>
          </div>

          {/* Stats Dashboard */}
          <div className="sim-content" style={{
            flex: '0 1 300px',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-md)',
          }}>
            {/* Occupancy */}
            <div className="glass-panel" style={{ padding: '24px' }}>
              <div className="label" style={{ marginBottom: '12px', fontSize: '0.65rem' }}>OCCUPANCY</div>
              <div style={{ position: 'relative', width: '120px', height: '120px', margin: '0 auto' }}>
                <svg viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="50" cy="50" r="40" fill="none" stroke="var(--border-subtle)" strokeWidth="6" />
                  <circle
                    cx="50" cy="50" r="40"
                    fill="none"
                    stroke={occupancyRate > 80 ? 'var(--accent-danger)' : 'var(--accent-primary)'}
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={`${occupancyRate * 2.51} 251`}
                    style={{
                      transition: 'stroke-dasharray 0.5s ease, stroke 0.5s ease',
                      filter: `drop-shadow(0 0 8px ${occupancyRate > 80 ? 'rgba(255,51,102,0.5)' : 'rgba(0,255,136,0.5)'})`,
                    }}
                  />
                </svg>
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <span style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: '1.8rem',
                    fontWeight: 700,
                    color: occupancyRate > 80 ? 'var(--accent-danger)' : 'var(--accent-primary)',
                  }}>
                    {occupancyRate}%
                  </span>
                </div>
              </div>
            </div>

            {/* Available */}
            <div className="glass-panel" style={{ padding: '20px' }}>
              <div className="label" style={{ marginBottom: '8px', fontSize: '0.65rem' }}>AVAILABLE SLOTS</div>
              <div style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '2.5rem',
                fontWeight: 700,
                color: 'var(--accent-primary)',
                textShadow: '0 0 20px rgba(0,255,136,0.3)',
                lineHeight: 1,
              }}>
                {totalSlots - occupiedCount}
                <span style={{ fontSize: '1rem', color: 'var(--text-muted)' }}> / {totalSlots}</span>
              </div>
            </div>

            {/* Revenue */}
            <div className="glass-panel" style={{ padding: '20px' }}>
              <div className="label" style={{ marginBottom: '8px', fontSize: '0.65rem' }}>REVENUE (LIVE)</div>
              <div style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '1.6rem',
                fontWeight: 700,
                color: 'var(--accent-secondary)',
                textShadow: '0 0 20px rgba(0,212,255,0.3)',
                lineHeight: 1,
              }}>
                ₹{revenue.toLocaleString()}
              </div>
              <div className="mono" style={{
                fontSize: '0.65rem',
                color: 'var(--text-muted)',
                marginTop: '4px',
              }}>
                +₹{RATE_PER_HOUR * occupiedCount}/hr active
              </div>
            </div>

            {/* Status */}
            <div className="glass-panel" style={{ padding: '16px' }}>
              <div style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.7rem',
                color: 'var(--text-muted)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>System Status</span>
                  <span style={{ color: 'var(--accent-primary)' }}>● Online</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Sensors</span>
                  <span style={{ color: 'var(--accent-primary)' }}>24/24 Active</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Last Sync</span>
                  <span>Just now</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
