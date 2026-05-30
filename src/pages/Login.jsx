import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

export default function Login() {
  const { isAuthed, login, loading } = useAuth()
  const { mode, toggle } = useTheme()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">Checking session…</div>
    )
  }
  if (isAuthed) {
    return <Navigate to="/" replace />
  }

  const onSubmit = async (e) => {
    e.preventDefault()
    setErr(null)
    setBusy(true)
    try {
      await login(email.trim(), password)
    } catch (er) {
      setErr(er?.message || 'Login failed. Check credentials and Firebase rules.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center p-4">
      <button onClick={toggle} className="absolute right-6 top-6 rounded-full bg-white p-3 text-slate-800 shadow-md hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition">
        {mode === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode'}
      </button>
      
      <div className="w-full max-w-md overflow-hidden rounded-[2rem] border border-slate-200/60 bg-white shadow-2xl shadow-sky-900/10 transition-colors dark:border-slate-700 dark:bg-asphalt-900 dark:shadow-black/50">
        <div className="bg-gradient-to-br from-sky-500 to-indigo-600 px-8 py-10 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGNpcmNsZSBjeD0iMiIgY3k9IjIiIHI9IjEiIGZpbGw9InJnYmEoMjU1LDI1NSwyNTUsMC4xNSkiLz48L3N2Zz4=')] opacity-50" />
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-white/20 text-4xl font-black text-white shadow-inner backdrop-blur-sm relative z-10 border border-white/30">P</div>
          <h1 className="text-3xl font-black tracking-tight text-white relative z-10">SmartPark Command</h1>
          <p className="mt-2 text-sm text-sky-100 relative z-10 font-medium tracking-wide">AUTHORIZED PERSONNEL ONLY</p>
        </div>
        
        <div className="p-8">
          <form className="space-y-5" onSubmit={onSubmit}>
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Email Address</label>
              <input
                type="email"
                className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-asphalt-800 dark:text-slate-100 dark:focus:border-sky-500 placeholder-slate-400 dark:placeholder-slate-500"
                autoComplete="email"
                placeholder="admin@smartpark.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">Password</label>
              <input
                type="password"
                className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-sky-500 focus:bg-white dark:border-slate-700 dark:bg-asphalt-800 dark:text-slate-100 dark:focus:border-sky-500 placeholder-slate-400 dark:placeholder-slate-500"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {err && <div className="rounded-xl bg-rose-500/10 p-3.5 text-sm font-medium text-rose-600 dark:text-rose-400 border border-rose-500/20">{err}</div>}
            <button
              type="submit"
              disabled={busy}
              className="mt-6 w-full rounded-xl bg-sky-600 py-4 text-sm font-black uppercase tracking-wide text-white shadow-lg shadow-sky-600/30 transition hover:bg-sky-500 hover:shadow-sky-500/40 disabled:opacity-70"
            >
              {busy ? 'Authenticating…' : 'Access System'}
            </button>
          </form>
        </div>
      </div>
      <p className="mt-8 text-center text-[11px] font-medium tracking-widest text-slate-400 uppercase">Project: smart-park-v2</p>
    </div>
  )
}
