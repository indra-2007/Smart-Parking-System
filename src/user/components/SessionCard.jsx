import { Link } from 'react-router-dom'
import StatusBadge from './StatusBadge'
import { feeForMinutes, inr, istDateTime } from '../lib/time'

export default function SessionCard({ s }) {
  const mins = s.duration_mins || 0
  const fee = s.fee ?? feeForMinutes(mins)
  return (
    <div className="rounded-2xl border border-cyan-300/20 bg-white/5 p-3">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-white">{istDateTime(s.entry_time, 'EEE, dd MMM')}</p>
        <StatusBadge status={s.status} />
      </div>
      <p className="mt-1 text-xs text-slate-300">
        {istDateTime(s.entry_time, 'hh:mm a')} → {s.exit_time ? istDateTime(s.exit_time, 'hh:mm a') : 'Still parked'}
      </p>
      <p className="text-xs text-slate-400">Duration: {Math.floor(mins / 60)}h {mins % 60}m</p>
      <p className="mt-1 text-lg font-extrabold text-cyan-200">{inr(fee)}</p>
      <Link to={`/user/receipt/${s.id}`} className="mt-2 inline-flex h-10 items-center rounded-xl bg-cyan-500/20 px-3 text-xs font-bold text-cyan-100">
        View Receipt
      </Link>
    </div>
  )
}
