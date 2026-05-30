import { useMemo, useState } from 'react'
import { isAfter, startOfMonth, subDays } from 'date-fns'
import { useUserApp } from '../lib/UserAppContext'
import { istDateTime } from '../lib/time'
import SessionCard from '../components/SessionCard'
import PageTransition from '../components/PageTransition'

export default function ParkingHistory() {
  const { sessions } = useUserApp()
  const [tab, setTab] = useState('all')
  const [lim, setLim] = useState(12)
  const filtered = useMemo(() => {
    const now = new Date()
    const from = tab === 'week' ? subDays(now, 7) : tab === 'month' ? startOfMonth(now) : null
    return sessions.filter((s) => !from || isAfter(s.entry_time?.toDate?.() || new Date(0), from))
  }, [sessions, tab])
  const shown = filtered.slice(0, lim)
  return (
    <PageTransition>
      <section className="pt-4">
        <h1 className="text-xl font-black text-white">Parking History</h1>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {['all', 'week', 'month'].map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`h-10 rounded-xl text-sm ${tab === t ? 'bg-cyan-500 text-slate-900' : 'bg-white/5 text-slate-300'}`}>
              {t === 'all' ? 'All' : t === 'week' ? 'This Week' : 'This Month'}
            </button>
          ))}
        </div>
        {!shown.length && (
          <div className="mt-6 rounded-2xl border border-slate-700/60 bg-white/5 p-5 text-center text-slate-300">
            <p className="text-4xl">🅿️</p>
            <p className="mt-2">No parking history yet</p>
          </div>
        )}
        <div className="mt-3 space-y-2">
          {shown.map((s) => (
            <div key={s.id} className="space-y-2">
              <SessionCard s={s} />
              <div className="rounded-xl bg-slate-900/60 p-2">
                <p className="text-[10px] text-slate-400">{istDateTime(s.entry_time, 'dd MMM')} timeline</p>
                <div className="mt-1 h-4 rounded-full bg-slate-700">
                  <div className="h-4 rounded-full bg-emerald-400" style={{ width: `${Math.min(100, ((s.duration_mins || 0) / (12 * 60)) * 100)}%` }} />
                </div>
              </div>
            </div>
          ))}
        </div>
        {lim < filtered.length && (
          <button onClick={() => setLim((x) => x + 12)} className="mt-3 h-11 w-full rounded-xl border border-cyan-300/35 text-cyan-100">
            Load More
          </button>
        )}
      </section>
    </PageTransition>
  )
}
