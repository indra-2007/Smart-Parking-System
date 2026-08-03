import { useRef, useEffect, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

const useCases = [
  {
    id: 'apartments',
    icon: '🏢',
    title: 'Apartments',
    subtitle: 'Resident Parking',
    description: 'Automated slot allocation for residents and visitors. No stickers, no confusion.',
    color: '#00FF88',
    stats: ['200+ slots', '98% utilization', 'Zero conflicts'],
  },
  {
    id: 'events',
    icon: '🎪',
    title: 'Events',
    subtitle: 'High-Density Parking',
    description: 'Handle 10,000+ vehicles with real-time flow control and dynamic pricing.',
    color: '#00D4FF',
    stats: ['10K capacity', 'Real-time flow', 'Surge pricing'],
  },
  {
    id: 'vip',
    icon: '⭐',
    title: 'VIP Parking',
    subtitle: 'Premium Experience',
    description: 'Reserved priority slots with valet integration and instant access.',
    color: '#FFB800',
    stats: ['Priority access', 'Valet ready', 'Premium UX'],
  },
  {
    id: 'curb',
    icon: '🛣️',
    title: 'Curb Parking',
    subtitle: 'Street-Level Intelligence',
    description: 'Transform unmanaged street parking into revenue-generating smart zones.',
    color: '#A855F7',
    stats: ['Street sensors', 'Zero hardware', 'City-scale'],
  },
]

function UseCaseCard({ useCase, index }) {
  const cardRef = useRef(null)
  const [isHovered, setIsHovered] = useState(false)
  const canvasRef = useRef(null)

  // Mini scene animation on hover
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !isHovered) return

    const ctx = canvas.getContext('2d')
    canvas.width = 280
    canvas.height = 160
    let animId
    let animTime = 0

    const drawScene = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      animTime += 0.02

      const color = useCase.color
      ctx.fillStyle = `${color}11`
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      if (useCase.id === 'apartments') {
        // Building with parking levels
        ctx.fillStyle = `${color}33`
        ctx.fillRect(100, 20, 80, 120)
        for (let level = 0; level < 4; level++) {
          const y = 30 + level * 28
          for (let slot = 0; slot < 3; slot++) {
            const x = 110 + slot * 22
            const filled = Math.sin(animTime + level + slot) > 0
            ctx.fillStyle = filled ? `${color}88` : `${color}22`
            ctx.fillRect(x, y, 16, 10)
          }
        }
        // Arrow in
        const arrowX = 60 + Math.sin(animTime) * 20
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.moveTo(arrowX, 130)
        ctx.lineTo(arrowX + 8, 126)
        ctx.lineTo(arrowX + 8, 134)
        ctx.fill()
      } else if (useCase.id === 'events') {
        // Stadium shape
        ctx.strokeStyle = `${color}44`
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(140, 80, 60, 35, 0, 0, Math.PI * 2)
        ctx.stroke()
        // Cars streaming in
        for (let i = 0; i < 8; i++) {
          const t = (animTime * 0.5 + i * 0.12) % 1
          const x = 20 + t * 100
          const y = 70 + Math.sin(i * 2) * 30
          ctx.fillStyle = color
          ctx.fillRect(x, y, 8, 5)
        }
      } else if (useCase.id === 'vip') {
        // VIP zone with barrier
        ctx.strokeStyle = `${color}66`
        ctx.lineWidth = 2
        ctx.setLineDash([6, 4])
        ctx.strokeRect(80, 40, 120, 80)
        ctx.setLineDash([])
        // Barrier arm
        const angle = Math.sin(animTime) > 0 ? -0.3 : -Math.PI / 4
        ctx.save()
        ctx.translate(80, 120)
        ctx.rotate(angle)
        ctx.fillStyle = color
        ctx.fillRect(0, -2, 40, 4)
        ctx.restore()
        // Star markers
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = `${color}88`
          ctx.font = '14px serif'
          ctx.fillText('★', 100 + i * 30, 90)
        }
      } else if (useCase.id === 'curb') {
        // Street with sensors
        ctx.fillStyle = `${color}22`
        ctx.fillRect(0, 60, canvas.width, 40)
        // Lane markings
        ctx.setLineDash([10, 10])
        ctx.strokeStyle = `${color}44`
        ctx.beginPath()
        ctx.moveTo(0, 80)
        ctx.lineTo(canvas.width, 80)
        ctx.stroke()
        ctx.setLineDash([])
        // Sensor dots
        for (let i = 0; i < 6; i++) {
          const sx = 40 + i * 40
          const pulse = Math.sin(animTime + i) > 0.3
          ctx.beginPath()
          ctx.arc(sx, 70, pulse ? 5 : 3, 0, Math.PI * 2)
          ctx.fillStyle = pulse ? color : `${color}44`
          ctx.fill()
        }
      }

      animId = requestAnimationFrame(drawScene)
    }
    drawScene()

    return () => cancelAnimationFrame(animId)
  }, [isHovered, useCase])

  return (
    <div
      ref={cardRef}
      className="glass-panel use-case-card"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        padding: '0',
        flex: '1 1 260px',
        maxWidth: '300px',
        overflow: 'hidden',
        transition: 'all 0.5s cubic-bezier(0.25,0.46,0.45,0.94)',
        transform: isHovered ? 'translateY(-8px) scale(1.02)' : 'translateY(0) scale(1)',
        borderColor: isHovered ? useCase.color + '44' : 'var(--border-subtle)',
        boxShadow: isHovered
          ? `0 20px 60px rgba(0,0,0,0.3), 0 0 30px ${useCase.color}11`
          : 'var(--shadow-card)',
      }}
    >
      {/* Mini scene canvas (shown on hover) */}
      <div style={{
        height: isHovered ? '160px' : '0px',
        overflow: 'hidden',
        transition: 'height 0.5s cubic-bezier(0.25,0.46,0.45,0.94)',
        position: 'relative',
      }}>
        <canvas ref={canvasRef} style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }} />
      </div>

      <div style={{ padding: '28px 24px' }}>
        {/* Icon */}
        <div style={{
          fontSize: '2rem',
          marginBottom: 'var(--space-md)',
          filter: `drop-shadow(0 0 8px ${useCase.color}66)`,
        }}>
          {useCase.icon}
        </div>

        {/* Title */}
        <h3 style={{
          marginBottom: '4px',
          color: isHovered ? useCase.color : 'var(--text-primary)',
          transition: 'color 0.3s ease',
        }}>
          {useCase.title}
        </h3>

        <div className="mono" style={{
          fontSize: '0.7rem',
          color: useCase.color,
          opacity: 0.7,
          marginBottom: 'var(--space-md)',
        }}>
          {useCase.subtitle}
        </div>

        <p style={{ fontSize: '0.9rem', marginBottom: 'var(--space-md)' }}>
          {useCase.description}
        </p>

        {/* Stats */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px',
        }}>
          {useCase.stats.map((stat, i) => (
            <span key={i} style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.6rem',
              padding: '4px 10px',
              borderRadius: 'var(--radius-full)',
              background: `${useCase.color}11`,
              border: `1px solid ${useCase.color}22`,
              color: useCase.color,
            }}>
              {stat}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function UseCases() {
  const sectionRef = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo('.use-case-card',
        { opacity: 0, y: 60, scale: 0.9 },
        {
          opacity: 1, y: 0, scale: 1,
          stagger: 0.15,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 60%',
            toggleActions: 'play none none reverse',
          }
        }
      )
    }, sectionRef)
    return () => ctx.revert()
  }, [])

  return (
    <section
      id="usecases"
      ref={sectionRef}
      className="section"
      style={{
        background: 'var(--bg-secondary)',
        padding: 'var(--space-2xl) var(--space-lg)',
      }}
    >
      <div style={{
        width: '100%',
        maxWidth: '1200px',
        position: 'relative',
        zIndex: 'var(--z-content)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-xl)' }}>
          <div className="label use-case-card" style={{ marginBottom: 'var(--space-md)' }}>
            ◈ Use Cases
          </div>
          <h2 className="use-case-card">
            One system. <span className="gradient-text">Infinite applications.</span>
          </h2>
        </div>

        <div style={{
          display: 'flex',
          gap: 'var(--space-lg)',
          flexWrap: 'wrap',
          justifyContent: 'center',
        }}>
          {useCases.map((uc, i) => (
            <UseCaseCard key={uc.id} useCase={uc} index={i} />
          ))}
        </div>
      </div>
    </section>
  )
}
