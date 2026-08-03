import { useState, useEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

export default function Navbar({ theme, onToggleTheme }) {
  const [scrollProgress, setScrollProgress] = useState(0)
  const [isScrolled, setIsScrolled] = useState(false)
  const navRef = useRef(null)

  useEffect(() => {
    const handleScroll = () => {
      const progress = window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)
      setScrollProgress(progress)
      setIsScrolled(window.scrollY > 50)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    if (!navRef.current) return
    gsap.fromTo(navRef.current,
      { y: -80, opacity: 0 },
      { y: 0, opacity: 1, duration: 1, ease: 'power3.out', delay: 0.5 }
    )
  }, [])

  const scrollTo = (id) => {
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: 'smooth' })
  }

  const navLinks = [
    { label: 'System', id: 'hero' },
    { label: 'Problem', id: 'problem' },
    { label: 'Solution', id: 'solution' },
    { label: 'Simulate', id: 'simulation' },
    { label: 'Data', id: 'dashboard' },
  ]

  return (
    <nav
      ref={navRef}
      style={{
        position: 'fixed',
        top: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 'var(--z-nav)',
        display: 'flex',
        alignItems: 'center',
        gap: '2rem',
        padding: '12px 28px',
        background: isScrolled ? 'var(--bg-glass)' : 'transparent',
        backdropFilter: isScrolled ? 'var(--glass-blur)' : 'none',
        WebkitBackdropFilter: isScrolled ? 'var(--glass-blur)' : 'none',
        border: isScrolled ? 'var(--glass-border)' : '1px solid transparent',
        borderRadius: 'var(--radius-full)',
        transition: 'all 0.5s cubic-bezier(0.25,0.46,0.45,0.94)',
        maxWidth: '90vw',
      }}
    >
      {/* Logo */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontFamily: 'var(--font-mono)',
          fontWeight: 700,
          fontSize: '1.1rem',
          color: 'var(--accent-primary)',
          letterSpacing: '0.05em',
          position: 'relative',
          whiteSpace: 'nowrap',
        }}
      >
        <div style={{
          width: '24px',
          height: '24px',
          borderRadius: '6px',
          background: 'var(--gradient-accent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '12px',
          color: '#000',
          fontWeight: 800,
        }}>
          P
        </div>
        PARK<span style={{ color: 'var(--text-primary)' }}>OS</span>
        <span style={{
          fontSize: '0.5rem',
          color: 'var(--text-muted)',
          verticalAlign: 'super',
          marginLeft: '-4px',
        }}>v2.0</span>
      </div>

      {/* Nav Links */}
      <div style={{
        display: 'flex',
        gap: '0.25rem',
        alignItems: 'center',
      }}>
        {navLinks.map(link => (
          <button
            key={link.id}
            onClick={() => scrollTo(link.id)}
            className="nav-link"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.72rem',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              padding: '6px 12px',
              borderRadius: 'var(--radius-full)',
              transition: 'all 0.3s ease',
              position: 'relative',
              whiteSpace: 'nowrap',
            }}
            onMouseEnter={e => {
              e.target.style.color = 'var(--accent-primary)'
              e.target.style.background = 'rgba(0,255,136,0.08)'
            }}
            onMouseLeave={e => {
              e.target.style.color = 'var(--text-secondary)'
              e.target.style.background = 'none'
            }}
          >
            {link.label}
          </button>
        ))}
      </div>

      {/* Theme Toggle */}
      <button
        onClick={onToggleTheme}
        data-hover
        style={{
          background: 'none',
          border: '1px solid var(--border-accent)',
          borderRadius: 'var(--radius-full)',
          width: '36px',
          height: '36px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--accent-primary)',
          fontSize: '1rem',
          transition: 'all 0.4s ease',
          flexShrink: 0,
        }}
        onMouseEnter={e => {
          e.currentTarget.style.background = 'rgba(0,255,136,0.1)'
          e.currentTarget.style.transform = 'rotate(180deg)'
        }}
        onMouseLeave={e => {
          e.currentTarget.style.background = 'none'
          e.currentTarget.style.transform = 'rotate(0deg)'
        }}
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      >
        {theme === 'dark' ? '☀' : '☾'}
      </button>

      {/* Scroll progress bar */}
      <div style={{
        position: 'absolute',
        bottom: '-2px',
        left: '28px',
        right: '28px',
        height: '2px',
        background: 'var(--border-subtle)',
        borderRadius: 'var(--radius-full)',
        overflow: 'hidden',
      }}>
        <div style={{
          height: '100%',
          width: `${scrollProgress * 100}%`,
          background: 'var(--gradient-accent)',
          borderRadius: 'var(--radius-full)',
          transition: 'width 0.1s linear',
          boxShadow: '0 0 8px rgba(0,255,136,0.5)',
        }} />
      </div>
    </nav>
  )
}
