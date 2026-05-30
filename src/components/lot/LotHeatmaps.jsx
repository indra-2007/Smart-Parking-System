import { useMemo } from 'react'
import { toDateSafe } from '../../lib/utils'
import { formatSlotLabel } from '../../lib/slotAnalytics'

const HOURS = Array.from({ length: 24 }, (_, h) => h)
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** map [0..1] → tailwind-ish hsl color (sky→amber→rose). */
function heatColor(v) {
  const t = Math.max(0, Math.min(1, v))
  if (t < 0.0001) return 'rgba(148,163,184,0.10)'
  const hue = 200 - 200 * t
  const lit = 70 - 25 * t
  return `hsl(${hue.toFixed(0)} 92% ${lit.toFixed(0)}% / ${0.55 + 0.4 * t})`
}

/**
 * @param {object} p
 * @param {import('firebase/firestore').QueryDocumentSnapshot[]} p.logDocs
 * @param {Array<any>} p.slots
 */
export default function LotHeatmaps({ logDocs, slots }) {
  const { matrix, max, perSlot, slotMax, total } = useMemo(() => {
    const m = Array.from({ length: 7 }, () => new Array(24).fill(0))
    const ps = new Map()
    let mx = 0
    let smx = 0
    let tot = 0
    for (const d of logDocs || []) {
      const x = d.data?.() || {}
      const t = toDateSafe(x.processed_at) ?? toDateSafe(x.upload_time)
      if (!t) continue
      const dy = t.getDay()
      const hr = t.getHours()
      m[dy][hr] += 1
      mx = Math.max(mx, m[dy][hr])
      tot += 1
      const dev = String(x.device_id || '')
      if (dev) {
        const v = (ps.get(dev) || 0) + 1
        ps.set(dev, v)
        if (v > smx) smx = v
      }
    }
    return { matrix: m, max: mx, perSlot: ps, slotMax: smx, total: tot }
  }, [logDocs])

  const slotRows = useMemo(() => {
    return (slots || [])
      .map((s) => ({ s, c: (s.device_id && perSlot.get(s.device_id)) || 0 }))
      .sort((a, b) => b.c - a.c)
  }, [slots, perSlot])

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 text-left shadow-sm dark:border-slate-600/40 dark:bg-slate-900/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-['Outfit',sans-serif] text-base font-extrabold text-slate-900 dark:text-slate-100">
            Lot heat map
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Activity density across hours of day, days of week, and per slot — all derived from{' '}
            <code className="text-[10px]">parking_logs</code> in real time.
          </p>
        </div>
        <span className="text-[10px] text-slate-500">{total.toLocaleString()} events sampled</span>
      </div>

      <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200/70 dark:border-slate-700/60">
        <table className="min-w-[640px] w-full border-collapse text-[10px]">
          <thead>
            <tr className="text-slate-500 dark:text-slate-400">
              <th className="sticky left-0 bg-white/90 px-2 py-1 text-left dark:bg-slate-900/70">Day / Hour</th>
              {HOURS.map((h) => (
                <th key={h} className="px-1 py-1 text-center font-mono">{h.toString().padStart(2, '0')}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {DAYS.map((d, di) => (
              <tr key={d}>
                <th className="sticky left-0 bg-white/90 px-2 py-1 text-left text-slate-700 dark:bg-slate-900/70 dark:text-slate-200">
                  {d}
                </th>
                {HOURS.map((h) => {
                  const v = matrix[di][h]
                  const t = max > 0 ? v / max : 0
                  return (
                    <td
                      key={h}
                      className="border border-white/50 dark:border-slate-900/40"
                      title={`${d} ${h.toString().padStart(2, '0')}:00 — ${v} events`}
                      style={{ background: heatColor(t), height: 18, width: 22 }}
                    >
                      <span className="sr-only">{v}</span>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
        <span>Cooler = quiet</span>
        <div className="h-2 flex-1 min-w-[120px] max-w-[280px] rounded-full bg-gradient-to-r from-[hsl(200,92%,70%)] via-[hsl(100,92%,55%)] to-[hsl(0,92%,45%)]" />
        <span>Hotter = heavy traffic</span>
      </div>

      <h4 className="mt-4 font-['Outfit',sans-serif] text-sm font-extrabold text-slate-900 dark:text-slate-100">
        Per-slot intensity
      </h4>
      <p className="text-[10px] text-slate-500 dark:text-slate-400">
        Sorted by detections in the live window — drives capacity planning and camera priority.
      </p>
      <ul className="mt-2 space-y-1.5">
        {slotRows.length === 0 && <li className="text-xs text-slate-500">No data yet.</li>}
        {slotRows.map(({ s, c }) => {
          const t = slotMax > 0 ? c / slotMax : 0
          return (
            <li key={s.id} className="flex items-center gap-2">
              <span className="w-44 shrink-0 truncate text-xs text-slate-700 dark:text-slate-200" title={formatSlotLabel(s)}>
                <span className="font-mono font-bold">{s.code || s.id}</span>
                <span className="ml-1 text-[10px] text-slate-500">{s.device_id || '—'}</span>
              </span>
              <div className="relative flex-1 h-3 rounded-full bg-slate-200/70 dark:bg-slate-800/70">
                <div
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${(t * 100).toFixed(1)}%`, background: heatColor(Math.max(0.05, t)) }}
                />
              </div>
              <span className="w-12 text-right font-mono text-[11px] text-slate-700 dark:text-slate-200">{c}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
