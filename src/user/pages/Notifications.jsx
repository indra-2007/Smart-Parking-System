import { useAuth } from '../../context/AuthContext'
import { dismissNotification, markAllRead } from '../lib/data'
import { useUserApp } from '../lib/UserAppContext'
import { istDateTime } from '../lib/time'
import PageTransition from '../components/PageTransition'

export default function Notifications() {
  const { user } = useAuth()
  const { notifications } = useUserApp()
  return (
    <PageTransition>
      <section className="pt-4">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-black text-white">Notifications</h1>
          <button onClick={() => markAllRead(user.uid)} className="text-xs font-bold text-cyan-300">Mark all as read</button>
        </div>
        <div className="mt-3 space-y-2">
          {notifications.map((n) => (
            <div key={n.id} className={`rounded-xl border p-3 ${n.read ? 'border-slate-700/60 bg-white/5 opacity-70' : 'border-cyan-400/40 bg-cyan-500/10'}`}>
              <p className="text-sm font-semibold">{n.message}</p>
              <p className="text-[11px] text-slate-300">{istDateTime(n.created_at)}</p>
              <button onClick={() => dismissNotification(user.uid, n.id)} className="mt-1 text-xs text-rose-300">Dismiss</button>
            </div>
          ))}
          {!notifications.length && <p className="text-sm text-slate-400">No notifications yet.</p>}
        </div>
      </section>
    </PageTransition>
  )
}
