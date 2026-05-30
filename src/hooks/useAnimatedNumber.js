import { useEffect, useState, useRef } from 'react'

/**
 * Ease-out count-up to target when it changes
 */
export function useAnimatedNumber(target, duration = 800) {
  const [display, setDisplay] = useState(target)
  const rFrom = useRef(target)

  useEffect(() => {
    const from = rFrom.current
    let raf
    const start = performance.now()
    const to = target
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration)
      const e = 1 - (1 - t) ** 3
      const v = from + (to - from) * e
      rFrom.current = v
      setDisplay(v)
      if (t < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])

  return Math.round(display)
}
