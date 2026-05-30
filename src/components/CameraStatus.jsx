import { useEffect, useMemo, useState } from 'react'
import { ref, onValue } from 'firebase/database'
import { rtdb, RTDB_CAMERAS_PATH, db, COLLECTIONS } from '../firebase'
import { collection, query, where, onSnapshot, Timestamp } from 'firebase/firestore'
import { endOfDay, startOfDay } from 'date-fns'

const ONLINE_MS = 2 * 60 * 1000

function isOnlineTs(ts) {
  if (ts == null) return false
  const t = Number(ts)
  if (!t) return false
  return Date.now() - t < ONLINE_MS
}

export default function CameraStatus() {
  const [cams, setCams] = useState(/** @type {Record<string, { last_seen: number }>} */ ({}))
  const [err, setErr] = useState(null)
  const [byDevice, setByDevice] = useState(/** @type {Record<string, number>} */ ({}))

  useEffect(() => {
    const r1 = ref(rtdb, RTDB_CAMERAS_PATH)
    return onValue(
      r1,
      (s) => {
        const v = s.val() || {}
        setErr(null)
        const o = /** @type {Record<string, { last_seen: number }>} */ ({})
        for (const [k, n] of Object.entries(v)) {
          const t = n && typeof n === 'object' ? n.last_seen : n
          const nts = typeof t === 'number' && !Number.isNaN(t) ? t : 0
          o[k] = { last_seen: nts }
        }
        setCams(o)
      },
      (e) => {
        console.error(e)
        setErr('Realtime DB issue — verify databaseURL in firebase.js and rules.')
      }
    )
  }, [])

  useEffect(() => {
    const t0 = Timestamp.fromDate(startOfDay(new Date()))
    const t1 = Timestamp.fromDate(endOfDay(new Date()))
    const col = collection(db, COLLECTIONS.parkingLogs)
    const qn = query(col, where('processed_at', '>=', t0), where('processed_at', '<=', t1))
    return onSnapshot(
      qn,
      (snap) => {
        const m = /** @type {Record<string, number>} */ ({})
        snap.forEach((d) => {
          const did = d.data().device_id
          if (did) m[did] = (m[did] || 0) + 1
        })
        setByDevice(m)
      },
      () => {}
    )
  }, [])

  const entries = useMemo(() => Object.keys(cams).sort(), [cams])

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm dark:border-slate-700/60 dark:bg-slate-900/50">
      <h3 className="mb-0.5 font-['Outfit',sans-serif] text-base font-bold text-slate-900 dark:text-slate-100">Cameras</h3>
      <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono">/{RTDB_CAMERAS_PATH}/&lt;device_id&gt;/last_seen</span> · 2m online rule
        {err && <span className="mt-1 block text-amber-500">{err}</span>}
      </p>
      <div className="grid gap-2">
        {entries.length === 0 && !err && (
          <p className="text-sm text-slate-500">
            No Realtime camera nodes. From firmware, set <span className="font-mono">/cameras/…/last_seen</span> after
            upload.
          </p>
        )}
        {entries.map((id) => {
          const raw = cams[id]?.last_seen
          const online = isOnlineTs(raw)
          const n = byDevice[id] ?? 0
          return (
            <div
              key={id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50/80 px-3 py-2 dark:border-slate-600/50 dark:bg-slate-800/30"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-sm font-bold text-slate-900 dark:text-slate-100">{id}</p>
                <p className="text-xs text-slate-500">
                  {raw ? new Date(raw).toLocaleString() : 'no heartbeat'}
                </p>
                <p className="text-[10px] text-slate-400">Images today · {n}</p>
              </div>
              <div className="flex items-center gap-1.5">
                {online && (
                  <span
                    className="camera-live-dot h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_2px_rgba(16,185,129,0.35)]"
                    title="last_seen < 2 minutes"
                  />
                )}
                <span
                  className={
                    online
                      ? 'rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-200 ring-1 ring-emerald-500/20'
                      : 'rounded-md bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-800 dark:text-rose-200 ring-1 ring-rose-500/20'
                  }
                >
                  {online ? 'Online' : 'Offline'}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
