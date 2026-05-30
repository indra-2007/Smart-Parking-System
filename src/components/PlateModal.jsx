import { useEffect, useState } from 'react'
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore'
import { db, COLLECTIONS } from '../firebase'
import { format } from 'date-fns'
import { toDateSafe } from '../lib/utils'
import StatusBadge from './StatusBadge'

/**
 * @param {object} p
 * @param {boolean} p.open
 * @param {() => void} p.onClose
 * @param {{ id: string, data: object } | null} p.row
 * @param {boolean} p.isAdmin
 * @param {(patch: object) => void} [p.onSaveSuccess] — merge into local selected row
 */
export default function PlateModal({ open, onClose, row, isAdmin, onSaveSuccess }) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState(null)
  const [plate, setPlate] = useState('')

  useEffect(() => {
    setEditing(false)
    setErr(null)
  }, [row?.id, open])

  if (!open || !row) return null
  const d = row.data
  const at = toDateSafe(d.processed_at)
  const adminTag = d.updated_by_admin || d.admin_override

  const startEdit = () => {
    setPlate(String(d.plate_number || ''))
    setEditing(true)
    setErr(null)
  }

  const save = async () => {
    setSaving(true)
    setErr(null)
    try {
      const ref = doc(db, COLLECTIONS.parkingLogs, row.id)
      const payload = {
        plate_number: plate.trim(),
        updated_by_admin: true,
        admin_override: true,
        admin_updated_at: serverTimestamp()
      }
      await updateDoc(ref, payload)
      onSaveSuccess?.({
        plate_number: payload.plate_number,
        updated_by_admin: true,
        admin_override: true,
        admin_updated_at: new Date()
      })
      setEditing(false)
    } catch (e) {
      console.error(e)
      setErr(e?.message || 'Update failed')
    } finally {
      setSaving(false)
    }
  }

  const rows = [
    ['plate_number', d.plate_number],
    ['image_path', d.image_path],
    ['image_url', d.image_url],
    ['status', d.status],
    ['device_id', d.device_id],
    ['upload_time', d.upload_time],
    ['processed_at', at ? format(at, 'PPpp') : '—'],
    ['updated_by_admin', adminTag ? 'true' : '—']
  ]

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        className="modal-panel relative w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200/60 bg-white shadow-2xl dark:border-slate-600/50 dark:bg-asphalt-900"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal
      >
        <div className="flex max-h-[90vh] flex-col">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200/60 px-5 py-3 dark:border-slate-700/60">
            <div>
              <h2 className="font-['Outfit',sans-serif] text-lg font-bold text-slate-900 dark:text-slate-100">
                Capture detail
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {row.id} · {d.device_id || 'no device'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              ✕
            </button>
          </div>
          <div className="overflow-y-auto p-5">
            <div className="mb-4 overflow-hidden rounded-2xl border border-slate-200/60 bg-slate-900 dark:border-slate-600/60">
              {d.image_url ? (
                <img src={d.image_url} alt="Full capture" className="max-h-[50vh] w-full object-contain" />
              ) : (
                <p className="p-6 text-sm text-slate-400">No image URL on record.</p>
              )}
            </div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              {editing && isAdmin ? (
                <div className="flex w-full max-w-md flex-1 items-center gap-2">
                  <input
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-['JetBrains_Mono',monospace] text-xl font-bold text-slate-900 focus:ring-2 focus:ring-sky-500/30 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              ) : (
                <p className="max-w-full break-all font-['JetBrains_Mono',monospace] text-2xl font-bold leading-tight text-slate-900 sm:text-4xl dark:text-slate-100">
                  {d.plate_number}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={d.status} className="text-xs" />
                {adminTag && (
                  <span className="rounded-md bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-200 ring-1 ring-amber-500/30">
                    Updated by admin
                  </span>
                )}
              </div>
            </div>
            {isAdmin && (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                {!editing && (
                  <button
                    type="button"
                    onClick={startEdit}
                    className="rounded-xl border border-amber-300/50 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 transition hover:border-amber-500 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-100"
                  >
                    Edit plate
                  </button>
                )}
                {editing && (
                  <>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={save}
                      className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {saving ? 'Saving…' : 'Save plate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(false)
                        setErr(null)
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-600"
                    >
                      Cancel
                    </button>
                  </>
                )}
                {err && <span className="text-xs text-rose-500">{err}</span>}
              </div>
            )}
            <p className="mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">Metadata</p>
            <div className="overflow-x-auto rounded-xl border border-slate-200/70 dark:border-slate-600/50">
              <table className="w-full min-w-full border-collapse text-left text-sm">
                <tbody>
                  {rows.map(([k, v]) => (
                    <tr key={k} className="border-t border-slate-200/50 odd:bg-slate-50/80 dark:border-slate-600/30 dark:odd:bg-slate-800/30">
                      <th className="w-1/3 whitespace-nowrap px-3 py-2 font-mono text-xs text-slate-500">{k}</th>
                      <td className="px-3 py-2 break-all text-slate-800 dark:text-slate-200">{String(v ?? '—')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex">
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(String(d.plate_number || ''))
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-600 dark:text-slate-200"
              >
                Copy plate
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
