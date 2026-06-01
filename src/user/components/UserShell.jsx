import { useRef, useEffect, useState } from 'react'
import { Outlet, NavLink } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import BottomNav from './BottomNav'
import {
  HiOutlineHome, HiOutlineBell, HiOutlineClock,
  HiOutlineUser, HiOutlineTruck, HiOutlineSun, HiOutlineMoon,
} from 'react-icons/hi2'
import { USER_APP_NAME } from '../lib/brand'

const SIDE_NAV = [
  { to: '/user/dashboard', icon: HiOutlineHome,  label: 'Home'    },
  { to: '/user/vehicles',  icon: HiOutlineTruck,  label: 'My Cars' },
  { to: '/user/history',   icon: HiOutlineClock,  label: 'History' },
  { to: '/user/profile',   icon: HiOutlineUser,   label: 'Profile' },
  { to: '/user/notifications', icon: HiOutlineBell, label: 'Alerts' },
]

const TOP_NAV = [
  { to: '/user/dashboard', label: 'Overview' },
  { to: '/user/history',   label: 'History'  },
  { to: '/user/vehicles',  label: 'My Cars'  },
]

function isDark() { return document.documentElement.classList.contains('dark') }

export default function UserShell({ unread = 0 }) {
  const mainRef = useRef(null)
  const [dark, setDark] = useState(isDark)

  useEffect(() => {
    const obs = new MutationObserver(() => setDark(isDark()))
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => obs.disconnect()
  }, [])

  const toggleTheme = () => {
    const root = document.documentElement
    const next = root.classList.contains('dark') ? 'light' : 'dark'
    root.classList.toggle('dark', next === 'dark')
    localStorage.setItem('smartpark-theme', next)
  }

  const headerGrad = dark
    ? 'linear-gradient(to bottom, rgba(5,12,26,0.95) 0%, rgba(5,12,26,0.85) 100%)'
    : 'linear-gradient(to bottom, rgba(232,244,255,0.98) 0%, rgba(208,233,255,0.9) 100%)'

  const sidebarBdr  = dark ? '1px solid rgba(100,160,255,0.08)' : '1px solid rgba(59,130,246,0.12)'
  const navLinkActive = dark ? 'text-blue-300 font-semibold' : 'text-blue-700 font-semibold'
  const navLinkIdle   = dark ? 'text-white/40 hover:text-white/80' : 'text-blue-900/50 hover:text-blue-900'
  const sideActive    = dark ? 'text-blue-300' : 'text-blue-600'
  const sideIdle      = dark ? 'text-white/25 hover:text-white/70 hover:bg-white/5' : 'text-blue-400 hover:text-blue-700 hover:bg-blue-100/50'
  const activeBarCol  = dark ? '#93c5fd' : '#2563eb'
  const tooltipBg     = dark ? 'rgba(5,15,35,0.95)' : 'rgba(220,235,255,0.98)'
  const tooltipBdr    = dark ? '1px solid rgba(100,160,255,0.15)' : '1px solid rgba(59,130,246,0.2)'
  const tooltipTxt    = dark ? 'rgba(200,220,255,0.9)' : '#1e3a6e'
  const brandDot      = dark ? 'rgba(147,197,253,0.8)' : 'rgba(37,99,235,0.6)'
  const brandTxt      = dark ? 'rgba(147,197,253,0.6)' : 'rgba(30,58,138,0.55)'
  const bellCol       = dark ? 'rgba(255,255,255,0.4)' : 'rgba(30,58,138,0.45)'
  const toggleBg      = dark ? 'rgba(147,197,253,0.1)' : 'rgba(37,99,235,0.1)'
  const toggleBdr     = dark ? '1px solid rgba(147,197,253,0.2)' : '1px solid rgba(37,99,235,0.2)'
  const toggleCol     = dark ? '#93c5fd' : '#2563eb'

  return (
    <div className="relative h-screen w-full overflow-hidden" style={{ fontFamily: "'Inter', sans-serif", background: 'var(--bg)' }}>

      {/* ── TOP NAV ── */}
      <header
        className="fixed inset-x-0 top-0 z-50 flex items-center justify-between px-4 sm:px-6 md:px-10"
        style={{
          background: headerGrad,
          backdropFilter: 'blur(12px)',
          borderBottom: dark ? '1px solid rgba(100,160,255,0.12)' : '1px solid rgba(59,130,246,0.15)',
          transition: 'background 0.4s ease',
          minHeight: 'var(--header-h)',
        }}
      >
        {/* Brand */}
        <div className="flex items-center gap-2.5 select-none">
          <span className="inline-block h-2 w-2 rounded-full bg-blue-400"
            style={{ boxShadow: `0 0 10px 4px ${brandDot}`, animation: 'pulse 2s infinite' }} />
          <span className="text-[11px] tracking-[0.35em] font-bold uppercase"
            style={{ color: brandTxt }}>
            {USER_APP_NAME}
          </span>
        </div>

        {/* Right nav */}
        <nav className="flex items-center gap-3 sm:gap-5 md:gap-7">
          {TOP_NAV.map(item => (
            <NavLink key={item.to} to={item.to}
              className={({ isActive }) =>
                `text-[11px] sm:text-[13px] tracking-wide transition-all duration-200 ${isActive ? navLinkActive : navLinkIdle}`
              }
            >{item.label}</NavLink>
          ))}

          <NavLink to="/user/notifications" className="relative group">
            <HiOutlineBell className="text-xl transition-colors" style={{ color: bellCol }} />
            {unread > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </NavLink>

          <button onClick={toggleTheme} title="Toggle theme"
            className="flex h-9 w-9 items-center justify-center rounded-full transition-all duration-300"
            style={{ background: toggleBg, border: toggleBdr, color: toggleCol }}>
            {dark ? <HiOutlineSun className="text-base" /> : <HiOutlineMoon className="text-base" />}
          </button>
        </nav>
      </header>

      {/* ── BODY ── */}
      <div className="flex h-screen w-full">
        {/* Left icon sidebar */}
        <aside
          className="relative z-20 hidden w-14 shrink-0 md:flex flex-col items-center justify-center gap-4 py-24"
          style={{ borderRight: sidebarBdr, background: 'var(--bg)', transition: 'background 0.4s ease, border-color 0.4s ease' }}
        >
          {SIDE_NAV.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} title={label}
              className={({ isActive }) =>
                `group relative flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-200 ${isActive ? sideActive : sideIdle}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute -left-1 top-1/2 -translate-y-1/2 h-5 w-0.5 rounded-full"
                      style={{ background: activeBarCol, boxShadow: `0 0 6px 2px ${activeBarCol}80` }} />
                  )}
                  <Icon className="text-[17px]" />
                  <span className="pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-lg px-2.5 py-1
                    text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-50"
                    style={{ background: tooltipBg, border: tooltipBdr, color: tooltipTxt, backdropFilter: 'blur(8px)' }}>
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </aside>

        {/* Scrollable content */}
        <main
          ref={mainRef}
          className="relative z-10 flex-1 overflow-y-auto pt-16 md:pt-24 px-4 pb-20 md:px-6 md:pb-12 lg:px-10 xl:px-14"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', background: 'var(--bg)', transition: 'background 0.4s ease' }}
        >
          <AnimatePresence mode="wait">
            <Outlet />
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <BottomNav unread={unread} />

      {/* CSS custom property for responsive header height */}
      <style>{`
        :root { --header-h: 56px; }
        @media (min-width: 768px) { :root { --header-h: 72px; } }
      `}</style>
    </div>
  )
}
