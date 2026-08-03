import { useRef, useEffect, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

function AnimatedCounter({ target, suffix = '', prefix = '', duration = 2 }) {
  const [count, setCount] = useState(0)
  const ref = useRef(null)
  const hasAnimated = useRef(false)

  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: ref.current,
      start: 'top 80%',
      onEnter: () => {
        if (hasAnimated.current) return
        hasAnimated.current = true
        const obj = { val: 0 }
        gsap.to(obj, {
          val: target,
          duration,
          ease: 'power2.out',
          onUpdate: () => setCount(Math.round(obj.val)),
        })
      }
    })
    return () => trigger.kill()
  }, [target, duration])

  return (
    <span ref={ref}>{prefix}{count.toLocaleString()}{suffix}</span>
  )
}

function MiniLineChart({ data, color, height = 80 }) {
  const canvasRef = useRef(null)
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: canvasRef.current,
      start: 'top 80%',
      onEnter: () => setIsVisible(true),
    })
    return () => trigger.kill()
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !isVisible) return
    const ctx = canvas.getContext('2d')
    canvas.width = canvas.parentElement.offsetWidth
    canvas.height = height

    let progress = 0
    let animId

    const animate = () => {
      progress = Math.min(progress + 0.02, 1)
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      const drawCount = Math.floor(data.length * progress)
      const stepX = canvas.width / (data.length - 1)
      const maxVal = Math.max(...data)
      const minVal = Math.min(...data)
      const range = maxVal - minVal || 1

      // Draw gradient fill
      const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height)
      gradient.addColorStop(0, color + '33')
      gradient.addColorStop(1, color + '00')

      ctx.beginPath()
      ctx.moveTo(0, canvas.height)

      for (let i = 0; i < drawCount; i++) {
        const x = i * stepX
        const y = canvas.height - ((data[i] - minVal) / range) * (canvas.height - 10) - 5
        if (i === 0) ctx.lineTo(x, y)
        else ctx.lineTo(x, y)
      }

      if (drawCount > 0) {
        ctx.lineTo((drawCount - 1) * stepX, canvas.height)
        ctx.closePath()
        ctx.fillStyle = gradient
        ctx.fill()
      }

      // Draw line
      ctx.beginPath()
      for (let i = 0; i < drawCount; i++) {
        const x = i * stepX
        const y = canvas.height - ((data[i] - minVal) / range) * (canvas.height - 10) - 5
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = color
      ctx.lineWidth = 2
      ctx.shadowColor = color
      ctx.shadowBlur = 8
      ctx.stroke()
      ctx.shadowBlur = 0

      // Draw endpoint dot
      if (drawCount > 0) {
        const lastX = (drawCount - 1) * stepX
        const lastY = canvas.height - ((data[drawCount - 1] - minVal) / range) * (canvas.height - 10) - 5
        ctx.beginPath()
        ctx.arc(lastX, lastY, 4, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.shadowColor = color
        ctx.shadowBlur = 12
        ctx.fill()
        ctx.shadowBlur = 0
      }

      if (progress < 1) {
        animId = requestAnimationFrame(animate)
      }
    }

    animate()
    return () => cancelAnimationFrame(animId)
  }, [data, color, height, isVisible])

  return <canvas ref={canvasRef} style={{ width: '100%', height: `${height}px`, display: 'block' }} />
}

function Heatmap() {
  const ROWS = 6
  const COLS = 8
  const ref = useRef(null)
  const [cells, setCells] = useState([])

  useEffect(() => {
    // Generate heatmap data (peak hours in center)
    const data = []
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        // Peak in middle hours
        const hourFactor = 1 - Math.abs(c - 3.5) / 4
        const dayFactor = 1 - Math.abs(r - 2.5) / 3
        const intensity = Math.max(0.1, hourFactor * dayFactor + Math.random() * 0.2)
        data.push(intensity)
      }
    }
    setCells(data)
  }, [])

  const hours = ['6AM', '8AM', '10AM', '12PM', '2PM', '4PM', '6PM', '8PM']
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

  return (
    <div ref={ref}>
      {/* Hour labels */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: `40px repeat(${COLS}, 1fr)`,
        gap: '3px',
        marginBottom: '4px',
      }}>
        <div />
        {hours.map(h => (
          <div key={h} style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.55rem',
            color: 'var(--text-muted)',
            textAlign: 'center',
          }}>{h}</div>
        ))}
      </div>

      {/* Grid */}
      {Array.from({ length: ROWS }).map((_, r) => (
        <div key={r} style={{
          display: 'grid',
          gridTemplateColumns: `40px repeat(${COLS}, 1fr)`,
          gap: '3px',
          marginBottom: '3px',
        }}>
          <div style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.55rem',
            color: 'var(--text-muted)',
            display: 'flex',
            alignItems: 'center',
          }}>{days[r]}</div>
          {Array.from({ length: COLS }).map((_, c) => {
            const idx = r * COLS + c
            const intensity = cells[idx] || 0
            return (
              <div key={c} style={{
                aspectRatio: '1.6',
                borderRadius: '3px',
                background: `rgba(0, 255, 136, ${intensity * 0.6})`,
                border: `1px solid rgba(0, 255, 136, ${intensity * 0.15})`,
                transition: 'all 0.3s ease',
              }}
              title={`${Math.round(intensity * 100)}% utilization`}
              />
            )
          })}
        </div>
      ))}

      {/* Legend */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: '4px',
        marginTop: '8px',
      }}>
        <span className="mono" style={{ fontSize: '0.55rem', color: 'var(--text-muted)' }}>Low</span>
        {[0.1, 0.3, 0.5, 0.7, 0.9].map(v => (
          <div key={v} style={{
            width: '16px', height: '10px',
            borderRadius: '2px',
            background: `rgba(0, 255, 136, ${v * 0.6})`,
          }} />
        ))}
        <span className="mono" style={{ fontSize: '0.55rem', color: 'var(--text-muted)' }}>High</span>
      </div>
    </div>
  )
}

