import { useMemo } from 'react'
import { humanAgo, toDateSafe, statusChipClass } from '../../lib/utils'
import { formatSlotLabel } from '../../lib/slotAnalytics'

/**
 * Groups parking_logs by slot_id (preferred) or device_id and renders compact per-slot tiles
 * with the latest plate, status, and capture image. Click a tile to focus that slot.
 *
 * @param {object} p
 * @param {Array<any>} p.slots
 * @param {import('firebase/firestore').QueryDocumentSnapshot[]} p.logDocs
 * @param {string | null} [p.selectedId]
 * @param {(slotId: string) => void} [p.onPickSlot]
 */
export default function SlotGroupedFeed({ slots, logDocs, selectedId, onPickSlot }) {
  const groups = useMemo(() => {
    const slotByDevice = new Map()
    const slotByCode = new Map()
    for (const s of slots || []) {
      if (s.device_id) slotByDevice.set(String(s.device_id).trim().toUpperCase(), s)
      if (s.code) slotByCode.set(String(s.code).trim().toUpperCase(), s)
      if (s.id) slotByCode.set(String(s.id).trim().toUpperCase(), s)
    }
    const m = new Map()
    for (const s of slots || []) {
      m.set(s.id, { slot: s, items: [], total: 0, latest: null })
    }
    for (const d of logDocs || []) {
      const x = d.data?.() || {}
      const sid = String(x.slot_id || '')
        .trim()
        .toUpperCase()
      const dev = String(x.device_id || '')
        .trim()
        .toUpperCase()
      const slot = (sid && slotByCode.get(sid)) || (dev && slotByDevice.get(dev)) || null
      const key = slot?.id || sid || dev
      if (!key) continue
      const g = m.get(key) || { slot, items: [], total: 0, latest: null }
      g.slot = g.slot || slot
      g.total += 1
      const t = toDateSafe(x.processed_at) ?? toDateSafe(x.upload_time)
      const item = { id: d.id, t, x }
      if (g.items.length < 3) g.items.push(item)
      if (!g.latest || (t && (!g.latest.t || t > g.latest.t))) g.latest = item
      m.set(key, g)
    }
    return [...m.values()]
      .filter((g) => g.slot)
      .sort((a, b) => {
        const ta = a.latest?.t?.getTime() || 0
        const tb = b.latest?.t?.getTime() || 0
        if (tb !== ta) return tb - ta
        return (a.slot?.order ?? 0) - (b.slot?.order ?? 0)
      })
  }, [slots, logDocs])

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 text-left shadow-sm dark:border-slate-600/40 dark:bg-slate-900/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-['Outfit',sans-serif] text-base font-extrabold text-slate-900 dark:text-slate-100">
            Live data by slot ID
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Every detection is bucketed under its <code className="text-[10px]">slot_id</code> (or matched
            device) — exactly mirroring the storage folder layout.
          </p>
        </div>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {groups.length === 0 && (
          <p className="col-span-full text-sm text-slate-500">
            No detections yet. Once an ESP32 uploads to{' '}
            <code className="text-[10px]">parking_images/&lt;slot_id&gt;/</code>, the slot will appear here.
          </p>
        )}
        {groups.map((g) => {
          const x = g.latest?.x || {}
          const isSel = g.slot?.id === selectedId
          return (
            <button
              key={g.slot.id}
              type="button"
              onClick={() => onPickSlot?.(g.slot.id)}
              className={
                'group rounded-xl border p-2.5 text-left transition ' +
                (isSel
                  ? 'border-amber-500/70 bg-amber-500/10 ring-1 ring-amber-500/40'
                  : 'border-slate-200/70 bg-slate-50/40 hover:border-sky-500/40 dark:border-slate-700/60 dark:bg-slate-800/30')
              }
            >
              <div className="flex items-center justify-between gap-1">
                <div className="min-w-0">
                  <p className="truncate font-['Outfit',sans-serif] text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    {g.slot.code || g.slot.id}
                  </p>
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {formatSlotLabel(g.slot)} · {g.slot.device_id || '—'}
                  </p>
                </div>
                <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-mono text-sky-700 dark:text-sky-300">
                  {g.total}×
                </span>
              </div>

              <div className="mt-2 flex items-center gap-2">
                {x.image_url ? (
                  <img
                    src={x.image_url}
                    alt={x.plate_number || 'capture'}
                    className="h-12 w-16 rounded object-cover"
                  />
                ) : (
                  <div className="grid h-12 w-16 place-items-center rounded bg-slate-200/60 text-[9px] text-slate-500 dark:bg-slate-800/60">
                    no img
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-sm font-bold text-slate-900 dark:text-slate-100">
                    {x.plate_number || '—'}
                  </p>
                  <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                    {g.latest?.t ? humanAgo(g.latest.t) : 'no data'}
                  </p>
                  {x.status && (
                    <span className={'mt-0.5 inline-block rounded-full px-1.5 py-0.5 text-[9px] ' + statusChipClass(x.status)}>
                      {x.status}
                    </span>
                  )}
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
