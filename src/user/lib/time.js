import { format, formatDistanceToNow, isSameDay } from 'date-fns'
import { toDateSafe } from '../../lib/utils'

export const IST = 'Asia/Kolkata'
export const RATE_PER_HOUR = 30

export function inr(n) {
  return `₹${Math.max(0, Number(n) || 0).toFixed(0)}`
}

export function feeForMinutes(mins) {
  return (Math.max(0, Number(mins) || 0) / 60) * RATE_PER_HOUR
}

export function smartGreeting(name, parked) {
  const h = new Date().getHours()
  const who = name || 'there'
  let g = `Good morning, ${who} ☀️`
  if (h >= 12 && h < 17) g = `Good afternoon, ${who} 👋`
  else if (h >= 17 && h < 21) g = `Good evening, ${who} 🌆`
  else if (h >= 21 || h < 6) g = `Working late, ${who}? 🌙`
  if (parked) g += ' · Your car is safe 🚗'
  return g
}

export function istDateTime(v, fmt = 'dd MMM yyyy, hh:mm a') {
  const d = toDateSafe(v)
  return d ? format(d, fmt) : '—'
}

export function ago(v) {
  const d = toDateSafe(v)
  return d ? formatDistanceToNow(d, { addSuffix: true }) : '—'
}

export function isToday(v) {
  const d = toDateSafe(v)
  return d ? isSameDay(d, new Date()) : false
}

export function minsBetween(a, b = new Date()) {
  const x = toDateSafe(a)
  const y = toDateSafe(b)
  if (!x || !y) return 0
  return Math.max(0, Math.round((y.getTime() - x.getTime()) / 60000))
}

export function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2)
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)))
}
