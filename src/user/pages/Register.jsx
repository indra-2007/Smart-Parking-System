import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { doc, setDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '../../firebase'
import { useAuth } from '../../context/AuthContext'
import PageTransition from '../components/PageTransition'
import { USER_APP_NAME } from '../lib/brand'

export default function Register() {
  const nav = useNavigate()
  const { register } = useAuth()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [plate, setPlate] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const strength = useMemo(() => {
    let s = 0
    if (password.length >= 8) s++
    if (/[A-Z]/.test(password)) s++
    if (/[0-9]/.test(password)) s++
    if (/[^A-Za-z0-9]/.test(password)) s++
    return s
  }, [password])

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    try {
      const cred = await register(email, password, name)
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        name: name.trim(),
        email: email.trim(),
        vehicles: [plate.toUpperCase().trim()],
        created_at: serverTimestamp(),
        email_notifications: true
      }, { merge: true })
      nav('/user/dashboard')
    } catch (x) {
      setErr(x?.message || 'Registration failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageTransition>
      <div className="relative min-h-screen w-full bg-[#05090f] text-slate-100 flex flex-col justify-center overflow-hidden font-['Outfit',sans-serif]">
        {/* Background Ambient Glows */}
        <div className="absolute top-[-10%] right-[-10%] h-[500px] w-[500px] rounded-full bg-amber-500/10 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-10%] left-[-10%] h-[600px] w-[600px] rounded-full bg-sky-500/10 blur-[150px] pointer-events-none" />

        <section className="relative mx-auto w-full max-w-[1100px] px-6 py-12 xl:px-10 z-10">
          <div className="grid gap-12 lg:grid-cols-[1fr_480px] items-center">
            
            <div className="space-y-8 pr-0 lg:pr-8">
              <div className="inline-flex h-20 w-20 items-center justify-center rounded-[1.5rem] bg-gradient-to-br from-amber-300 to-amber-500 text-4xl font-black text-[#05090f] shadow-[0_0_40px_rgba(251,191,36,0.25)] border border-amber-200/50">
                P
              </div>
              <div>
                <p className="text-sm font-bold tracking-[0.25em] text-amber-400 mb-3 uppercase drop-shadow-md">New Driver Onboarding</p>
                <h1 className="text-5xl md:text-6xl font-black text-white leading-[1.1] tracking-tight">
                  Join the future of <br/>
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-amber-500">parking</span>
                </h1>
              </div>
              <p className="max-w-lg text-lg text-slate-400 leading-relaxed">
                Create an account, register your vehicle's license plate, and gain immediate access to automated gates and intelligent slot reservations.
              </p>
              
              <div className="grid grid-cols-2 gap-4 pt-4">
                <div className="rounded-2xl bg-white/5 border border-white/10 p-4 backdrop-blur-md">
                  <div className="text-2xl mb-1">⏱️</div>
                  <p className="text-sm font-bold text-white">Save Time</p>
                  <p className="text-xs text-slate-400 mt-1">No queues or paper tickets</p>
                </div>
                <div className="rounded-2xl bg-white/5 border border-white/10 p-4 backdrop-blur-md">
                  <div className="text-2xl mb-1">🛡️</div>
                  <p className="text-sm font-bold text-white">Secure</p>
                  <p className="text-xs text-slate-400 mt-1">AI-verified gate access</p>
                </div>
              </div>
            </div>

            <div className="relative">
              {/* Glassmorphic Form Container */}
              <div className="relative overflow-hidden rounded-[2.5rem] border border-white/10 bg-white/[0.03] backdrop-blur-2xl p-8 shadow-2xl shadow-black/50">
                <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
                
                <form onSubmit={onSubmit} className="relative z-10 space-y-5">
                  <div>
                    <h2 className="text-3xl font-bold text-white tracking-tight">Sign Up</h2>
                    <p className="text-sm text-slate-400 mt-1">Create your {USER_APP_NAME} account</p>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider ml-1">Full Name</label>
                      <input 
                        type="text"
                        className="h-12 w-full rounded-xl border border-white/10 bg-black/40 px-4 text-white placeholder-slate-600 outline-none transition-all focus:border-amber-400/50 focus:bg-black/60 focus:ring-2 focus:ring-amber-400/20 text-sm" 
                        placeholder="John Doe" 
                        value={name} 
                        onChange={(e) => setName(e.target.value)} 
                        required 
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider ml-1">Email Address</label>
                      <input 
                        type="email"
                        className="h-12 w-full rounded-xl border border-white/10 bg-black/40 px-4 text-white placeholder-slate-600 outline-none transition-all focus:border-amber-400/50 focus:bg-black/60 focus:ring-2 focus:ring-amber-400/20 text-sm" 
                        placeholder="driver@example.com" 
                        value={email} 
                        onChange={(e) => setEmail(e.target.value)} 
                        required 
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider ml-1">Password</label>
                      <input 
                        type="password"
                        className="h-12 w-full rounded-xl border border-white/10 bg-black/40 px-4 text-white placeholder-slate-600 outline-none transition-all focus:border-amber-400/50 focus:bg-black/60 focus:ring-2 focus:ring-amber-400/20 text-sm" 
                        placeholder="Create a strong password" 
                        value={password} 
                        onChange={(e) => setPassword(e.target.value)} 
                        required 
                      />
                      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/5 border border-white/10">
                        <div className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-300" style={{ width: `${strength * 25}%` }} />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 mb-1.5 uppercase tracking-wider ml-1">Vehicle License Plate</label>
                      <input 
                        type="text"
                        className="h-12 w-full rounded-xl border border-white/10 bg-black/40 px-4 font-mono uppercase text-white placeholder-slate-600 outline-none transition-all focus:border-amber-400/50 focus:bg-black/60 focus:ring-2 focus:ring-amber-400/20 text-sm" 
                        placeholder="e.g. KA05AB1234" 
                        value={plate} 
                        onChange={(e) => setPlate(e.target.value)} 
                        required 
                      />
                    </div>
                  </div>
                  
                  {err && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                      <p className="text-xs font-medium text-rose-400 flex items-center gap-2">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        {err}
                      </p>
                    </div>
                  )}
                  
                  <div className="pt-3">
                    <button disabled={busy} className="h-14 w-full rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 font-extrabold text-[#05090f] text-base transition-all hover:scale-[1.02] hover:shadow-[0_0_20px_rgba(251,191,36,0.3)] disabled:opacity-70 disabled:hover:scale-100 flex items-center justify-center">
                      {busy ? (
                        <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[#05090f]/30 border-t-[#05090f]" />
                      ) : 'Create Account'}
                    </button>
                  </div>
                </form>
              </div>

              <p className="mt-6 text-center text-sm font-medium text-slate-400">
                Already have an account? <Link to="/user/login" className="font-bold text-amber-400 transition-colors hover:text-amber-300">Sign In instead</Link>
              </p>
            </div>

          </div>
        </section>
      </div>
    </PageTransition>
  )
}
