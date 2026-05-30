import { useEffect, useMemo, useState } from 'react'
import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore'
import { db } from '../firebase'
import Navbar from '../components/Navbar'

const RATE_PER_HOUR = 30

function inr(n) {
  return `₹${Math.max(0, Number(n) || 0).toFixed(0)}`
}

function fmtDate(ts) {
  if (!ts) return '—'
  const d = ts.toDate ? ts.toDate() : new Date(ts)
  return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
}

export default function WalletAdmin() {
  const [users, setUsers] = useState([])
  const [transactions, setTransactions] = useState([])
  const [search, setSearch] = useState('')
  const [topUpUid, setTopUpUid] = useState(null)
  const [topUpAmount, setTopUpAmount] = useState('')
  const [topUpNote, setTopUpNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [txFilter, setTxFilter] = useState('all')
  const [txUserFilter, setTxUserFilter] = useState('')

  // Listen to all user documents
  useEffect(() => {
    return onSnapshot(collection(db, 'users'), (snap) => {
      setUsers(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    })
  }, [])

  // Listen to wallet_transactions (latest 200)
  useEffect(() => {
    const q = query(collection(db, 'wallet_transactions'), orderBy('timestamp', 'desc'), limit(200))
    return onSnapshot(q, (snap) => {
      setTransactions(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    }, (e) => {
      console.warn('wallet_transactions listener error', e?.code, e?.message)
      // Fallback: try without orderBy (index may not exist yet)
      const q2 = query(collection(db, 'wallet_transactions'), limit(200))
      getDocs(q2).then((snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        rows.sort((a, b) => (b.timestamp?.toMillis?.() || 0) - (a.timestamp?.toMillis?.() || 0))
        setTransactions(rows)
      }).catch(() => {})
    })
  }, [])

  const filteredUsers = useMemo(() => {
    const s = search.toLowerCase().trim()
    if (!s) return users
    return users.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(s) ||
        (u.email || '').toLowerCase().includes(s) ||
        (u.uid || '').toLowerCase().includes(s) ||
        (u.vehicles || []).some((v) => v.toLowerCase().includes(s))
    )
  }, [users, search])

  const filteredTx = useMemo(() => {
    let tx = transactions
    if (txFilter !== 'all') tx = tx.filter((t) => t.type === txFilter)
    if (txUserFilter) {
      const s = txUserFilter.toLowerCase()
      tx = tx.filter((t) => {
        const u = users.find((u) => u.id === t.user_id)
        return (
          (u?.name || '').toLowerCase().includes(s) ||
          (u?.email || '').toLowerCase().includes(s) ||
          (t.user_id || '').toLowerCase().includes(s)
        )
      })
    }
    return tx
  }, [transactions, txFilter, txUserFilter, users])

  const totalWalletPool = useMemo(() => users.reduce((a, u) => a + Number(u.wallet_balance || 0), 0), [users])
  const totalCredits = useMemo(() => transactions.filter((t) => t.type === 'credit').reduce((a, t) => a + Number(t.amount || 0), 0), [transactions])
  const totalDebits = useMemo(() => transactions.filter((t) => t.type === 'debit').reduce((a, t) => a + Number(t.amount || 0), 0), [transactions])

  const handleTopUp = async () => {
    const amount = Number(topUpAmount)
    if (!topUpUid || !amount || amount <= 0) {
      setErr('Enter a valid positive amount.')
      return
    }
    setBusy(true)
    setErr('')
    setMsg('')
    try {
      const userRef = doc(db, 'users', topUpUid)
      const batch = writeBatch(db)
      batch.update(userRef, { wallet_balance: increment(amount) })
      const txRef = doc(collection(db, 'wallet_transactions'))
      batch.set(txRef, {
        user_id: topUpUid,
        amount,
        type: 'credit',
        timestamp: serverTimestamp(),
        description: topUpNote.trim() || `Admin top-up of ₹${amount}`
      })
      await batch.commit()
      const u = users.find((x) => x.id === topUpUid)
      setMsg(`Successfully added ₹${amount} to ${u?.name || u?.email || topUpUid}`)
      setTopUpUid(null)
      setTopUpAmount('')
      setTopUpNote('')
    } catch (e) {
      setErr(e?.message || 'Top-up failed')
    } finally {
      setBusy(false)
    }
  }

  const userById = useMemo(() => {
    const m = new Map()
    users.forEach((u) => m.set(u.id, u))
    return m
  }, [users])

  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-[1400px] px-4 py-6">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">💳 Wallet Management</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage user wallet balances and view transaction history. Parking rate: <span className="font-mono text-amber-600 dark:text-amber-300">₹{RATE_PER_HOUR}/hr</span>.
          Minimum balance to book: <span className="font-mono text-amber-600 dark:text-amber-300">₹60</span>.
        </p>

        {/* Summary Cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800/80">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Registered Users</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white">{users.length}</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/40">
            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Total Wallet Pool</p>
            <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300">{inr(totalWalletPool)}</p>
          </div>
          <div className="rounded-xl border border-sky-200 bg-sky-50 p-4 dark:border-sky-800 dark:bg-sky-950/40">
            <p className="text-xs font-medium text-sky-600 dark:text-sky-400">Total Credits</p>
            <p className="text-2xl font-black text-sky-700 dark:text-sky-300">{inr(totalCredits)}</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-800 dark:bg-rose-950/40">
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">Total Debits</p>
            <p className="text-2xl font-black text-rose-700 dark:text-rose-300">{inr(totalDebits)}</p>
          </div>
        </div>

        {msg && <p className="mt-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm text-emerald-700 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{msg}</p>}
        {err && <p className="mt-3 rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-sm text-rose-600 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{err}</p>}

        {/* Top-Up Modal */}
        {topUpUid && (
          <div className="mt-4 rounded-2xl border-2 border-sky-300/60 bg-sky-50 p-5 shadow-lg dark:border-sky-600/60 dark:bg-sky-950/50">
            <h3 className="text-lg font-bold text-sky-900 dark:text-sky-100">
              Top Up · {users.find((u) => u.id === topUpUid)?.name || users.find((u) => u.id === topUpUid)?.email || topUpUid}
            </h3>
            <p className="text-xs text-sky-700 dark:text-sky-300">
              Current balance: <span className="font-mono font-bold">₹{Math.round(Number(users.find((u) => u.id === topUpUid)?.wallet_balance || 0))}</span>
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-3">
              <label className="block">
                <span className="text-xs font-bold text-sky-800 dark:text-sky-200">Amount (₹)</span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={topUpAmount}
                  onChange={(e) => setTopUpAmount(e.target.value)}
                  placeholder="e.g. 500"
                  className="mt-1 block w-36 rounded-lg border border-sky-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none ring-sky-400/40 focus:ring-2 dark:border-sky-600 dark:bg-slate-800 dark:text-white"
                />
              </label>
              <div className="flex gap-1">
                {[100, 200, 500, 1000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setTopUpAmount(String(v))}
                    className="rounded-lg border border-sky-300 bg-white px-2.5 py-2 text-xs font-bold text-sky-700 transition hover:bg-sky-100 dark:border-sky-600 dark:bg-slate-800 dark:text-sky-300 dark:hover:bg-slate-700"
                  >
                    +₹{v}
                  </button>
                ))}
              </div>
              <label className="block flex-1">
                <span className="text-xs font-bold text-sky-800 dark:text-sky-200">Note (optional)</span>
                <input
                  type="text"
                  value={topUpNote}
                  onChange={(e) => setTopUpNote(e.target.value)}
                  placeholder="e.g. Monthly credit"
                  className="mt-1 block w-full rounded-lg border border-sky-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-sky-400/40 focus:ring-2 dark:border-sky-600 dark:bg-slate-800 dark:text-white"
                />
              </label>
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleTopUp}
                className="h-10 rounded-xl bg-sky-600 px-5 text-sm font-bold text-white shadow-sm transition hover:bg-sky-500 disabled:opacity-50 dark:bg-sky-500 dark:hover:bg-sky-400"
              >
                {busy ? 'Processing…' : `Add ₹${topUpAmount || '0'}`}
              </button>
              <button
                type="button"
                onClick={() => { setTopUpUid(null); setTopUpAmount(''); setTopUpNote('') }}
                className="h-10 rounded-xl border border-slate-300 px-4 text-sm text-slate-600 dark:border-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Users Table */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">All Users</h2>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, plate…"
              className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-sky-400/40 focus:ring-2 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Name</th>
                  <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Email</th>
                  <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Vehicles</th>
                  <th className="px-4 py-3 text-right font-semibold text-slate-600 dark:text-slate-300">Balance</th>
                  <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="transition hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{u.name || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{u.email || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(u.vehicles || []).map((v) => (
                          <span key={v} className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700 dark:bg-slate-700 dark:text-slate-200">{v}</span>
                        ))}
                        {!(u.vehicles || []).length && <span className="text-xs text-slate-400">—</span>}
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-right font-mono font-bold ${Number(u.wallet_balance || 0) < 60 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {inr(u.wallet_balance || 0)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => { setTopUpUid(u.id); setTopUpAmount(''); setErr(''); setMsg('') }}
                        className="rounded-lg bg-sky-100 px-3 py-1.5 text-xs font-bold text-sky-700 transition hover:bg-sky-200 dark:bg-sky-900/40 dark:text-sky-300 dark:hover:bg-sky-800/50"
                      >
                        Top Up
                      </button>
                    </td>
                  </tr>
                ))}
                {!filteredUsers.length && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-400">No users found</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Transaction History */}
        <div className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100">Transaction History</h2>
            <div className="flex gap-2">
              <input
                value={txUserFilter}
                onChange={(e) => setTxUserFilter(e.target.value)}
                placeholder="Filter by user…"
                className="w-48 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              />
              <select
                value={txFilter}
                onChange={(e) => setTxFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
              >
                <option value="all">All</option>
                <option value="credit">Credits</option>
                <option value="debit">Debits</option>
              </select>
            </div>
          </div>
          <div className="mt-3 max-h-[500px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60">
                <tr>
                  <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Date</th>
                  <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">User</th>
                  <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Type</th>
                  <th className="px-4 py-3 text-right font-semibold text-slate-600 dark:text-slate-300">Amount</th>
                  <th className="px-4 py-3 font-semibold text-slate-600 dark:text-slate-300">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {filteredTx.map((tx) => {
                  const u = userById.get(tx.user_id)
                  return (
                    <tr key={tx.id} className="transition hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{fmtDate(tx.timestamp)}</td>
                      <td className="px-4 py-3 text-slate-800 dark:text-slate-200">{u?.name || u?.email || tx.user_id?.slice(0, 8) || '—'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          tx.type === 'credit'
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                        }`}>
                          {tx.type}
                        </span>
                      </td>
                      <td className={`px-4 py-3 text-right font-mono font-bold ${
                        tx.type === 'credit' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}>
                        {tx.type === 'credit' ? '+' : '-'}{inr(tx.amount)}
                      </td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-xs text-slate-500 dark:text-slate-400" title={tx.description}>{tx.description || '—'}</td>
                    </tr>
                  )
                })}
                {!filteredTx.length && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-400">No transactions yet</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </>
  )
}
