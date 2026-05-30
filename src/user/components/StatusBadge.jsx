export default function StatusBadge({ status }) {
  const cls =
    status === 'parked'
      ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
      : status === 'exited'
        ? 'bg-slate-500/20 text-slate-300 ring-slate-500/30'
        : status === 'detected'
          ? 'bg-cyan-500/15 text-cyan-300 ring-cyan-500/30'
          : 'bg-amber-500/15 text-amber-300 ring-amber-500/30'
  return <span className={`rounded-full px-2 py-1 text-[10px] font-bold ring-1 ${cls}`}>{status || 'pending'}</span>
}
