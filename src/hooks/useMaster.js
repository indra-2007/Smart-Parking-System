import { useEffect, useMemo, useState } from 'react'
import { doc, onSnapshot } from 'firebase/firestore'
import { db, COLLECTIONS, SETTINGS_DOCS } from '../firebase'
import { useAuth } from '../context/AuthContext'

/**
 * “Master” operators can create/edit slot locations. Combine Firestore
 * `app_settings/permissions.masterEmails` with `VITE_MASTER_EMAILS` (comma-separated).
 */
export function useMaster() {
  const { user } = useAuth()
  const [remote, setRemote] = useState(/** @type {string[]} */ ([]))
  const [err, setErr] = useState(/** @type {string | null} */ (null))

  useEffect(() => {
    const ref = doc(db, COLLECTIONS.appSettings, SETTINGS_DOCS.permissions)
    return onSnapshot(
      ref,
      (s) => {
        setErr(null)
        if (!s.exists()) {
          setRemote([])
          return
        }
        const m = s.data()
        setRemote(
          Array.isArray(m?.masterEmails) ? m.masterEmails.map((e) => String(e).toLowerCase().trim()) : []
        )
      },
      (e) => {
        setErr(e?.message || 'Cannot read app_settings/permissions (rules?)')
        setRemote([])
      }
    )
  }, [])

  const isMaster = useMemo(() => {
    const email = (user?.email || '').toLowerCase().trim()
    if (!email) return false
    const fromEnv = (import.meta.env.VITE_MASTER_EMAILS || '')
      .split(',')
      .map((e) => e.toLowerCase().trim())
      .filter(Boolean)
    return new Set([...remote, ...fromEnv]).has(email)
  }, [user?.email, remote])

  return { isMaster, masterErr: err }
}
