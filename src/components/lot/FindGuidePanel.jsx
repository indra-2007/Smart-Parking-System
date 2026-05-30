import { useMemo, useState } from 'react'
import { formatSlotLabel } from '../../lib/slotAnalytics'

/**
 * @param {Array<any>} slots
 * @param {string | null} selectedId
 * @param {(id: string) => void} onSelect
 */
export default function FindGuidePanel({ slots, selectedId, onSelect }) {
  const s = useMemo(
    () => (slots || []).find((a) => a.id === selectedId) || null,
    [slots, selectedId]
  )
  const [q, setQ] = useState('')

  const gmaps = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(String(lat) + "," + String(lng))}`

  const list = (slots || []).filter((a) => {
    const h = (a.code + ' ' + a.name + ' ' + a.zone + ' ' + a.map_note)
      .toLowerCase()
      .includes(q.toLowerCase())
    return a.active !== false && h
  })

  return (
    <div className="space-y-3 rounded-2xl border border-sky-500/20 bg-gradient-to-b from-sky-950/30 to-slate-900/40 p-3">
      <div>
        <h3 className="text-sm font-extrabold text-sky-100/95">Find &amp; guide</h3>
        <p className="text-[10px] text-slate-500">Pick a bay to copy walking notes + open the pin in Google Maps — perfect for viva demos.</p>
        <input
          className="mt-1 w-full rounded border border-slate-600/40 bg-slate-950/40 px-2 py-1.5 text-xs"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Filter slot, zone, note…"
        />
        <div className="mt-1 flex max-h-28 flex-wrap gap-1 overflow-y-auto">
          {list.map((x) => (
            <button
              key={x.id}
              type="button"
              onClick={() => onSelect(x.id)}
              className={
                (selectedId === x.id
                  ? 'ring-1 ring-amber-400/80 '
                  : '') + ' rounded-md bg-slate-800/60 px-1.5 py-0.5 text-[9px] font-mono'
              }
            >
              {x.code || x.id}
            </button>
          ))}
        </div>
      </div>
      {s && (
        <div className="space-y-2 rounded border border-amber-500/20 bg-amber-500/5 p-2 text-xs text-amber-100/90">
          <p className="text-[10px] text-amber-200/70">Selected · {formatSlotLabel(s)}</p>
          <p className="whitespace-pre-wrap text-[11px]">
            {s.map_note || 'Masters: add a walking hint for visitors — “after the canteen arch…”'}
          </p>
          {s.location?.lat && s.location?.lng && (
            <a
              className="inline-block rounded bg-amber-200/20 px-2 py-0.5 font-extrabold"
              target="_blank"
              rel="noreferrer"
              href={gmaps(s.location.lat, s.location.lng)}
            >
              Open in Google Maps ↗
            </a>
          )}
          {(!s.location?.lat || !s.location?.lng) && (
            <p className="text-[9px] text-rose-200/80">Masters: set Lng/Lat in slot record for route sharing.</p>
          )}
        </div>
      )}
    </div>
  )
}
