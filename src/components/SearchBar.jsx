import { useEffect, useState } from 'react'
import { useDebounce } from '../hooks/useDebounce'
import { collection, query, where, getDocs } from 'firebase/firestore'
import { db, COLLECTIONS } from '../firebase'
import { humanAgo, toDateSafe } from '../lib/utils'
import StatusBadge from './StatusBadge'

/**
 * @param {object} p
 * @param {(plate: string) => void} [p.onPickPlate] — for history / modal navigation
 * @param {() => void} p.onClear
 */
export default function SearchBar({ onPickPlate, onClear, className = '' }) {
  const [q, setQ] = useState('')
  const deb = useDebounce(q.trim(), 500)
  const [loading, setLoading] = useState(false)
  const [rows, setRows] = useState([])

  useEffect(() => {
    let cancelled = false
    if (!deb) {
      setRows([])
      return undefined
    }
    setLoading(true)
    ;(async () => {
      try {
        const ref = collection(db, COLLECTIONS.parkingLogs)
        const r = await getDocs(query(ref, where('plate_number', '==', deb)))
        if (cancelled) return
        const out = r.docs.map((d) => ({ id: d.id, ...d.data() }))
        setRows(out)
      } catch (e) {
        console.error(e)
        if (!cancelled) setRows([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [deb])

  const showClear = q.length > 0

  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm dark:border-slate-700/80 dark:bg-slate-900/80 ${className}`.trim()}
    >
      <div className="mb-2 flex items-center justify-between">
        <div>
          <h2 className="font-['Outfit',sans-serif] text-base font-bold text-slate-900 dark:text-slate-100">
            Plate search
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Exact match on <span className="font-mono">plate_number</span> · 500ms debounce
          </p>
        </div>
        {showClear && (
          <button
            type="button"
            onClick={() => {
              setQ('')
              onClear?.()
            }}
            className="text-xs font-semibold text-sky-600 dark:text-sky-400"
          >
            Clear
          </button>
        )}
      </div>
      <div className="flex gap-2">
        <input
          className="w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:ring-2 focus:ring-sky-500/30 dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-100"
          placeholder="Search a plate (e.g. KA01AB1234)…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        {loading && <span className="self-center text-xs text-slate-500">Searching…</span>}
      </div>
      <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
        {!deb && <p className="text-sm text-slate-500">Type to search the Firestore log.</p>}
        {deb && !loading && rows.length === 0 && (
          <p className="text-sm text-slate-500">No results found for “{deb}”.</p>
        )}
        {rows.map((r) => {
          const ts = toDateSafe(r.processed_at) ?? toDateSafe(r.upload_time)
          return (
            <button
              type="button"
              key={r.id}
              onClick={() => onPickPlate?.(r.plate_number, r.id)}
              className="group flex w-full text-left"
            >
              <div className="flex w-full gap-3 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 transition hover:border-sky-200 hover:bg-sky-50/40 dark:border-slate-700/80 dark:bg-slate-800/40 dark:hover:border-sky-500/40">
                <div className="h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200/80 dark:border-slate-600/80">
                  {r.image_url ? (
                    <img
                      src={r.image_url}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[10px] text-slate-400">No image</div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="break-all font-mono text-sm font-bold text-slate-900 group-hover:underline dark:text-slate-100">
                    {r.plate_number}
                  </p>
                  <div className="mt-1">
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {humanAgo(ts)}
                    {r.device_id ? <span> · {r.device_id}</span> : null}
                  </p>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
