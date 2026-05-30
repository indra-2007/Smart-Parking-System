import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import PageTransition from '../components/PageTransition'
import { USER_APP_NAME, USER_APP_TAGLINE } from '../lib/brand'

const feats = [
  { t: 'AI Plate Detection', i: '📷', desc: 'Seamless entry and exit' },
  { t: 'Real-time Tracking', i: '⚡', desc: 'Live spot status & availability' },
  { t: 'Instant Receipts', i: '🧾', desc: 'Automated digital billing' },
  { t: 'Guided Navigation', i: '🗺️', desc: 'Direct mapping to your bay' }
]

export default function Landing() {
  return (
    <PageTransition>
      <div className="min-h-screen w-full bg-[#0b0f14] text-slate-100 flex flex-col">
        <section className="mx-auto w-full max-w-[1200px] px-6 py-12 xl:px-10 flex-1 flex flex-col justify-center">
          
          <div className="text-center mb-16">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-amber-400 text-5xl shadow-[0_0_40px_rgba(251,191,36,0.3)]"
            >
              <span className="font-black text-[#0b0f14]">P</span>
            </motion.div>
            <motion.p 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="text-sm font-bold tracking-[0.25em] text-amber-400 uppercase mb-4"
            >
              {USER_APP_NAME} · {USER_APP_TAGLINE}
            </motion.p>
            <motion.h1 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-5xl md:text-7xl font-black text-white leading-tight mb-6"
            >
              Your car. Tracked.<br/>
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-amber-500">Automatically.</span>
            </motion.h1>
            <motion.p 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="mx-auto max-w-2xl text-lg md:text-xl text-slate-400"
            >
              Experience the future of parking. Advanced AI-powered license plate detection means no tickets, no queues, and absolute peace of mind.
            </motion.p>
            
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="mt-10 flex flex-wrap justify-center gap-4"
            >
              <Link to="/user/register" className="flex h-14 min-w-[200px] items-center justify-center rounded-xl bg-amber-400 px-8 font-extrabold text-[#0b0f14] transition hover:bg-amber-300 hover:scale-105 shadow-[0_0_20px_rgba(251,191,36,0.2)]">
                Get Started
              </Link>
              <Link to="/user/login" className="flex h-14 min-w-[200px] items-center justify-center rounded-xl border-2 border-amber-400/30 bg-transparent px-8 font-bold text-amber-300 transition hover:bg-amber-400/10 hover:border-amber-400/50">
                Driver Login
              </Link>
            </motion.div>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {feats.map((f, idx) => (
              <motion.div
                key={f.t}
                initial={{ y: 20, opacity: 0 }}
                whileInView={{ y: 0, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.2 + (idx * 0.1) }}
                className="group rounded-[2rem] border border-slate-700/50 bg-[#131a22] p-8 transition-all hover:bg-[#1a232e] hover:border-amber-400/30 hover:-translate-y-1"
              >
                <div className="mb-4 text-4xl group-hover:scale-110 transition-transform">{f.i}</div>
                <h3 className="text-lg font-bold text-white mb-2">{f.t}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>

        </section>
      </div>
    </PageTransition>
  )
}
