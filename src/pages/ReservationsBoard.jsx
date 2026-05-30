import { useCallback, useEffect, useMemo, useState } from 'react'
import { collection, limit, onSnapshot, orderBy, query } from 'firebase/firestore'
import { db, COLLECTIONS } from '../firebase'
import Navbar from '../components/Navbar'
import { format } from 'date-fns'
import { toDateSafe } from '../lib/utils'
import {
  fetchAndVerifyLatestLogForSlot,
  reservationHoldExpiresAtMs,
  RESERVATION_HOLD_MINUTES
} from '../lib/clientParkingSync'
import {
  adminEndParkedSessionsForSlot,
  adminForceExpireReservation,
  adminHardResetSlot,
  adminSetSlotCaptureEnabled,
  adminSetSlotEspLedMode
} from '../lib/adminParkingOps'
import { cancelReservation } from '../user/lib/data'

function formatCountdown(msLeft) {
  if (msLeft <= 0) return '00:00'
  const s = Math.floor(msLeft / 1000)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

function statusStyle(st) {
  const s = String(st || '').toLowerCase()
  if (s === 'reserved') return 'bg-amber-500/15 text-amber-800 ring-amber-500/30 dark:text-amber-200'
  if (s === 'booked') return 'bg-sky-500/15 text-sky-800 ring-sky-500/30 dark:text-sky-200'
  if (s === 'arrived') return 'bg-emerald-500/15 text-emerald-800 ring-emerald-500/30 dark:text-emerald-200'
  if (s === 'expired' || s === 'rejected') return 'bg-slate-500/20 text-slate-700 ring-slate-500/30 dark:text-slate-300'
  if (s === 'cancelled') return 'bg-rose-500/15 text-rose-800 ring-rose-500/30 dark:text-rose-200'
  return 'bg-slate-500/15 text-slate-700 ring-slate-500/25 dark:text-slate-300'
}

function normCode(x) {
  return String(x || '')
    .trim()
    .toUpperCase()
}

export default function ReservationsBoard() {
  const [rows, setRows] = useState(/** @type {any[]} */ ([]))
  const [slots, setSlots] = useState(/** @type {any[]} */ ([]))
  const [sessions, setSessions] = useState(/** @type {any[]} */ ([]))
  const [tick, setTick] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')

  const run = useCallback(async (label, fn) => {
    setBusy(true)
    setErr('')
    setMsg('')
    try {
      await fn()
      setMsg(label)
      window.setTimeout(() => setMsg(''), 4000)
    } catch (e) {
      setErr(e?.message || String(e))
    } finally {
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    const t = setInterval(() => setTick(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.parkingReservations),
      orderBy('created_at', 'desc'),
      limit(200)
    )
    return onSnapshot(
      q,
      (snap) => setRows(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => console.error('reservations', e)
    )
  }, [])

  useEffect(() => {
    return onSnapshot(collection(db, COLLECTIONS.parkingSlots), (snap) => {
      setSlots(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    })
  }, [])

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.parkingSessions),
      orderBy('entry_time', 'desc'),
      limit(200)
    )
    return onSnapshot(
      q,
      (snap) => setSessions(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => console.error('sessions', e)
    )
  }, [])

  const slotByCode = useMemo(() => {
    const m = new Map()
    for (const s of slots) {
      const c = normCode(s.code || s.id)
      if (c) m.set(c, s)
    }
    return m
  }, [slots])

  const orderedSlotCodes = useMemo(() => {
    const codes = new Set()
    for (const s of slots) {
      const c = normCode(s.code || s.id)
      if (c) codes.add(c)
    }
    for (const r of rows) {
      const c = normCode(r.slot_id)
      if (c) codes.add(c)
    }
    return [...codes].sort((a, b) => a.localeCompare(b))
  }, [slots, rows])

  const reservationsBySlot = useMemo(() => {
    const m = new Map()
    for (const c of orderedSlotCodes) m.set(c, [])
    m.set('__UNASSIGNED__', [])
    const sorted = [...rows].sort((a, b) => {
      const ta = toDateSafe(a.created_at)?.getTime() || 0
      const tb = toDateSafe(b.created_at)?.getTime() || 0
      return tb - ta
    })
    for (const r of sorted) {
      const c = normCode(r.slot_id) || '__UNASSIGNED__'
      if (!m.has(c)) m.set(c, [])
      m.get(c).push(r)
    }
    return m
  }, [rows, orderedSlotCodes])

  const sessionsBySlot = useMemo(() => {
    const m = new Map()
    for (const c of orderedSlotCodes) m.set(c, [])
    for (const s of sessions) {
      const c = normCode(s.slot_id)
      if (!c) continue
      if (!m.has(c)) m.set(c, [])
      m.get(c).push(s)
    }
    return m
  }, [sessions, orderedSlotCodes])

  const renderReservationRow = (r) => {
    const st = String(r.status || '').toLowerCase()
    const untilMs = reservationHoldExpiresAtMs(r)
    const msLeft = untilMs ? untilMs - tick : null
    const showCountdown = st === 'reserved' && untilMs > 0
    const urgent = showCountdown && msLeft > 0 && msLeft < 120_000
    const created = toDateSafe(r.created_at)

    return (
      <tr key={r.id} className={urgent ? 'bg-amber-500/10 dark:bg-amber-500/10' : ''}>
        <td className="px-3 py-2 font-mono text-xs font-bold text-amber-800 dark:text-amber-200">{r.vehicle_plate || '—'}</td>
        <td className="px-3 py-2">
          <div className="text-xs font-medium">{r.user_email || '—'}</div>
          <div className="font-mono text-[10px] text-slate-500">{r.user_uid || '—'}</div>
        </td>
        <td className="px-3 py-2">
          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${statusStyle(st)}`}>{st || '—'}</span>
          {r.verification_outcome && (
            <div className="mt-0.5 font-mono text-[10px] text-slate-500">verify: {String(r.verification_outcome)}</div>
          )}
        </td>
        <td className="px-3 py-2 text-[11px] text-slate-600 dark:text-slate-400">
          {created ? format(created, 'dd MMM HH:mm') : '—'}
        </td>
        <td className="px-3 py-2 font-mono text-xs tabular-nums">
          {showCountdown ? (
            <span className={msLeft <= 0 ? 'text-rose-600' : urgent ? 'text-amber-600' : 'text-emerald-600'}>
              {msLeft <= 0 ? 'EXPIRED' : formatCountdown(msLeft)}
            </span>
          ) : (
            '—'
          )}
        </td>
        <td className="px-3 py-2">
          <div className="flex flex-wrap gap-1">
            {['reserved', 'arrived', 'booked'].includes(st) && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(`Cancelled ${r.id}`, async () => {
                    await cancelReservation(r.id)
                  })
                }
                className="rounded-lg border border-rose-300/60 bg-rose-500/10 px-2 py-1 text-[10px] font-bold text-rose-800 disabled:opacity-50 dark:border-rose-500/40 dark:text-rose-200"
              >
                Cancel booking
              </button>
            )}
            {['reserved', 'arrived', 'booked'].includes(st) && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  run(`Expired ${r.id}`, async () => {
                    await adminForceExpireReservation(r.id)
                  })
                }
                className="rounded-lg border border-amber-400/50 bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-900 disabled:opacity-50 dark:text-amber-200"
              >
                Force expire
              </button>
            )}
          </div>
        </td>
      </tr>
    )
  }

  const renderSlotPanel = (code) => {
    const slot = slotByCode.get(code)
    const slotDocId = slot?.id || ''
    const name = slot?.name || code
    const b = slot?.booking || {}
    const hw = slot?.hardware || {}
    const list = reservationsBySlot.get(code) || []
    const slotSessions = sessionsBySlot.get(code) || []
    const parked = slotSessions.filter((s) => String(s.status || '') === 'parked')
    const dev = slot?.device_id ? String(slot.device_id).toUpperCase().trim() : ''

    return (
      <section
        key={code}
        className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-700/80 dark:bg-slate-900/70"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200/80 bg-slate-50/90 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/80 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-mono text-xl font-black text-sky-700 dark:text-sky-300">{code}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{name}</p>
            {slotDocId && <p className="font-mono text-[10px] text-slate-400">doc: {slotDocId}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !slotDocId}
              onClick={() =>
                run(`Slot ${code} reset`, async () => {
                  await adminHardResetSlot(slotDocId)
                })
              }
              className="rounded-xl border border-slate-400 bg-white px-3 py-2 text-xs font-bold text-slate-800 shadow-sm disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            >
              Reset slot
            </button>
            <button
              type="button"
              disabled={busy || !code}
              onClick={() =>
                run(`Sessions ended for ${code}`, async () => {
                  await adminEndParkedSessionsForSlot(code, slotDocId || undefined)
                })
              }
              className="rounded-xl border border-violet-400/60 bg-violet-500/10 px-3 py-2 text-xs font-bold text-violet-900 disabled:opacity-50 dark:text-violet-200"
            >
              End parking timer(s)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(`Verify polled ${code}`, async () => {
                  await fetchAndVerifyLatestLogForSlot(code, dev)
                })
              }
              className="rounded-xl border border-cyan-400/60 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-900 disabled:opacity-50 dark:text-cyan-200"
            >
              Run plate verify
            </button>
          </div>
        </div>

        <div className="grid gap-3 px-4 py-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-xs dark:border-slate-600 dark:bg-slate-800/40">
            <p className="font-bold uppercase tracking-wide text-slate-500">Booking</p>
            <p className="mt-1 font-mono font-bold text-slate-800 dark:text-slate-100">{String(b.status || '—').toUpperCase()}</p>
            <p className="mt-1 text-[10px] text-slate-500">reservation: {b.reservation_id || '—'}</p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-xs dark:border-slate-600 dark:bg-slate-800/40">
            <p className="font-bold uppercase tracking-wide text-slate-500">Hardware / ESP</p>
            <p className="mt-1 font-mono text-[11px] text-slate-700 dark:text-slate-200">
              LED {slot?.esp_led_mode || hw.led_mode || '—'} · cap {String(slot?.esp_capture_enabled)} /{' '}
              {String(hw.capture_enabled)}
            </p>
            <p className="mt-1 font-mono text-[10px] text-slate-500">
              verify {hw.verification_state || '—'} · TOF {hw.tof_bay_state || '—'} · bay_occ{' '}
              {String(hw.bay_occupied)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3 text-xs dark:border-slate-600 dark:bg-slate-800/40">
            <p className="font-bold uppercase tracking-wide text-slate-500">LED preset</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {['idle', 'pending', 'verified', 'mismatch'].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  disabled={busy || !slotDocId}
                  onClick={() =>
                    run(`LED ${code} → ${mode}`, async () => {
                      await adminSetSlotEspLedMode(slotDocId, mode)
                    })
                  }
                  className="rounded-md border border-slate-300 px-2 py-1 font-mono text-[10px] font-bold uppercase disabled:opacity-50 dark:border-slate-600"
                >
                  {mode}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-1">
              <button
                type="button"
                disabled={busy || !slotDocId}
                onClick={() =>
                  run(`Capture ON ${code}`, async () => {
                    await adminSetSlotCaptureEnabled(slotDocId, true)
                  })
                }
                className="rounded-md bg-emerald-600/90 px-2 py-1 text-[10px] font-bold text-white disabled:opacity-50"
              >
                Capture on
              </button>
              <button
                type="button"
                disabled={busy || !slotDocId}
                onClick={() =>
                  run(`Capture OFF ${code}`, async () => {
                    await adminSetSlotCaptureEnabled(slotDocId, false)
                  })
                }
                className="rounded-md bg-slate-600 px-2 py-1 text-[10px] font-bold text-white disabled:opacity-50"
              >
                Capture off
              </button>
            </div>
          </div>
        </div>

        {parked.length > 0 && (
          <div className="border-t border-slate-200/80 px-4 py-3 dark:border-slate-700">
            <p className="text-xs font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300">Active parking sessions</p>
            <ul className="mt-2 space-y-2">
              {parked.map((s) => {
                const entry = s.entry_time?.toDate?.() || null
                const mins = entry ? Math.max(0, Math.floor((tick - entry.getTime()) / 60000)) : 0
                return (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-violet-500/5 px-3 py-2 text-xs">
                    <span className="font-mono font-bold">{s.plate_number || '—'}</span>
                    <span className="text-slate-600 dark:text-slate-400">~{mins} min · fee est ₹{Math.round((mins / 60) * 30)}</span>
                    <span className="font-mono text-[10px] text-slate-500">{s.id}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        )}

        <div className="overflow-x-auto border-t border-slate-200/80 dark:border-slate-700">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-white/90 text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">Vehicle</th>
                <th className="px-3 py-2">Driver</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Booked</th>
                <th className="px-3 py-2">Hold</th>
                <th className="px-3 py-2">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-700/80">
              {list.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                    No reservations for this slot in the last 200 rows.
                  </td>
                </tr>
              )}
              {list.map((r) => renderReservationRow(r))}
            </tbody>
          </table>
        </div>
      </section>
    )
  }

  const unassigned = reservationsBySlot.get('__UNASSIGNED__') || []

  return (
    <div className="min-h-screen w-full max-w-full">
      <Navbar />
      <div className="mx-auto max-w-[1400px] space-y-4 px-4 py-6">
        <div>
          <h1 className="font-['Outfit',sans-serif] text-2xl font-extrabold sm:text-3xl">Reservations by slot</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-500 dark:text-slate-400">
            Each bay is its own panel: live booking / hardware / ESP, reservations for that code, active parking
            sessions, and controls — cancel booking, force expire hold, reset slot, end parking timers, set LED mode,
            capture on/off, and re-run client plate verify (
            <span className="font-mono">fetchAndVerifyLatestLogForSlot</span>). Hold countdown uses{' '}
            <span className="font-mono">reserved_until</span> or{' '}
            <span className="font-mono">created_at + {RESERVATION_HOLD_MINUTES}m</span>.
          </p>
        </div>

        {(msg || err) && (
          <div
            className={`rounded-xl border px-4 py-2 text-sm font-semibold ${
              err ? 'border-rose-400/60 bg-rose-500/10 text-rose-900 dark:text-rose-200' : 'border-emerald-400/50 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            {err || msg}
          </div>
        )}

        <div className="space-y-6">{orderedSlotCodes.map((code) => renderSlotPanel(code))}</div>

        {unassigned.length > 0 && (
          <section className="overflow-hidden rounded-2xl border border-amber-300/50 bg-amber-500/5 p-4 dark:border-amber-600/40">
            <h2 className="text-sm font-black uppercase tracking-wide text-amber-900 dark:text-amber-200">
              Reservations without slot_id
            </h2>
            <ul className="mt-2 space-y-1 font-mono text-xs text-amber-950 dark:text-amber-100">
              {unassigned.map((r) => (
                <li key={r.id}>
                  {r.id} · {r.status} · {r.user_email}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  )
}
