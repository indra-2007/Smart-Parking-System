import { useState, useEffect } from 'react'
import { collection, onSnapshot, setDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore'
import { db, COLLECTIONS } from '../../firebase'
import { DEFAULT_CENTER } from './CampusMap'

function cleanId(code) {
  return String(code || 'slot')
    .trim()
    .replaceAll(/\s+/g, '-')
    .replaceAll(/[^a-zA-Z0-9-_]/g, '_') || 'slot'
}

function emptyForm() {
  return {
    code: '',
    name: '',
    device_id: '',
    loc_code: 'RVB',
    building: 'RVCE',
    floor: 'G',
    zone: '',
    map_note: '',
    lat: DEFAULT_CENTER.lat,
    lng: DEFAULT_CENTER.lng,
    label: '',
    camera_feed_url: '',
    order: 0
  }
}

function Hint({ children }) {
  return <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{children}</p>
}

function StepCard({ step, title, children }) {
  return (
    <section
      className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-3 shadow-sm dark:border-slate-600/50 dark:bg-slate-800/40"
      aria-labelledby={`slot-step-${step}`}
    >
      <h4 id={`slot-step-${step}`} className="flex items-center gap-2 border-b border-slate-200/80 pb-2 text-sm font-extrabold text-slate-900 dark:border-slate-600/60 dark:text-slate-100">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-600 text-xs font-black text-white">
          {step}
        </span>
        {title}
      </h4>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  )
}

/**
 * @param {boolean} canEdit
 */
export default function SlotManager({ canEdit }) {
  const [rows, setRows] = useState(/** @type {Array<any>} */ ([]))
  const [form, setForm] = useState(emptyForm)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(/** @type {string | null} */ (null))
  const [editing, setEditing] = useState(/** @type {string | null} */ (null))
  const [gps, setGps] = useState(/** @type {null | { busy: boolean, msg?: string }} */ (null))

  const useMyGps = () => {
    if (!('geolocation' in navigator)) {
      setGps({ busy: false, msg: 'Geolocation API not available' })
      return
    }
    setGps({ busy: true, msg: 'Asking your browser for permission…' })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setForm((f) => ({ ...f, lat, lng, label: `GPS @ ${new Date().toLocaleString()} (±${Math.round(pos.coords.accuracy)}m)` }))
        setGps({ busy: false, msg: `Locked: ${lat.toFixed(5)}, ${lng.toFixed(5)}` })
      },
      (err2) => {
        setGps({ busy: false, msg: err2?.message || 'Location permission denied' })
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  useEffect(() => {
    const col = collection(db, COLLECTIONS.parkingSlots)
    return onSnapshot(
      col,
      (s) => {
        setErr(null)
        const arr = s.docs.map((d) => ({ id: d.id, ...d.data() }))
        arr.sort(
          (a, b) =>
            (a.order ?? 0) - (b.order ?? 0) || String(a.code || '').localeCompare(String(b.code || ''))
        )
        setRows(arr)
      },
      (e) => {
        setErr(e?.message || 'Read failed (rules? parking_slots must be readable to authenticated).')
        setRows([])
      }
    )
  }, [])

  const loadIntoForm = (r) => {
    setEditing(r.id)
    setGps(null)
    setForm({
      code: r.code || r.id,
      name: r.name || '',
      device_id: r.device_id || '',
      loc_code: r.loc_code || 'RVB',
      building: r.building || 'RVCE',
      floor: r.floor || 'G',
      zone: r.zone || '',
      map_note: r.map_note || '',
      lat: r.location?.lat ?? DEFAULT_CENTER.lat,
      lng: r.location?.lng ?? DEFAULT_CENTER.lng,
      label: r.location?.label || '',
      camera_feed_url: r.camera_feed_url || '',
      order: r.order ?? 0
    })
  }

  const startNew = () => {
    setEditing(null)
    setGps(null)
    setForm(emptyForm())
    setErr(null)
  }

  const save = async (e) => {
    e?.preventDefault?.()
    if (!canEdit) return
    if (!form.code?.trim() || !form.device_id?.trim()) {
      setErr('Step 1: Slot code and Device ID are required.')
      return
    }
    setBusy(true)
    setErr(null)
    const id = editing || cleanId(form.code)
    try {
      const lc = String(form.loc_code || '').trim().toUpperCase().slice(0, 4) || 'RVB'
      await setDoc(doc(db, COLLECTIONS.parkingSlots, id), {
        code: form.code.trim().toUpperCase(),
        name: (form.name.trim() || form.code.trim()).slice(0, 120),
        device_id: form.device_id.trim().toUpperCase(),
        loc_code: lc,
        building: form.building,
        floor: form.floor,
        zone: form.zone,
        map_note: form.map_note,
        location: {
          lat: Number(form.lat) || 0,
          lng: Number(form.lng) || 0,
          label: (form.label || form.name || form.code).trim() || 'Parking bay'
        },
        camera_feed_url: form.camera_feed_url,
        order: Number(form.order) || 0,
        active: true,
        updated_at: serverTimestamp()
      }, { merge: true })
      startNew()
    } catch (er) {
      setErr(er?.message || 'Write denied — check rules for parking_slots')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id, label) => {
    if (!canEdit) return
    const name = label || id
    if (
      !window.confirm(
        `Delete slot "${name}"?\n\nThis removes the Firestore document only (parking_slots/${id}). Storage images and logs are not deleted.`
      )
    ) {
      return
    }
    setBusy(true)
    setErr(null)
    try {
      await deleteDoc(doc(db, COLLECTIONS.parkingSlots, id))
      if (editing === id) startNew()
    } catch (er) {
      setErr(er?.message || 'Delete denied — check Firestore rules for parking_slots')
    } finally {
      setBusy(false)
    }
  }

  if (!canEdit) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100/90">
        <p className="font-bold">Slot layout is master-only</p>
        <p className="mt-1 text-xs text-amber-200/80">
          Add your email to <code className="text-[10px]">app_settings/permissions.masterEmails</code> or
          <code className="text-[10px]">VITE_MASTER_EMAILS</code> in <code className="text-[10px]">.env</code>.
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-4 text-left shadow-sm dark:border-slate-600/40 dark:bg-slate-900/50">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-['Outfit',sans-serif] text-base font-extrabold text-slate-900 dark:text-slate-100">
            Parking bays (slots)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Fill in order: <strong>1 → 2 → 3 → 4</strong>. Values must match your ESP32 sketch where noted.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          + New slot
        </button>
      </div>

      <div className="mt-2 rounded-lg border border-sky-200/80 bg-sky-50/80 p-2 text-[11px] text-sky-900 dark:border-sky-500/30 dark:bg-sky-950/30 dark:text-sky-100">
        <strong className="font-bold">Quick map:</strong>{' '}
        <span className="font-mono">SLOT_ID</span> (Arduino) = <strong>Slot code</strong> here = Storage folder{' '}
        <span className="font-mono">parking_images/&lt;code&gt;/</span>.{' '}
        <span className="font-mono">LOC_CODE</span> = <strong>Location code</strong> here.
      </div>

      {editing && (
        <p className="mt-2 rounded-md bg-amber-500/15 px-2 py-1 text-xs font-semibold text-amber-900 dark:text-amber-100">
          Editing existing slot — Slot code is locked. Use “New slot” to add another code.
        </p>
      )}

      {err && <p className="mt-2 text-xs text-rose-600 dark:text-rose-400">{err}</p>}

      <form className="mt-4 space-y-4" onSubmit={save}>
        <StepCard step={1} title="Slot & sensor (match firmware)">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Slot code <span className="text-rose-500">*</span>
              </label>
              <input
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm font-mono uppercase dark:border-slate-600 dark:bg-slate-800"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                required
                disabled={!!editing}
                placeholder="S001"
                autoComplete="off"
              />
              <Hint>
                Same as <code className="rounded bg-slate-200/80 px-0.5 font-mono text-[10px] dark:bg-slate-700">#define SLOT_ID</code> in your
                .ino. Firestore document id becomes this code when you first save.
              </Hint>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Display name</label>
              <input
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Main lot — Bay A1"
              />
              <Hint>Shown on maps and lists. Does not need to match the code.</Hint>
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Device ID <span className="text-rose-500">*</span>
            </label>
            <input
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm font-mono dark:border-slate-600 dark:bg-slate-800"
              value={form.device_id}
              onChange={(e) => setForm((f) => ({ ...f, device_id: e.target.value }))}
              required
              placeholder="ESP-S001 or same as slot code"
              autoComplete="off"
            />
            <Hint>
              Must match <code className="font-mono text-[10px]">device_id</code> in <code className="font-mono text-[10px]">parking_logs</code> and
              your RTDB camera key. If your firmware only sends <span className="font-mono">slot_id</span>, put the <strong>same value as Slot code</strong> here.
            </Hint>
          </div>
          <div className="sm:max-w-xs">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              File location code <span className="text-rose-500">*</span>
            </label>
            <input
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm font-mono uppercase dark:border-slate-600 dark:bg-slate-800"
              value={form.loc_code}
              onChange={(e) => setForm((f) => ({ ...f, loc_code: String(e.target.value).toUpperCase().slice(0, 4) }))}
              placeholder="RVB"
              maxLength={4}
              required
            />
            <Hint>
              Same as <code className="rounded bg-slate-200/80 px-0.5 font-mono text-[10px] dark:bg-slate-700">#define LOC_CODE</code> — 3–4 letters in
              image names (e.g. <span className="font-mono">000001_RVB.jpg</span>).
            </Hint>
          </div>
        </StepCard>

        <StepCard step={2} title="Campus zone (optional)">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Building
              <input
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
                value={form.building}
                onChange={(e) => setForm((f) => ({ ...f, building: e.target.value }))}
              />
            </label>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Floor
              <input
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
                value={form.floor}
                onChange={(e) => setForm((f) => ({ ...f, floor: e.target.value }))}
              />
            </label>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 sm:col-span-1">
              Zone / area
              <input
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
                value={form.zone}
                onChange={(e) => setForm((f) => ({ ...f, zone: e.target.value }))}
                placeholder="North visitor lot"
              />
            </label>
          </div>
          <Hint>Helps staff and filters; not sent to the ESP32.</Hint>
        </StepCard>

        <StepCard step={3} title="Map pin & directions">
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 px-2 py-2 dark:border-amber-500/25">
            <button
              type="button"
              onClick={useMyGps}
              disabled={gps?.busy}
              className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-extrabold text-white disabled:opacity-50"
            >
              {gps?.busy ? 'Locating…' : 'Use my current GPS'}
            </button>
            {gps?.msg && <span className="text-[11px] text-emerald-700 dark:text-emerald-300">{gps.msg}</span>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Latitude
              <input
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
                value={form.lat}
                onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))}
                type="number"
                step="0.000001"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Longitude
              <input
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
                value={form.lng}
                onChange={(e) => setForm((f) => ({ ...f, lng: e.target.value }))}
                type="number"
                step="0.000001"
              />
            </label>
          </div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Pin label (drivers see this)
            <input
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
              value={form.label}
              onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
              placeholder="Near Block A service gate"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Walking directions
            <textarea
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
              rows={2}
              value={form.map_note}
              onChange={(e) => setForm((f) => ({ ...f, map_note: e.target.value }))}
              placeholder="From main arch: turn right, 50 m past canteen…"
            />
          </label>
        </StepCard>

        <StepCard step={4} title="Camera & ordering (optional)">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Live stream URL
            <input
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
              value={form.camera_feed_url}
              onChange={(e) => setForm((f) => ({ ...f, camera_feed_url: e.target.value }))}
              placeholder="https://… (MJPEG / HLS) — leave blank to use latest plate image"
            />
          </label>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 sm:max-w-[200px]">
            Sort order (lower first)
            <input
              className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm dark:border-slate-600 dark:bg-slate-800"
              value={form.order}
              onChange={(e) => setForm((f) => ({ ...f, order: e.target.value }))}
              type="number"
            />
          </label>
        </StepCard>

        <div className="flex flex-wrap gap-2 border-t border-slate-200/80 pt-3 dark:border-slate-600/50">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-sky-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Create slot'}
          </button>
          {editing && (
            <>
              <button type="button" onClick={startNew} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold dark:border-slate-600">
                Cancel edit
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void remove(editing, form.code || form.name)}
                className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 disabled:opacity-50 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200"
              >
                Delete this slot
              </button>
            </>
          )}
        </div>
      </form>

      <div className="mt-6 border-t border-slate-200/80 pt-3 dark:border-slate-600/50">
        <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">All saved slots</h4>
        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">Pick one to edit, or delete permanently.</p>
      </div>
      <ul className="mt-2 max-h-64 space-y-1.5 overflow-y-auto text-xs">
        {rows.length === 0 && <li className="text-slate-500">No slots yet — use the form above.</li>}
        {rows.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200/60 bg-slate-50/50 px-3 py-2 dark:border-slate-600/30 dark:bg-slate-800/20"
          >
            <div className="min-w-0">
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">{r.code || r.id}</span>
              {r.name && <span className="ml-2 text-slate-600 dark:text-slate-400">{r.name}</span>}
              <div className="truncate font-mono text-[10px] text-slate-500">{r.device_id}</div>
            </div>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                className="rounded-md border border-sky-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-sky-700 dark:border-sky-500/40 dark:bg-slate-800 dark:text-sky-300"
                onClick={() => void loadIntoForm(r)}
              >
                Edit
              </button>
              <button
                type="button"
                disabled={busy}
                className="rounded-md border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 disabled:opacity-50 dark:border-rose-500/40 dark:bg-slate-800 dark:text-rose-300"
                onClick={() => void remove(r.id, r.name || r.code || r.id)}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
