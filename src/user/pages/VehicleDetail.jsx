import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore'
import { db, COLLECTIONS } from '../../firebase'
import { istDateTime } from '../lib/time'
import PageTransition from '../components/PageTransition'
import LicensePlate from '../components/LicensePlate'

export default function VehicleDetail() {
  const { plate } = useParams()
  const p = decodeURIComponent(plate || '')
  const [logs, setLogs] = useState([])
  const [picked, setPicked] = useState(null)

  useEffect(() => {
    const q = query(
      collection(db, COLLECTIONS.parkingLogs),
      where('plate_number', '==', p),
      orderBy('processed_at', 'desc'),
      limit(100)
    )
    return onSnapshot(q, (s) => setLogs(s.docs.map((d) => ({ id: d.id, ...d.data() }))))
  }, [p])

  return (
    <PageTransition>
      <section className="pt-4">
        <h1 className="text-xl font-black text-white">Vehicle Gallery</h1>
        <LicensePlate number={p} className="mt-2" />
        <p className="mt-2 text-xs text-slate-300">Your car has been photographed {logs.length} times.</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {logs.map((l) => (
            <button key={l.id} type="button" onClick={() => setPicked(l)} className="overflow-hidden rounded-xl">
              {l.image_url ? <img src={l.image_url} alt={p} className="h-24 w-full object-cover" /> : <div className="h-24 bg-slate-700" />}
            </button>
          ))}
        </div>
      </section>
      {picked && (
        <button type="button" onClick={() => setPicked(null)} className="fixed inset-0 z-50 bg-black/85 p-4">
          <img src={picked.image_url} alt="full" className="mx-auto mt-16 max-h-[70vh] rounded-xl" />
          <p className="mt-3 text-center text-xs text-white">{istDateTime(picked.processed_at)}</p>
        </button>
      )}
    </PageTransition>
  )
}
