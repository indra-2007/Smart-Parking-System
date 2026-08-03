import { useRef, useEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export default function SolutionSection() {
  const sectionRef = useRef(null)
  const canvasRef = useRef(null)
  const textRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    let progress = 0 // 0 = chaos, 1 = order

    const resize = () => {
      canvas.width = canvas.parentElement.offsetWidth
      canvas.height = canvas.parentElement.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    // Particles that transition from chaos to order
    const GRID_COLS = 8
    const GRID_ROWS = 6
    const totalSlots = GRID_COLS * GRID_ROWS

    const particles = Array.from({ length: totalSlots }, (_, i) => {
      const col = i % GRID_COLS
      const row = Math.floor(i / GRID_COLS)
      return {
        // Random/chaos position
        chaosX: Math.random() * 1200,
        chaosY: Math.random() * 800,
        chaosAngle: Math.random() * Math.PI * 2,
        chaosSpeed: Math.random() * 2 + 0.5,
        // Ordered grid position (calculated on resize)
        orderX: 0,
        orderY: 0,
        // Current position
        x: Math.random() * 1200,
        y: Math.random() * 800,
        col, row,
        // Visual
        size: 14,
        hue: 0, // 0=red, 140=green
      }
    })

    const updateOrderPositions = () => {
      const cellW = canvas.width / (GRID_COLS + 2)
      const cellH = canvas.height / (GRID_ROWS + 2)
      const offsetX = cellW * 1.5
      const offsetY = cellH * 1.5

      particles.forEach(p => {
        p.orderX = offsetX + p.col * cellW
        p.orderY = offsetY + p.row * cellH
        p.chaosX = Math.random() * canvas.width
        p.chaosY = Math.random() * canvas.height
      })
    }
    updateOrderPositions()
    window.addEventListener('resize', () => { resize(); updateOrderPositions() })

    // ScrollTrigger for progress
    const trigger = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top 80%',
      end: 'bottom 20%',
      scrub: 1,
      onUpdate: (self) => {
        progress = self.progress
      }
    })

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Background color transition
      const bgAlpha = progress * 0.05
      ctx.fillStyle = `rgba(0, 255, 136, ${bgAlpha})`
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      // Draw grid lines (fade in with progress)
      if (progress > 0.3) {
        const gridAlpha = (progress - 0.3) / 0.7 * 0.08
        ctx.strokeStyle = `rgba(0, 255, 136, ${gridAlpha})`
        ctx.lineWidth = 1

        const cellW = canvas.width / (GRID_COLS + 2)
        const cellH = canvas.height / (GRID_ROWS + 2)
        const offsetX = cellW
        const offsetY = cellH

        for (let c = 0; c <= GRID_COLS + 1; c++) {
          ctx.beginPath()
          ctx.moveTo(offsetX + c * cellW, offsetY)
          ctx.lineTo(offsetX + c * cellW, offsetY + (GRID_ROWS + 1) * cellH)
          ctx.stroke()
        }
        for (let r = 0; r <= GRID_ROWS + 1; r++) {
          ctx.beginPath()
          ctx.moveTo(offsetX, offsetY + r * cellH)
          ctx.lineTo(offsetX + (GRID_COLS + 1) * cellW, offsetY + r * cellH)
          ctx.stroke()
        }
      }

      // Update particles
      particles.forEach((p, i) => {
        // Chaos movement
        if (progress < 0.5) {
          p.chaosAngle += (Math.random() - 0.5) * 0.1
          p.chaosX += Math.cos(p.chaosAngle) * p.chaosSpeed
          p.chaosY += Math.sin(p.chaosAngle) * p.chaosSpeed
          if (p.chaosX < 0 || p.chaosX > canvas.width) p.chaosAngle = Math.PI - p.chaosAngle
          if (p.chaosY < 0 || p.chaosY > canvas.height) p.chaosAngle = -p.chaosAngle
          p.chaosX = Math.max(0, Math.min(canvas.width, p.chaosX))
          p.chaosY = Math.max(0, Math.min(canvas.height, p.chaosY))
        }

        // Lerp between chaos and order based on progress
        const eased = progress < 0.3 ? 0 : Math.min(1, (progress - 0.3) / 0.5)
        const easedSmooth = eased * eased * (3 - 2 * eased) // smoothstep

        p.x = p.chaosX + (p.orderX - p.chaosX) * easedSmooth
        p.y = p.chaosY + (p.orderY - p.chaosY) * easedSmooth

        // Color transition: red → green
        p.hue = easedSmooth * 140

        // Draw particle
        const color = `hsl(${p.hue}, 100%, 55%)`
        ctx.fillStyle = color
        ctx.shadowColor = color
        ctx.shadowBlur = 8 + easedSmooth * 8

        // Shape transition: circle → rounded rect
        const rectness = easedSmooth
        const size = p.size

        if (rectness < 0.5) {
          ctx.beginPath()
          ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2)
          ctx.fill()
        } else {
          const r = 3
          ctx.beginPath()
          ctx.roundRect(p.x - size / 2, p.y - size / 3, size, size * 0.66, r)
          ctx.fill()
        }

        ctx.shadowBlur = 0
      })

      // Draw connecting lines in ordered state
      if (progress > 0.6) {
        const lineAlpha = (progress - 0.6) / 0.4 * 0.15
        ctx.strokeStyle = `rgba(0, 255, 136, ${lineAlpha})`
        ctx.lineWidth = 0.5
        ctx.setLineDash([4, 8])

        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
            const dx = particles[i].x - particles[j].x
            const dy = particles[i].y - particles[j].y
            const dist = Math.sqrt(dx * dx + dy * dy)
            if (dist < 120) {
              ctx.beginPath()
              ctx.moveTo(particles[i].x, particles[i].y)
              ctx.lineTo(particles[j].x, particles[j].y)
              ctx.stroke()
            }
          }
        }
        ctx.setLineDash([])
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

  // Text animation
  useEffect(() => {
    const ctx = gsap.context(() => {
      const children = textRef.current?.children
      if (!children) return
      gsap.fromTo(Array.from(children),
        { opacity: 0, y: 40 },
        {
          opacity: 1, y: 0,
          stagger: 0.15,
          duration: 1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 40%',
            toggleActions: 'play none none reverse',
          }
        }
      )
    }, sectionRef)
    return () => ctx.revert()
  }, [])

  return (
    <section
      id="solution"
      ref={sectionRef}
      className="section"
      style={{
        position: 'relative',
        minHeight: '120vh',
        background: 'var(--bg-primary)',
      }}
    >
      {/* Transition canvas */}
      <div style={{ position: 'absolute', inset: 0, opacity: 0.7 }}>
        <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Vignette */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(ellipse at center, transparent 30%, var(--bg-primary) 80%)',
        pointerEvents: 'none',
      }} />

      {/* Content */}
      <div
        ref={textRef}
        style={{
          position: 'relative',
          zIndex: 'var(--z-content)',
          textAlign: 'center',
          maxWidth: '700px',
        }}
      >
        <div className="label" style={{ marginBottom: 'var(--space-md)' }}>
          ◈ The Solution
        </div>

        <h2 style={{ marginBottom: 'var(--space-lg)' }}>
          <span className="gradient-text">Intelligence.</span>{' '}
          Applied.
        </h2>

        <p style={{ fontSize: '1.1rem' }}>
          ParkOS transforms chaotic parking into a precision-managed system.
          Every slot becomes a sensor. Every vehicle, a data point. Every decision, optimized.
        </p>
      </div>
    </section>
  )
}
