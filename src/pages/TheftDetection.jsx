import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate } from 'react-router-dom'
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from 'firebase/firestore'
import { useAuth } from '../context/AuthContext'
import { db, COLLECTIONS } from '../firebase'
import Navbar from '../components/Navbar'
import { playAlertBeep, toDateSafe } from '../lib/utils'

/* ── Sensitivity presets (TOF-based) ── */
const PRESETS = {
  low:    { tamper_deviation_mm: 300, erratic_threshold_mm: 200, trigger_duration_ms: 4000 },
  medium: { tamper_deviation_mm: 200, erratic_threshold_mm: 150, trigger_duration_ms: 2000 },
  high:   { tamper_deviation_mm: 100, erratic_threshold_mm: 80,  trigger_duration_ms: 1000 }
}

/* Heartbeat timeout — if last_seen is older than this, device is offline */
const HEARTBEAT_TIMEOUT_MS = 120000 // 2 minutes

function fmtTs(x) {
  const d = toDateSafe(x)
  return d ? d.toLocaleString() : '—'
}

/* ── Status badge component ── */
function StatusBadge({ status }) {
  if (status === 'triggered') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1.5 text-sm font-black text-rose-300 ring-2 ring-rose-500/50">
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500" />
        </span>
        TRIGGERED
      </span>
    )
  }
  if (status === 'armed') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1.5 text-sm font-bold text-emerald-300 ring-1 ring-emerald-500/40">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
        </span>
        Armed and Monitoring
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-500/15 px-3 py-1.5 text-sm font-semibold text-slate-400 ring-1 ring-slate-500/30">
      <span className="h-2.5 w-2.5 rounded-full bg-slate-500" />
      Disarmed
    </span>
  )
}

/* ── Heartbeat indicator ── */
function HeartbeatDot({ td, now }) {
  const lastSeen = toDateSafe(td?.last_seen)
  if (!lastSeen) {
    return <span className="inline-flex items-center gap-1.5 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-slate-600" /> No heartbeat yet</span>
  }
  const ageMs = now - lastSeen.getTime()
  const isOnline = ageMs < HEARTBEAT_TIMEOUT_MS
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isOnline ? 'text-emerald-300' : 'text-rose-400'}`}>
      <span className={`h-2.5 w-2.5 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-rose-500 animate-pulse'}`} />
      {isOnline ? 'Online' : '⚠ OFFLINE — Possible theft!'}
      <span className="font-normal text-slate-500">({Math.round(ageMs / 1000)}s ago)</span>
    </span>
  )
}

