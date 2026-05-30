import { formatDistanceToNow } from 'date-fns'
import { toDateSafe } from '../../lib/utils'
import { lastLogPerSlotKeysFromDocs, formatSlotLabel } from '../../lib/slotAnalytics'

/**
 * @param {Array<any>} slots
 * @param {import('firebase/firestore').QueryDocumentSnapshot[]} logDocs
 */
export default function SlotLiveBoard({ slots, logDocs, onPickSlot }) {
  const byKey = lastLogPerSlotKeysFromDocs(logDocs)
  const pickLatest = (s) => {
    const code = String(s.code || '').toUpperCase()
    const dev = String(s.device_id || '').toUpperCase()
    const o = (dev && byKey.get(dev)) || (code && byKey.get(code)) || null
    if (o) return o
    if (dev) {
      for (const [k, v] of byKey) {
        if (k && String(k).toLowerCase() === String(dev).toLowerCase()) return v
      }
    }
    return null
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-slate-900/40 p-3 shadow-inner dark:border-slate-600/30">
      <h3 className="font-['Outfit',sans-serif] text-sm font-extrabold text-slate-100">
        Live lot matrix · {slots?.length || 0} wired bays
      </h3>
      <p className="text-[10px] text-slate-500">Pulses when a new plate hits that sensor box.</p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {(slots || [])
          .filter((s) => s && s.active !== false)
          .map((s) => {
            const o = pickLatest(s)
            const d = o?.x
            const t = o && d && (toDateSafe(d.processed_at) || toDateSafe(d.upload_time))
            return (
              <button
                type="button"
                key={s.id}
                onClick={() => onPickSlot?.(s.id)}
                className="group flex w-full text-left"
              >
                <div
                  className="flex w-full items-center gap-2 overflow-hidden rounded-xl border border-slate-600/40 bg-slate-950/40 p-2 transition group-hover:border-sky-500/30 group-hover:bg-slate-800/30"
                >
                  <div className="h-12 w-14 overflow-hidden rounded-lg border border-slate-500/20 bg-slate-800/60">
                    {d?.image_url ? (
                      <img
                        src={d.image_url}
                        alt=""
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-[7px] text-slate-500">No feed</div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-mono text-sm font-extrabold text-slate-100">{s.code || s.id}</p>
                    <p className="truncate text-[9px] text-slate-400">{formatSlotLabel(s)}</p>
                    <p className="text-[9px] text-amber-200/90">
                      {o ? (
                        <>
                          <span className="font-mono">{(d && d.plate_number) || '—'}</span> ·{' '}
                          {t
                            ? formatDistanceToNow(t, { addSuffix: true })
                            : '—'}
                        </>
                      ) : (
                        <span className="text-slate-500">No activity yet</span>
                      )}
                    </p>
                  </div>
                  {t && Date.now() - t.getTime() < 2 * 60 * 1000 && (
                    <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500 shadow ring-2 ring-emerald-500/20" title="active" />
                  )}
                </div>
              </button>
            )
          })}
        {(!slots || slots.length === 0) && (
          <p className="col-span-full p-2 text-sm text-amber-200/80">Masters: define parking_slots so this matrix can render.</p>
        )}
      </div>
    </div>
  )
}
