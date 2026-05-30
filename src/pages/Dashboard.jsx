import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  collection,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  getCountFromServer,
  getDocs,
  Timestamp,
  getDoc,
  doc
} from 'firebase/firestore'
import { endOfDay, startOfDay, subDays } from 'date-fns'
import { useAuth } from '../context/AuthContext'
import { db, COLLECTIONS } from '../firebase'
import { toDateSafe, playAlertBeep } from '../lib/utils'
import Navbar from '../components/Navbar'
import SearchBar from '../components/SearchBar'
import StatCards from '../components/StatCards'
import Charts from '../components/Charts'
import LiveFeed from '../components/LiveFeed'
import PlateModal from '../components/PlateModal'
import HistoryDrawer from '../components/HistoryDrawer'
import CameraStatus from '../components/CameraStatus'
import SlotManager from '../components/lot/SlotManager'

const STATS_DEBOUNCE_MS = 800

function useDebouncedCallback(fn, delay) {
  const t = useRef(null)
  return useCallback(
    (...args) => {
      if (t.current) clearTimeout(t.current)
      t.current = setTimeout(() => {
        t.current = null
        fn(...args)
      }, delay)
    },
    [fn, delay]
  )
}

export default function Dashboard() {
  const { isAuthed, user, loading: authL } = useAuth()
  const [watchSet, setWatchSet] = useState(new Set())
  const [weekLogs, setWeekLogs] = useState(/** @type {Array<{ at: Date | null, status: string }>} */ ([]))
  const [stats, setStats] = useState({ total: 0, today: 0, rate: 0, cameras: 0 })
  const [statsLoading, setStatsLoading] = useState(true)
  const [selected, setSelected] = useState(/** @type {null | { id: string, data: object }} */ (null))
  const [historyPlate, setHistoryPlate] = useState(/** @type {string | null} */ (null))
  const [alert, setAlert] = useState(/** @type {null | { plate: string, reason?: string }} */ (null))
  const [slots, setSlots] = useState(/** @type {Array<any>} */ ([]))
  const [slotPick, setSlotPick] = useState(/** @type {string} */ (''))

  const dayStart = useMemo(() => startOfDay(new Date()), [])
  const dayEnd = useMemo(() => endOfDay(new Date()), [])

  const t0 = useMemo(() => Timestamp.fromDate(dayStart), [dayStart])
  const t1 = useMemo(() => Timestamp.fromDate(dayEnd), [dayEnd])

  const weekFrom = useMemo(() => Timestamp.fromDate(subDays(new Date(), 7)), [])

  useEffect(() => {
    return onSnapshot(collection(db, COLLECTIONS.watchlist), (s) => {
      const w = new Set()
      s.forEach((d) => {
        const p = d.data().plate_number
        if (p) w.add(String(p).toUpperCase())
      })
      setWatchSet(w)
    })
  }, [])

  useEffect(() => {
    return onSnapshot(collection(db, COLLECTIONS.parkingSlots), (s) => {
      const a = s.docs.map((d) => ({ id: d.id, ...d.data() }))
      a.sort(
        (x, y) =>
          (x.order ?? 0) - (y.order ?? 0) || String(x.code || '').localeCompare(String(y.code || ''))
      )
      setSlots(a)
    })
  }, [])

  const slotFilter = useMemo(() => {
    if (!slotPick) return null
    const sl = slots.find((s) => s.id === slotPick)
    if (!sl) return null
    const slot_id = String(sl.code || sl.id || '')
      .trim()
      .toUpperCase()
    const device_id = sl.device_id
      ? String(sl.device_id)
          .trim()
          .toUpperCase()
      : null
    return { slot_id, device_id }
  }, [slots, slotPick])

  const loadStats = useCallback(async () => {
    setStatsLoading(true)
    try {
      const cref = collection(db, COLLECTIONS.parkingLogs)
      const [totalAll, detAll, todayC] = await Promise.all([
        getCountFromServer(cref),
        getCountFromServer(query(cref, where('status', '==', 'detected'))),
        getCountFromServer(query(cref, where('processed_at', '>=', t0), where('processed_at', '<=', t1)))
      ])
      const total = totalAll.data().count
      const det = detAll.data().count
      const todayN = todayC.data().count
      const tSnap = await getDocs(
        query(cref, where('processed_at', '>=', t0), where('processed_at', '<=', t1), limit(2000))
      )
      const devices = new Set()
      tSnap.forEach((d) => {
        const i = d.data().device_id
        if (i) devices.add(i)
      })
      setStats({
        total,
        today: todayN,
        rate: total > 0 ? (det / total) * 100 : 0,
        cameras: devices.size
      })
    } catch (e) {
      console.error('Stats', e)
    } finally {
      setStatsLoading(false)
    }
  }, [t0, t1])

  const debouncedLoadStats = useDebouncedCallback(loadStats, STATS_DEBOUNCE_MS)
  const onFeedTick = useCallback(() => {
    debouncedLoadStats()
  }, [debouncedLoadStats])

  useEffect(() => {
    if (authL) return
    if (!isAuthed) return
    void loadStats()
  }, [authL, isAuthed, loadStats])

  useEffect(() => {
    const col = collection(db, COLLECTIONS.parkingLogs)
    const wq = query(col, where('processed_at', '>=', weekFrom), orderBy('processed_at', 'desc'), limit(2000))
    return onSnapshot(
      wq,
      (s) => {
        const r = s.docs.map((d) => {
          const m = d.data()
          return {
            at: toDateSafe(m.processed_at) ?? toDateSafe(m.upload_time),
            status: String(m.status || 'undetected')
          }
        })
        setWeekLogs(r)
        debouncedLoadStats()
      },
      (e) => {
        console.warn('Week chart window listener:', e)
      }
    )
  }, [weekFrom, debouncedLoadStats])

  const onWatchHit = useCallback((ev) => {
    setAlert({ plate: ev.plate, reason: 'Watchlist' })
    playAlertBeep()
  }, [])

  if (authL) {
    return <div className="p-4 text-slate-500">Loading…</div>
  }
  if (!isAuthed) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="min-h-screen w-full max-w-full">
      {alert && (
        <div className="border-b-4 border-rose-500 bg-rose-600/95 px-3 py-3 text-center text-rose-50">
          <p className="text-sm font-extrabold sm:text-base">
            WATCHLIST: <span className="font-['JetBrains_Mono',monospace] text-lg">{alert.plate}</span> on camera
            now.
          </p>
          <button
            type="button"
            className="mt-2 rounded-md bg-rose-900/50 px-3 py-1 text-xs font-bold uppercase"
            onClick={() => setAlert(null)}
          >
            Dismiss
          </button>
        </div>
      )}
      <Navbar />
      <div className="mx-auto w-full max-w-[1400px] space-y-4 px-4 py-4">
        <div className="text-left">
          <h1 className="font-['Outfit',sans-serif] text-2xl font-extrabold sm:text-3xl">
            <span className="bg-gradient-to-r from-sky-400 to-indigo-400 bg-clip-text text-transparent">SmartPark</span>{' '}
            <span className="text-slate-900 dark:text-slate-100">live lot intelligence</span>
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Signed in as {user?.email} · <span className="font-mono">parking_logs</span> onSnapshot
          </p>
          <Link
            to="/lot"
            className="mt-3 inline-flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/15 to-sky-500/10 px-4 py-2.5 text-sm font-bold text-amber-900/95 shadow-sm transition hover:border-amber-400/50 dark:text-amber-100/90"
          >
            <span className="text-lg">🅿</span> Open <span className="text-amber-600 dark:text-amber-300">RVCE Smart Lot</span> — map, per-bay cams, dwell
          </Link>
        </div>
        <div className="grid gap-4 lg:grid-cols-[1fr,320px]">
          <div className="space-y-4">
            <SearchBar onPickPlate={(p) => setHistoryPlate(p)} onClear={() => {}} />
            <StatCards
              total={stats.total}
              today={stats.today}
              ratePct={stats.rate}
              cameras={stats.cameras}
              loading={statsLoading}
            />
            <Charts weekLogs={weekLogs} />
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/70 px-3 py-2 text-xs shadow-sm dark:border-slate-700/60 dark:bg-slate-900/40">
              <label className="font-bold text-slate-700 dark:text-slate-200">View by slot ID</label>
              <select
                className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs dark:border-slate-600 dark:bg-slate-800"
                value={slotPick}
                onChange={(e) => setSlotPick(e.target.value)}
              >
                <option value="">All slots</option>
                {slots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {(s.code || s.id) + (s.device_id ? ` · ${s.device_id}` : '')}
                  </option>
                ))}
              </select>
              {slotFilter && (
                <span className="ml-auto rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-700 dark:text-amber-300">
                  filter: slot_id={slotFilter.slot_id}
                </span>
              )}
            </div>
            <LiveFeed
              watchSet={watchSet}
              onWatchHit={onWatchHit}
              onOpenHistory={(pl) => setHistoryPlate(pl)}
              onSelectRow={setSelected}
              onStreamUpdate={onFeedTick}
              slotFilter={slotFilter}
            />
          </div>
          <div className="space-y-4">
            <CameraStatus />
            <SlotManager canEdit={isAuthed} />
            <div className="rounded-2xl border border-slate-200/80 bg-sky-50/30 p-4 text-xs text-slate-500 dark:border-slate-600/30 dark:bg-slate-800/20 dark:text-slate-400">
              <p>
                <strong>ESP32</strong> uploads to{' '}
                <code className="text-[10px] text-sky-700 dark:text-sky-300">parking_images/&lt;slot_id&gt;/&lt;seq&gt;_&lt;LOC&gt;.jpg</code>.
                Use the slot editor above to lock each <code className="text-[10px]">slot_id</code> to a real GPS pin.
              </p>
            </div>
          </div>
        </div>
      </div>
      <PlateModal
        open={!!selected}
        row={selected}
        isAdmin={!!isAuthed}
        onClose={() => setSelected(null)}
        onSaveSuccess={(patch) =>
          setSelected((s) => (s ? { ...s, data: { ...s.data, ...patch } } : s))
        }
      />
      <HistoryDrawer
        plate={historyPlate}
        onClose={() => setHistoryPlate(null)}
        onSelectDoc={async (id) => {
          setHistoryPlate(null)
          const s = await getDoc(doc(db, COLLECTIONS.parkingLogs, id))
          if (s.exists()) {
            setSelected({ id, data: s.data() })
          }
        }}
      />
    </div>
  )
}
