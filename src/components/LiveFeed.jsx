import { useEffect, useRef, useState } from 'react'
import { onSnapshot, query, orderBy, limit, collection } from 'firebase/firestore'
import { db, COLLECTIONS } from '../firebase'
import { humanAgo, toDateSafe } from '../lib/utils'
import StatusBadge from './StatusBadge'

const FEED_LIMIT = 50

/**
 * @param {object} p
 * @param {Set<string> | undefined} p.watchSet
 * @param {(e: { docId: string, plate: string, reason?: string, status: string }) => void} p.onWatchHit
 * @param {(pl: string) => void} p.onOpenHistory
 * @param {(row: { id: string, data: object }) => void} p.onSelectRow
 * @param {() => void} [p.onStreamUpdate] — e.g. refresh global counters
 * @param {{ slot_id?: string | null, device_id?: string | null } | null} [p.slotFilter] — restrict to a slot
 */
export default function LiveFeed({ watchSet, onWatchHit, onOpenHistory, onSelectRow, onStreamUpdate, slotFilter }) {
  const [rows, setRows] = useState([])
  const [newIds, setNewIds] = useState(new Set())
  const [flashIds, setFlashIds] = useState(new Set())
  const prevStatus = useRef(new Map())
  const prevIdSet = useRef(new Set())
  const firstSnapshot = useRef(true)
  const watchSetRef = useRef(watchSet)
  const onWatchHitRef = useRef(onWatchHit)
  watchSetRef.current = watchSet
  onWatchHitRef.current = onWatchHit
  const onStreamRef = useRef(onStreamUpdate)
  onStreamRef.current = onStreamUpdate

  useEffect(() => {
    const col = collection(db, COLLECTIONS.parkingLogs)
    const q = query(col, orderBy('processed_at', 'desc'), limit(FEED_LIMIT))
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const out = []
        const nextMap = new Map()
        const isFirst = firstSnapshot.current

        snap.forEach((d) => {
          const data = d.data()
          out.push({ id: d.id, data })
          const st = String(data.status || '')
          const o = prevStatus.current.get(d.id)
          nextMap.set(d.id, st)
          const isNewId = !prevIdSet.current.has(d.id)
          // Firmware writes status=detected immediately (no pending). Still flash new rows.
          const shouldFlashDetected =
            (o === 'pending' && st === 'detected') || (st === 'detected' && isNewId && !isFirst)
          if (shouldFlashDetected) {
            setFlashIds((f) => new Set(f).add(d.id))
            setTimeout(
              () =>
                setFlashIds((f) => {
                  const n = new Set(f)
                  n.delete(d.id)
                  return n
                }),
              1300
            )
          }
        })

        const newDocIds = []
        snap.forEach((d) => {
          if (!prevIdSet.current.has(d.id)) {
            newDocIds.push(d.id)
            if (!isFirst) {
              const p = d.data()
              if (watchSetRef.current?.has(String(p.plate_number || '').toUpperCase())) {
                onWatchHitRef.current?.({
                  docId: d.id,
                  plate: String(p.plate_number),
                  reason: 'watchlist',
                  status: String(p.status || '')
                })
              }
            }
          }
        })

        prevIdSet.current = new Set(snap.docs.map((d) => d.id))
        if (newDocIds.length) {
          setNewIds((c) => new Set([...c, ...newDocIds]))
          setTimeout(
            () =>
              setNewIds((cur) => {
                const n = new Set(cur)
                newDocIds.forEach((i) => n.delete(i))
                return n
              }),
            500
          )
        }
        if (isFirst) firstSnapshot.current = false
        prevStatus.current = nextMap
        setRows(out)
        onStreamRef.current?.()
      },
      (err) => console.error('Feed listener error', err)
    )
    return () => {
      firstSnapshot.current = true
      prevIdSet.current = new Set()
      prevStatus.current = new Map()
      unsubscribe()
    }
  }, [])

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-0 shadow-sm dark:border-slate-700/80 dark:bg-slate-900/60">
      <div className="border-b border-slate-200/60 px-4 py-3 dark:border-slate-700/80">
        <h2 className="font-['Outfit',sans-serif] text-base font-bold text-slate-900 dark:text-slate-100">
          Live entry log
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {FEED_LIMIT} most recent by <span className="font-mono">processed_at</span> · onSnapshot
        </p>
      </div>
      <div className="max-h-[min(60vh,520px)] divide-y divide-slate-200/70 overflow-y-auto dark:divide-slate-700/80">
        {rows.length === 0 && (
          <p className="p-4 text-sm text-slate-500">Waiting for the first log…</p>
        )}
        {rows
          .filter(({ data }) => {
            if (!slotFilter) return true
            const sid = String(data?.slot_id || '')
              .trim()
              .toUpperCase()
            const dev = String(data?.device_id || '')
              .trim()
              .toUpperCase()
            const fsid = String(slotFilter.slot_id || '')
              .trim()
              .toUpperCase()
            const fdev = String(slotFilter.device_id || '')
              .trim()
              .toUpperCase()
            const matchSid = !!fsid && sid === fsid
            const matchDev = !!fdev && dev === fdev
            return matchSid || matchDev
          })
          .map(({ id, data }) => {
          const plate = data.plate_number
          const watch = watchSet?.has(String(plate || '').toUpperCase())
          const t = toDateSafe(data.processed_at) ?? toDateSafe(data.upload_time)
          const isNew = newIds.has(id)
          const isFlash = flashIds.has(id)
          return (
            <button
              type="button"
              key={id}
              onClick={() => onSelectRow({ id, data })}
              className={[
                'group flex w-full max-w-full gap-3 p-3 text-left transition',
                isNew && 'feed-row-enter',
                isFlash && 'feed-row-flash',
                watch
                  ? 'bg-rose-50/60 hover:bg-rose-100/50 dark:bg-rose-500/20 dark:hover:bg-rose-500/25'
                  : 'hover:bg-sky-50/30 dark:hover:bg-slate-800/60'
              ].join(' ')}
            >
              <div className="h-20 w-28 shrink-0 overflow-hidden rounded-lg border border-slate-200/80 bg-slate-200/20 dark:border-slate-600/60">
                {data.image_url ? (
                  <img
                    src={data.image_url}
                    alt="Vehicle"
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">
                    No image
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2">
                  <span
                    role="link"
                    tabIndex={0}
                    onClick={(e) => {
                      e.stopPropagation()
                      if (plate) onOpenHistory?.(String(plate))
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && plate) onOpenHistory(String(plate))
                    }}
                    className="max-w-full cursor-pointer break-all font-['JetBrains_Mono',monospace] text-lg font-bold text-slate-900 hover:text-sky-600 group-hover:underline dark:text-slate-50 dark:hover:text-sky-300"
                  >
                    {String(plate || '— NO PLATE —')}
                  </span>
                  {watch && (
                    <span className="shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase text-rose-200 ring-1 ring-rose-500/30">
                      Watch
                    </span>
                  )}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <StatusBadge status={data.status} />
                  <span>{humanAgo(t)}</span>
                  {data.slot_id && (
                    <span className="rounded bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-700 dark:text-amber-300">
                      slot:{String(data.slot_id)}
                    </span>
                  )}
                  {data.device_id && (
                    <span className="font-mono text-slate-600 dark:text-slate-300">· {data.device_id}</span>
                  )}
                  {data.seq_index != null && (
                    <span className="font-mono text-[10px] text-slate-500">#{data.seq_index}</span>
                  )}
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
