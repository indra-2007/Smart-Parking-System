const MAP = {
  detected: {
    className: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-500/30'
  },
  pending: {
    className: 'bg-amber-100 text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-500/30'
  },
  undetected: {
    className: 'bg-slate-200 text-slate-700 ring-1 ring-slate-300 dark:bg-slate-500/20 dark:text-slate-200 dark:ring-slate-500/30'
  },
  error: {
    className: 'bg-rose-100 text-rose-800 ring-1 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-500/30'
  }
}

export function statusBadgeClass(status) {
  return (MAP[status] ?? MAP.undetected).className
}

export default function StatusBadge({ status, className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${statusBadgeClass(
        status
      )} ${className}`.trim()}
    >
      {String(status || 'undetected').replaceAll('_', ' ')}
    </span>
  )
}
