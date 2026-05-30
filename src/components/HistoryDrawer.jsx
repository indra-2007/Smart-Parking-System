import { useEffect, useState } from 'react'
import { collection, query, where, orderBy, onSnapshot, getDocs } from 'firebase/firestore'
import { db, COLLECTIONS } from '../firebase'
import { toDateSafe } from '../lib/utils'
import { format } from 'date-fns'
import StatusBadge from './StatusBadge'

/**
 * @param {object} p
 * @param {string | null} p.plate
 * @param {() => void} p.onClose
 * @param {(id: string) => void} [p.onSelectDoc]
 */
export default function HistoryDrawer({ plate, onClose, onSelectDoc }) {
  const [rows, setRows] = useState([])
  const [err, setErr] = useState(null)

  useEffect(() => {
    if (!plate) {
      setRows([])
      return undefined
    }
    const ref = collection(db, COLLECTIONS.parkingLogs)
    const q1 = query(ref, where('plate_number', '==', plate), orderBy('processed_at', 'asc'))
    const unsubscribe = onSnapshot(
      q1,
      (snap) => {
        setErr(null)
        setRows(
          snap.docs.map((d) => ({
            id: d.id,
            ...d.data()
          }))
        )
      },
      (e) => {
        console.error(e)
        setErr(e?.message || 'Index or permission error. Check composite on plate + processed_at.')
        ;(async () => {
          try {
            const snap = await getDocs(query(ref, where('plate_number', '==', plate)))
            const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
            arr.sort(
              (a, b) =>
                (toDateSafe(a.processed_at)?.getTime() || 0) -
                (toDateSafe(b.processed_at)?.getTime() || 0)
            )
            setRows(arr)
          } catch {
            setRows([])
          }
        })()
      }
    )
    return () => unsubscribe()
  }, [plate])

  if (!plate) return null
  const first = rows[0]
  const last = rows[rows.length - 1]
  const tFirst = toDateSafe(first?.processed_at)
  const tLast = toDateSafe(last?.processed_at)

  return (
    <div className="modal-backdrop fixed inset-0 z-40" onClick={onClose}>
      <aside
        className="drawer-panel absolute right-0 top-0 flex h-full w-full max-w-md flex-col border-l border-slate-200/70 bg-white shadow-2xl dark:border-slate-600/50 dark:bg-asphalt-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200/60 px-4 py-3 dark:border-slate-700/50">
          <div>
            <h2 className="font-['Outfit',sans-serif] text-lg font-bold text-slate-900 dark:text-slate-100">Vehicle path</h2>
            <p className="font-['JetBrains_Mono',monospace] text-sm text-slate-500">{plate}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-500">
            ✕
          </button>
        </div>
        {err && <p className="px-4 py-1 text-xs text-amber-600 dark:text-amber-400">{err}</p>}
        <div className="shrink-0 space-y-1 border-b border-slate-200/50 px-4 py-2 text-xs text-slate-500 dark:border-slate-700/50 dark:text-slate-400">
          <p>
            <span className="text-slate-400">First seen · </span>
            {tFirst ? format(tFirst, 'PPpp') : '—'}
          </p>
          <p>
            <span className="text-slate-400">Last seen · </span>
            {tLast ? format(tLast, 'PPpp') : '—'}
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {rows.length === 0 && <p className="text-sm text-slate-500">No visit records.</p>}
          {rows.length > 0 && (
            <ol className="relative border-s border-slate-200/80 pl-4 dark:border-slate-600/50">
              {rows.map((r) => {
                const t = toDateSafe(r.processed_at) ?? toDateSafe(r.upload_time)
                return (
                  <li key={r.id} className="relative mb-4 last:mb-0">
                    <span
                      className="absolute -left-1.5 top-1.5 h-2.5 w-2.5 -translate-x-[0.2rem] rounded-full bg-sky-500 ring-4 ring-white dark:bg-sky-400 dark:ring-asphalt-900"
                    />
                    <div className="ml-1 flex cursor-pointer gap-2 rounded-lg border border-transparent p-2 transition hover:border-slate-200 hover:bg-slate-50/80 dark:hover:border-slate-600 dark:hover:bg-slate-800/50">
                      <button
                        type="button"
                        className="h-12 w-16 overflow-hidden rounded-md border border-slate-200/60 dark:border-slate-600/50"
                        onClick={() => onSelectDoc?.(r.id)}
                        aria-label="Open capture"
                      >
                        {r.image_url ? (
                          <img
                            src={r.image_url}
                            alt=""
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <span className="text-[9px]">—</span>
                        )}
                      </button>
                      <div>
                        <p className="text-xs text-slate-500">{t ? format(t, 'PPp') : '—'}</p>
                        <div className="mt-0.5">
                          <StatusBadge status={r.status} />
                        </div>
                        <p className="mt-0.5 text-[10px] font-mono text-slate-400">
                          {r.device_id}
                        </p>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      </aside>
    </div>
  )
}
