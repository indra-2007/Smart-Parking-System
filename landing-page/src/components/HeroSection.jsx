import { useRef, useEffect } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import ParkingGrid3D from './ParkingGrid3D'

export default function HeroSection() {
  const sectionRef = useRef(null)
  const titleRef = useRef(null)
  const subtitleRef = useRef(null)
  const labelRef = useRef(null)
  const statsRef = useRef(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      // Staggered text reveal
      gsap.fromTo(labelRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 1, delay: 0.8, ease: 'power3.out' }
      )

      // Animate each word
      const words = titleRef.current.querySelectorAll('.word')
      gsap.fromTo(words,
        { opacity: 0, y: 60, rotateX: -20 },
        {
          opacity: 1, y: 0, rotateX: 0,
          duration: 1.2,
          stagger: 0.12,
          delay: 1,
          ease: 'power4.out'
        }
      )

      gsap.fromTo(subtitleRef.current,
        { opacity: 0, y: 20 },
        { opacity: 0.7, y: 0, duration: 1, delay: 2, ease: 'power3.out' }
      )

      gsap.fromTo(statsRef.current,
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 1, delay: 2.3, ease: 'power3.out' }
      )

      // Parallax on scroll
      gsap.to(titleRef.current, {
        y: -100,
        opacity: 0,
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        }
      })
    }, sectionRef)

    return () => ctx.revert()
  }, [])

  const titleText = "The future of parking is not space. It's intelligence."
  const words = titleText.split(' ')

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="section grid-bg"
      style={{
        position: 'relative',
        minHeight: '100vh',
        overflow: 'hidden',
        background: 'var(--gradient-hero)',
      }}
    >
      {/* 3D Background */}
      <div style={{
        position: 'absolute',
        inset: 0,
        opacity: 0.85,
      }}>
        <ParkingGrid3D />
      </div>

      {/* Gradient overlay for readability */}
      <div style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(ellipse at center, transparent 30%, var(--bg-primary) 80%)',
        pointerEvents: 'none',
      }} />

      {/* Content */}
      <div style={{
        position: 'relative',
        zIndex: 'var(--z-content)',
        textAlign: 'center',
        maxWidth: '900px',
        padding: '0 var(--space-lg)',
      }}>
        <div
          ref={labelRef}
          className="label"
          style={{ marginBottom: 'var(--space-md)', opacity: 0 }}
        >
          ◈ Intelligent Parking Infrastructure
        </div>

        <h1
          ref={titleRef}
          style={{
            marginBottom: 'var(--space-lg)',
            perspective: '1000px',
          }}
        >
          {words.map((word, i) => (
            <span
              key={i}
              className="word"
              style={{
                display: 'inline-block',
                marginRight: '0.3em',
                color: ['intelligence.'].includes(word.toLowerCase())
                  ? 'var(--accent-primary)'
                  : 'var(--text-primary)',
                textShadow: ['intelligence.'].includes(word.toLowerCase())
                  ? '0 0 30px rgba(0,255,136,0.3)'
                  : 'none',
              }}
            >
              {word}
            </span>
          ))}
        </h1>

        <p
          ref={subtitleRef}
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.85rem',
            color: 'var(--text-muted)',
            opacity: 0,
          }}
        >
          ParkOS v2.0 — Real-time parking management powered by AI
        </p>

        {/* Live stats strip */}
        <div
          ref={statsRef}
          style={{
            display: 'flex',
            justifyContent: 'center',
            gap: 'var(--space-xl)',
            marginTop: 'var(--space-xl)',
            opacity: 0,
          }}
        >
          {[
            { value: '48', unit: 'Slots', label: 'MONITORED' },
            { value: '67%', unit: '', label: 'OCCUPIED' },
            { value: '99.7%', unit: '', label: 'UPTIME' },
          ].map((stat, i) => (
            <div key={i} style={{ textAlign: 'center' }}>
              <div style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '1.8rem',
                fontWeight: 700,
                color: 'var(--accent-primary)',
                textShadow: '0 0 20px rgba(0,255,136,0.3)',
                lineHeight: 1,
              }}>
                {stat.value}<span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{stat.unit}</span>
              </div>
              <div style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.6rem',
                letterSpacing: '0.15em',
                color: 'var(--text-muted)',
                marginTop: '4px',
              }}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Scroll indicator */}
      <div style={{
        position: 'absolute',
        bottom: '40px',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '8px',
        animation: 'float 2s ease-in-out infinite',
      }}>
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontSize: '0.6rem',
          letterSpacing: '0.2em',
          color: 'var(--text-muted)',
          textTransform: 'uppercase',
        }}>
          Scroll to explore
        </span>
        <div style={{
          width: '1px',
          height: '30px',
          background: 'linear-gradient(to bottom, var(--accent-primary), transparent)',
        }} />
      </div>
    </section>
  )
}
