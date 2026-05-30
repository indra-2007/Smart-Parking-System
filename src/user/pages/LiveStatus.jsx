import { useEffect, useState } from 'react'
import { onSnapshot, query, collection, where, orderBy, limit } from 'firebase/firestore'
import { db, COLLECTIONS } from '../../firebase'
import { useUserApp } from '../lib/UserAppContext'
import { ago, isToday, istDateTime } from '../lib/time'
import PageTransition from '../components/PageTransition'

export default function LiveStatus() {
  const { userDoc } = useUserApp()
  const [latest, setLatest] = useState({})
  const plates = userDoc?.vehicles || []

  useEffect(() => {
    if (!plates.length) return undefined
    const unsubs = plates.map((plate) => {
      const q = query(
        collection(db, COLLECTIONS.parkingLogs),
        where('plate_number', '==', plate),
        orderBy('processed_at', 'desc'),
        limit(1)
      )
      return onSnapshot(q, (s) =>
        setLatest((prev) => ({ ...prev, [plate]: s.docs[0] ? { id: s.docs[0].id, ...s.docs[0].data() } : null }))
      )
    })
    return () => unsubs.forEach((u) => u?.())
  }, [plates])

  return (
    <PageTransition>
      <section className="pt-4">
        <h1 className="text-xl font-black text-white">Live Status</h1>
        <p className="text-xs text-slate-300">It usually takes 10-30 seconds after entering.</p>
        <div className="mt-3 space-y-3">
          {plates.map((p) => {
            const x = latest[p]
            const seenToday = x?.processed_at && isToday(x.processed_at)
            return (
              <div key={p} className={`rounded-2xl border p-3 ${seenToday ? 'border-emerald-400/40 bg-emerald-500/10' : 'border-slate-600/50 bg-white/5'}`}>
                <p className="font-mono text-lg font-bold">{p}</p>
                {seenToday ? (
                  <>
                    <p className="text-sm text-emerald-200">✅ Last seen at {istDateTime(x.processed_at, 'hh:mm a')} by {x.device_id || x.slot_id || 'sensor'}</p>
                    {x.image_url && <img src={x.image_url} alt={p} className="mt-2 h-36 w-full rounded-xl object-cover" />}
                    <p className="mt-1 text-xs text-emerald-100">{ago(x.processed_at)}</p>
                  </>
                ) : (
                  <p className="text-sm text-slate-300">{x ? `Not detected today (last: ${istDateTime(x.processed_at)})` : 'Not detected yet'}</p>
                )}
              </div>
            )
          })}
        </div>
      </section>
    </PageTransition>
  )
}
