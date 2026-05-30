import { useEffect, useState } from 'react'

export default function AnimatedCounter({ value = 0, prefix = '', suffix = '' }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const start = performance.now()
    const from = v
    const to = Number(value) || 0
    let af = 0
    const run = (now) => {
      const t = Math.min(1, (now - start) / 500)
      setV(Math.round(from + (to - from) * t))
      if (t < 1) af = requestAnimationFrame(run)
    }
    af = requestAnimationFrame(run)
    return () => cancelAnimationFrame(af)
  }, [value])
  return <span>{prefix}{v.toLocaleString()}{suffix}</span>
}
