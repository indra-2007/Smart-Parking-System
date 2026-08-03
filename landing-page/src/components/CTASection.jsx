import { useRef, useEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export default function CTASection() {
  const sectionRef = useRef(null)
  const textRef = useRef(null)
  const btnRef = useRef(null)
  const canvasRef = useRef(null)

  // Background pulse animation
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animId
    let time = 0

    const resize = () => {
      canvas.width = canvas.parentElement.offsetWidth
      canvas.height = canvas.parentElement.offsetHeight
    }
    resize()
    window.addEventListener('resize', resize)

    const animate = () => {
      time += 0.005
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      // Concentric pulse rings from center
      const cx = canvas.width / 2
      const cy = canvas.height / 2

      for (let i = 0; i < 5; i++) {
        const radius = ((time * 80 + i * 80) % 400)
        const alpha = Math.max(0, 0.08 - radius / 5000)

        ctx.beginPath()
        ctx.arc(cx, cy, radius, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(0, 255, 136, ${alpha})`
        ctx.lineWidth = 1
        ctx.stroke()
      }

      animId = requestAnimationFrame(animate)
    }
    animate()

    return () => {
      cancelAnimationFrame(animId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  // Text reveal animation
  useEffect(() => {
    const ctx = gsap.context(() => {
      // Character-by-character reveal
      const chars = textRef.current?.querySelectorAll('.cta-char')
      if (!chars) return

      gsap.fromTo(chars,
        { opacity: 0, y: 20, filter: 'blur(4px)' },
        {
          opacity: 1, y: 0, filter: 'blur(0px)',
          stagger: 0.04,
          duration: 0.6,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 60%',
            toggleActions: 'play none none reverse',
          }
        }
      )

      gsap.fromTo(btnRef.current,
        { opacity: 0, y: 30, scale: 0.9 },
        {
          opacity: 1, y: 0, scale: 1,
          duration: 0.8,
          delay: 0.5,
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

  const ctaText = "Control what matters."

  return (
    <section
      id="cta"
      ref={sectionRef}
      className="section"
      style={{
        position: 'relative',
        minHeight: '80vh',
        background: 'var(--bg-primary)',
      }}
    >
      {/* Background pulse */}
      <div style={{ position: 'absolute', inset: 0 }}>
        <canvas ref={canvasRef} style={{ width: '100%', height: '100%' }} />
      </div>

      <div style={{
        position: 'relative',
        zIndex: 'var(--z-content)',
        textAlign: 'center',
        maxWidth: '800px',
      }}>
        <h1
          ref={textRef}
          style={{
            fontSize: 'clamp(2.5rem, 7vw, 5rem)',
            fontWeight: 900,
            marginBottom: 'var(--space-xl)',
            letterSpacing: '-0.03em',
          }}
        >
          {ctaText.split('').map((char, i) => (
            <span
              key={i}
              className="cta-char"
              style={{
                display: 'inline-block',
                color: char === ' ' ? 'transparent' : (i >= ctaText.indexOf('matters') && i < ctaText.indexOf('.'))
                  ? 'var(--accent-primary)'
                  : 'var(--text-primary)',
                textShadow: (i >= ctaText.indexOf('matters') && i < ctaText.indexOf('.'))
                  ? '0 0 30px rgba(0,255,136,0.4)'
                  : 'none',
                minWidth: char === ' ' ? '0.3em' : 'auto',
              }}
            >
              {char === ' ' ? '\u00A0' : char}
            </span>
          ))}
        </h1>

        <button
          ref={btnRef}
          data-hover
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.9rem',
            fontWeight: 600,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            padding: '18px 48px',
            borderRadius: 'var(--radius-full)',
            border: '1.5px solid var(--accent-primary)',
            background: 'rgba(0, 255, 136, 0.05)',
            color: 'var(--accent-primary)',
            position: 'relative',
            overflow: 'hidden',
            transition: 'all 0.4s cubic-bezier(0.25,0.46,0.45,0.94)',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'var(--accent-primary)'
            e.currentTarget.style.color = '#000'
            e.currentTarget.style.boxShadow = '0 0 40px rgba(0,255,136,0.4), 0 0 80px rgba(0,255,136,0.1)'
            e.currentTarget.style.transform = 'scale(1.05)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'rgba(0, 255, 136, 0.05)'
            e.currentTarget.style.color = 'var(--accent-primary)'
            e.currentTarget.style.boxShadow = 'none'
            e.currentTarget.style.transform = 'scale(1)'
          }}
        >
          Get Started →
        </button>

        <p className="mono" style={{
          fontSize: '0.7rem',
          color: 'var(--text-muted)',
          marginTop: 'var(--space-lg)',
        }}>
          No credit card required • Deploy in under 48 hours
        </p>
      </div>

      {/* Footer */}
      <div style={{
        position: 'absolute',
        bottom: '24px',
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'center',
        gap: 'var(--space-xl)',
        fontFamily: 'var(--font-mono)',
        fontSize: '0.65rem',
        color: 'var(--text-muted)',
      }}>
        <span>© 2026 ParkOS</span>
        <span>Privacy</span>
        <span>Terms</span>
        <span>Contact</span>
      </div>
    </section>
  )
}
