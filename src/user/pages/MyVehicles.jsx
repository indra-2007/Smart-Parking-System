import { useEffect, useMemo, useState } from 'react'
import { collection, getCountFromServer, query, where } from 'firebase/firestore'
import { db, COLLECTIONS } from '../../firebase'
import { useAuth } from '../../context/AuthContext'
import { addVehicle, removeVehicle } from '../lib/data'
import { useUserApp } from '../lib/UserAppContext'
import VehicleCard from '../components/VehicleCard'
import PageTransition from '../components/PageTransition'

export default function MyVehicles() {
  const { user } = useAuth()
  const { userDoc } = useUserApp()
  const [plate, setPlate] = useState('')
  const [visitsBy, setVisitsBy] = useState({})
  const vehicles = userDoc?.vehicles || []

  useEffect(() => {
    let active = true
    const run = async () => {
      const next = {}
      for (const p of vehicles) {
        const c = await getCountFromServer(query(collection(db, COLLECTIONS.parkingLogs), where('plate_number', '==', p)))
        if (!active) return
        next[p] = c.data().count
      }
      if (active) setVisitsBy(next)
    }
    void run()
    return () => {
      active = false
    }
  }, [vehicles])

  const canAdd = useMemo(() => vehicles.length < 3, [vehicles.length])

  return (
    <PageTransition>
      <section className="pt-4">
        <h1 className="text-xl font-black text-white">My Vehicles</h1>
        <p className="text-xs text-slate-300">Free plan supports up to 3 vehicles.</p>
        <div className="mt-3 space-y-2">
          {vehicles.map((p) => (
            <div key={p} className="space-y-2">
              <VehicleCard plate={p} latest={null} visits={visitsBy[p] || 0} />
              <button
                type="button"
                onClick={() => window.confirm(`Remove ${p}?`) && removeVehicle(user.uid, p)}
                className="h-10 rounded-lg border border-rose-400/30 px-3 text-xs text-rose-300"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-2xl border border-cyan-300/20 bg-white/5 p-3">
          <p className="text-sm font-bold text-cyan-100">Add Vehicle</p>
          <div className="mt-2 flex gap-2">
            <input
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              className="h-12 flex-1 rounded-xl bg-slate-900/70 px-3 font-mono"
              placeholder="KA05AB1234"
              maxLength={12}
            />
            <button
              disabled={!plate || !canAdd}
              onClick={async () => {
                await addVehicle(user.uid, plate)
                setPlate('')
              }}
              className="h-12 rounded-xl bg-cyan-500 px-4 font-bold text-slate-900 disabled:opacity-40"
            >
              Add
            </button>
          </div>
        </div>
      </section>
    </PageTransition>
  )
}
