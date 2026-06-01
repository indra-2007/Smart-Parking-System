import { NavLink } from 'react-router-dom'
import { HiOutlineHome, HiOutlineBell, HiOutlineClock, HiOutlineUser, HiOutlineTruck } from 'react-icons/hi2'

const items = [
  { to: '/user/dashboard', label: 'Home', icon: HiOutlineHome },
  { to: '/user/vehicles', label: 'Cars', icon: HiOutlineTruck },
  { to: '/user/history', label: 'History', icon: HiOutlineClock },
  { to: '/user/profile', label: 'Profile', icon: HiOutlineUser },
  { to: '/user/notifications', label: 'Alerts', icon: HiOutlineBell },
]

export default function BottomNav({ unread = 0 }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 md:hidden"
      style={{
        background: 'var(--bg)',
        borderTop: '1px solid var(--bdr)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="flex items-stretch justify-around">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors duration-150 ${
                isActive
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--txt-muted)] active:text-[var(--txt-sec)]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    className="absolute top-0 left-1/2 h-0.5 w-6 -translate-x-1/2 rounded-full"
                    style={{ background: 'var(--accent)' }}
                  />
                )}
                <Icon className="text-xl" />
                <span>{label}</span>
                {label === 'Alerts' && unread > 0 && (
                  <span className="absolute top-1.5 right-1/2 -mr-4 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
