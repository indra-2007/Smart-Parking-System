import { NavLink, useLocation } from 'react-router-dom'
import { useRef, useEffect, useState } from 'react'
import { HiOutlineHome, HiOutlineBell, HiOutlineClock, HiOutlineUser, HiOutlineTruck } from 'react-icons/hi2'
import { USER_APP_NAME } from '../lib/brand'

const items = [
  { to: '/user/dashboard', label: 'Home', icon: HiOutlineHome },
  { to: '/user/vehicles', label: 'My Cars', icon: HiOutlineTruck },
  { to: '/user/history', label: 'History', icon: HiOutlineClock },
  { to: '/user/profile', label: 'Profile', icon: HiOutlineUser },
]

export default function TopNav({ unread = 0 }) {
  const location = useLocation()
  const tabRefs = useRef([])
  const [sliderStyle, setSliderStyle] = useState({ left: 0, width: 0 })
  const [mounted, setMounted] = useState(false)

  const allItems = [...items, { to: '/user/notifications', label: 'Notifications', icon: HiOutlineBell }]
  const activeIdx = allItems.findIndex((item) => location.pathname === item.to || location.pathname.startsWith(item.to + '/'))

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const el = tabRefs.current[activeIdx]
    if (!el) return
    const { offsetLeft, offsetWidth } = el
    setSliderStyle({ left: offsetLeft, width: offsetWidth })
  }, [activeIdx, mounted])

  return (
    <nav
      className="sticky top-0 z-40 w-full border-b border-amber-300/15 bg-[#0d1219]/95 backdrop-blur-md"
      style={{ boxShadow: '0 1px 24px 0 rgba(250,204,21,0.06)' }}
    >
      {/* Top brand bar */}
      <div className="flex items-center justify-between px-4 pt-3 pb-0 sm:px-6 lg:px-10">
        <div className="flex items-center gap-2 select-none">
          <div className="h-2 w-2 rounded-full bg-amber-400 shadow shadow-amber-400/60 animate-pulse" />
          <span className="text-[10px] tracking-[0.28em] font-bold text-amber-300 uppercase">
            {USER_APP_NAME}
          </span>
          <span className="ml-1 hidden text-[10px] text-slate-500 sm:inline">Driver console · Book · Navigate · Track</span>
        </div>
        {/* Notification bell (compact, top-right) */}
        <NavLink
          to="/user/notifications"
          className={({ isActive }) =>
            `relative grid h-8 w-8 place-items-center rounded-full transition ${
              isActive ? 'bg-amber-300 text-black' : 'text-slate-400 hover:bg-slate-800 hover:text-amber-300'
            }`
          }
        >
          <HiOutlineBell className="text-lg" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white leading-none py-0.5">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </NavLink>
      </div>

      {/* Slider tab bar */}
      <div className="relative mt-1 overflow-x-auto scrollbar-none">
        <div className="relative flex min-w-max items-end px-2 sm:px-4 lg:px-8">
          {/* Animated sliding pill */}
          <span
            className="absolute bottom-0 h-0.5 rounded-full bg-amber-400 transition-all duration-300 ease-in-out"
            style={{
              left: sliderStyle.left,
              width: sliderStyle.width,
              opacity: mounted ? 1 : 0,
            }}
          />

          {items.map((item, idx) => {
            const Icon = item.icon
            const isActive = activeIdx === idx
            return (
              <NavLink
                key={item.to}
                to={item.to}
                ref={(el) => (tabRefs.current[idx] = el)}
                className={() =>
                  `relative flex items-center gap-1.5 whitespace-nowrap px-3 py-3 text-sm font-semibold transition-colors duration-200 sm:px-4 sm:gap-2 ${
                    isActive ? 'text-amber-300' : 'text-slate-400 hover:text-slate-100'
                  }`
                }
              >
                <Icon className={`text-base flex-shrink-0 ${isActive ? 'text-amber-300' : ''}`} />
                <span>{item.label}</span>
                {/* Active dot */}
                {isActive && (
                  <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-amber-400 flex-shrink-0" />
                )}
              </NavLink>
            )
          })}
        </div>
      </div>
    </nav>
  )
}
