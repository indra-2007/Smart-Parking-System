import { Link } from 'react-router-dom'
import LicensePlate from './LicensePlate'
import { ago, isToday } from '../lib/time'

export default function VehicleCard({ plate, latest, visits = 0 }) {
  const seen = isToday(latest?.processed_at)
  return (
    <Link to={`/user/vehicles/${encodeURIComponent(plate)}`} className="block rounded-2xl border border-cyan-400/20 bg-white/5 p-3">
      <div className="flex items-start gap-3">
        <div className={`mt-1 h-2.5 w-2.5 rounded-full ${seen ? 'bg-emerald-400' : 'bg-slate-500'}`} />
        <div className="min-w-0 flex-1">
          <LicensePlate number={plate} className="max-w-xs" />
          <p className="mt-2 text-xs text-slate-300">Last seen {latest ? ago(latest.processed_at) : 'never'}</p>
          <p className="text-xs text-cyan-200">{visits} visits</p>
        </div>
      </div>
    </Link>
  )
}
