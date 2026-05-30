import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import PageTransition from '../components/PageTransition'
import { USER_APP_NAME } from '../lib/brand'

export default function UserLogin() {
  const nav = useNavigate()
  const { login, googleLogin } = useAuth()
  const [email, setEmail] = useState('user@gmail.com')
  const [password, setPassword] = useState('user@gmail.com')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      await login(email, password)
      nav('/user/dashboard')
    } catch (x) {
      setErr(x?.message || 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageTransition>
      <div className="relative min-h-screen w-full bg-[#05090f] text-slate-100 flex flex-col justify-center overflow-hidden font-['Outfit',sans-serif]">
        {/* Background Ambient Glows */}
        <div className="absolute top-[-10%] left-[-10%] h-[500px] w-[500px] rounded-full bg-amber-500/10 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] right-[-10%] h-[600px] w-[600px] rounded-full bg-sky-500/10 blur-[150px] pointer-events-none" />

        <section className="relative mx-auto w-full max-w-[1100px] px-6 py-12 xl:px-10 z-10">
          <div className="grid gap-12 lg:grid-cols-[1fr_440px] items-center">
            
            <div className="space-y-8 pr-0 lg:pr-8">
              <div className="inline-flex h-20 w-20 items-center justify-center rounded-[1.5rem] bg-gradient-to-br from-amber-300 to-amber-500 text-4xl font-black text-[#05090f] shadow-[0_0_40px_rgba(251,191,36,0.25)] border border-amber-200/50">
                P
              </div>
              <div>
                <p className="text-sm font-bold tracking-[0.25em] text-amber-400 mb-3 uppercase drop-shadow-md">Welcome to the Driver Portal</p>
                <h1 className="text-5xl md:text-6xl font-black text-white leading-[1.1] tracking-tight">
                  Seamless access to <br/>
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-amber-500">{USER_APP_NAME}</span>
                </h1>
              </div>
              <p className="max-w-lg text-lg text-slate-400 leading-relaxed">
                Experience friction-free parking. Reserve slots instantly, navigate effortlessly, and track your session with intelligent hardware integration.
              </p>
              
              <div className="flex items-center gap-4 pt-4">
                <div className="flex -space-x-4">
                  {[...Array(4)].map((_, i) => (
                    <div key={i} className="h-10 w-10 rounded-full border-2 border-[#05090f] bg-slate-800" style={{ backgroundImage: `url('https://api.dicebear.com/7.x/avataaars/svg?seed=${i}&backgroundColor=1e293b')`, backgroundSize: 'cover' }} />
                  ))}
                </div>
                <p className="text-sm text-slate-400"><span className="font-bold text-white">2,000+</span> drivers joined this week</p>
              </div>
            </div>

            <div className="relative">
              {/* Glassmorphic Form Container */}
              <div className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-8 shadow-2xl shadow-black/50">
                <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
                
                <form onSubmit={onSubmit} className="relative z-10 space-y-6">
                  <div>
                    <h2 className="text-3xl font-bold text-white tracking-tight">Sign In</h2>
                    <p className="text-sm text-slate-400 mt-1">Enter your details to access your dashboard</p>
                  </div>
                  
                  <div className="space-y-5">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider ml-1">Email Address</label>
                      <input 
                        type="email"
                        className="h-14 w-full rounded-2xl border border-white/10 bg-black/40 px-5 text-white placeholder-slate-600 outline-none transition-all focus:border-amber-400/50 focus:bg-black/60 focus:ring-4 focus:ring-amber-400/10 text-base" 
                        placeholder="driver@example.com" 
                        value={email} 
                        onChange={(e) => setEmail(e.target.value)} 
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider ml-1">Password</label>
                      <input 
                        type="password"
                        className="h-14 w-full rounded-2xl border border-white/10 bg-black/40 px-5 text-white placeholder-slate-600 outline-none transition-all focus:border-amber-400/50 focus:bg-black/60 focus:ring-4 focus:ring-amber-400/10 text-base" 
                        placeholder="••••••••" 
                        value={password} 
                        onChange={(e) => setPassword(e.target.value)} 
                        required
                      />
                    </div>
                  </div>
                  
                  {err && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
                      <p className="text-sm font-medium text-rose-400 flex items-center gap-2">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        {err}
                      </p>
                    </div>
                  )}
                  
                  <button disabled={busy} className="h-14 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 font-extrabold text-[#05090f] text-base transition-all hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(251,191,36,0.3)] disabled:opacity-70 disabled:hover:scale-100 flex items-center justify-center gap-2">
                    {busy ? (
                      <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[#05090f]/30 border-t-[#05090f]" />
                    ) : 'Access Dashboard'}
                  </button>
                  
                  <div className="flex items-center gap-4 pt-2">
                    <div className="flex-1 h-px bg-gradient-to-r from-transparent to-white/10"></div>
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">or continue with</span>
                    <div className="flex-1 h-px bg-gradient-to-l from-transparent to-white/10"></div>
                  </div>

                  <button 
                    type="button" 
                    onClick={() => googleLogin().then(() => nav('/user/dashboard')).catch((x) => setErr(x?.message || 'Google login failed'))} 
                    className="h-14 w-full flex items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/5 font-bold text-white transition-all hover:bg-white/10 hover:border-white/20 text-base"
                  >
                    <svg className="w-5 h-5" viewBox="0 0 24 24"><path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                    Google
                  </button>
                </form>
              </div>

              <p className="mt-8 text-center text-sm font-medium text-slate-400">
                Don't have an account? <Link to="/user/register" className="font-bold text-amber-400 transition-colors hover:text-amber-300">Create one now</Link>
              </p>
            </div>

          </div>
        </section>
      </div>
    </PageTransition>
  )
}
