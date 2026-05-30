/**
 * Admin-only Firestore writes for bays, reservations, and sessions (slot control panel).
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore'
import { db, COLLECTIONS } from '../firebase'

const RATE_PER_HOUR = 30

function slotIdlePatch() {
  return {
    booking: {
      status: 'available',
      reserved_by: null,
      reservation_id: null,
      reserved_until: null,
      updated_at: serverTimestamp()
    },
    hardware: {
      led_mode: 'idle',
      capture_enabled: true,
      verification_state: 'idle',
      last_seen_plate: null,
      last_log_id: null,
      last_mismatch_at: null,
      bay_occupied: false,
      tof_bay_state: 'unknown',
      last_tof_mm: null,
      vehicle_present: false,
      vehicle_cleared_at: serverTimestamp(),
      updated_at: serverTimestamp()
    },
    esp_led_mode: 'idle',
    esp_capture_enabled: true,
    lcd_message: '',
    reset_at: serverTimestamp()
  }
}



/** Force slot reset: clears slot state + expires active reservations + closes parked sessions. Historical logs are preserved. */
export async function adminHardResetSlot(slotDocId) {
  if (!slotDocId) throw new Error('Missing slot id.')
  const slotRef = doc(db, COLLECTIONS.parkingSlots, slotDocId)
  const slotSnap = await getDoc(slotRef)
  const slot = slotSnap.data() || {}
  const slotCode = String(slot.code || slotDocId || '').trim().toUpperCase()

  const batch = writeBatch(db)
  batch.set(slotRef, slotIdlePatch(), { merge: true })

  if (slotCode) {
    const resSnap = await getDocs(
      query(collection(db, COLLECTIONS.parkingReservations), where('slot_id', '==', slotCode), limit(60))
    )
    resSnap.docs.forEach((d) => {
      const st = String(d.data()?.status || '').toLowerCase()
      if (!['reserved', 'arrived'].includes(st)) return
      batch.set(
        d.ref,
        {
          status: 'expired',
          expired_at: serverTimestamp(),
          admin_expired: true,
          admin_reset_closed: true
        },
        { merge: true }
      )
    })

    const sessSnap = await getDocs(
      query(collection(db, COLLECTIONS.parkingSessions), where('status', '==', 'parked'), limit(100))
    )
    const sessionDocs = new Map()
    sessSnap.docs.forEach((d) => {
      const x = d.data() || {}
      if (String(x.slot_id || '').trim().toUpperCase() === slotCode) {
        sessionDocs.set(d.id, d)
      }
    })
    const resIds = new Set(resSnap.docs.map((d) => d.id))
    for (const rid of [slot?.booking?.reservation_id].filter(Boolean)) resIds.add(String(rid))
    if (resIds.size) {
      sessSnap.docs.forEach((d) => {
        const x = d.data() || {}
        if (resIds.has(String(x.reservation_id))) {
          sessionDocs.set(d.id, d)
        }
      })
    }
    const now = new Date()
    sessionDocs.forEach((d) => {
      const x = d.data() || {}
      const entry = x.entry_time?.toDate?.()
      const mins = entry ? Math.max(1, Math.round((now.getTime() - entry.getTime()) / 60000)) : 1
      const fee = Math.round((mins / 60) * RATE_PER_HOUR)
      batch.update(d.ref, {
        status: 'exited',
        exit_time: serverTimestamp(),
        duration_mins: mins,
        fee,
        admin_session_closed: true,
        admin_reset_closed: true
      })
    })
  }

  await batch.commit()
}

/** Set ESP-facing LED mode string (`idle` | `pending` | `verified` | `mismatch`). */
export async function adminSetSlotEspLedMode(slotDocId, mode) {
  if (!slotDocId) throw new Error('Missing slot id.')
  const m = String(mode || 'idle').toLowerCase()
  const hwLed =
    m === 'mismatch' ? 'mismatch' : m === 'verified' ? 'verified' : m === 'pending' ? 'pending' : 'idle'
  const hwVer =
    m === 'verified'
      ? 'verified'
      : m === 'pending'
        ? 'pending'
        : m === 'mismatch'
          ? 'failed'
          : 'idle'
  await updateDoc(doc(db, COLLECTIONS.parkingSlots, slotDocId), {
    esp_led_mode: m,
    'hardware.led_mode': hwLed,
    'hardware.verification_state': hwVer,
    'hardware.updated_at': serverTimestamp()
  })
}

/** Enable or pause camera captures for this bay. */
export async function adminSetSlotCaptureEnabled(slotDocId, enabled) {
  if (!slotDocId) throw new Error('Missing slot id.')
  await updateDoc(doc(db, COLLECTIONS.parkingSlots, slotDocId), {
    esp_capture_enabled: !!enabled,
    'hardware.capture_enabled': !!enabled,
    'hardware.updated_at': serverTimestamp()
  })
}

/**
 * Mark reservation as expired and free the slot row if it was holding this booking.
 */
export async function adminForceExpireReservation(reservationId) {
  if (!reservationId) throw new Error('Missing reservation id.')
  const ref = doc(db, COLLECTIONS.parkingReservations, reservationId)
  const snap = await getDoc(ref)
  if (!snap.exists()) return
  const x = snap.data() || {}
  const st = String(x.status || '').toLowerCase()
  const batch = writeBatch(db)
  batch.set(
    ref,
    {
      status: 'expired',
      expired_at: serverTimestamp(),
      admin_expired: true
    },
    { merge: true }
  )
  if (x.slot_doc_id && ['booked', 'reserved', 'arrived'].includes(st)) {
    batch.set(doc(db, COLLECTIONS.parkingSlots, x.slot_doc_id), slotIdlePatch(), { merge: true })
  }
  await batch.commit()
}

/**
 * Close all `parked` sessions for a bay (stops parking timer / fee accrual in UI), then frees slot booking if occupied.
 */
export async function adminEndParkedSessionsForSlot(slotCodeRaw, slotDocId) {
  const code = String(slotCodeRaw || '')
    .trim()
    .toUpperCase()
  if (!code) throw new Error('Missing slot code.')

  const snap = await getDocs(
    query(collection(db, COLLECTIONS.parkingSessions), where('status', '==', 'parked'), limit(100))
  )
  const now = new Date()
  const batch = writeBatch(db)
  let n = 0
  for (const d of snap.docs) {
    const x = d.data() || {}
    if (String(x.slot_id || '').trim().toUpperCase() !== code) continue
    const entry = x.entry_time?.toDate?.()
    const mins = entry ? Math.max(1, Math.round((now.getTime() - entry.getTime()) / 60000)) : 1
    const fee = Math.round((mins / 60) * RATE_PER_HOUR)
    batch.update(d.ref, {
      status: 'exited',
      exit_time: serverTimestamp(),
      duration_mins: mins,
      fee,
      admin_session_closed: true
    })
    n++
    if (n >= 400) break
  }
  if (n === 0) {
    throw new Error('No parked sessions for this slot — nothing to close. Use “Reset slot” to clear booking only.')
  }
  if (slotDocId) {
    batch.set(doc(db, COLLECTIONS.parkingSlots, slotDocId), slotIdlePatch(), { merge: true })
  }
  await batch.commit()
}
