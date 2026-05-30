import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import 'leaflet.heat'
import iconRetina from 'leaflet/dist/images/marker-icon-2x.png'
import icon from 'leaflet/dist/images/marker-icon.png'
import iconShadow from 'leaflet/dist/images/marker-shadow.png'

/** Default view — RVCE, Bengaluru (campus). Drag pins in admin to fine-tune. */
export const DEFAULT_CENTER = { lat: 12.9237, lng: 77.5007 }

// Vite/Leaflet default marker assets
// eslint-disable-next-line no-underscore-dangle
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({ iconUrl: icon, iconRetinaUrl: iconRetina, shadowUrl: iconShadow })

/**
 * @param {object} p
 * @param {Array<{ id: string, code?: string, name?: string, device_id?: string, location?: { lat?: number, lng?: number, label?: string }, map_note?: string }>} p.slots
 * @param {string | null} [p.highlightId]
 * @param {(s: { id: string, lat: number, lng: number } | null) => void} [p.onMarkerPick]
 * @param {boolean} [p.showHeat]
 * @param {Map<string, number>} [p.heatByDevice] — count keyed by `device_id`
 */
export default function CampusMap({ slots, highlightId, onMarkerPick, showHeat, heatByDevice }) {
  const ref = useRef(/** @type {HTMLDivElement | null} */ (null))
  const mapR = useRef(/** @type {L.Map | null} */ (null))
  const groupR = useRef(/** @type {L.LayerGroup | null} */ (null))
  const heatR = useRef(/** @type {any} */ (null))

  useEffect(() => {
    if (!ref.current) return undefined
    const m = L.map(ref.current, {
      zoomControl: true,
      scrollWheelZoom: true
    })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(m)
    m.setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], 17)
    const g = L.layerGroup().addTo(m)
    mapR.current = m
    groupR.current = g
    return () => {
      m.remove()
      mapR.current = null
      groupR.current = null
    }
  }, [])

  useEffect(() => {
    const m = mapR.current
    const g = groupR.current
    if (!m || !g) return
    g.clearLayers()
    for (const s of slots) {
      const la = s.location && typeof s.location.lat === 'number' ? s.location.lat : null
      const ln = s.location && typeof s.location.lng === 'number' ? s.location.lng : null
      if (la == null || ln == null) continue
      const isH = s.id === highlightId
      const mark = L.marker([la, ln], { riseOnHover: true })
        .bindPopup(
          `<strong>${s.code || s.name || s.device_id || s.id}</strong><br/>${s.map_note || s.location?.label || 'RVCE lot'}`
        )
        .on('click', () => onMarkerPick?.({ id: s.id, lat: la, lng: ln }))
      if (isH) {
        mark.setIcon(
          L.divIcon({
            className: 'campus-pulse',
            iconSize: [20, 20],
            html: '<div class="h-3 w-3 rounded-full border-2 border-amber-300 bg-amber-500 shadow-lg shadow-amber-500/40"></div>'
          })
        )
      }
      mark.addTo(g)
    }
  }, [slots, highlightId, onMarkerPick])

  useEffect(() => {
    const m = mapR.current
    if (!m) return
    if (heatR.current) {
      m.removeLayer(heatR.current)
      heatR.current = null
    }
    if (!showHeat) return
    const pts = []
    let max = 1
    for (const s of slots || []) {
      const la = s.location && typeof s.location.lat === 'number' ? s.location.lat : null
      const ln = s.location && typeof s.location.lng === 'number' ? s.location.lng : null
      if (la == null || ln == null) continue
      const dk = s.device_id ? String(s.device_id).trim().toUpperCase() : ''
      const ck = s.code ? String(s.code).trim().toUpperCase() : ''
      const c =
        (heatByDevice && ((dk && heatByDevice.get(dk)) || (ck && heatByDevice.get(ck)))) || 0
      if (c > max) max = c
      pts.push([la, ln, Math.max(0.05, c)])
    }
    if (!pts.length) return
    const norm = pts.map(([a, b, c]) => [a, b, Math.min(1, c / max)])
    heatR.current = L.heatLayer(norm, {
      radius: 35,
      blur: 25,
      minOpacity: 0.35,
      maxZoom: 18,
      gradient: { 0.2: '#0ea5e9', 0.5: '#a3e635', 0.7: '#f59e0b', 1.0: '#ef4444' }
    }).addTo(m)
  }, [slots, showHeat, heatByDevice])

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200/60 bg-slate-100/40 dark:border-slate-600/50 dark:bg-slate-800/20">
      <p className="px-2 py-1 text-center text-[10px] text-slate-500 dark:text-slate-400">
        Map · {DEFAULT_CENTER.lat.toFixed(4)}, {DEFAULT_CENTER.lng.toFixed(4)} (RVCE area). Masters set per-slot
        lat/lng for visitor guidance.{showHeat ? ' · Heat layer ON' : ''}
      </p>
      <div className="h-72 w-full" ref={ref} />
    </div>
  )
}
