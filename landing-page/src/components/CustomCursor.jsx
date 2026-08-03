import { useState, useEffect, useCallback } from 'react'

export default function CustomCursor() {
  const [pos, setPos] = useState({ x: -100, y: -100 })
  const [targetPos, setTargetPos] = useState({ x: -100, y: -100 })
  const [isHovering, setIsHovering] = useState(false)
  const [isClicking, setIsClicking] = useState(false)
  const [isVisible, setIsVisible] = useState(false)

  const handleMouseMove = useCallback((e) => {
    setTargetPos({ x: e.clientX, y: e.clientY })
    if (!isVisible) setIsVisible(true)
  }, [isVisible])

  useEffect(() => {
    // Check if device has fine pointer (desktop)
    if (window.matchMedia('(pointer: coarse)').matches) return

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mousedown', () => setIsClicking(true))
    window.addEventListener('mouseup', () => setIsClicking(false))
    window.addEventListener('mouseleave', () => setIsVisible(false))
    window.addEventListener('mouseenter', () => setIsVisible(true))

    // Detect hoverable elements
    const handleHoverDetect = () => {
      const hoverables = document.querySelectorAll('a, button, [data-hover], .glass-panel, .use-case-card, .sim-slot, .nav-link')
      hoverables.forEach(el => {
        el.addEventListener('mouseenter', () => setIsHovering(true))
        el.addEventListener('mouseleave', () => setIsHovering(false))
      })
    }

    // Run after a delay to catch dynamically rendered elements
    const timer = setTimeout(handleHoverDetect, 1000)
    const observer = new MutationObserver(handleHoverDetect)
    observer.observe(document.body, { childList: true, subtree: true })

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      clearTimeout(timer)
      observer.disconnect()
    }
  }, [handleMouseMove])

  // Smooth lerp animation
  useEffect(() => {
    let animFrame
    const lerp = (start, end, factor) => start + (end - start) * factor

    const animate = () => {
      setPos(prev => ({
        x: lerp(prev.x, targetPos.x, 0.15),
        y: lerp(prev.y, targetPos.y, 0.15)
      }))
      animFrame = requestAnimationFrame(animate)
    }

    animFrame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(animFrame)
  }, [targetPos])

  if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) {
    return null
  }

  return (
    <>
      {/* Inner dot */}
      <div
        className="cursor-dot"
        style={{
          position: 'fixed',
          left: targetPos.x,
          top: targetPos.y,
          width: isHovering ? '8px' : '6px',
          height: isHovering ? '8px' : '6px',
          borderRadius: '50%',
          background: isHovering ? 'var(--accent-secondary)' : 'var(--accent-primary)',
          boxShadow: isHovering
            ? '0 0 15px rgba(0,212,255,0.8), 0 0 40px rgba(0,212,255,0.3)'
            : '0 0 10px rgba(0,255,136,0.6), 0 0 30px rgba(0,255,136,0.2)',
          transform: `translate(-50%, -50%) scale(${isClicking ? 0.5 : 1})`,
          transition: 'width 0.3s, height 0.3s, background 0.3s, box-shadow 0.3s, transform 0.1s',
          pointerEvents: 'none',
          zIndex: 'var(--z-cursor)',
          opacity: isVisible ? 1 : 0,
          mixBlendMode: 'screen',
        }}
      />
      {/* Outer ring */}
      <div
        className="cursor-ring"
        style={{
          position: 'fixed',
          left: pos.x,
          top: pos.y,
          width: isHovering ? '48px' : '32px',
          height: isHovering ? '48px' : '32px',
          borderRadius: '50%',
          border: `1.5px solid ${isHovering ? 'var(--accent-secondary)' : 'var(--accent-primary)'}`,
          transform: `translate(-50%, -50%) scale(${isClicking ? 0.8 : 1})`,
          transition: 'width 0.4s cubic-bezier(0.25,0.46,0.45,0.94), height 0.4s cubic-bezier(0.25,0.46,0.45,0.94), border-color 0.3s, transform 0.15s',
          pointerEvents: 'none',
          zIndex: 'var(--z-cursor)',
          opacity: isVisible ? 0.5 : 0,
        }}
      />
    </>
  )
}