export default function TheftDetection() {
  const { isAuthed, loading } = useAuth()

  /* ── Slots stream ── */
  const [slots, setSlots] = useState([])
  const [selectedSlotId, setSelectedSlotId] = useState('')
  const [tick, setTick] = useState(() => Date.now())

  useEffect(() => {
    return onSnapshot(collection(db, COLLECTIONS.parkingSlots), (s) => {
      const arr = s.docs.map((d) => ({ id: d.id, ...d.data() }))
      arr.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a.code || '').localeCompare(String(b.code || '')))
      setSlots(arr)
    })
  }, [])

  /* Tick every 5s for heartbeat age */
  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 5000)
    return () => clearInterval(id)
  }, [])

  const selectedSlot = useMemo(() => slots.find((s) => s.id === selectedSlotId) || null, [slots, selectedSlotId])
  const td = selectedSlot?.theft_detection || {}
  const currentStatus = String(td.status || 'disarmed')
  const isOccupied = String(selectedSlot?.booking?.status || '').toLowerCase() === 'occupied'

  /* ── Arming form state ── */
  const [preset, setPreset] = useState('medium')
  const [manualOverride, setManualOverride] = useState(false)
  const [tamperDev, setTamperDev] = useState(200)
  const [erraticThresh, setErraticThresh] = useState(150)
  const [triggerDuration, setTriggerDuration] = useState(2000)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  /* Sync form from preset when not in manual mode */
  useEffect(() => {
    if (!manualOverride && PRESETS[preset]) {
      const p = PRESETS[preset]
      setTamperDev(p.tamper_deviation_mm)
      setErraticThresh(p.erratic_threshold_mm)
      setTriggerDuration(p.trigger_duration_ms)
    }
  }, [preset, manualOverride])

  /* Load existing values when selecting a slot */
  useEffect(() => {
    if (!selectedSlot) return
    const t = selectedSlot.theft_detection || {}
    if (t.tamper_deviation_mm != null) {
      setTamperDev(t.tamper_deviation_mm)
      setErraticThresh(t.erratic_threshold_mm ?? 150)
      setTriggerDuration(t.trigger_duration_ms ?? 2000)
      const match = Object.entries(PRESETS).find(
        ([, v]) => v.tamper_deviation_mm === t.tamper_deviation_mm && v.erratic_threshold_mm === t.erratic_threshold_mm && v.trigger_duration_ms === t.trigger_duration_ms
      )
      if (match) {
        setPreset(match[0])
        setManualOverride(false)
      } else {
        setManualOverride(true)
      }
    }
  }, [selectedSlotId]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Audio alert on triggered ── */
  const prevStatusRef = useRef(currentStatus)
  useEffect(() => {
    if (currentStatus === 'triggered' && prevStatusRef.current !== 'triggered') {
      playAlertBeep()
      const t1 = setTimeout(() => playAlertBeep(), 300)
      const t2 = setTimeout(() => playAlertBeep(), 600)
      return () => { clearTimeout(t1); clearTimeout(t2) }
    }
    prevStatusRef.current = currentStatus
  }, [currentStatus])

  /* ── Alert history ── */
  const [alerts, setAlerts] = useState([])
  useEffect(() => {
    if (!selectedSlotId) { setAlerts([]); return undefined }
    const slotCode = String(selectedSlot?.code || selectedSlotId).toUpperCase()
    const q = query(
      collection(db, 'theft_alerts'),
      where('slot_id', '==', slotCode),
      orderBy('triggered_at', 'desc'),
      limit(50)
    )
    return onSnapshot(
      q,
      (s) => setAlerts(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => {
        console.warn('theft_alerts listener', e)
        setAlerts([])
      }
    )
  }, [selectedSlotId, selectedSlot?.code])

  /* ── Calibrate baseline (tells ESP32 to take readings) ── */
  const handleCalibrate = async () => {
    if (!selectedSlotId) return
    setBusy(true)
    setMsg('')
    try {
      await setDoc(doc(db, COLLECTIONS.parkingSlots, selectedSlotId), {
        theft_detection: { calibrate_request: true }
      }, { merge: true })
      setMsg('Calibration request sent to ESP32. It will average 5 TOF readings and write baseline_mm back.')
    } catch (e) {
      setMsg('Failed: ' + (e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  /* ── ARM handler ── */
  const handleArm = async () => {
    if (!selectedSlotId || isOccupied) return
    setBusy(true)
    setMsg('')
    try {
      await setDoc(doc(db, COLLECTIONS.parkingSlots, selectedSlotId), {
        theft_detection: {
          enabled: true,
          tamper_deviation_mm: Number(tamperDev),
          erratic_threshold_mm: Number(erraticThresh),
          trigger_duration_ms: Number(triggerDuration),
          status: 'armed',
          alert_sent: false,
          triggered_at: null,
          trigger_reason: '',
          armed_at: serverTimestamp()
        }
      }, { merge: true })
      setMsg('Slot armed. ESP32 will auto-calibrate baseline on next poll if not already set.')
    } catch (e) {
      setMsg('Failed: ' + (e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  /* ── DISARM handler ── */
  const handleDisarm = async () => {
    if (!selectedSlotId) return
    setBusy(true)
    setMsg('')
    try {
      await setDoc(doc(db, COLLECTIONS.parkingSlots, selectedSlotId), {
        theft_detection: {
          enabled: false,
          status: 'disarmed',
          alert_sent: false,
          triggered_at: null,
          trigger_reason: '',
          disarmed_at: serverTimestamp()
        }
      }, { merge: true })
      setMsg('Slot disarmed.')
    } catch (e) {
      setMsg('Failed: ' + (e?.message || e))
    } finally {
      setBusy(false)
    }
  }

  /* ── Mark alert resolved ── */
  const handleResolve = async (alertId) => {
    try {
      await updateDoc(doc(db, 'theft_alerts', alertId), {
        resolved: true,
        resolved_at: serverTimestamp()
      })
    } catch (e) {
      console.error('resolve alert', e)
    }
  }

  /* ── Map trigger_reason to human-readable ── */
  const reasonLabel = (r) => {
    if (!r) return '—'
    if (r === 'tof_deviation') return '📐 Physical Tamper (TOF deviation)'
    if (r === 'tof_out_of_range') return '📐 Physical Tamper (sensor blocked)'
    if (r === 'tof_erratic') return '📐 Physical Tamper (erratic readings)'
    if (r === 'heartbeat_lost') return '📡 Device Offline'
    return r
  }

  if (loading) return <div className="p-6 text-slate-500">…</div>
  if (!isAuthed) return <Navigate to="/login" replace />

  return (
    <div className="min-h-screen w-full max-w-full">
      <Navbar />
      <div className="mx-auto max-w-5xl space-y-6 px-3 py-6 sm:px-4">
        <div>
          <h1 className="font-['Outfit',sans-serif] text-2xl font-black text-slate-900 dark:text-amber-200">
            🛡️ Theft Detection
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            VL53L0X TOF sensor tamper detection + heartbeat watchdog. Arm a parking bay to detect unauthorized movement of the device.
          </p>
        </div>

        {/* ── Slot selector ── */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900/60">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
            Select parking bay
            <select
              className="mt-1 block w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-mono text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              value={selectedSlotId}
              onChange={(e) => { setSelectedSlotId(e.target.value); setMsg('') }}
            >
              <option value="">— Choose a slot —</option>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code || s.id}{s.name ? ` · ${s.name}` : ''}
                </option>
              ))}
            </select>
          </label>
        </div>

        {selectedSlotId && selectedSlot && (
          <>
            {/* ── TRIGGERED ALERT BANNER ── */}
            {currentStatus === 'triggered' && (
              <div className="animate-pulse rounded-2xl border-2 border-rose-500 bg-rose-950/80 p-5 shadow-lg shadow-rose-900/40">
                <p className="text-xl font-black text-rose-300">
                  ⚠️ DEVICE STOLEN — Slot {selectedSlot.code || selectedSlotId}
                </p>
                <p className="mt-1 text-sm text-rose-200/90">
                  Reason: <strong>{reasonLabel(td.trigger_reason)}</strong>
                </p>
                <p className="text-xs text-rose-200/70">
                  Triggered at: {fmtTs(td.triggered_at)} · Baseline: {td.baseline_mm ?? '—'}mm · Last reading: {td.last_reading_mm ?? '—'}mm
                </p>
                <button
                  type="button"
                  onClick={handleDisarm}
                  disabled={busy}
                  className="mt-3 rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-rose-500 disabled:opacity-50"
                >
                  {busy ? 'Processing…' : 'Acknowledge & Disarm'}
                </button>
              </div>
            )}

            {/* ── Live status + heartbeat ── */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900/60">
              <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">Live Status</h2>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <StatusBadge status={currentStatus} />
                <span className="text-xs text-slate-500">
                  Slot: <span className="font-mono font-bold text-sky-300">{selectedSlot.code || selectedSlotId}</span>
                </span>
              </div>

              {/* Heartbeat indicator */}
              <div className="mt-3 flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">ESP32 Heartbeat:</span>
                <HeartbeatDot td={td} now={tick} />
              </div>

              {td.armed_at && currentStatus === 'armed' && (
                <p className="mt-2 text-[11px] text-slate-500">Armed since: {fmtTs(td.armed_at)}</p>
              )}
              {td.baseline_mm != null && td.baseline_mm > 0 && (
                <p className="mt-1 text-[11px] text-slate-500">
                  TOF Baseline: <span className="font-mono font-bold text-cyan-300">{td.baseline_mm}mm</span>
                  {td.last_reading_mm != null && <> · Last reading: <span className="font-mono text-amber-200">{td.last_reading_mm}mm</span></>}
                </p>
              )}
              {td.tamper_deviation_mm != null && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Thresholds: deviation={td.tamper_deviation_mm}mm · erratic={td.erratic_threshold_mm}mm · duration={td.trigger_duration_ms}ms
                </p>
              )}
            </div>

            {/* ── Baseline calibration ── */}
            <div className="rounded-2xl border border-cyan-200 bg-white p-4 dark:border-cyan-800/50 dark:bg-slate-900/60">
              <h2 className="text-sm font-bold text-cyan-700 dark:text-cyan-300">📐 TOF Baseline</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                The ESP32 measures the resting distance to the wall/floor. Theft detection flags deviations from this baseline.
              </p>

              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700/50 dark:bg-slate-800/40">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">Current baseline</p>
                <p className="mt-1 font-mono text-lg font-black text-amber-700 dark:text-amber-200">
                  {td.baseline_mm != null && td.baseline_mm > 0 ? `${td.baseline_mm} mm` : 'Not calibrated'}
                </p>
                {td.calibrated_at && (
                  <p className="mt-0.5 text-[10px] text-slate-500">Calibrated: {fmtTs(td.calibrated_at)}</p>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCalibrate}
                  disabled={busy}
                  className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-cyan-500 disabled:opacity-50"
                >
                  {busy ? 'Sending…' : '📡 Calibrate Now (via ESP32)'}
                </button>
                <p className="text-[10px] text-slate-500">ESP32 takes 5 TOF readings, averages them, writes result back.</p>
              </div>
            </div>

            {/* ── Arming controls ── */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900/60">
              <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">Arming Controls</h2>

              {isOccupied && (
                <div className="mt-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  ⚠️ This slot is currently <strong>occupied</strong>. You cannot arm theft detection while a vehicle is parked.
                </div>
              )}

              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-400">
                    Sensitivity preset
                    <select
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                      value={manualOverride ? 'custom' : preset}
                      onChange={(e) => {
                        if (e.target.value === 'custom') {
                          setManualOverride(true)
                        } else {
                          setManualOverride(false)
                          setPreset(e.target.value)
                        }
                      }}
                    >
                      <option value="low">Low — tolerant (300mm / 200mm / 4s)</option>
                      <option value="medium">Medium — balanced (200mm / 150mm / 2s)</option>
                      <option value="high">High — sensitive (100mm / 80mm / 1s)</option>
                      <option value="custom">Custom (manual override)</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-end">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={manualOverride}
                      onChange={(e) => setManualOverride(e.target.checked)}
                      className="h-4 w-4 rounded accent-amber-400"
                    />
                    Manual override
                  </label>
                </div>
              </div>

              {manualOverride && (
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Tamper deviation (mm)
                    <input
                      type="number" step="10" min="50" max="1000"
                      value={tamperDev}
                      onChange={(e) => setTamperDev(parseInt(e.target.value) || 200)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Erratic threshold (mm stddev)
                    <input
                      type="number" step="10" min="20" max="500"
                      value={erraticThresh}
                      onChange={(e) => setErraticThresh(parseInt(e.target.value) || 150)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                  </label>
                  <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Trigger duration (ms)
                    <input
                      type="number" step="500" min="500" max="10000"
                      value={triggerDuration}
                      onChange={(e) => setTriggerDuration(parseInt(e.target.value) || 2000)}
                      className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                    />
                  </label>
                </div>
              )}

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleArm}
                  disabled={busy || isOccupied || currentStatus === 'armed'}
                  className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-black text-white shadow-md shadow-emerald-900/30 transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy ? 'Processing…' : '🛡️ ARM'}
                </button>
                <button
                  type="button"
                  onClick={handleDisarm}
                  disabled={busy || currentStatus === 'disarmed'}
                  className="rounded-xl border-2 border-rose-500/60 bg-rose-950/30 px-6 py-3 text-sm font-black text-rose-300 shadow-sm transition hover:bg-rose-900/40 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy ? 'Processing…' : '🔓 DISARM'}
                </button>
              </div>

              {msg && (
                <p className={`mt-2 text-xs font-semibold ${msg.startsWith('Failed') ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {msg}
                </p>
              )}
            </div>

            {/* ── Alert history ── */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700/70 dark:bg-slate-900/60">
              <h2 className="text-sm font-bold text-slate-700 dark:text-slate-300">Alert History</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Past theft alerts for slot {selectedSlot.code || selectedSlotId}. Data from <code className="font-mono text-[10px] text-sky-400">theft_alerts</code> collection.
              </p>

              {alerts.length === 0 ? (
                <p className="mt-3 rounded-lg border border-slate-700/50 bg-slate-800/30 px-3 py-4 text-center text-xs text-slate-500">
                  No alerts recorded for this slot yet.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto rounded-lg border border-slate-700/50">
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                    <thead className="border-b border-slate-600/60 bg-slate-800/60 text-[10px] uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Triggered at</th>
                        <th className="px-3 py-2">Reason</th>
                        <th className="px-3 py-2">Baseline (mm)</th>
                        <th className="px-3 py-2">Reading (mm)</th>
                        <th className="px-3 py-2">Resolved</th>
                        <th className="px-3 py-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/40">
                      {alerts.map((a) => (
                        <tr key={a.id} className={a.resolved ? 'opacity-60' : 'bg-rose-950/20'}>
                          <td className="px-3 py-2 font-mono text-slate-200">{fmtTs(a.triggered_at)}</td>
                          <td className="px-3 py-2 text-amber-200">{reasonLabel(a.trigger_reason)}</td>
                          <td className="px-3 py-2 font-mono text-cyan-200">{a.baseline_mm ?? '—'}</td>
                          <td className="px-3 py-2 font-mono text-amber-200">{a.last_reading_mm ?? '—'}</td>
                          <td className="px-3 py-2">
                            {a.resolved ? (
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">Yes</span>
                            ) : (
                              <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">No</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            {!a.resolved && (
                              <button
                                type="button"
                                onClick={() => handleResolve(a.id)}
                                className="rounded-md border border-emerald-500/40 bg-emerald-950/30 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-900/40"
                              >
                                Mark Resolved
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {!selectedSlotId && (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-700/50 dark:bg-slate-900/30">
            <p className="text-lg font-bold text-slate-500">Select a parking bay above to begin</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-600">You can arm, disarm, calibrate baseline, and view alert history per slot.</p>
          </div>
        )}
      </div>
    </div>
  )
}
