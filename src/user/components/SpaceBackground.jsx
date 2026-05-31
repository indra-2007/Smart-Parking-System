import { useEffect, useState } from 'react'

function isDark() {
  return document.documentElement.classList.contains('dark')
}

export default function SpaceBackground({ starX = 20, starY = 50 }) {
  const [dark, setDark] = useState(isDark)

  // Watch for .dark class toggle
  useEffect(() => {
    const el = document.documentElement
    const obs = new MutationObserver(() => setDark(isDark()))
    obs.observe(el, { attributes: true, attributeFilter: ['class'] })
    return () => obs.disconnect()
  }, [])

  const cx = (starX / 100) * 1440
  const cy = (starY / 100) * 900

  const rings = [
    { rx: 700, ry: 430, rot: -6, sw: 0.8 },
    { rx: 540, ry: 330, rot: -4, sw: 0.7 },
    { rx: 390, ry: 240, rot: -2, sw: 0.65 },
    { rx: 265, ry: 160, rot:  1, sw: 0.6 },
    { rx: 165, ry: 100, rot:  3, sw: 0.55 },
    { rx:  85, ry:  52, rot:  5, sw: 0.5 },
    { rx:  38, ry:  24, rot:  6, sw: 0.45 },
  ]

  const dots = [
    { angle: -62, ring: 700, ry: 430, r: 2.8 },
    { angle:  88, ring: 540, ry: 330, r: 2.2 },
    { angle: -88, ring: 390, ry: 240, r: 2.0 },
    { angle:  45, ring: 265, ry: 160, r: 1.6 },
  ]

  /* ── DARK theme values ── */
  const darkTheme = {
    base: '#050c1a',
    baseGrad: 'radial-gradient(ellipse 90% 70% at 55% 50%, #091d3e 0%, #060e1c 50%, #030609 100%)',
    orbL: 'radial-gradient(circle, #1a4aaa 0%, transparent 70%)',
    orbR: 'radial-gradient(circle, #0e3a7a, transparent 70%)',
    beam: (x, y) => ({
      background: `linear-gradient(to right, transparent 0%, rgba(80,140,255,0.04) 30%, rgba(160,200,255,0.18) 85%, rgba(210,230,255,0.45) 100%)`,
      top: `calc(${y}% - 7px)`, left: 0, width: `${x}%`, height: '14px',
    }),
    beamThin: (x, y) => ({
      background: `linear-gradient(to right, transparent 0%, rgba(160,200,255,0.08) 40%, rgba(210,230,255,0.7) 100%)`,
      top: `calc(${y}% - 1px)`, left: 0, width: `${x}%`, height: '2px',
    }),
    ringStroke: 'rgba(120,180,255,0.65)',
    dotFill: 'rgba(190,220,255,0.85)',
    svgOpacity: 0.4,
    outerGlow: 'radial-gradient(circle, rgba(80,160,255,0.14) 0%, transparent 70%)',
    midGlow: 'radial-gradient(circle, rgba(210,230,255,0.75) 0%, rgba(80,150,255,0.25) 55%, transparent 75%)',
    coreColor: '#ffffff',
    coreShadow: '0 0 18px 7px rgba(180,220,255,0.95), 0 0 60px 22px rgba(80,150,255,0.55)',
  }

  /* ── LIGHT theme values ── */
  const lightTheme = {
    base: '#c8e0fa',
    baseGrad: 'radial-gradient(ellipse 90% 70% at 55% 50%, #b5d5f8 0%, #cde5ff 45%, #dceeff 100%)',
    orbL: 'radial-gradient(circle, rgba(96,165,250,0.35) 0%, transparent 70%)',
    orbR: 'radial-gradient(circle, rgba(59,130,246,0.2), transparent 70%)',
    beam: (x, y) => ({
      background: `linear-gradient(to right, transparent 0%, rgba(59,130,246,0.06) 30%, rgba(37,99,235,0.2) 85%, rgba(29,78,216,0.45) 100%)`,
      top: `calc(${y}% - 7px)`, left: 0, width: `${x}%`, height: '14px',
    }),
    beamThin: (x, y) => ({
      background: `linear-gradient(to right, transparent 0%, rgba(37,99,235,0.12) 40%, rgba(29,78,216,0.7) 100%)`,
      top: `calc(${y}% - 1px)`, left: 0, width: `${x}%`, height: '2px',
    }),
    ringStroke: 'rgba(37,99,235,0.4)',
    dotFill: 'rgba(29,78,216,0.7)',
    svgOpacity: 0.5,
    outerGlow: 'radial-gradient(circle, rgba(37,99,235,0.18) 0%, transparent 70%)',
    midGlow: 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(96,165,250,0.5) 50%, transparent 75%)',
    coreColor: '#1d4ed8',
    coreShadow: '0 0 18px 7px rgba(96,165,250,0.9), 0 0 60px 22px rgba(37,99,235,0.4)',
  }

  const t = dark ? darkTheme : lightTheme

  return (
    <div className="fixed inset-0 z-0 overflow-hidden" style={{ background: t.base, transition: 'background 0.4s ease' }}>
      {/* Base radial gradient */}
      <div className="absolute inset-0" style={{ background: t.baseGrad, transition: 'background 0.4s ease' }} />

      {/* Bottom-left atmospheric orb */}
      <div className="absolute -bottom-32 -left-32 h-[500px] w-[500px] rounded-full opacity-25"
        style={{ background: t.orbL, filter: 'blur(60px)', transition: 'background 0.4s ease' }} />

      {/* Right-edge glow */}
      <div className="absolute -right-20 top-1/4 h-[400px] w-[300px] rounded-full opacity-15"
        style={{ background: t.orbR, filter: 'blur(80px)', transition: 'background 0.4s ease' }} />

      {/* Comet beam — wide */}
      <div className="absolute" style={{ ...t.beam(starX, starY), filter: 'blur(5px)', borderRadius: '0 9999px 9999px 0', transition: 'all 0.4s ease-out' }} />
      {/* Comet beam — thin sharp */}
      <div className="absolute" style={{ ...t.beamThin(starX, starY), transition: 'all 0.4s ease-out' }} />

      {/* SVG orbital rings + dots */}
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice" style={{ opacity: t.svgOpacity }}>
        {rings.map((ring, i) => (
          <ellipse key={i} cx={cx} cy={cy} rx={ring.rx} ry={ring.ry}
            fill="none" stroke={t.ringStroke} strokeWidth={ring.sw}
            transform={`rotate(${ring.rot}, ${cx}, ${cy})`}
            style={{ transition: 'all 0.4s ease-out' }} />
        ))}
        {dots.map((d, i) => {
          const rad = (d.angle * Math.PI) / 180
          const dx = cx + Math.cos(rad) * d.ring
          const dy = cy + Math.sin(rad) * d.ry
          return <circle key={i} cx={dx} cy={dy} r={d.r} fill={t.dotFill}
            style={{ transition: 'all 0.4s ease-out' }} />
        })}
      </svg>

      {/* THE STAR */}
      <div className="absolute pointer-events-none" style={{
        left: `${starX}%`, top: `${starY}%`,
        transform: 'translate(-50%, -50%)',
        transition: 'left 0.4s ease-out, top 0.4s ease-out',
      }}>
        <div className="absolute rounded-full" style={{
          width: 320, height: 320, top: '50%', left: '50%',
          transform: 'translate(-50%,-50%)',
          background: t.outerGlow, filter: 'blur(28px)',
          transition: 'background 0.4s ease',
        }} />
        <div className="absolute rounded-full" style={{
          width: 80, height: 80, top: '50%', left: '50%',
          transform: 'translate(-50%,-50%)',
          background: t.midGlow, filter: 'blur(6px)',
          transition: 'background 0.4s ease',
        }} />
        <div className="absolute rounded-full" style={{
          width: 9, height: 9, top: '50%', left: '50%',
          transform: 'translate(-50%,-50%)',
          background: t.coreColor,
          boxShadow: t.coreShadow,
          transition: 'background 0.4s ease, box-shadow 0.4s ease',
        }} />
      </div>

      {/* Noise grain */}
      <div className="absolute inset-0" style={{
        opacity: dark ? 0.025 : 0.012,
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
        backgroundRepeat: 'repeat', backgroundSize: '128px',
      }} />
    </div>
  )
}
