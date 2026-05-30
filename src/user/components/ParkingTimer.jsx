import { useEffect, useMemo, useState } from 'react'
import { feeForMinutes, minsBetween, inr } from '../lib/time'

function toDate(entryTime) {
  if (!entryTime) return null
  if (typeof entryTime.toDate === 'function') return entryTime.toDate()
  if (entryTime.seconds != null) return new Date(entryTime.seconds * 1000)
  const d = new Date(entryTime)
  return Number.isNaN(d.getTime()) ? null : d
}

function entryTimeKey(entryTime) {
  const d = toDate(entryTime)
  return d ? d.getTime() : 0
}

export default function ParkingTimer({ entryTime }) {
  const startKey = useMemo(() => entryTimeKey(entryTime), [entryTime])
  const [now, setNow] = useState(() => Date.now())

  /** New check-in / session: restart wall clock so duration is not carried from a previous mount. */
  useEffect(() => {
    setNow(Date.now())
  }, [startKey])

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const start = toDate(entryTime)
  if (!start) {
    return (
      <div className="relative rounded-2xl border border-slate-600/50 bg-slate-900/40 p-4 text-center">
        <p className="text-sm text-slate-400">Waiting for check-in time from the server…</p>
      </div>
    )
  }
  const totalSec = Math.max(0, Math.floor((now - start.getTime()) / 1000))
  const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0')
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0')
  const ss = String(totalSec % 60).padStart(2, '0')
  const mins = minsBetween(start, now)
  const fee = feeForMinutes(mins)
  return (
    <div className="relative rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-center">
      <div className="absolute inset-0 animate-pulse rounded-2xl ring-2 ring-emerald-400/30" />
      <p className="text-[11px] uppercase tracking-widest text-emerald-200">Live parking timer</p>
      <p className="font-mono text-4xl font-black text-white">{hh}:{mm}:{ss}</p>
      <p className="text-lg font-extrabold text-emerald-200">Current fee: {inr(fee)}</p>
    </div>
  )
}
