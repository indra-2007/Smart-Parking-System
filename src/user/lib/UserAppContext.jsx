import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import {
  ensureUserDoc,
  fetchMySessionsOnce,
  listenMyNotifications,
  listenMySessions,
  listenSlots,
  listenUserDoc
} from './data'

const Ctx = createContext(null)

export function UserAppProvider({ children }) {
  const { user } = useAuth()
  const [userDoc, setUserDoc] = useState(null)
  const [sessions, setSessions] = useState([])
  const [notifications, setNotifications] = useState([])
  const [slots, setSlots] = useState([])
  const [latestByPlate, setLatestByPlate] = useState({})

  useEffect(() => {
    if (!user?.uid) {
      setSessions([])
      return undefined
    }
    let cancelled = false
    void fetchMySessionsOnce(user.uid, 200).then((rows) => {
      if (!cancelled) setSessions(rows)
    })
    void ensureUserDoc(user.uid, { name: user.displayName || '', email: user.email || '', vehicles: [] })
    const u1 = listenUserDoc(user.uid, setUserDoc)
    const u2 = listenMySessions(user.uid, 200, (rows) => {
      if (!cancelled) setSessions(rows)
    })
    const u3 = listenMyNotifications(user.uid, setNotifications)
    const u4 = listenSlots(setSlots)
    return () => {
      cancelled = true
      u1?.()
      u2?.()
      u3?.()
      u4?.()
    }
  }, [user?.uid])

  const unread = useMemo(() => notifications.filter((n) => !n.read).length, [notifications])

  return (
    <Ctx.Provider
      value={{
        userDoc,
        sessions,
        notifications,
        slots,
        unread,
        latestByPlate,
        setLatestByPlate
      }}
    >
      {children}
    </Ctx.Provider>
  )
}

export function useUserApp() {
  const x = useContext(Ctx)
  if (!x) throw new Error('useUserApp must be used within UserAppProvider')
  return x
}
