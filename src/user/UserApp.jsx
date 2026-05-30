import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { USER_APP_TITLE } from './lib/brand'
import { UserAppProvider, useUserApp } from './lib/UserAppContext'
import UserShell from './components/UserShell'
import Landing from './pages/Landing'
import UserLogin from './pages/Login'
import Register from './pages/Register'
import UserDashboard from './pages/Dashboard'
import LiveStatus from './pages/LiveStatus'
import MyVehicles from './pages/MyVehicles'
import VehicleDetail from './pages/VehicleDetail'
import ParkingHistory from './pages/ParkingHistory'
import Receipt from './pages/Receipt'
import Notifications from './pages/Notifications'
import Profile from './pages/Profile'

function RequireAuth({ children }) {
  const { isAuthed, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="grid min-h-screen place-items-center bg-[#0a1220] text-slate-300">Loading…</div>
  if (!isAuthed) return <Navigate to="/user/login" replace state={{ from: loc.pathname }} />
  return children
}

function PublicOnly({ children }) {
  const { isAuthed, loading } = useAuth()
  if (loading) return <div className="grid min-h-screen place-items-center bg-[#0a1220] text-slate-300">Loading…</div>
  if (isAuthed) return <Navigate to="/user/dashboard" replace />
  return children
}

function ShellWithUnread() {
  const { unread } = useUserApp()
  return <UserShell unread={unread} />
}

function UserAppTitle() {
  const loc = useLocation()
  useEffect(() => {
    const prev = document.title
    document.title = USER_APP_TITLE
    return () => {
      document.title = prev
    }
  }, [loc.pathname])
  return null
}

export default function UserApp() {
  return (
    <>
      <UserAppTitle />
      <Routes>
      <Route path="/" element={<PublicOnly><Landing /></PublicOnly>} />
      <Route path="/login" element={<PublicOnly><UserLogin /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
      <Route
        path="/*"
        element={
          <RequireAuth>
            <UserAppProvider>
              <Routes>
                <Route element={<ShellWithUnread />}>
                  <Route path="dashboard" element={<UserDashboard />} />
                  <Route path="live" element={<LiveStatus />} />
                  <Route path="vehicles" element={<MyVehicles />} />
                  <Route path="vehicles/:plate" element={<VehicleDetail />} />
                  <Route path="history" element={<ParkingHistory />} />
                  <Route path="receipt/:sessionId" element={<Receipt />} />
                  <Route path="notifications" element={<Notifications />} />
                  <Route path="profile" element={<Profile />} />
                </Route>
                <Route path="*" element={<Navigate to="/user/dashboard" replace />} />
              </Routes>
            </UserAppProvider>
          </RequireAuth>
        }
      />
    </Routes>
    </>
  )
}
