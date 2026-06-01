import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { collection, onSnapshot, query, where, orderBy, limit, getDoc, doc } from 'firebase/firestore'
import { useAuth } from '../context/AuthContext'
import { useMaster } from '../hooks/useMaster'
import { db, COLLECTIONS } from '../firebase'
import Navbar from '../components/Navbar'
import HistoryDrawer from '../components/HistoryDrawer'
import RvcePrideBar from '../components/lot/RvcePrideBar'
import CampusMap from '../components/lot/CampusMap'
import SlotLiveBoard from '../components/lot/SlotLiveBoard'
import FindGuidePanel from '../components/lot/FindGuidePanel'
import SlotFocusPanel from '../components/lot/SlotFocusPanel'
import LotStaysTable from '../components/lot/LotStaysTable'
import SlotManager from '../components/lot/SlotManager'
import SlotGroupedFeed from '../components/lot/SlotGroupedFeed'
import LotHeatmaps from '../components/lot/LotHeatmaps'

const LOG_CAP = 400

export default function LotIntelligence() {
  const { isAuthed, user, loading: authL } = useAuth()
  const { isMaster, masterErr } = useMaster()
  const [slots, setSlots] = useState(/** @type {any[]} */ ([]))
  const [logDocs, setLogDocs] = useState(/** @type {import('firebase/firestore').QueryDocumentSnapshot[] | null} */ (null))
  const [selected, setSelected] = useState(/** @type {string | null} */ (null))
  const [historyPlate, setHistoryPlate] = useState(/** @type {string | null} */ (null))
  const [modal, setModal] = useState(/** @type {null | { id: string, data: object }} */ (null))
  const [showHeat, setShowHeat] = useState(true)
  /** Real-time captures for the selected slot only (`parking_images/<slot_id>/…` in Storage). */
  const [slotLogDocs, setSlotLogDocs] = useState(/** @type {import('firebase/firestore').QueryDocumentSnapshot[] | null} */ (null))

  useEffect(() => {
    return onSnapshot(
      collection(db, COLLECTIONS.parkingSlots),
      (s) => {
        const a = s.docs.map((d) => ({ id: d.id, ...d.data() }))
        a.sort(
          (x, y) =>
            (x.order ?? 0) - (y.order ?? 0) || String(x.code || '').localeCompare(String(y.code || ''))
        )
        setSlots(a)
        setSelected((sel) => (sel && a.some((x) => x.id === sel) ? sel : a[0]?.id ?? null))
      },
      (e) => console.error('slots', e)
    )
  }, [])

  useEffect(() => {
    const q1 = query(
      collection(db, COLLECTIONS.parkingLogs),
      orderBy('processed_at', 'desc'),
      limit(LOG_CAP)
    )
    return onSnapshot(
      q1,
      (s) => setLogDocs(s.docs),
      (e) => {
        console.error('logs for lot', e)
        setLogDocs([])
      }
    )
  }, [])

  useEffect(() => {
    if (!selected) {
      setSlotLogDocs(null)
      return undefined
    }
    const sl = (slots || []).find((x) => x.id === selected)
    if (!sl) {
      setSlotLogDocs(null)
      return undefined
    }
    const code = String(sl.code || '').trim().toUpperCase()
    const dev = String(sl.device_id || '').trim().toUpperCase()
    let q
    if (code) {
      q = query(
        collection(db, COLLECTIONS.parkingLogs),
        where('slot_id', '==', code),
        orderBy('processed_at', 'desc'),
        limit(80)
      )
    } else if (dev) {
      q = query(
        collection(db, COLLECTIONS.parkingLogs),
        where('device_id', '==', dev),
        orderBy('processed_at', 'desc'),
        limit(80)
      )
    } else {
      setSlotLogDocs(null)
      return undefined
    }
    return onSnapshot(
      q,
      (snap) => setSlotLogDocs(snap.docs),
      (e) => {
        console.error('slot-scoped parking_logs', e)
        setSlotLogDocs([])
      }
    )
  }, [selected, slots])

  const selectedSlot = useMemo(
    () => (slots || []).find((a) => a.id === selected) || null,
    [slots, selected]
  )

  const slotByDevice = useMemo(() => {
    const m = new Map()
    for (const s of slots || []) {
      if (!s.device_id) continue
      const raw = String(s.device_id).trim()
      if (!raw) continue
      m.set(raw, s)
      m.set(raw.toUpperCase(), s)
    }
    return m
  }, [slots])

  const heatByDevice = useMemo(() => {
    const m = new Map()
    for (const d of logDocs || []) {
      const x = d.data?.() || {}
      const k = String(x.device_id || x.slot_id || '')
        .trim()
        .toUpperCase()
      if (!k) continue
      m.set(k, (m.get(k) || 0) + 1)
    }
    return m
  }, [logDocs])

  const filteredLogDocs = useMemo(() => {
    if (!selected || !logDocs) return logDocs || []
    const sl = (slots || []).find((x) => x.id === selected)
    if (!sl) return logDocs
    const dev = sl.device_id
    const code = sl.code || sl.id
    return logDocs.filter((d) => {
      const x = d.data?.() || {}
      const sid = String(x.slot_id || '').toUpperCase()
      const dv = String(x.device_id || '').toUpperCase()
      const c = String(code || '').toUpperCase()
      const dvSlot = String(dev || '').toUpperCase()
      return (sid && c && sid === c) || (dvSlot && dv === dvSlot)
    })
  }, [logDocs, slots, selected])

  /** Prefer Firestore listener scoped to `slot_id` / `device_id` for the selected bay (real-time). */
  const focusLogDocs = useMemo(() => {
    if (!selected) return logDocs || []
    return slotLogDocs ?? filteredLogDocs
  }, [selected, slotLogDocs, filteredLogDocs, logDocs])

  if (authL) {
    return <div className="p-4 text-slate-500">…</div>
  }
  if (!isAuthed) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="min-h-screen w-full max-w-full">
      <Navbar />
      {masterErr && (
        <p className="bg-amber-900/30 px-3 py-1 text-center text-[10px] text-amber-200/90">{masterErr}</p>
      )}
      <div className="mx-auto max-w-[1500px] space-y-4 px-3 py-4 sm:px-4">
        <RvcePrideBar />
        <p className="text-center text-[9px] text-slate-500">
          {user?.email} · slot layout + map pins enabled{isMaster ? ' (master)' : ''}
        </p>
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="space-y-3">
            <SlotLiveBoard
              slots={slots}
              logDocs={logDocs || []}
              onPickSlot={(id) => setSelected(id)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-white/70 px-3 py-1.5 text-xs dark:border-slate-700/60 dark:bg-slate-900/40">
              <span className="text-slate-500 dark:text-slate-400">
                Map heat overlay shows where the cars are clustering.
              </span>
              <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  className="accent-amber-500"
                  checked={showHeat}
                  onChange={(e) => setShowHeat(e.target.checked)}
                />
                Heatmap
              </label>
            </div>
            <CampusMap
              slots={slots}
              highlightId={selected}
              onMarkerPick={({ id }) => setSelected(id)}
              showHeat={showHeat}
              heatByDevice={heatByDevice}
            />
            <SlotGroupedFeed
              slots={slots}
              logDocs={logDocs || []}
              selectedId={selected}
              onPickSlot={(id) => setSelected(id)}
            />
          </div>
          <div className="space-y-3">
            <FindGuidePanel
              slots={slots}
              selectedId={selected}
              onSelect={(id) => setSelected(id)}
            />
            <SlotFocusPanel
              slot={selectedSlot}
              logDocs={focusLogDocs}
              onOpenHistory={(p) => setHistoryPlate(p)}
            />
            <LotHeatmaps logDocs={logDocs || []} slots={slots} />
            <LotStaysTable
              logDocs={focusLogDocs}
              slotByDevice={slotByDevice}
            />
            <SlotManager canEdit={isAuthed} />
          </div>
        </div>
      </div>
      <HistoryDrawer
        plate={historyPlate}
        onClose={() => setHistoryPlate(null)}
        onSelectDoc={async (id) => {
          setHistoryPlate(null)
          const s = await getDoc(doc(db, COLLECTIONS.parkingLogs, id))
          if (s.exists()) {
            setModal({ id, data: s.data() })
          }
        }}
      />
      {modal && (
        <div
          className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-2"
          onClick={() => setModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-600/50 dark:bg-slate-900"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Log {modal.id}</h3>
            {modal.data?.image_url && (
              <img
                className="mt-2 max-h-64 w-full object-contain"
                src={modal.data.image_url}
                alt="preview"
              />
            )}
            <pre className="mt-1 max-w-full overflow-x-auto text-[8px] text-slate-500 dark:text-slate-400">
              {JSON.stringify(modal.data, null, 0)}
            </pre>
            <button type="button" onClick={() => setModal(null)} className="mt-2 text-sky-600 dark:text-sky-400">Close</button>
          </div>
        </div>
      )}
    </div>
  )
}
