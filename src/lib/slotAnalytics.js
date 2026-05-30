import { toDateSafe } from './utils'

export function formatSlotLabel(slot) {
  if (!slot) return '—'
  if (slot.code) return [slot.building, slot.code, slot.zone].filter(Boolean).join(' · ') || String(slot.name || slot.code)
  return String(slot.name || slot.device_id || '—')
}

/**
 * @param {import('firebase/firestore').QueryDocumentSnapshot[]} logDocs
 */
export function toSortedRows(logDocs) {
  return logDocs
    .map((d) => {
      const x = d.data()
      const t = toDateSafe(x.processed_at) ?? toDateSafe(x.upload_time)
      return {
        id: d.id,
        t,
        plate: String(x.plate_number || '').toUpperCase(),
        device: String(x.device_id || ''),
        status: String(x.status || ''),
        image_url: x.image_url
      }
    })
    .filter((r) => r.t)
    .sort((a, b) => a.t.getTime() - b.t.getTime())
}

/**
 * @param {ReturnType<typeof toSortedRows>} rowsAsc
 * @param {Map<string, object>} slotByDevice
 */
export function buildStayGroups(rowsAsc, slotByDevice) {
  const GAP = 2 * 60 * 60 * 1000
  /** @type {Array<{ plate: string, device: string, inAt: Date, outAt: Date }>} */
  const out = []
  for (const r of rowsAsc) {
    if (!r.plate || !r.device) continue
    const g = out[out.length - 1]
    if (g && g.plate === r.plate && g.device === r.device && r.t.getTime() - g.outAt.getTime() <= GAP) {
      g.outAt = r.t
    } else {
      out.push({ plate: r.plate, device: r.device, inAt: r.t, outAt: r.t })
    }
  }
  return out.map((g) => {
    const devKey = String(g.device || '').trim()
    const s =
      slotByDevice.get(devKey) ||
      slotByDevice.get(devKey.toUpperCase()) ||
      {}
    return {
      ...g,
      spanMin: Math.max(0, Math.round((g.outAt.getTime() - g.inAt.getTime()) / 60000)),
      slotName: formatSlotLabel(s),
      open: Date.now() - g.outAt.getTime() < 2 * 60 * 1000
    }
  })
}

/**
 * @param {import('firebase/firestore').QueryDocumentSnapshot[]} logDocs
 */
export function lastLogPerDeviceFromDocs(logDocs) {
  const byDev = new Map()
  for (const d of logDocs) {
    const x = d.data()
    const dev = String(x.device_id || '')
    if (!dev) continue
    const t = toDateSafe(x.processed_at) ?? toDateSafe(x.upload_time)
    if (!t) continue
    const o = byDev.get(dev)
    if (!o || t > o.t) byDev.set(dev, { doc: d, t, x, dev })
  }
  return byDev
}

/**
 * Latest log per uppercase slot_id and per device_id (mirrors Storage `parking_images/<id>/`).
 * @param {import('firebase/firestore').QueryDocumentSnapshot[]} logDocs
 * @returns {Map<string, { doc: import('firebase/firestore').QueryDocumentSnapshot, t: Date, x: object }>}
 */
export function lastLogPerSlotKeysFromDocs(logDocs) {
  const m = new Map()
  for (const d of logDocs || []) {
    const x = d.data() || {}
    const t = toDateSafe(x.processed_at) ?? toDateSafe(x.upload_time)
    if (!t) continue
    const keys = new Set()
    if (x.device_id) keys.add(String(x.device_id).toUpperCase())
    if (x.slot_id) keys.add(String(x.slot_id).toUpperCase())
    for (const k of keys) {
      if (!k) continue
      const cur = m.get(k)
      if (!cur || t > cur.t) m.set(k, { doc: d, t, x })
    }
  }
  return m
}
