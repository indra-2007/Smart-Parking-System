import { useAnimatedNumber } from '../hooks/useAnimatedNumber'

const Card = ({ title, subtitle, value, accent }) => {
  const n = useAnimatedNumber(typeof value === 'number' && !Number.isNaN(value) ? value : 0)
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br p-4 shadow-sm dark:border-slate-700/60 ${accent}`}
    >
      <div className="pointer-events-none absolute -right-4 -top-2 h-24 w-24 rounded-full bg-white/5 blur-2xl" />
      <p className="text-xs font-medium uppercase tracking-wide text-slate-600/90 dark:text-slate-300/80">
        {title}
      </p>
      <p className="mt-1 font-['Outfit',sans-serif] text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50 sm:text-3xl">
        {n}
        {title.includes('Rate') && '%'}
      </p>
      {subtitle && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {subtitle}
        </p>
      )}
    </div>
  )
}

const RateCard = ({ value }) => {
  const n = useAnimatedNumber(typeof value === 'number' && !Number.isNaN(value) ? Math.min(100, value) : 0)
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-violet-50/90 to-white p-4 shadow-sm dark:border-slate-700/60 dark:from-violet-500/20 dark:to-asphalt-800`}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-slate-600/90 dark:text-slate-300/80">
        Detection rate
      </p>
      <p className="mt-1 font-['Outfit',sans-serif] text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50 sm:text-3xl">
        {n}
        <span className="text-base font-semibold">%</span>
      </p>
      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Detected / total (all time)</p>
    </div>
  )
}

export default function StatCards({ total, today, ratePct, cameras, loading }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Card
        title="Total detections"
        subtitle="All time in parking_logs"
        value={total}
        accent="from-cyan-50/90 to-white dark:from-cyan-500/20 dark:to-asphalt-800"
      />
      <Card
        title="Today's detections"
        subtitle="Local day window"
        value={today}
        accent="from-emerald-50/90 to-white dark:from-emerald-500/20 dark:to-asphalt-800"
      />
      <RateCard value={ratePct} />
      <Card
        title="Active cameras"
        subtitle="Unique device_ids seen today"
        value={cameras}
        accent="from-amber-50/90 to-white dark:from-amber-500/15 dark:to-asphalt-800"
      />
      {loading && (
        <div className="col-span-full flex items-center justify-center text-xs text-slate-500">
          <span className="mr-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-slate-200 border-t-slate-500" />
          Refreshing counters from Firestore…
        </div>
      )}
    </div>
  )
}
