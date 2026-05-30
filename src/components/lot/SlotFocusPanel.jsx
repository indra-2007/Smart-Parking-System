import { useMemo } from 'react'
import { format } from 'date-fns'
import { toDateSafe } from '../../lib/utils'

function slotMatchesLog(slot, x) {
  if (!slot) return false
  const code = String(slot.code || '').toUpperCase().trim()
  const dev = String(slot.device_id || '').toUpperCase().trim()
  const sid = String(x.slot_id || '').toUpperCase().trim()
  const dv = String(x.device_id || '').toUpperCase().trim()
  return (code && sid === code) || (dev && dv === dev) || (code && dv === code) || (dev && sid === dev)
}

/**
 * @param {any} slot
 * @param {import('firebase/firestore').QueryDocumentSnapshot[]} logDocs — slot-filtered preferred (see LotIntelligence)
 */
export default function SlotFocusPanel({ slot, logDocs, onOpenHistory }) {
  const recent = useMemo(() => {
    if (!slot) return []
    return (logDocs || [])
      .filter((d) => slotMatchesLog(slot, d.data() || {}))
      .slice(0, 24)
  }, [slot, logDocs])

  const last = recent[0]
  const d = last ? last.data() : null
  const t = d && (toDateSafe(d.processed_at) || toDateSafe(d.upload_time))
  const feed = slot?.camera_feed_url || d?.image_url
  const isHls = feed && /\.(m3u8)(\?|$)/.test(String(feed).toLowerCase())
  const looksLikeImg = feed && /\.(jpe?g|png|gif|webp|mjpe?g?)(\?|$)/i.test(String(feed))
  const isHttp = feed && /^https?:/i.test(String(feed))

  const thumbs = useMemo(() => recent.filter((doc) => doc.data()?.image_url).slice(0, 12), [recent])

  return (
    <div className="rounded-2xl border border-slate-600/40 bg-slate-900/30 p-3 text-left text-xs">
      <h3 className="text-sm font-extrabold text-slate-100">Per-slot view — {slot?.code || 'pick a bay'}</h3>
      {slot && (
        <>
          <p className="text-[9px] text-slate-500">
            Storage path <span className="font-mono">parking_images/{String(slot.code || slot.device_id || '…')}/</span>
          </p>
          <div className="mt-1 overflow-hidden rounded-lg border border-slate-500/20 bg-slate-950/60" style={{ minHeight: 180 }}>
            {feed && isHls ? (
              <p className="p-2 text-amber-200/90">
                HLS URL in slot. Use your player page or an MJPEG/HTTPS static image; browsers won’t play every HLS
                out-of-the-box.
              </p>
            ) : feed && isHttp && looksLikeImg ? (
              <img
                className="h-48 w-full object-cover"
                key={String(feed) + (last?.id || '')}
                src={feed}
                alt="Stream or snapshot"
              />
            ) : d?.image_url ? (
              <div className="space-y-1 p-1">
                <p className="px-1 text-[8px] text-amber-200/90">
                  No dedicated stream URL on file — last capture for this slot.
                </p>
                <img
                  className="max-h-64 w-full rounded object-contain"
                  key={d.image_url + (t && t.getTime())}
                  src={d.image_url}
                  alt="last capture"
                />
              </div>
            ) : (
              <p className="p-2 text-rose-200/80">
                Waiting for uploads under this slot’s folder or a matching <span className="font-mono">parking_logs</span>{' '}
                row (<span className="font-mono">slot_id</span> / <span className="font-mono">device_id</span>).
              </p>
            )}
          </div>
          {thumbs.length > 0 && (
            <div className="mt-2">
              <p className="mb-1 text-[9px] font-extrabold text-slate-500">Recent captures (live)</p>
              <div className="flex gap-1 overflow-x-auto pb-1">
                {thumbs.map((doc) => {
                  const m = doc.data() || {}
                  const u = m.image_url
                  const tt = toDateSafe(m.processed_at) || toDateSafe(m.upload_time)
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      className="h-14 w-20 shrink-0 overflow-hidden rounded-md border border-slate-600/50 ring-offset-2 ring-offset-slate-900 hover:ring-2 hover:ring-amber-400/60"
                      title={tt ? format(tt, 'PPp') : doc.id}
                      onClick={() => onOpenHistory?.(String(m.plate_number || ''))}
                    >
                      <img src={u} alt="" className="h-full w-full object-cover" />
                    </button>
                  )
                })}
              </div>
            </div>
          )}
          {d?.plate_number && (
            <button
              type="button"
              className="mt-1 font-mono text-lg font-extrabold text-amber-200/95 hover:underline"
              onClick={() => onOpenHistory?.(String(d.plate_number))}
            >
              {d.plate_number}
            </button>
          )}
          {t && <p className="text-[9px] text-slate-500">Last at {format(t, 'PPpp')}</p>}
        </>
      )}
      <p className="mb-0.5 mt-2 text-[9px] font-extrabold text-slate-500">Recent in this slot</p>
      <ul className="max-h-28 overflow-y-auto text-[9px]">
        {recent.length === 0 && <li className="text-slate-500">—</li>}
        {recent.map((d1) => {
          const m = d1.data()
          const t1 = toDateSafe(m.processed_at) || toDateSafe(m.upload_time)
          return (
            <li
              key={d1.id}
              className="mb-0.5 flex items-center justify-between border-b border-slate-500/20 py-0.5"
            >
              <span className="font-mono">{m.plate_number || '—'}</span>
              <span className="text-slate-500">{t1 ? format(t1, 'MMM d, HH:mm') : '—'}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
