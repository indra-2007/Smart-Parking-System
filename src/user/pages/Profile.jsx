import { useMemo, useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { useAuth } from '../../context/AuthContext'
import { updateEmailPrefs, updateUserName } from '../lib/data'
import { useUserApp } from '../lib/UserAppContext'
import { inr, istDateTime } from '../lib/time'
import PageTransition from '../components/PageTransition'

export default function Profile() {
  const { user, logout, removeAccount, updateName } = useAuth()
  const { userDoc, sessions } = useUserApp()
  const [name, setName] = useState(userDoc?.name || user?.displayName || '')

  const chartData = useMemo(() => {
    const now = new Date()
    const arr = []
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${d.getMonth()}`
      const total = sessions
        .filter((s) => {
          const t = s.entry_time?.toDate?.()
          return t && `${t.getFullYear()}-${t.getMonth()}` === key
        })
        .reduce((a, s) => a + (Number(s.fee) || 0), 0)
      arr.push({ m: d.toLocaleString('en-IN', { month: 'short' }), fee: Math.round(total) })
    }
    return arr
  }, [sessions])

  const thisM = chartData[chartData.length - 1]?.fee || 0
  const prevM = chartData[chartData.length - 2]?.fee || 0
  const diff = prevM - thisM

  const initials = (userDoc?.name || user?.displayName || user?.email || 'U')
    .split(' ')
    .map((s) => s[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <PageTransition>
      <section className="pt-4">
        <h1 className="text-xl font-black text-white">Profile</h1>
        <div className="mt-3 rounded-2xl border border-cyan-400/20 bg-white/5 p-4">
          <div className="flex items-center gap-3">
            <div className="grid h-14 w-14 place-items-center rounded-full bg-cyan-500/25 text-xl font-black">{initials}</div>
            <div className="min-w-0">
              <p className="truncate font-bold">{userDoc?.name || user?.displayName || 'User'}</p>
              <p className="truncate text-xs text-slate-300">{user?.email}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <input value={name} onChange={(e) => setName(e.target.value)} className="h-11 flex-1 rounded-xl bg-slate-900/70 px-3" />
            <button onClick={async () => { await updateUserName(user.uid, name); await updateName(name) }} className="h-11 rounded-xl bg-cyan-500 px-3 font-bold text-slate-900">Save</button>
          </div>
          <p className="mt-2 text-xs text-slate-300">Member since {istDateTime(userDoc?.created_at, 'dd MMM yyyy')}</p>
          <p className="text-xs text-slate-300">Registered vehicles: {userDoc?.vehicles?.length || 0}</p>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!userDoc?.email_notifications} onChange={(e) => updateEmailPrefs(user.uid, e.target.checked)} />
            Email notifications
          </label>
        </div>
        <div className="mt-3 rounded-2xl border border-cyan-400/20 bg-white/5 p-4">
          <p className="font-bold text-cyan-100">Monthly spending</p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <XAxis dataKey="m" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Bar dataKey="fee" fill="#22d3ee" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-emerald-300">{diff > 0 ? `You spent ₹${diff} less than last month 🎉` : `You spent ${inr(-diff)} more than last month`}</p>
        </div>
        <div className="mt-3 grid gap-2">
          <button onClick={logout} className="h-12 rounded-xl bg-slate-800 font-bold text-white">Sign out</button>
          <button
            onClick={async () => {
              if (window.confirm('Delete account permanently?')) await removeAccount()
            }}
            className="h-12 rounded-xl border border-rose-500/40 text-rose-300"
          >
            Delete Account
          </button>
        </div>
      </section>
    </PageTransition>
  )
}
