import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useState } from 'react'
import { getDocs, collection, orderBy, documentId, query, limit, startAfter } from 'firebase/firestore'
import { db, COLLECTIONS } from '../firebase'

const nav = [
  { to: '/', label: 'Dashboard' },
  { to: '/lot', label: 'RVCE Lot' },
  { to: '/parking', label: 'Bay control' },
  { to: '/reservations', label: 'Reservations' },
  { to: '/watchlist', label: 'Watchlist' },
  { to: '/theft', label: 'Theft' },
  { to: '/wallet', label: 'Wallet' }
]

function csvCell(v) {
  if (v == null) return ''
  const s = String(v)
  if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`
  return s
}

function stampNow() {
  const d = new Date()
  const p2 = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}`
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const { mode, toggle } = useTheme()
  const [exporting, setExporting] = useState(false)
  const [err, setErr] = useState(null)

  const handleExport = async () => {
    setExporting(true)
    setErr(null)
    try {
      const cref = collection(db, COLLECTIONS.parkingLogs)
      const pageSize = 1000
      const rows = []
      let lastDoc = null
      // stable cursor without relying on missing processed_at
      for (;;) {
        const q2 = lastDoc
          ? query(cref, orderBy(documentId()), startAfter(lastDoc), limit(pageSize))
          : query(cref, orderBy(documentId()), limit(pageSize))
        const snap = await getDocs(q2)
        if (snap.empty) break
        snap.forEach((d) => {
          const x = d.data()
          const p = x.processed_at
          const processed = p && typeof p.toDate === 'function' ? p.toDate().toISOString() : ''
          rows.push({
            id: d.id,
            plate_number: x.plate_number,
            status: x.status,
            device_id: x.device_id,
            upload_time: x.upload_time,
            processed_at: processed,
            image_url: x.image_url
          })
        })
        if (snap.size < pageSize) break
        lastDoc = snap.docs[snap.docs.length - 1]
      }

      const header = 'plate_number,status,device_id,upload_time,processed_at,image_url'
      const body = rows
        .map((r) =>
          [r.plate_number, r.status, r.device_id, r.upload_time, r.processed_at, r.image_url]
            .map(csvCell)
            .join(',')
        )
        .join('\n')
      const blob = new Blob([`${header}\n${body}\n`], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `smartpark_export_${stampNow()}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      console.error(e)
      setErr(e?.message || 'Export failed')
    } finally {
      setExporting(false)
    }
  }

  return (
    <header className="border-b border-slate-200/60 bg-white/80 backdrop-blur dark:border-slate-700/80 dark:bg-asphalt-900/90">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-600 text-lg font-bold text-white shadow-sm shadow-sky-500/20 dark:bg-sky-500">
            P
          </div>
          <div className="text-left">
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
              SmartPark
            </p>
            <h1 className="font-['Outfit',sans-serif] text-sm font-bold leading-tight text-slate-900 dark:text-slate-100 sm:text-base">
              Command Deck
            </h1>
          </div>
          {user && (
            <nav className="ml-2 hidden items-center gap-1 sm:flex">
              {nav.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.to === '/'}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-sky-100 text-sky-900 dark:bg-sky-500/15 dark:text-sky-100'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`
                  }
                >
                  {n.label}
                </NavLink>
              ))}
            </nav>
          )}
        </div>
        {user && (
          <div className="flex flex-1 items-center justify-end gap-2">
            {err && (
              <span className="max-w-xs truncate text-xs text-rose-500" title={err}>
                {err}
              </span>
            )}
            <button
              type="button"
              onClick={handleExport}
              disabled={exporting}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-slate-300 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-800/80 dark:text-slate-100"
            >
              {exporting ? (
                <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-800 dark:border-slate-500 dark:border-t-slate-100" />
              ) : (
                <span aria-hidden>⬇</span>
              )}
              Export CSV
            </button>
            <button
              type="button"
              onClick={toggle}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-lg leading-none text-slate-800 shadow-sm transition hover:border-slate-300 dark:border-slate-600 dark:bg-slate-800/80 dark:text-amber-200"
              title={mode === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {mode === 'dark' ? '◐' : '◑'}
            </button>
            <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline">
              {user.email}
            </span>
            <button
              type="button"
              onClick={() => logout()}
              className="rounded-xl bg-rose-600/90 px-3 py-2 text-xs font-semibold text-white shadow-sm shadow-rose-500/20 transition hover:bg-rose-500"
            >
              Sign out
            </button>
            <div className="flex flex-wrap gap-1 sm:hidden">
              <Link
                to="/"
                className="rounded-lg bg-slate-100 px-2 py-1.5 text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200"
              >
                Home
              </Link>
              <Link
                to="/lot"
                className="rounded-lg bg-slate-100 px-2 py-1.5 text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200"
              >
                Lot
              </Link>
              <Link
                to="/reservations"
                className="rounded-lg bg-slate-100 px-2 py-1.5 text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200"
              >
                Holds
              </Link>
              <Link
                to="/watchlist"
                className="rounded-lg bg-slate-100 px-2 py-1.5 text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200"
              >
                Watch
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
