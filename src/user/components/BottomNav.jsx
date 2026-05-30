import { NavLink } from 'react-router-dom'
import { HiOutlineHome, HiOutlineBell, HiOutlineClock, HiOutlineUser, HiOutlineTruck } from 'react-icons/hi2'
import { USER_APP_NAME } from '../lib/brand'

const items = [
  { to: '/user/dashboard', label: 'Home', icon: HiOutlineHome },
  { to: '/user/vehicles', label: 'My Cars', icon: HiOutlineTruck },
  { to: '/user/history', label: 'History', icon: HiOutlineClock },
  { to: '/user/profile', label: 'Profile', icon: HiOutlineUser }
]

export default function BottomNav({ unread = 0 }) {
  return (
    <>
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-amber-300/25 bg-[#121821]/95 backdrop-blur lg:static lg:inset-auto lg:border-r lg:border-t-0 lg:bg-[#0f151d]">
      <div className="hidden h-full flex-col lg:flex">
        <div className="border-b border-slate-700/60 p-5">
          <p className="text-[10px] tracking-[0.25em] text-amber-300">{USER_APP_NAME.toUpperCase()}</p>
          <h2 className="mt-1 text-lg font-black text-white">Driver console</h2>
          <p className="text-xs text-slate-400">Book · navigate · track</p>
        </div>
        <div className="space-y-1 p-3">
          {items.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex h-12 items-center gap-3 rounded-xl px-3 text-sm ${isActive ? 'bg-amber-300 text-black font-black' : 'text-slate-300 hover:bg-slate-800/70'}`
                }
              >
                <Icon className="text-xl" />
                <span>{item.label}</span>
              </NavLink>
            )
          })}
          <NavLink
            to="/user/notifications"
            className={({ isActive }) =>
              `relative mt-2 flex h-12 items-center gap-3 rounded-xl px-3 text-sm ${isActive ? 'bg-amber-300 text-black font-black' : 'text-slate-300 hover:bg-slate-800/70'}`
            }
          >
            <HiOutlineBell className="text-xl" />
            <span>Notifications</span>
            {unread > 0 && (
              <span className="ml-auto rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>
            )}
          </NavLink>
        </div>
      </div>

      <div className="grid grid-cols-4 lg:hidden">
        {items.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative grid h-16 place-items-center text-[11px] ${isActive ? 'text-cyan-300' : 'text-slate-400'}`
              }
            >
              <Icon className="text-xl" />
              <span>{item.label}</span>
            </NavLink>
          )
        })}
      </div>
      <NavLink
        to="/user/notifications"
        className="absolute -top-12 right-3 grid h-11 w-11 place-items-center rounded-full border border-amber-300/40 bg-amber-300/20 text-amber-200 shadow lg:hidden"
      >
        <HiOutlineBell className="text-xl" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </NavLink>
    </nav>
    </>
  )
}
