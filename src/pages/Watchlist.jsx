import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { collection, addDoc, onSnapshot, deleteDoc, doc, serverTimestamp } from 'firebase/firestore'
import { useAuth } from '../context/AuthContext'
import { db, COLLECTIONS } from '../firebase'
import Navbar from '../components/Navbar'

export default function Watchlist() {
  const { isAuthed, user, loading: authL } = useAuth()
  const [items, setItems] = useState([])
  const [plate, setPlate] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const col = collection(db, COLLECTIONS.watchlist)
    return onSnapshot(col, (s) => {
      const arr = s.docs.map((d) => {
        const x = d.data()
        return { id: d.id, plate: x.plate_number, reason: x.reason, by: x.added_by, at: x.added_at }
      })
      arr.sort((a, b) => {
        const at = a.at && typeof a.at.toMillis === 'function' ? a.at.toMillis() : 0
        const bt = b.at && typeof b.at.toMillis === 'function' ? b.at.toMillis() : 0
        return bt - at
      })
      setItems(arr)
    })
  }, [])

  if (authL) {
    return <p className="p-4 text-slate-500">Loading…</p>
  }
  if (!isAuthed) {
    return <Navigate to="/login" replace />
  }

  const add = async (e) => {
    e.preventDefault()
    if (!plate.trim()) return
    setBusy(true)
    try {
      await addDoc(collection(db, COLLECTIONS.watchlist), {
        plate_number: plate.trim().toUpperCase(),
        reason: reason.trim() || '—',
        added_by: user?.email || 'admin',
        added_at: serverTimestamp()
      })
      setPlate('')
      setReason('')
    } catch (e2) {
      console.error(e2)
      window.alert('Could not add. Check firestore rules.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id) => {
    if (!window.confirm('Remove this plate?')) return
    await deleteDoc(doc(db, COLLECTIONS.watchlist, id))
  }

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <div className="mb-3">
        <h1 className="font-['Outfit',sans-serif] text-2xl font-extrabold text-slate-900 dark:text-slate-100">Watchlist</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Vehicles to surface a live alert and sound in the main deck.</p>
      </div>
      <form onSubmit={add} className="mb-6 space-y-3 rounded-2xl border border-rose-200/30 bg-rose-50/40 p-4 dark:border-rose-500/20 dark:bg-rose-500/5">
        <h2 className="text-sm font-bold text-rose-900/90 dark:text-rose-100/90">Add a plate</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            className="rounded-lg border border-slate-200 bg-white/90 px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-100"
            placeholder="Plate (KA01AB0000)"
            value={plate}
            onChange={(e) => setPlate(e.target.value)}
          />
          <input
            className="rounded-lg border border-slate-200 bg-white/90 px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800/60 dark:text-slate-100"
            placeholder="Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Add to watchlist'}
        </button>
      </form>
      <ul className="space-y-2">
        {items.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">The watch list is clear.</p>}
        {items.map((it) => (
          <li
            key={it.id}
            className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/60 bg-white/80 px-4 py-3 text-sm dark:border-slate-600/40 dark:bg-slate-800/30"
          >
            <div>
              <p className="font-mono text-base font-extrabold text-slate-900 dark:text-slate-100">{it.plate}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{it.reason} · {it.by}</p>
            </div>
            <button
              type="button"
              onClick={() => void remove(it.id)}
              className="rounded-md bg-rose-600/90 px-2.5 py-1 text-xs font-bold text-white"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      </div>
    </div>
  )
}
