import { Outlet } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import BottomNav from './BottomNav'

export default function UserShell({ unread = 0 }) {
  return (
    <div className="min-h-screen w-full bg-[#0b0f14] text-slate-100">
      <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-[300px_1fr]">
        <BottomNav unread={unread} />
        <div className="relative overflow-x-hidden overflow-y-auto px-4 pb-32 pt-4 lg:px-10 lg:pb-8 xl:px-14">
          <div className="pointer-events-none absolute inset-0 z-0 opacity-30 [background-image:linear-gradient(to_right,#1f29371a_1px,transparent_1px),linear-gradient(to_bottom,#1f29371a_1px,transparent_1px)] [background-size:34px_34px]" />
          <div className="pointer-events-none absolute left-0 right-0 top-0 z-0 h-1 bg-[repeating-linear-gradient(90deg,#facc15_0_30px,transparent_30px_46px)] opacity-70" />
          <div className="relative z-10">
            <AnimatePresence mode="wait">
              <Outlet />
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  )
}
