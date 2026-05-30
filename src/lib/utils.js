import { formatDistanceToNow, format, startOfDay, isSameDay, subDays } from 'date-fns'

export { format, startOfDay, isSameDay, subDays }

/**
 * @param {import('firebase/firestore').Timestamp | Date | string | null | undefined} value
 * @returns {Date | null}
 */
export function toDateSafe(value) {
  if (!value) return null
  if (typeof value?.toDate === 'function') return value.toDate()
  if (value instanceof Date) return value
  // Firestore Timestamp-shaped plain objects (e.g. from some caches / exports)
  if (typeof value === 'object' && typeof value.seconds === 'number') {
    const nanos = typeof value.nanoseconds === 'number' ? value.nanoseconds : value._nanoseconds ?? 0
    const d = new Date(value.seconds * 1000 + nanos / 1e6)
    return Number.isNaN(d.getTime()) ? null : d
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
  }
  return null
}

export function humanAgo(value) {
  const d = toDateSafe(value)
  if (!d) return '—'
  return formatDistanceToNow(d, { addSuffix: true })
}

const STATUS_MAP = {
  detected: { label: 'detected', chip: 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-500/30' },
  pending: { label: 'pending', chip: 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/30' },
  undetected: { label: 'undetected', chip: 'bg-slate-500/20 text-slate-200 ring-1 ring-slate-500/30' },
  error: { label: 'error', chip: 'bg-rose-500/15 text-rose-200 ring-1 ring-rose-500/30' }
}

export function statusChipClass(status) {
  return STATUS_MAP[status]?.chip ?? 'bg-slate-600/30 text-slate-100 ring-1 ring-slate-500/30'
}

export function playAlertBeep() {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return
  const ctx = new Ctx()
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = 'sine'
  o.frequency.value = 880
  g.gain.setValueAtTime(0.0001, ctx.currentTime)
  g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + 0.02)
  o.connect(g)
  g.connect(ctx.destination)
  o.start()
  o.stop(ctx.currentTime + 0.25)
  setTimeout(() => {
    o.disconnect()
    g.disconnect()
    ctx.close().catch(() => {})
  }, 400)
}

/**
 * Linear number interpolation for counter animation
 */
export function lerpTo(from, to, t) {
  if (t >= 1) return to
  return Math.round(from + (to - from) * t)
}
