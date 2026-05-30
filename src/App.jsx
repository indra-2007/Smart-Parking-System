import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useEffect } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { setupClientParkingRealtime } from './lib/clientParkingSync'
import { ThemeProvider } from './context/ThemeContext'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Watchlist from './pages/Watchlist'
import LotIntelligence from './pages/LotIntelligence'
import ReservationsBoard from './pages/ReservationsBoard'
import ParkingControl from './pages/ParkingControl'
import TheftDetection from './pages/TheftDetection'
import WalletAdmin from './pages/WalletAdmin'
import UserApp from './user/UserApp'

/** Runs parking log verification + reservation expiry in the signed-in browser (no Firestore-triggered functions). */
function ClientParkingRealtimeSync() {
  const { isAuthed, loading } = useAuth()
  useEffect(() => {
    if (loading || !isAuthed) return undefined
    return setupClientParkingRealtime()
  }, [isAuthed, loading])
  return null
}

function PrivateRoute({ children }) {
  const { isAuthed, loading } = useAuth()
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500 dark:bg-asphalt-950">…</div>
  }
  if (!isAuthed) {
    return <Navigate to="/login" replace />
  }
  return children
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <ClientParkingRealtimeSync />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/user/*" element={<UserApp />} />
            <Route
              path="/"
              element={
                <PrivateRoute>
                  <Dashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/watchlist"
              element={
                <PrivateRoute>
                  <Watchlist />
                </PrivateRoute>
              }
            />
            <Route
              path="/lot"
              element={
                <PrivateRoute>
                  <LotIntelligence />
                </PrivateRoute>
              }
            />
            <Route
              path="/reservations"
              element={
                <PrivateRoute>
                  <ReservationsBoard />
                </PrivateRoute>
              }
            />
            <Route
              path="/parking"
              element={
                <PrivateRoute>
                  <ParkingControl />
                </PrivateRoute>
              }
            />
            <Route
              path="/theft"
              element={
                <PrivateRoute>
                  <TheftDetection />
                </PrivateRoute>
              }
            />
            <Route
              path="/wallet"
              element={
                <PrivateRoute>
                  <WalletAdmin />
                </PrivateRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
