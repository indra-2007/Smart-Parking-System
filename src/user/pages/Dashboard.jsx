import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import confetti from 'canvas-confetti'
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { db, COLLECTIONS } from '../../firebase'
import { useAuth } from '../../context/AuthContext'
import { useUserApp } from '../lib/UserAppContext'
import { feeForMinutes, inr, istDateTime, minsBetween, smartGreeting, distanceKm } from '../lib/time'
import { cancelReservation, createReservation, fetchMyReservationsOnce, listenMyReservations } from '../lib/data'
import {
  closeArrivedReservationFromVacancy,
  fetchAndVerifyLatestLogForSlot,
  plateFromParkingLog,
  processLogVerificationClient,
  reservationHoldExpiresAtMs,
  RESERVATION_HOLD_MINUTES,
  forceVerifyReservationClient,
  rejectManualVerificationClient
} from '../../lib/clientParkingSync'
import AnimatedCounter from '../components/AnimatedCounter'
import ParkingTimer from '../components/ParkingTimer'
import SessionCard from '../components/SessionCard'
import PageTransition from '../components/PageTransition'
import { USER_APP_NAME } from '../lib/brand'

function normPlate(p) {
  return String(p || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

function tsToMs(ts) {
  if (!ts) return 0
  if (typeof ts.toMillis === 'function') return ts.toMillis() || 0
  if (typeof ts.seconds === 'number') {
    const ns = typeof ts.nanoseconds === 'number' ? ts.nanoseconds : 0
    return ts.seconds * 1000 + ns / 1e6
  }
  if (ts instanceof Date) return ts.getTime() || 0
  return 0
}

export default function UserDashboard() {
  const { user } = useAuth()
  const { userDoc, sessions, slots } = useUserApp()
  const [coords, setCoords] = useState(null)
  const [plateLastSeen, setPlateLastSeen] = useState(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [bookingVehicle, setBookingVehicle] = useState('')
  const [lcdMessage, setLcdMessage] = useState('')
  /** Optional: wait for snapshot to show `reserved` after booking (usually immediate). */
  const [pendingReservationId, setPendingReservationId] = useState(/** @type {string | null} */ (null))
  const [reservations, setReservations] = useState([])
  const [slotSnap, setSlotSnap] = useState(/** @type {any | null} */ (null))
  /** Latest `parking_logs` row for this bay (real-time), keyed by `slot_id` / `device_id`. */
  const [latestBayLog, setLatestBayLog] = useState(/** @type {any | null} */ (null))
  const bayLogSlotRef = useRef(/** @type {any | null} */ (null))
  const bayLogDevRef = useRef(/** @type {any | null} */ (null))
  /** `parking_logs/{SLOT}` mirror doc (manual / console) — may omit `slot_id` on the fields. */
  const bayLogConsoleRef = useRef(/** @type {any | null} */ (null))
  const [nowMs, setNowMs] = useState(Date.now())
  /** Shown right after a successful book (does not depend on list listener). */
  const [bookingBanner, setBookingBanner] = useState(/** @type {null | { bay: string, plate: string, id: string }} */ (null))
  const vehicles = userDoc?.vehicles || []
  const walletBalance = Number(userDoc?.wallet_balance ?? 0)

  const reservationsById = useMemo(() => {
    const m = new Map()
    reservations.forEach((r) => m.set(String(r.id), r))
    return m
  }, [reservations])

  const slotsByCode = useMemo(() => {
    const m = new Map()
    ;(slots || []).forEach((s) => {
      const code = String(s.code || s.id || '')
        .trim()
        .toUpperCase()
      if (code) m.set(code, s)
    })
    return m
  }, [slots])

  /** Newest valid `parked` session only — hide stale parked rows after admin reset/cancel/expiry. */
  const active = useMemo(() => {
    const parked = sessions.filter((s) => {
      if (String(s.status || '') !== 'parked') return false
      const rid = String(s.reservation_id || '')
      const linkedRes = rid ? reservationsById.get(rid) : null
      if (linkedRes) return String(linkedRes.status || '').toLowerCase() === 'arrived'
      const slotCode = String(s.slot_id || '')
        .trim()
        .toUpperCase()
      const slot = slotCode ? slotsByCode.get(slotCode) : null
      return String(slot?.booking?.status || '').toLowerCase() === 'occupied'
    })
    if (!parked.length) return null
    return [...parked].sort((a, b) => (b.entry_time?.toMillis?.() || 0) - (a.entry_time?.toMillis?.() || 0))[0]
  }, [sessions, reservationsById, slotsByCode])
  const recent = useMemo(() => sessions.slice(0, 3), [sessions])

  useEffect(() => {
    if (!vehicles[0]) return undefined
    const q = query(
      collection(db, COLLECTIONS.parkingLogs),
      where('plate_number', '==', vehicles[0]),
      orderBy('processed_at', 'desc'),
      limit(1)
    )
    return onSnapshot(q, (s) => setPlateLastSeen(s.docs[0]?.data() || null))
  }, [vehicles])

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (!user?.uid) {
      setReservations([])
      return undefined
    }
    let cancelled = false
    void fetchMyReservationsOnce(user.uid).then((rows) => {
      if (!cancelled) setReservations(rows)
    })
    const unsub = listenMyReservations(user.uid, (rows) => {
      if (!cancelled) setReservations(rows)
    })
    return () => {
      cancelled = true
      unsub()
    }
  }, [user?.uid])

  useEffect(() => {
    if (!pendingReservationId) return
    const r = reservations.find((x) => x.id === pendingReservationId)
    if (!r) return
    const st = String(r.status || '').toLowerCase()
    if (st === 'reserved') {
      setMsg(`Booked — bay ${r.slot_id}. You have 15 minutes to reach the slot.`)
      setErr('')
      setPendingReservationId(null)
      return
    }
    if (st === 'rejected') {
      const reason = String(r.reject_reason || '')
      const human =
        reason === 'already_has_active_booking'
          ? 'You already have another active reservation. Cancel it first.'
          : reason === 'slot_not_found'
            ? 'That bay is not set up in the system yet (ask admin to add the slot code).'
            : reason === 'slot_occupied'
              ? 'That bay is already occupied.'
              : reason === 'slot_already_reserved'
                ? 'Someone else just reserved that bay.'
                : reason === 'vehicle_plate_required'
                  ? 'Vehicle number was missing.'
                  : reason || 'Booking was declined.'
      setErr(human)
      setMsg('')
      setPendingReservationId(null)
      return
    }
    if (['expired', 'cancelled'].includes(st)) {
      setPendingReservationId(null)
    }
  }, [reservations, pendingReservationId])

  const activeReservation = useMemo(() => {
    const stOk = (s) => ['booked', 'reserved', 'arrived'].includes(String(s || '').toLowerCase())
    const candidates = reservations.filter((r) => stOk(r.status))
    if (!candidates.length) return null
    const score = (r) =>
      r.created_at?.toMillis?.() ||
      r.reserved_until?.toMillis?.() ||
      r.processed_at?.toMillis?.() ||
      r.arrived_at?.toMillis?.() ||
      0
    return [...candidates].sort((a, b) => score(b) - score(a))[0]
  }, [reservations])

  const activeReservationBookedMs = useMemo(() => {
    if (!activeReservation) return 0
    return Math.max(
      Number(activeReservation.booked_at_ms || 0),
      tsToMs(activeReservation.created_at),
      tsToMs(activeReservation.processed_at)
    )
  }, [activeReservation])

  /** Only these states actually block a new booking (ignore orphan legacy `booked`). */
  const hasActiveHold = useMemo(
    () =>
      reservations.some((r) => ['reserved', 'arrived'].includes(String(r.status || '').toLowerCase())),
    [reservations]
  )

  /** Direct doc stream so status / verification_outcome update even if the list query fails. */
  useEffect(() => {
    const id = activeReservation?.id
    if (!id) return undefined
    return onSnapshot(
      doc(db, COLLECTIONS.parkingReservations, id),
      (snap) => {
        if (!snap.exists()) return
        const row = { id: snap.id, ...snap.data() }
        setReservations((prev) => {
          const idx = prev.findIndex((x) => x.id === id)
          if (idx === -1) return [row, ...prev]
          const next = [...prev]
          next[idx] = row
          return next
        })
      },
      (e) => console.error('reservation doc', e?.code, e?.message)
    )
  }, [activeReservation?.id])

  useEffect(() => {
    if (!bookingBanner) return undefined
    const t = window.setTimeout(() => setBookingBanner(null), 180000)
    return () => window.clearTimeout(t)
  }, [bookingBanner])

  /** While hold is active, periodically pull latest log + verify (user phone may be the only open client). */
  useEffect(() => {
    const r = activeReservation
    if (!r || String(r.status || '').toLowerCase() !== 'reserved') return undefined
    const code = String(r.slot_id || '').toUpperCase().trim()
    if (!code) return undefined
    const slotRow = (slots || []).find((x) => String(x.code || x.id || '').toUpperCase().trim() === code)
    const dev = slotRow?.device_id ? String(slotRow.device_id).toUpperCase().trim() : ''
    const run = () => {
      void fetchAndVerifyLatestLogForSlot(code, dev).catch((e) => console.warn('bay verify poll', e))
    }
    run()
    const id = window.setInterval(run, 7000)
    return () => window.clearInterval(id)
  }, [activeReservation?.id, activeReservation?.status, slots])

  useEffect(() => {
    const sid = activeReservation?.slot_doc_id
    if (!sid) {
      setSlotSnap(null)
      return undefined
    }
    return onSnapshot(doc(db, COLLECTIONS.parkingSlots, sid), (s) => {
      setSlotSnap(s.exists() ? { id: s.id, ...s.data() } : null)
    })
  }, [activeReservation?.slot_doc_id])

  useEffect(() => {
    const code = activeReservation?.slot_id ? String(activeReservation.slot_id).toUpperCase().trim() : ''
    const st = String(activeReservation?.status || '')
    if (!code || !['reserved', 'arrived', 'booked'].includes(st)) {
      bayLogSlotRef.current = null
      bayLogDevRef.current = null
      bayLogConsoleRef.current = null
      setLatestBayLog(null)
      return undefined
    }

    const logTime = (x) =>
      Math.max(tsToMs(x?.processed_at), tsToMs(x?.processedAt), tsToMs(x?.upload_time), tsToMs(x?.uploadTime), tsToMs(x?.created_at))
    const mergeFromSnap = (snap) => (snap.docs[0] ? { id: snap.docs[0].id, ...snap.docs[0].data() } : null)
    const pushMerged = () => {
      const a = bayLogSlotRef.current
      const b = bayLogDevRef.current
      const c = bayLogConsoleRef.current
      let best = a
      for (const x of [b, c]) {
        if (!x) continue
        if (!best || logTime(x) > logTime(best)) best = x
      }
      const minFreshMs = activeReservationBookedMs > 0 ? activeReservationBookedMs + 2000 : 0
      const bestMs = best ? logTime(best) : 0
      setLatestBayLog(best && bestMs >= minFreshMs ? best : null)
    }

    const q1 = query(
      collection(db, COLLECTIONS.parkingLogs),
      where('slot_id', '==', code),
      orderBy('processed_at', 'desc'),
      limit(1)
    )
    const u1 = onSnapshot(
      q1,
      (snap) => {
        bayLogSlotRef.current = mergeFromSnap(snap)
        pushMerged()
      },
      () => {
        bayLogSlotRef.current = null
        pushMerged()
      }
    )

    const dev = slotSnap?.device_id ? String(slotSnap.device_id).toUpperCase().trim() : ''
    let u2 = () => {}
    if (dev && dev !== code) {
      const q2 = query(
        collection(db, COLLECTIONS.parkingLogs),
        where('device_id', '==', dev),
        orderBy('processed_at', 'desc'),
        limit(1)
      )
      u2 = onSnapshot(
        q2,
        (snap) => {
          bayLogDevRef.current = mergeFromSnap(snap)
          pushMerged()
        },
        () => {
          bayLogDevRef.current = null
          pushMerged()
        }
      )
    } else {
      bayLogDevRef.current = null
      pushMerged()
    }

    const logDocRef = doc(db, COLLECTIONS.parkingLogs, code)
    const u3 = onSnapshot(
      logDocRef,
      (s) => {
        bayLogConsoleRef.current = s.exists() ? { id: s.id, ...s.data() } : null
        pushMerged()
      },
      () => {
        bayLogConsoleRef.current = null
        pushMerged()
      }
    )

    return () => {
      u1()
      u2()
      u3()
    }
  }, [activeReservation?.slot_id, activeReservation?.status, slotSnap?.device_id, activeReservationBookedMs])

  /** Backup: run plate vs booking verification from this tab when live log updates (does not rely on admin panel being open). */
  useEffect(() => {
    const log = latestBayLog
    const res = activeReservation
    if (!log?.id || !plateFromParkingLog(log) || !res?.id) return
    if (String(res.status || '') !== 'reserved') return
    const payload = { ...log, status: log.status || 'detected' }
    void processLogVerificationClient(log.id, payload).catch((e) => console.warn('plate verify', e))
  }, [latestBayLog?.id, latestBayLog?.plate_number, latestBayLog?.car_no, latestBayLog?.processed_at, activeReservation?.id, activeReservation?.status])

  // If firmware has already marked the bay vacant/red (idle+empty), force-complete arrived reservation and close parked session.
  useEffect(() => {
    if (!activeReservation || !slotSnap) return
    if (String(activeReservation.status || '').toLowerCase() !== 'arrived') return
    void closeArrivedReservationFromVacancy(activeReservation, slotSnap).catch((e) =>
      console.warn('closeArrivedReservationFromVacancy', e)
    )
  }, [activeReservation?.id, activeReservation?.status, slotSnap?.id, slotSnap?.esp_led_mode, slotSnap?.booking?.status, slotSnap?.hardware?.tof_bay_state, slotSnap?.hardware?.vehicle_present, slotSnap?.hardware?.bay_occupied])

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setCoords({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => {},
      { enableHighAccuracy: true, timeout: 5000 }
    )
  }, [])

  useEffect(() => {
    if (!plateLastSeen || !vehicles[0]) return
    const key = `sp_confetti_${vehicles[0]}_${new Date().toISOString().slice(0, 10)}`
    if (localStorage.getItem(key)) return
    const dt = plateLastSeen?.processed_at?.toDate ? plateLastSeen.processed_at.toDate() : null
    if (!dt) return
    if (dt.toDateString() === new Date().toDateString()) {
      confetti({ particleCount: 120, spread: 65, origin: { y: 0.35 } })
      localStorage.setItem(key, '1')
    }
  }, [plateLastSeen, vehicles])

  const monthSessions = useMemo(() => {
    const m = new Date().getMonth()
    return sessions.filter((s) => s.entry_time?.toDate?.()?.getMonth?.() === m)
  }, [sessions])

  const stats = useMemo(() => {
    const visits = monthSessions.length
    const spend = monthSessions.reduce((a, s) => a + (Number(s.fee) || feeForMinutes(s.duration_mins || 0)), 0)
    const avg = visits ? Math.round(monthSessions.reduce((a, s) => a + (s.duration_mins || 0), 0) / visits) : 0
    return { visits, spend, avg }
  }, [monthSessions])

  const availableSlots = useMemo(() => {
    return (slots || []).map((s) => {
      const lat = s.location?.lat
      const lng = s.location?.lng
      const dist = coords && typeof lat === 'number' && typeof lng === 'number'
        ? distanceKm(coords.lat, coords.lng, lat, lng)
        : null
      return { ...s, dist }
    })
  }, [slots, coords])

  const resCountdown = useMemo(() => {
    const ms = activeReservation ? reservationHoldExpiresAtMs(activeReservation) : 0
    if (!ms) return null
    const left = Math.max(0, ms - nowMs)
    return {
      min: Math.floor(left / 60000),
      sec: Math.floor((left % 60000) / 1000)
    }
  }, [activeReservation, nowMs])

  /** After verify: newest matching `parked` session for this reservation (not first arbitrary row). */
  const verifiedParkingSession = useMemo(() => {
    if (!activeReservation || String(activeReservation.status) !== 'arrived') return null
    const rid = activeReservation.id
    const slot = String(activeReservation.slot_id || '').toUpperCase()
    const plate = normPlate(activeReservation.vehicle_plate)
    const matches = sessions.filter(
      (s) =>
        String(s.status || '') === 'parked' &&
        (s.reservation_id === rid ||
          (String(s.slot_id || '').toUpperCase() === slot && normPlate(s.plate_number) === plate))
    )
    if (!matches.length) return null
    const exact = matches.filter((s) => s.reservation_id === rid)
    const pool = exact.length ? exact : matches
    return [...pool].sort((a, b) => (b.entry_time?.toMillis?.() || 0) - (a.entry_time?.toMillis?.() || 0))[0]
  }, [sessions, activeReservation])

  const logPlateNorm = useMemo(() => (latestBayLog ? plateFromParkingLog(latestBayLog) : ''), [latestBayLog])
  const bookedPlateNorm = useMemo(
    () => normPlate(activeReservation?.vehicle_plate),
    [activeReservation?.vehicle_plate]
  )

  const verificationStep = useMemo(() => {
    const r = activeReservation
    if (!r) return null
    const st = String(r.status || '').toLowerCase()
    const vo = String(r.verification_outcome || '').toLowerCase()
    if (st === 'arrived') {
      return {
        key: 'verified',
        label:
          vo === 'ok'
            ? 'Verified — plate matched your booking. Parking timer started below.'
            : 'Checked in — your bay session is active.'
      }
    }
    if (vo === 'manual_confirmation_needed') {
      return { key: 'manual_confirmation_needed', label: 'Manual confirmation required.' }
    }
    if (vo === 'mismatch') return { key: 'mismatch', label: 'Plate did not match your booking.' }
    if (st === 'reserved') {
      if (logPlateNorm && bookedPlateNorm && logPlateNorm === bookedPlateNorm) {
        return {
          key: 'matching',
          label: 'Camera plate matches your booking — finishing check-in…'
        }
      }
      return { key: 'waiting', label: 'Hold active — waiting for camera / OCR to read your plate…' }
    }
    return null
  }, [activeReservation, logPlateNorm, bookedPlateNorm])

  return (
    <PageTransition>
      <section className="pt-2">
        <p className="text-xs tracking-[0.25em] text-[var(--accent)]">{USER_APP_NAME.toUpperCase()}</p>
        <h1 className="text-3xl font-black text-[var(--txt)]">{smartGreeting(userDoc?.name || user?.displayName || 'Boss', !!active)}</h1>

        {bookingBanner && (
          <div
            className="mt-4 rounded-2xl border-2 border-emerald-400/70 bg-emerald-950/50 p-4 shadow-lg shadow-emerald-900/30"
            role="status"
            aria-live="polite"
          >
            <p className="text-lg font-black text-emerald-200">Booking confirmed</p>
            <p className="mt-1 text-sm text-emerald-100/95">
              Bay <span className="font-mono font-bold">{bookingBanner.bay}</span> is reserved for you. Vehicle on
              file:{' '}
              <span className="font-mono font-bold">{bookingBanner.plate}</span>. You have{' '}
              {RESERVATION_HOLD_MINUTES} minutes to reach the bay. We will verify automatically when the camera reads
              your plate in <span className="font-mono">parking_logs</span>.
            </p>
            <button
              type="button"
              className="mt-3 text-xs font-bold text-emerald-300 underline decoration-emerald-500/60"
              onClick={() => setBookingBanner(null)}
            >
              Dismiss
            </button>
          </div>
        )}
        <div className="mt-3 rounded-3xl border border-amber-300/20 bg-[var(--bg-surf)] p-5">
          {active ? (
            <>
              <p className="text-lg font-black text-emerald-300">🚗 Your car is parked</p>
              <p className="text-xs text-[var(--txt-sec)]">Entry: {istDateTime(active.entry_time)}</p>
              <ParkingTimer
                key={active.id || 'session-timer'}
                entryTime={active.entry_time?.toDate?.() || active.entry_time}
              />
              <Link to={`/user/receipt/${active.id}`} className="mt-3 inline-flex h-12 items-center rounded-xl bg-[var(--accent)] px-4 font-bold text-white">
                View Details
              </Link>
            </>
          ) : (
            <>
              <p className="text-base font-black text-[var(--txt)]">Your car is not currently parked here</p>
              <p className="text-xs text-[var(--txt-sec)]">Last seen: {istDateTime(plateLastSeen?.processed_at || plateLastSeen?.upload_time)}</p>
              <Link to="/user/history" className="mt-3 inline-flex h-12 items-center rounded-xl bg-[var(--accent)] px-4 font-bold text-white">
                View History
              </Link>
            </>
          )}
        </div>

        {activeReservation && (
          <div className="mt-3 rounded-2xl border border-cyan-300/30 bg-cyan-500/10 p-4">
            {verificationStep && (
              <p
                className={`mb-2 rounded-lg px-2 py-1.5 text-xs font-bold ${
                  verificationStep.key === 'verified'
                    ? 'border border-emerald-500/50 bg-emerald-950/50 text-emerald-200'
                    : verificationStep.key === 'mismatch'
                      ? 'border border-rose-500/50 bg-rose-950/50 text-rose-200'
                      : verificationStep.key === 'matching'
                        ? 'border border-sky-500/45 bg-sky-950/40 text-sky-100'
                        : 'border border-amber-500/40 bg-amber-950/40 text-amber-100'
                }`}
              >
                {verificationStep.label}
              </p>
            )}
            <p className="text-sm font-black text-cyan-200">
              Reservation · bay {activeReservation.slot_id} ·{' '}
              {String(activeReservation.status || '').toUpperCase()}
              {String(activeReservation.status || '').toLowerCase() === 'arrived' &&
                String(activeReservation.verification_outcome || '').toLowerCase() === 'ok' && (
                  <span className="ml-2 inline-block rounded-md bg-emerald-500/25 px-2 py-0.5 text-[10px] font-black tracking-wide text-emerald-200">
                    VERIFIED
                  </span>
                )}
            </p>
            <p className="mt-1 text-xs text-cyan-100/90">
              Booked vehicle:{' '}
              <span className="font-mono font-bold">{activeReservation.vehicle_plate || '—'}</span>
            </p>
            {String(activeReservation.status || '') === 'reserved' && resCountdown && (
              <p className="mt-1 text-xs text-cyan-100">
                Arrival window: {String(resCountdown.min).padStart(2, '0')}:{String(resCountdown.sec).padStart(2, '0')}{' '}
                left to reach the bay (starts when you book).
              </p>
            )}
            {logPlateNorm &&
              ['reserved', 'booked'].includes(String(activeReservation.status || '').toLowerCase()) && (
                <p className="mt-2 rounded-lg border border-[var(--bdr-s)]/50 bg-[var(--bg)]/80 px-2 py-1.5 text-[11px] text-[var(--txt-sec)]">
                  <span className="text-[var(--txt-muted)]">Live from </span>
                  <span className="font-mono text-sky-300">parking_logs</span>
                  <span className="text-[var(--txt-muted)]">: </span>
                  <span className="font-mono font-bold text-amber-200">{logPlateNorm}</span>
                  {logPlateNorm === bookedPlateNorm ? (
                    <span className="text-emerald-400">
                      {' '}
                      · matches your booked plate — check-in runs automatically (refresh if it stalls a few seconds)
                    </span>
                  ) : (
                    <span className="text-[var(--txt-muted)]"> · does not match your booking — use the vehicle you entered when booking</span>
                  )}
                </p>
              )}
            {String(activeReservation.status || '') === 'arrived' && verifiedParkingSession && (
              <>
                <p className="mt-1 text-xs text-emerald-200/90">
                  Verified using <span className="font-mono">parking_logs</span> — parking timer below (same time as admin).
                </p>
                <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-2 py-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-300/90">Parking duration</p>
                  <ParkingTimer
                    key={
                      verifiedParkingSession?.id ||
                      `${activeReservation?.id}-${verifiedParkingSession?.entry_time?.toMillis?.() || activeReservation?.arrived_at?.toMillis?.() || 0}`
                    }
                    entryTime={
                      verifiedParkingSession?.entry_time ||
                      activeReservation?.arrived_at ||
                      activeReservation?.verification_updated_at
                    }
                  />
                </div>
              </>
            )}
            {String(activeReservation.status || '') === 'arrived' && !verifiedParkingSession && (
              <p className="mt-2 text-xs text-amber-200/90">
                Vehicle exit detected, finalizing session and receipt…
              </p>
            )}
            {activeReservation.verification_outcome === 'mismatch' && (
              <p className="mt-2 rounded-lg border border-rose-400/40 bg-rose-950/40 px-2 py-1 text-xs text-rose-200">
                Plate mismatch: camera saw{' '}
                <span className="font-mono font-bold">{activeReservation.verification_seen_plate || '?'}</span> but this
                hold is for <span className="font-mono font-bold">{activeReservation.vehicle_plate}</span>. The bay LED
                blinks red; keep your booking or cancel and re-book after moving the correct car.
              </p>
            )}
            {activeReservation.verification_outcome === 'manual_confirmation_needed' && (
              <div className="mt-3 rounded-lg border border-amber-500/50 bg-amber-950/50 p-3">
                <p className="text-sm font-bold text-amber-200">Is this your car?</p>
                <p className="mt-1 text-xs text-amber-100/90">
                  Camera read: <span className="font-mono font-bold text-[var(--txt)]">{activeReservation.verification_seen_plate === 'NOPLATEFOUND' ? 'No plate detected' : activeReservation.verification_seen_plate}</span>
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => forceVerifyReservationClient(activeReservation.id, activeReservation.verification_source_log_id)}
                    className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-500"
                  >
                    Yes, start parking
                  </button>
                  <button
                    onClick={() => rejectManualVerificationClient(activeReservation.id, activeReservation.verification_source_log_id)}
                    className="rounded border border-rose-500/50 px-3 py-1.5 text-xs font-bold text-rose-300 transition hover:bg-rose-950/50"
                  >
                    No, not my car
                  </button>
                </div>
              </div>
            )}
            {slotSnap && (
              <p className="mt-2 text-[10px] text-[var(--txt-muted)]">
                Bay hardware: LED {(slotSnap.esp_led_mode || slotSnap.hardware?.led_mode || '—').toString()} · capture{' '}
                {slotSnap.esp_capture_enabled === false || slotSnap.hardware?.capture_enabled === false ? 'paused' : 'on'}
              </p>
            )}
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await cancelReservation(activeReservation.id)
                  setMsg(`Cancelled reservation ${activeReservation.slot_id}.`)
                  setErr('')
                }}
                className="h-10 rounded-lg border border-rose-400/40 px-3 text-xs text-rose-300"
              >
                Cancel Reservation
              </button>
            </div>
          </div>
        )}

        {!!active && [60, 120, 180].includes(minsBetween(active.entry_time)) && (
          <div className="mt-3 rounded-xl border border-amber-300/35 bg-amber-500/10 p-3 text-sm text-amber-200">
            ⏰ Your car has been parked {Math.floor(minsBetween(active.entry_time) / 60)} hours. Current fee: {inr(feeForMinutes(minsBetween(active.entry_time)))}
          </div>
        )}

        <div className="mt-3 grid gap-3 md:grid-cols-4">
          <div className={`rounded-xl border p-3 text-center ${walletBalance < 60 ? 'border-rose-500/50 bg-rose-950/30' : 'border-emerald-500/40 bg-emerald-950/20'}`}>
            <p className="text-[10px] text-[var(--txt-muted)]">Wallet Balance</p>
            <p className={`text-2xl font-black ${walletBalance < 60 ? 'text-rose-300' : 'text-emerald-300'}`}>₹<AnimatedCounter value={Math.round(walletBalance)} /></p>
            {walletBalance < 60 && <p className="mt-1 text-[9px] text-rose-400">Min ₹60 to book</p>}
          </div>
          <div className="rounded-xl border border-[var(--bdr-s)] bg-[var(--bg-sec)] p-3 text-center"><p className="text-[10px] text-[var(--txt-muted)]">Total Visits This Month</p><p className="text-2xl font-black text-[var(--accent)]"><AnimatedCounter value={stats.visits} /></p></div>
          <div className="rounded-xl border border-[var(--bdr-s)] bg-[var(--bg-sec)] p-3 text-center"><p className="text-[10px] text-[var(--txt-muted)]">Total Spent</p><p className="text-2xl font-black text-[var(--accent)]"><AnimatedCounter value={Math.round(stats.spend)} prefix="₹" /></p></div>
          <div className="rounded-xl border border-[var(--bdr-s)] bg-[var(--bg-sec)] p-3 text-center"><p className="text-[10px] text-[var(--txt-muted)]">Average Duration</p><p className="text-2xl font-black text-[var(--accent)]"><AnimatedCounter value={stats.avg} suffix=" min" /></p></div>
        </div>

        <h2 className="mt-6 text-lg font-black text-[var(--accent)]">Book Available Slots</h2>
        <p className="mt-1 max-w-xl text-xs text-[var(--txt-muted)]">
          Enter the vehicle number you will park (same plate the camera must read). One active hold per account (
          <span className="font-mono">reserved</span> or <span className="font-mono">arrived</span>).
          Parking is charged at <span className="font-mono text-[var(--accent)]">₹30/hr</span> and auto-deducted from your wallet on exit.
        </p>
        {walletBalance < 60 && !hasActiveHold && (
          <div className="mt-2 max-w-xl rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            ⚠️ Your wallet balance is <span className="font-mono font-bold">₹{Math.round(walletBalance)}</span>.
            You need at least <span className="font-bold">₹60</span> to book a slot. Contact admin to top up your wallet.
          </div>
        )}
        {activeReservation && !hasActiveHold && String(activeReservation.status || '').toLowerCase() === 'booked' && (
          <p className="mt-2 max-w-xl rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
            You have an old <span className="font-mono">booked</span> row in the database. Use Cancel below if you
            cannot book, or you can book again — it no longer blocks new holds.
          </p>
        )}
        <label className="mt-3 block max-w-sm text-xs font-bold text-[var(--txt-sec)]">
          Vehicle number
          <input
            value={bookingVehicle}
            onChange={(e) => setBookingVehicle(e.target.value.toUpperCase())}
            disabled={hasActiveHold}
            placeholder="e.g. KA01AB1234"
            className="mt-1 w-full rounded-lg border border-[var(--bdr-s)] bg-[var(--bg)] px-3 py-2 font-mono text-sm text-white outline-none ring-amber-400/40 focus:ring-2 disabled:opacity-50"
          />
        </label>
        <label className="mt-2 block max-w-sm text-xs font-bold text-[var(--txt-sec)]">
          Display message (optional)
          <input
            value={lcdMessage}
            onChange={(e) => setLcdMessage(e.target.value.slice(0, 32))}
            disabled={hasActiveHold}
            maxLength={32}
            placeholder="e.g. Reserved for Indra"
            className="mt-1 w-full rounded-lg border border-[var(--bdr-s)] bg-[var(--bg)] px-3 py-2 text-sm text-white outline-none ring-amber-400/40 focus:ring-2 disabled:opacity-50"
          />
          <span className="mt-0.5 block text-[10px] text-[var(--txt-muted)]">{lcdMessage.length}/32 chars • shown on the parking bay LCD screen</span>
        </label>
        {pendingReservationId && (
          <p className="mt-2 text-xs font-semibold text-amber-200/90">Confirming with server…</p>
        )}
        {msg && !pendingReservationId && <p className="mt-2 text-xs text-emerald-300">{msg}</p>}
        {err && <p className="mt-2 text-xs text-rose-400">{err}</p>}
        <div className="mt-2 grid gap-3 pb-4 xl:grid-cols-2">
          {!availableSlots.length && (
            <p className="col-span-full rounded-xl border border-[var(--bdr-s)] bg-[var(--bg-sec)] px-4 py-3 text-sm text-[var(--txt-sec)]">
              No parking bays are listed yet. Ask an admin to add slots in the admin app (Slot manager), then refresh
              this page.
            </p>
          )}
          {availableSlots.map((s) => (
            <div key={s.id} className="rounded-xl border border-[var(--bdr-s)] bg-[var(--bg-sec)] p-4">
              <p className="font-bold text-[var(--txt)]">{s.code || s.id} · {s.name || 'Parking Bay'}</p>
              <p className="text-xs text-[var(--txt-sec)]">{s.location?.label || 'Location set by admin'}{s.dist != null ? ` · ${s.dist.toFixed(2)} km away` : ''}</p>
              <p className="mt-1 text-[11px] text-[var(--txt-muted)]">
                Driver hold:{' '}
                {s.booking?.status ? String(s.booking.status).toUpperCase() : 'OPEN (not reserved)'}{' '}
                <span className="text-[var(--txt-muted)]">· sensor occupancy is separate</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={
                    hasActiveHold ||
                    walletBalance < 60 ||
                    ['reserved', 'occupied'].includes(String(s.booking?.status || '')) ||
                    String(bookingVehicle || '').replace(/[^A-Z0-9]/g, '').length < 4
                  }
                  onClick={async () => {
                    setErr('')
                    setMsg('')
                    setPendingReservationId(null)
                    setBookingBanner(null)
                    try {
                      const id = await createReservation(user.uid, user.email || '', s.code || s.id, bookingVehicle, lcdMessage)
                      const ref = doc(db, COLLECTIONS.parkingReservations, id)
                      const snap = await getDoc(ref)
                      if (snap.exists()) {
                        const row = { id: snap.id, ...snap.data() }
                        setReservations((prev) => {
                          const rest = prev.filter((x) => x.id !== id)
                          return [row, ...rest]
                        })
                        const bay = String(row.slot_id || s.code || s.id || '').toUpperCase()
                        const plate = normPlate(row.vehicle_plate || bookingVehicle)
                        setBookingBanner({ bay, plate, id })
                        setMsg(
                          `Confirmed: bay ${bay} is yours for ${RESERVATION_HOLD_MINUTES} minutes. Vehicle ${plate} will be checked when the camera logs your plate.`
                        )
                        confetti({ particleCount: 80, spread: 60, origin: { y: 0.55 } })
                        const dev = s.device_id ? String(s.device_id).toUpperCase().trim() : ''
                        void fetchAndVerifyLatestLogForSlot(bay, dev).catch(() => {})
                      } else {
                        setPendingReservationId(id)
                      }
                    } catch (e) {
                      setErr(e?.message || 'Booking failed')
                    }
                  }}
                  className="h-12 rounded-xl bg-[var(--accent)] px-4 font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Book Slot
                </button>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={typeof s.location?.lat === 'number' && typeof s.location?.lng === 'number' ? `https://www.google.com/maps/dir/?api=1&destination=${s.location.lat},${s.location.lng}` : 'https://maps.google.com'}
                  className="inline-flex h-12 items-center rounded-xl border border-[var(--accent)]/50 px-4 font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 transition-colors"
                >
                  Open Maps
                </a>
              </div>
            </div>
          ))}
        </div>

        <h2 className="mt-6 text-lg font-black text-[var(--accent)]">Recent Activity</h2>
        <div className="mt-2 space-y-2">{recent.map((s) => <SessionCard key={s.id} s={s} />)}</div>
        <div className="mt-4 grid grid-cols-2 gap-2 md:max-w-xl">
          <Link to="/user/vehicles" className="grid h-12 place-items-center rounded-xl border border-[var(--bdr-s)] bg-[var(--bg-sec)] font-bold text-[var(--txt)]">My Vehicles</Link>
          <Link to="/user/live" className="grid h-12 place-items-center rounded-xl border border-[var(--bdr-s)] bg-[var(--bg-sec)] font-bold text-[var(--txt)]">Live Status</Link>
        </div>
      </section>
    </PageTransition>
  )
}
