import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { formatDistanceToNow } from 'date-fns'
import { useAuth } from '../context/AuthContext'
import { db, COLLECTIONS } from '../firebase'
import Navbar from '../components/Navbar'
import { toDateSafe } from '../lib/utils'
import {
  plateFromParkingLog,
  processLogVerificationClient,
  reservationHoldExpiresAtMs
} from '../lib/clientParkingSync'

function fmtTs(x) {
  const d = toDateSafe(x)
  return d ? d.toLocaleString() : '—'
}

function normPlate(p) {
  return String(p || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

function formatHoldCountdown(msLeft) {
  if (msLeft == null || msLeft <= 0) return '00:00'
  const s = Math.floor(msLeft / 1000)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

export default function ParkingControl() {
  const { isAuthed, user, loading } = useAuth()
  const [slots, setSlots] = useState(/** @type {any[]} */ ([]))
  const [reservations, setReservations] = useState(/** @type {any[]} */ ([]))
  const [recentLogs, setRecentLogs] = useState(/** @type {any[]} */ ([]))
  const [tick, setTick] = useState(() => Date.now())

  useEffect(() => {
    return onSnapshot(collection(db, COLLECTIONS.parkingSlots), (s) => {
      setSlots(s.docs.map((d) => ({ id: d.id, ...d.data() })))
    })
  }, [])

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.parkingReservations),
      orderBy('created_at', 'desc'),
      limit(120)
    )
    return onSnapshot(q, (s) => setReservations(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
  }, [])

  useEffect(() => {
    const q = query(collection(db, COLLECTIONS.parkingLogs), orderBy('processed_at', 'desc'), limit(200))
    return onSnapshot(
      q,
      (s) => setRecentLogs(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => console.error('parking_logs stream', e)
    )
  }, [])

  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  /** When admin has this page open, drive plate verification from `parking_logs` only (no Cloud Functions). */
  const logVerifySig = useMemo(
    () =>
      recentLogs
        .slice(0, 50)
        .filter((L) => plateFromParkingLog(L) && String(L.status || '') === 'detected')
        .map((L) => `${L.id}:${plateFromParkingLog(L)}`)
        .join(','),
    [recentLogs]
  )

  useEffect(() => {
    if (!logVerifySig) return undefined
    const handle = window.setTimeout(() => {
      recentLogs
        .slice(0, 50)
        .filter((L) => plateFromParkingLog(L) && String(L.status || '') === 'detected')
        .forEach((L) => {
          void processLogVerificationClient(L.id, L).catch(() => {})
        })
    }, 450)
    return () => window.clearTimeout(handle)
  }, [logVerifySig])

  const activeResBySlot = useMemo(() => {
    const m = new Map()
    for (const r of reservations) {
      const code = String(r.slot_id || '').toUpperCase()
      if (!code) continue
      const st = String(r.status || '')
      if (!['booked', 'reserved', 'arrived'].includes(st)) continue
      const prev = m.get(code)
      const ta = r.created_at?.toMillis?.() || 0
      if (!prev || ta > (prev.created_at?.toMillis?.() || 0)) m.set(code, r)
    }
    return m
  }, [reservations])

  /** Newest `parking_logs` row per bay code (`slot_id` or `device_id`). */
  const latestLogByBay = useMemo(() => {
    const m = new Map()
    for (const L of recentLogs) {
      const p = plateFromParkingLog(L)
      if (!p) continue
      const t = L.processed_at?.toMillis?.() || L.upload_time?.toMillis?.() || 0
      for (const key of [String(L.slot_id || '').toUpperCase(), String(L.device_id || '').toUpperCase()]) {
        if (!key) continue
        const prev = m.get(key)
        const pt = prev?.processed_at?.toMillis?.() || prev?.upload_time?.toMillis?.() || 0
        if (!prev || t >= pt) m.set(key, L)
      }
    }
    return m
  }, [recentLogs])

  if (loading) return <div className="p-6 text-slate-500">…</div>
  if (!isAuthed) return <Navigate to="/login" replace />

  return (
    <div className="min-h-screen w-full max-w-full">
      <Navbar />
      <div className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-4">
        <p className="text-center text-[10px] text-slate-500">{user?.email}</p>
        <h1 className="font-['Outfit',sans-serif] text-xl font-black text-slate-900 dark:text-amber-200">Bay control &amp; verification</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Live view of bookings, verification (matches <span className="font-mono">parking_logs</span> vs booked plate),
          latest OCR plate per bay, ESP LED / capture, and timers.
        </p>

        <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white dark:border-slate-700/80 dark:bg-slate-900/40">
          <table className="w-full min-w-[1000px] border-collapse text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500 dark:border-slate-600/80 dark:bg-slate-900/80">
              <tr>
                <th className="px-3 py-2">Slot</th>
                <th className="px-3 py-2">Bay state</th>
                <th className="px-3 py-2">Hold ends / ETA</th>
                <th className="px-3 py-2">Booked plate</th>
                <th className="px-3 py-2">Latest log plate</th>
                <th className="px-3 py-2">Verification</th>
                <th className="px-3 py-2">ESP LED</th>
                <th className="px-3 py-2">Capture</th>
                <th className="px-3 py-2">Sensor / last log</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/60">
              {slots
                .filter((s) => s.active !== false)
                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.code).localeCompare(String(b.code)))
                .map((s) => {
                  const code = String(s.code || s.id || '').toUpperCase()
                  const r = activeResBySlot.get(code)
                  const b = s.booking || {}
                  const hw = s.hardware || {}
                  const led = s.esp_led_mode || hw.led_mode || '—'
                  const cap =
                    s.esp_capture_enabled === false
                      ? 'paused'
                      : s.esp_capture_enabled === true || hw.capture_enabled !== false
                        ? 'on'
                        : '—'
                  const ver = r?.verification_outcome || hw.verification_state || '—'
                  const logRow = latestLogByBay.get(code)
                  const logPlate = logRow ? plateFromParkingLog(logRow) : ''
                  const bookedPlate = r?.vehicle_plate ? normPlate(r.vehicle_plate) : ''
                  const liveMatch =
                    logPlate && bookedPlate ? (logPlate === bookedPlate ? 'match' : 'diff') : '—'
                  const resHoldMs = r ? reservationHoldExpiresAtMs(r) : 0
                  const slotHoldMs = b.reserved_until?.toMillis?.() || 0
                  const untilMs =
                    b.status === 'reserved' && (resHoldMs > 0 || slotHoldMs > 0)
                      ? Math.max(resHoldMs || 0, slotHoldMs || 0)
                      : resHoldMs || slotHoldMs || 0
                  const left = untilMs > 0 ? Math.max(0, untilMs - tick) : null
                  const untilDate = untilMs > 0 ? new Date(untilMs) : null
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-3 py-2 font-mono font-bold text-sky-700 dark:text-sky-200">{code}</td>
                      <td className="px-3 py-2">{String(b.status || 'available').toUpperCase()}</td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                        {untilDate && left != null ? (
                          <div className="space-y-0.5">
                            <div className="font-mono text-sm font-black text-amber-200 tabular-nums">
                              {left > 0 ? formatHoldCountdown(left) : 'EXPIRED'}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {formatDistanceToNow(untilDate, { addSuffix: true })} · {fmtTs(untilDate)}
                            </div>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-amber-800 dark:text-amber-100/90">{r?.vehicle_plate || '—'}</td>
                      <td className="px-3 py-2">
                        <div className="font-mono text-sky-200/90">{logPlate || '—'}</div>
                        {logRow?.id && <div className="text-[9px] text-slate-500">log {logRow.id}</div>}
                        {liveMatch === 'match' && (
                          <div className="text-[10px] text-emerald-400">live = booked</div>
                        )}
                        {liveMatch === 'diff' && bookedPlate && (
                          <div className="text-[10px] text-amber-500/90">live ≠ booked</div>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={
                            ver === 'ok'
                              ? 'text-emerald-300'
                              : ver === 'mismatch'
                                ? 'text-rose-400'
                                : 'text-slate-400'
                          }
                        >
                          {String(ver).toUpperCase()}
                        </span>
                        {r?.verification_seen_plate && (
                          <div className="text-[10px] text-slate-500">seen: {r.verification_seen_plate}</div>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono">{String(led)}</td>
                      <td className="px-3 py-2 font-mono">{cap}</td>
                      <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                        <div className="font-mono text-[10px]">{s.device_id || '—'}</div>
                        {hw.last_log_id && <div className="text-[10px]">log: {hw.last_log_id}</div>}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