export default function DataDashboard() {
  const sectionRef = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo('.dash-card',
        { opacity: 0, y: 50, scale: 0.95 },
        {
          opacity: 1, y: 0, scale: 1,
          stagger: 0.12,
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

  const timeSavedData = [5, 12, 18, 15, 25, 30, 28, 35, 38, 42, 40, 45]
  const revenueData = [20, 35, 45, 60, 55, 80, 95, 110, 130, 145, 160, 230]

  return (
    <section
      id="dashboard"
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
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-xl)' }}>
          <div className="label dash-card" style={{ marginBottom: 'var(--space-md)' }}>
            ◈ Performance Metrics
          </div>
          <h2 className="dash-card">
            Numbers that <span className="gradient-text">speak.</span>
          </h2>
        </div>

        {/* Top stats row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 'var(--space-lg)',
          marginBottom: 'var(--space-xl)',
        }}>
          {/* Time Saved */}
          <div className="glass-panel dash-card" style={{ padding: '28px' }}>
            <div className="label" style={{ marginBottom: '16px', fontSize: '0.65rem' }}>TIME SAVED</div>
            <div style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '3rem',
              fontWeight: 800,
              color: 'var(--accent-primary)',
              textShadow: '0 0 30px rgba(0,255,136,0.3)',
              lineHeight: 1,
              marginBottom: '8px',
            }}>
              <AnimatedCounter target={42} suffix="%" />
            </div>
            <p className="mono" style={{ fontSize: '0.75rem', marginBottom: '16px' }}>
              Average time reduction in finding parking
            </p>
            <MiniLineChart data={timeSavedData} color="#00FF88" />
          </div>

          {/* Revenue Recovered */}
          <div className="glass-panel dash-card" style={{ padding: '28px' }}>
            <div className="label" style={{ marginBottom: '16px', fontSize: '0.65rem', color: 'var(--accent-secondary)' }}>
              REVENUE RECOVERED
            </div>
            <div style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '3rem',
              fontWeight: 800,
              color: 'var(--accent-secondary)',
              textShadow: '0 0 30px rgba(0,212,255,0.3)',
              lineHeight: 1,
              marginBottom: '8px',
            }}>
              ₹<AnimatedCounter target={23} suffix="L" />
            </div>
            <p className="mono" style={{ fontSize: '0.75rem', marginBottom: '16px' }}>
              Monthly revenue from previously unmonitored spaces
            </p>
            <MiniLineChart data={revenueData} color="#00D4FF" />
          </div>

          {/* Efficiency */}
          <div className="glass-panel dash-card" style={{ padding: '28px' }}>
            <div className="label" style={{ marginBottom: '16px', fontSize: '0.65rem', color: 'var(--accent-warning)' }}>
              EFFICIENCY INCREASE
            </div>
            <div style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '3rem',
              fontWeight: 800,
              color: 'var(--accent-warning)',
              textShadow: '0 0 30px rgba(255,184,0,0.3)',
              lineHeight: 1,
              marginBottom: '8px',
            }}>
              <AnimatedCounter target={89} suffix="%" />
            </div>
            <p className="mono" style={{ fontSize: '0.75rem', marginBottom: '16px' }}>
              Operational efficiency vs traditional management
            </p>
            {/* Radial progress */}
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: '8px' }}>
              <svg width="100" height="100" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" fill="none" stroke="var(--border-subtle)" strokeWidth="4" />
                <circle
                  cx="50" cy="50" r="40"
                  fill="none"
                  stroke="#FFB800"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray="223.3 251"
                  style={{
                    transform: 'rotate(-90deg)',
                    transformOrigin: '50% 50%',
                    filter: 'drop-shadow(0 0 8px rgba(255,184,0,0.5))',
                  }}
                />
                <text x="50" y="55" textAnchor="middle" fill="#FFB800"
                  fontFamily="'JetBrains Mono', monospace" fontSize="16" fontWeight="700">
                  89%
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* Heatmap */}
        <div className="glass-panel dash-card" style={{ padding: '28px' }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 'var(--space-md)',
          }}>
            <div>
              <div className="label" style={{ marginBottom: '4px', fontSize: '0.65rem' }}>PARKING USAGE HEATMAP</div>
              <p className="mono" style={{ fontSize: '0.75rem' }}>Weekly occupancy patterns — Lot A</p>
            </div>
            <div className="mono" style={{
              fontSize: '0.65rem',
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              background: 'rgba(0,255,136,0.08)',
              border: '1px solid rgba(0,255,136,0.15)',
              color: 'var(--accent-primary)',
            }}>
              Last 7 days
            </div>
          </div>
          <Heatmap />
        </div>
      </div>
    </section>
  )
}
