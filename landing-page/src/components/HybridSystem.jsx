import { useRef, useEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export default function HybridSystem() {
  const sectionRef = useRef(null)
  const canvasRef = useRef(null)
  const contentRef = useRef(null)

  // Data flow animation canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    let isActive = false
    let time = 0

    const resize = () => {
      canvas.width = canvas.parentElement.offsetWidth
      canvas.height = canvas.parentElement.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    // Data particles flowing between systems
    const dataParticles = []
    const createParticle = (startX, startY, endX, endY, color) => ({
      startX, startY, endX, endY,
      progress: Math.random(),
      speed: 0.003 + Math.random() * 0.004,
      color,
      size: 2 + Math.random() * 2,
    })

    const trigger = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top 60%',
      end: 'bottom 20%',
      onEnter: () => { isActive = true },
      onLeave: () => { isActive = false },
      onEnterBack: () => { isActive = true },
      onLeaveBack: () => { isActive = false },
    })

    const animate = () => {
      if (!isActive) {
        animId = requestAnimationFrame(animate)
        return
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height)
      time += 0.01

      const cx = canvas.width / 2
      const cy = canvas.height / 2
      const leftX = canvas.width * 0.2
      const rightX = canvas.width * 0.8

      // Spawn new particles
      if (Math.random() < 0.15) {
        // Left to center
        dataParticles.push(createParticle(
          leftX + Math.random() * 80 - 40,
          cy + Math.random() * 100 - 50,
          cx, cy,
          '#00D4FF'
        ))
        // Center to right
        dataParticles.push(createParticle(
          cx, cy,
          rightX + Math.random() * 80 - 40,
          cy + Math.random() * 100 - 50,
          '#00FF88'
        ))
        // Right to center
        if (Math.random() < 0.5) {
          dataParticles.push(createParticle(
            rightX + Math.random() * 80 - 40,
            cy + Math.random() * 100 - 50,
            cx, cy,
            '#A855F7'
          ))
        }
      }

      // Draw flow paths
      ctx.strokeStyle = 'rgba(0, 255, 136, 0.06)'
      ctx.lineWidth = 1
      ctx.setLineDash([6, 12])

      // Left → Center
      ctx.beginPath()
      ctx.moveTo(leftX, cy - 30)
      ctx.quadraticCurveTo(cx - 60, cy - 60, cx, cy)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(leftX, cy + 30)
      ctx.quadraticCurveTo(cx - 60, cy + 60, cx, cy)
      ctx.stroke()

      // Center → Right
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.quadraticCurveTo(cx + 60, cy - 60, rightX, cy - 30)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.quadraticCurveTo(cx + 60, cy + 60, rightX, cy + 30)
      ctx.stroke()

      ctx.setLineDash([])

      // Draw and update particles
      for (let i = dataParticles.length - 1; i >= 0; i--) {
        const p = dataParticles[i]
        p.progress += p.speed

        if (p.progress >= 1) {
          dataParticles.splice(i, 1)
          continue
        }

        const t = p.progress
        // Curved path using quadratic interpolation
        const midX = (p.startX + p.endX) / 2
        const midY = (p.startY + p.endY) / 2 + (Math.random() > 0.5 ? -30 : 30)
        const x = (1 - t) * (1 - t) * p.startX + 2 * (1 - t) * t * midX + t * t * p.endX
        const y = (1 - t) * (1 - t) * p.startY + 2 * (1 - t) * t * midY + t * t * p.endY

        ctx.beginPath()
        ctx.arc(x, y, p.size, 0, Math.PI * 2)
        ctx.fillStyle = p.color
        ctx.shadowColor = p.color
        ctx.shadowBlur = 10
        ctx.fill()
        ctx.shadowBlur = 0

        // Trail
        ctx.beginPath()
        ctx.arc(x, y, p.size * 2, 0, Math.PI * 2)
        ctx.fillStyle = p.color.replace(')', ', 0.1)').replace('rgb', 'rgba')
        ctx.fill()
      }

      // Central AI brain pulse
      const pulseSize = 40 + Math.sin(time * 2) * 8
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, pulseSize)
      gradient.addColorStop(0, 'rgba(0, 255, 136, 0.3)')
      gradient.addColorStop(0.5, 'rgba(0, 212, 255, 0.1)')
      gradient.addColorStop(1, 'rgba(0, 255, 136, 0)')

      ctx.beginPath()
      ctx.arc(cx, cy, pulseSize, 0, Math.PI * 2)
      ctx.fillStyle = gradient
      ctx.fill()

      // Neural connection rings
      for (let ring = 0; ring < 3; ring++) {
        const ringSize = pulseSize + 20 + ring * 15
        const ringAlpha = 0.1 - ring * 0.03
        ctx.beginPath()
        ctx.arc(cx, cy, ringSize, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(0, 255, 136, ${ringAlpha})`
        ctx.lineWidth = 1
        ctx.stroke()
      }

      // Limit particles
      if (dataParticles.length > 80) {
        dataParticles.splice(0, 20)
      }

      animId = requestAnimationFrame(animate)
    }

    animId = requestAnimationFrame(animate)

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
      trigger.kill()
    }
  }, [])

  // Content animation
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo('.hybrid-card',
        { opacity: 0, y: 50, scale: 0.95 },
        {
          opacity: 1, y: 0, scale: 1,
          stagger: 0.2,
          duration: 1,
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

  const cardStyle = {
    padding: '32px',
    textAlign: 'center',
    flex: 1,
    minWidth: '250px',
  }

  return (
    <section
      id="hybrid"
      ref={sectionRef}
      className="section"
      style={{
        position: 'relative',
        minHeight: '100vh',
        background: 'var(--bg-secondary)',
      }}
    >
      {/* Data flow canvas */}
      <div style={{ position: 'absolute', inset: 0 }}>
        <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
      </div>

      <div
        ref={contentRef}
        style={{
          position: 'relative',
          zIndex: 'var(--z-content)',
          width: '100%',
          maxWidth: '1200px',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-xl)' }}>
          <div className="label hybrid-card" style={{ marginBottom: 'var(--space-md)' }}>
            ◈ Hybrid Architecture
          </div>
          <h2 className="hybrid-card">
            Two systems. <span className="gradient-text">One brain.</span>
          </h2>
        </div>

        {/* Three column layout */}
        <div style={{
          display: 'flex',
          gap: 'var(--space-lg)',
          alignItems: 'stretch',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}>
          {/* FASTag Flow */}
          <div className="glass-panel hybrid-card" style={cardStyle}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: 'var(--radius-lg)',
              background: 'rgba(0, 212, 255, 0.1)',
              border: '1px solid rgba(0, 212, 255, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.8rem',
              margin: '0 auto var(--space-md)',
            }}>
              🚗
            </div>
            <h3 style={{ marginBottom: 'var(--space-sm)', color: 'var(--accent-secondary)' }}>
              FASTag Flow
            </h3>
            <p className="mono" style={{ fontSize: '0.8rem', marginBottom: 'var(--space-md)' }}>
              Entry / Exit Detection
            </p>
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.75rem',
            }}>
              {['Vehicle enters zone', 'FASTag scanned', 'Identity verified', 'Barrier opens'].map((step, i) => (
                <div key={i} style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'rgba(0, 212, 255, 0.05)',
                  border: '1px solid rgba(0, 212, 255, 0.08)',
                  color: 'var(--text-secondary)',
                }}>
                  <span style={{ color: 'var(--accent-secondary)', fontSize: '0.65rem' }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  {step}
                  {i < 3 && <span style={{ marginLeft: 'auto', color: 'var(--accent-secondary)', opacity: 0.5 }}>→</span>}
                </div>
              ))}
            </div>
          </div>

          {/* AI Brain (center) */}
          <div className="glass-panel hybrid-card" style={{
            ...cardStyle,
            borderColor: 'var(--border-accent)',
            position: 'relative',
            overflow: 'hidden',
          }}>
            <div style={{
              position: 'absolute',
              inset: 0,
              background: 'radial-gradient(circle at center, rgba(0,255,136,0.05) 0%, transparent 70%)',
              pointerEvents: 'none',
            }} />
            <div style={{
              width: '80px',
              height: '80px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(0,255,136,0.2) 0%, transparent 70%)',
              border: '2px solid var(--accent-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2rem',
              margin: '0 auto var(--space-md)',
              animation: 'pulse-glow 3s ease-in-out infinite',
              position: 'relative',
            }}>
              🧠
            </div>
            <h3 style={{ marginBottom: 'var(--space-sm)', color: 'var(--accent-primary)' }}>
              ParkOS AI
            </h3>
            <p className="mono" style={{ fontSize: '0.8rem', marginBottom: 'var(--space-md)' }}>
              Decision Engine
            </p>
            <div style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.7rem',
              color: 'var(--text-muted)',
              textAlign: 'left',
              padding: '12px',
              background: 'rgba(0,0,0,0.2)',
              borderRadius: 'var(--radius-md)',
              lineHeight: 1.8,
            }}>
              <span style={{ color: 'var(--accent-primary)' }}>→</span> Process FASTag data<br />
              <span style={{ color: 'var(--accent-primary)' }}>→</span> Analyze slot sensors<br />
              <span style={{ color: 'var(--accent-primary)' }}>→</span> Optimize allocation<br />
              <span style={{ color: 'var(--accent-primary)' }}>→</span> Generate analytics<br />
              <span style={{ color: 'var(--accent-primary)' }}>→</span> Predict demand
            </div>
          </div>

          {/* Smart Boxes */}
          <div className="glass-panel hybrid-card" style={cardStyle}>
            <div style={{
              width: '64px',
              height: '64px',
              borderRadius: 'var(--radius-lg)',
              background: 'rgba(168, 85, 247, 0.1)',
              border: '1px solid rgba(168, 85, 247, 0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.8rem',
              margin: '0 auto var(--space-md)',
            }}>
              📡
            </div>
            <h3 style={{ marginBottom: 'var(--space-sm)', color: 'var(--accent-purple)' }}>
              Smart Boxes
            </h3>
            <p className="mono" style={{ fontSize: '0.8rem', marginBottom: 'var(--space-md)' }}>
              Slot-Level Detection
            </p>
            {/* Mini sensor grid */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: '6px',
              padding: '12px',
              background: 'rgba(0,0,0,0.15)',
              borderRadius: 'var(--radius-md)',
            }}>
              {Array.from({ length: 12 }).map((_, i) => {
                const active = [0, 2, 3, 5, 7, 9, 11].includes(i)
                return (
                  <div key={i} style={{
                    width: '100%',
                    aspectRatio: '1.5',
                    borderRadius: '3px',
                    background: active
                      ? 'rgba(168, 85, 247, 0.3)'
                      : 'rgba(0, 255, 136, 0.2)',
                    border: `1px solid ${active ? 'rgba(168,85,247,0.4)' : 'rgba(0,255,136,0.3)'}`,
                    animation: active ? 'none' : 'pulse-glow 2s ease-in-out infinite',
                    animationDelay: `${i * 0.2}s`,
                  }} />
                )
              })}
            </div>
            <div className="mono" style={{
              fontSize: '0.65rem',
              color: 'var(--text-muted)',
              marginTop: '8px',
              display: 'flex',
              justifyContent: 'center',
              gap: '12px',
            }}>
              <span>🟢 Available</span>
              <span>🟣 Occupied</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
