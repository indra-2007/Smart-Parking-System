import { useRef, useEffect, useState } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export default function ProblemSection() {
  const sectionRef = useRef(null)
  const canvasRef = useRef(null)
  const textRef = useRef(null)
  const counterRef = useRef(null)
  const [wastedMinutes, setWastedMinutes] = useState(0)

  // Chaotic parking animation
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    let isActive = false

    const resize = () => {
      canvas.width = canvas.parentElement.offsetWidth
      canvas.height = canvas.parentElement.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    // Chaotic cars
    const cars = Array.from({ length: 18 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      angle: Math.random() * Math.PI * 2,
      speed: Math.random() * 1.5 + 0.5,
      turnRate: (Math.random() - 0.5) * 0.06,
      size: 14 + Math.random() * 6,
      color: Math.random() > 0.5 ? '#FF3366' : '#FF6644',
      blinkPhase: Math.random() * Math.PI * 2,
    }))

    let congestionPulse = 0
    let timeCounter = 0

    const animate = () => {
      if (!isActive) {
        animId = requestAnimationFrame(animate)
        return
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Congestion pulse
      congestionPulse += 0.02
      const pulseAlpha = Math.sin(congestionPulse) * 0.05 + 0.02
      ctx.fillStyle = `rgba(255, 51, 102, ${pulseAlpha})`
      ctx.fillRect(0, 0, canvas.width, canvas.height)

      // Draw chaotic grid lines (faded, broken)
      ctx.strokeStyle = 'rgba(255, 51, 102, 0.06)'
      ctx.lineWidth = 1
      for (let x = 0; x < canvas.width; x += 60) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, canvas.height)
        ctx.stroke()
      }
      for (let y = 0; y < canvas.height; y += 60) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(canvas.width, y)
        ctx.stroke()
      }

      // Update and draw cars
      cars.forEach(car => {
        // Random direction changes (chaos)
        if (Math.random() < 0.02) {
          car.turnRate = (Math.random() - 0.5) * 0.08
        }

        car.angle += car.turnRate
        car.x += Math.cos(car.angle) * car.speed
        car.y += Math.sin(car.angle) * car.speed

        // Bounce off walls
        if (car.x < 0 || car.x > canvas.width) car.angle = Math.PI - car.angle
        if (car.y < 0 || car.y > canvas.height) car.angle = -car.angle

        // Keep in bounds
        car.x = Math.max(0, Math.min(canvas.width, car.x))
        car.y = Math.max(0, Math.min(canvas.height, car.y))

        // Draw car
        ctx.save()
        ctx.translate(car.x, car.y)
        ctx.rotate(car.angle)

        // Car body
        ctx.fillStyle = car.color
        ctx.shadowColor = car.color
        ctx.shadowBlur = 12
        ctx.fillRect(-car.size / 2, -car.size / 3, car.size, car.size * 0.66)

        // Blinking effect
        const blink = Math.sin(Date.now() * 0.005 + car.blinkPhase)
        if (blink > 0.6) {
          ctx.fillStyle = '#FFE066'
          ctx.shadowColor = '#FFE066'
          ctx.shadowBlur = 8
          ctx.fillRect(car.size / 2 - 2, -car.size / 5, 3, 3)
          ctx.fillRect(car.size / 2 - 2, car.size / 8, 3, 3)
        }

        ctx.restore()
      })

      // Increment time counter
      timeCounter += 0.016
      if (timeCounter > 0.2) {
        setWastedMinutes(prev => prev + 1)
        timeCounter = 0
      }

      // "CONGESTION" warning flashes
      if (Math.sin(congestionPulse * 2) > 0.7) {
        ctx.fillStyle = `rgba(255, 51, 102, ${0.6 + Math.sin(congestionPulse * 4) * 0.4})`
        ctx.font = `bold ${Math.min(14, canvas.width * 0.02)}px 'JetBrains Mono', monospace`
        ctx.textAlign = 'center'
        const positions = [
          [canvas.width * 0.2, canvas.height * 0.3],
          [canvas.width * 0.7, canvas.height * 0.6],
          [canvas.width * 0.5, canvas.height * 0.8],
        ]
        positions.forEach(([px, py]) => {
          ctx.fillText('⚠ CONGESTION', px, py)
        })
      }

      animId = requestAnimationFrame(animate)
    }

    animId = requestAnimationFrame(animate)

    // ScrollTrigger to activate
    const trigger = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: 'top 80%',
      end: 'bottom 20%',
      onEnter: () => { isActive = true },
      onLeave: () => { isActive = false },
      onEnterBack: () => { isActive = true },
      onLeaveBack: () => { isActive = false },
    })

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
      trigger.kill()
    }
  }, [])

  // Text animation
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(textRef.current?.children || [],
        { opacity: 0, y: 50 },
        {
          opacity: 1, y: 0,
          stagger: 0.15,
          duration: 1,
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
      id="problem"
      ref={sectionRef}
      className="section"
      style={{
        position: 'relative',
        background: 'var(--bg-primary)',
      }}
    >
      {/* Chaos animation canvas */}
      <div style={{
        position: 'absolute',
        inset: 0,
        opacity: 0.6,
      }}>
        <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
      </div>

      {/* Vignette */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(ellipse at center, transparent 20%, var(--bg-primary) 75%)',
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
        <div className="label" style={{ color: 'var(--accent-danger)', marginBottom: 'var(--space-md)' }}>
          ◈ The Problem
        </div>

        <h2 style={{ marginBottom: 'var(--space-lg)' }}>
          Parking isn't broken.{' '}
          <span style={{
            color: 'var(--accent-danger)',
            textShadow: '0 0 30px rgba(255,51,102,0.4)',
          }}>
            It's unmanaged.
          </span>
        </h2>

        <p style={{ marginBottom: 'var(--space-xl)', fontSize: '1.1rem' }}>
          Every day, drivers waste an average of 17 minutes searching for parking.
          Multiply that by millions of vehicles — and you get a logistics crisis hiding in plain sight.
        </p>

        {/* Wasted time counter */}
        <div
          ref={counterRef}
          className="glass-panel"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-md)',
            padding: '16px 32px',
            borderColor: 'rgba(255,51,102,0.2)',
          }}
        >
          <div style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: '#FF3366',
            animation: 'blink 1s infinite',
            boxShadow: '0 0 10px rgba(255,51,102,0.8)',
          }} />
          <span className="mono" style={{ color: 'var(--accent-danger)', fontWeight: 600 }}>
            {wastedMinutes.toLocaleString()}
          </span>
          <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            minutes wasted since you opened this page
          </span>
        </div>
      </div>
    </section>
  )
}
