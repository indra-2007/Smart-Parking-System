import { format } from 'date-fns'
import { toSortedRows, buildStayGroups } from '../../lib/slotAnalytics'

/**
 * @param {import('firebase/firestore').QueryDocumentSnapshot[]} logDocs
 * @param {Map<string, any>} slotByDevice
 */
export default function LotStaysTable({ logDocs, slotByDevice }) {
  const rows = toSortedRows(logDocs)
  const stays = buildStayGroups(rows, slotByDevice)
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200/50 bg-white/5 p-2 dark:border-slate-600/20">
      <h3 className="mb-1 text-sm font-extrabold text-slate-100">Parked sessions</h3>
      <p className="mb-2 text-[9px] text-slate-500">Merge rule: same plate+sensor within 2h → one “stay”.</p>
      <table className="w-full min-w-full border-separate text-left text-[10px]">
        <thead>
          <tr className="text-slate-500">
            <th className="p-0.5">Slot</th>
            <th className="p-0.5">Plate</th>
            <th className="p-0.5">In</th>
            <th className="p-0.5">Out</th>
            <th className="p-0.5">Mins</th>
            <th className="p-0.5">🔥</th>
          </tr>
        </thead>
        <tbody>
          {stays.length === 0 && (
            <tr>
              <td colSpan={6} className="p-2 text-slate-500">
                No data yet. Feed parking_logs to light this table.
              </td>
            </tr>
          )}
          {[...stays]
            .slice(-20)
            .reverse()
            .map((g, i) => (
            <tr
              // eslint-disable-next-line react/no-array-index-key
              key={`${g.plate}-${g.inAt?.getTime?.() || i}`}
              className="border-t border-slate-500/20 text-slate-200"
            >
              <td className="max-w-[6rem] truncate p-0.5 align-top" title={g.slotName}>
                {g.slotName}
              </td>
              <td className="p-0.5 font-mono">{g.plate}</td>
              <td className="p-0.5">{g.inAt ? format(g.inAt, 'd MMM HH:mm') : '—'}</td>
              <td className="p-0.5">{g.outAt ? format(g.outAt, 'd MMM HH:mm') : '—'}</td>
              <td className="p-0.5 font-mono text-amber-200/90">{g.spanMin} min</td>
              <td className="p-0.5">{g.open ? <span className="text-emerald-400">●</span> : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
