/**
 * Client-side booking + expiry + **plate verification from `parking_logs` only**
 * (reads `plate_number` / `slot_id` / `device_id`, compares to active reservation). No booking/verify CFs.
 */
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch
} from 'firebase/firestore'
import { db, COLLECTIONS } from '../firebase'

export const RESERVATION_HOLD_MINUTES = 15
const RESERVE_MIN = RESERVATION_HOLD_MINUTES

/** Millis when the 15‑minute arrival hold ends (uses `reserved_until`, else `created_at` + hold). */
export function reservationHoldExpiresAtMs(r) {
  const x = r || {}
  const ru = x.reserved_until
  if (ru?.toMillis) {
    const ms = ru.toMillis()
    if (ms) return ms
  }
  if (ru && typeof ru.seconds === 'number') {
    const nanos = typeof ru.nanoseconds === 'number' ? ru.nanoseconds : ru._nanoseconds ?? 0
    return ru.seconds * 1000 + nanos / 1e6
  }
  const created = x.created_at?.toMillis?.() || 0
  if (String(x.status || '').toLowerCase() === 'reserved' && created > 0) {
    return created + RESERVE_MIN * 60 * 1000
  }
  return 0
}

const lastVerifyAttemptByLogId = /** @type {Map<string, { t: number, plate: string }>} */ (new Map())

/** Same log + same plate within a short window: skip. New plate on same log: always verify. */
function shouldSkipVerificationDebounce(logId, plate) {
  const now = Date.now()
  const p = normalizePlate(plate)
  const prev = lastVerifyAttemptByLogId.get(logId)
  if (prev && prev.plate === p && now - prev.t < 1000) return true
  lastVerifyAttemptByLogId.set(logId, { t: now, plate: p })
  if (lastVerifyAttemptByLogId.size > 400) {
    const keys = [...lastVerifyAttemptByLogId.keys()].slice(0, 100)
    keys.forEach((k) => lastVerifyAttemptByLogId.delete(k))
  }
  return false
}

export function normalizePlate(p) {
  return String(p || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}


/** Plate text from a `parking_logs` doc (OCR / device / legacy field names). */
export function plateFromParkingLog(data) {
  const d = data || {}
  const raw =
    d.plate_number ??
    d.car_no ??
    d.car_number ??
    d.vehicle_number ??
    d.vehicle_no ??
    d.number_plate ??
    d.registration_number ??
    d.reg_no ??
    d.license_plate ??
    d.detected_plate ??
    d.ocr_plate ??
    d.inferred_plate ??
    d.plate ??
    ''
  return normalizePlate(raw)
}

export function getLevenshteinDistance(a, b) {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix = [];
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) == a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1)
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

function toMillisSafe(ts) {
  if (ts == null) return 0
  if (typeof ts.toMillis === 'function') {
    const n = ts.toMillis()
    return typeof n === 'number' && !Number.isNaN(n) ? n : 0
  }
  if (typeof ts.seconds === 'number') {
    const nano = typeof ts.nanoseconds === 'number' ? ts.nanoseconds : ts._nanoseconds ?? 0
    return ts.seconds * 1000 + nano / 1e6
  }
  if (ts instanceof Date) {
    const n = ts.getTime()
    return Number.isNaN(n) ? 0 : n
  }
  return 0
}

/** Latest meaningful time on a log (for “is this a fresh detection?” heuristics). */
function logSeenMs(data) {
  const d = data || {}
  return Math.max(
    toMillisSafe(d.processed_at),
    toMillisSafe(d.processedAt),
    toMillisSafe(d.upload_time),
    toMillisSafe(d.uploadTime),
    toMillisSafe(d.plate_inferred_at),
    toMillisSafe(d.created_at)
  )
}

/** Physical detection/log event time only (excludes OCR inference update time). */
function logDetectionMs(data) {
  const d = data || {}
  return Math.max(
    toMillisSafe(d.processed_at),
    toMillisSafe(d.processedAt),
    toMillisSafe(d.upload_time),
    toMillisSafe(d.uploadTime),
    toMillisSafe(d.created_at)
  )
}

/** `parking_logs.status` — tolerate case / whitespace (REST, manual writes, older firmware). */
export function logStatusIsDetected(data) {
  return String(data?.status ?? '')
    .trim()
    .toLowerCase() === 'detected'
}

export function normalizeSlotCode(x) {
  return String(x || '')
    .trim()
    .toUpperCase()
}

/** Firestore auto-ids from `add()` are ~20 alphanumeric chars; bay codes like `S001` are short. */
function looksLikeFirestoreAutoId(id) {
  const s = String(id || '')
  return s.length >= 18 && /^[A-Za-z0-9]+$/.test(s)
}

/**
 * Bay code for verification: `slot_id` / `device_id`, else `parking_images/<CODE>/…`, else doc id when
 * it is the console pattern `parking_logs/{SLOT}` (manual uploads / slot mirror doc).
 */
export function inferSlotCodeFromParkingLog(logId, data) {
  const d = data || {}
  const direct = normalizeSlotCode(d.slot_id || d.device_id)
  if (direct) return direct
  const path = String(d.image_path || '').replace(/^\/+/, '').trim()
  const m = path.match(/^parking_images\/([^/]+)\//i)
  if (m?.[1]) return normalizeSlotCode(m[1])
  const lid = String(logId || '').trim()
  if (lid && !looksLikeFirestoreAutoId(lid) && lid.length <= 12) return normalizeSlotCode(lid)
  return ''
}

/**
 * Atomically book a bay: creates reservation `reserved` + locks `parking_slots.booking`.
 * @returns {Promise<string>} reservation document id
 */
export async function bookSlotWithTransaction(uid, email, slotId, vehiclePlate, lcdMessage) {
  const plate = normalizePlate(vehiclePlate)
  if (!plate || plate.length < 4) {
    throw new Error('Enter your vehicle number (at least 4 letters/digits) before booking.')
  }
  const slotCode = normalizeSlotCode(slotId)
  if (!slotCode) throw new Error('Invalid slot.')

  // ── Wallet balance check (minimum ₹60 required to book) ──
  const userRef = doc(db, 'users', uid)
  const userSnap = await getDoc(userRef)
  const walletBalance = Number(userSnap.data()?.wallet_balance ?? 0)
  if (walletBalance < 60) {
    throw new Error(`Insufficient wallet balance (₹${walletBalance.toFixed(0)}). Minimum ₹60 required to book. Ask admin to top up your wallet.`)
  }
  const mine = await getDocs(
    query(collection(db, COLLECTIONS.parkingReservations), where('user_uid', '==', uid), limit(40))
  )
  for (const d of mine.docs) {
    const st = String(d.data()?.status || '').toLowerCase()
    // Legacy `booked` rows (old Cloud Function flow) are ignored so drivers can book again after deploy.
    if (['reserved', 'arrived'].includes(st)) {
      throw new Error('You already have an active reservation. Cancel it first.')
    }
  }

  const slotQ = await getDocs(
    query(collection(db, COLLECTIONS.parkingSlots), where('code', '==', slotCode), limit(1))
  )
  if (slotQ.empty) throw new Error('That bay is not set up yet (admin must add this slot code).')
  const slotRef = slotQ.docs[0].ref

  const resRef = doc(collection(db, COLLECTIONS.parkingReservations))
  const reservedUntil = Timestamp.fromMillis(Date.now() + RESERVE_MIN * 60 * 1000)

  try {
    await runTransaction(db, async (tx) => {
      const slotSnap = await tx.get(slotRef)
      if (!slotSnap.exists()) throw new Error('Slot missing.')
      const slot = slotSnap.data() || {}
      const booking = slot.booking || {}
      const st = String(booking.status || 'available')
      const until = booking.reserved_until?.toMillis?.() || 0
      const now = Date.now()

      if (st === 'reserved' && until > 0 && until < now) {
        tx.set(
          slotRef,
          {
            booking: {
              status: 'available',
              reserved_by: null,
              reservation_id: null,
              reserved_until: null,
              updated_at: serverTimestamp()
            }
          },
          { merge: true }
        )
      }

      const slot2 = (await tx.get(slotRef)).data() || {}
      const b2 = slot2.booking || {}
      const s2 = String(b2.status || 'available')
      if (s2 === 'occupied' || s2 === 'reserved') {
        throw new Error(s2 === 'occupied' ? 'That bay is already occupied.' : 'That bay is already reserved.')
      }

      tx.set(
        slotRef,
        {
          booking: {
            status: 'reserved',
            reserved_by: uid,
            reservation_id: resRef.id,
            reserved_until: reservedUntil,
            updated_at: serverTimestamp()
          },
          hardware: {
            led_mode: 'pending',
            capture_enabled: true,
            verification_state: 'pending',
            last_seen_plate: null,
            last_log_id: null,
            last_mismatch_at: null,
            updated_at: serverTimestamp()
          },
          esp_led_mode: 'pending',
          esp_capture_enabled: true,
          lcd_message: typeof lcdMessage === 'string' ? lcdMessage.slice(0, 32) : ''
        },
        { merge: true }
      )

      tx.set(resRef, {
        slot_id: slotCode,
        user_uid: uid,
        user_email: email || '',
        vehicle_plate: plate,
        status: 'reserved',
        slot_doc_id: slotRef.id,
        reserved_until: reservedUntil,
        verification_outcome: 'pending',
        booked_at_ms: Date.now(),
        created_at: serverTimestamp(),
        processed_at: serverTimestamp()
      })
    })
  } catch (e) {
    const m = e?.message || String(e)
    if (m.includes('occupied') || m.includes('reserved') || m.includes('Slot') || m.includes('bay')) throw e
    throw new Error(m || 'Booking failed. Try again.')
  }

  return resRef.id
}

/** Expire holds where `reserved_until` has passed (no Cloud Scheduler). */
export async function expireStaleReservationsClient() {
  const snap = await getDocs(
    query(collection(db, COLLECTIONS.parkingReservations), where('status', '==', 'reserved'), limit(100))
  )
  const now = Date.now()
  const batch = writeBatch(db)
  let n = 0
  for (const d of snap.docs) {
    const x = d.data() || {}
    const ms = reservationHoldExpiresAtMs({ ...x, status: 'reserved' })
    if (!ms || ms > now) continue
    batch.set(
      d.ref,
      { status: 'expired', expired_at: serverTimestamp() },
      { merge: true }
    )
    const slotDocId = x.slot_doc_id
    if (slotDocId) {
      const slotRef = doc(db, COLLECTIONS.parkingSlots, slotDocId)
      batch.set(
        slotRef,
        {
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
            updated_at: serverTimestamp()
          },
          esp_led_mode: 'idle',
          esp_capture_enabled: true,
          lcd_message: ''
        },
        { merge: true }
      )
    }
    n++
    if (n >= 400) break
  }
  if (n) await batch.commit()
}

/**
 * Compare OCR / log plate vs active reservation `vehicle_plate`.
 */
export async function processLogVerificationClient(logId, data) {
  const carNo = plateFromParkingLog(data)
  if (!carNo || !logStatusIsDetected(data)) return

  const slotCode = inferSlotCodeFromParkingLog(logId, data)
  if (!slotCode) return

  const slotSnap = await getDocs(
    query(collection(db, COLLECTIONS.parkingSlots), where('code', '==', slotCode), limit(1))
  )
  if (slotSnap.empty) return
  const slotRef = slotSnap.docs[0].ref

  /** Must filter `status == reserved` in the query — arbitrary `limit(30)` without it often omits the active hold. */
  const resSnapAll = await getDocs(
    query(
      collection(db, COLLECTIONS.parkingReservations),
      where('slot_id', '==', slotCode),
      where('status', '==', 'reserved'),
      limit(10)
    )
  )
  const resDoc =
    resSnapAll.docs
      .map((d) => ({ d, t: d.data()?.created_at?.toMillis?.() || 0 }))
      .sort((a, b) => b.t - a.t)[0]?.d || null
  if (!resDoc) return

  const resRef = resDoc.ref
  const resData = resDoc.data() || {}
  const expected = normalizePlate(resData.vehicle_plate || '')
  if (!expected) return
  const reservationCreatedMs = Math.max(
    toMillisSafe(resData.created_at),
    Number(resData.booked_at_ms || 0)
  )
  const seenMs = logDetectionMs(data)
  // Hard guard: ignore logs with no stable timestamp to prevent stale/manual rows from auto-verifying bookings.
  if (seenMs <= 0) return
  // Critical stale-log guard: a new booking must never verify against an older detection.
  if (reservationCreatedMs > 0 && seenMs > 0 && seenMs + 5000 < reservationCreatedMs) return
  if (String(resData.verification_source_log_id || '') === String(logId || '')) return

  const uid = String(resData.user_uid || '')
  const newSessionRef = doc(collection(db, COLLECTIONS.parkingSessions))

  await runTransaction(db, async (tx) => {
    const slotTxSnap = await tx.get(slotRef)
    const slotTx = slotTxSnap.data() || {}
    const slotBooking = slotTx.booking || {}
    // If slot points to another reservation (newer/other holder), never verify this reservation.
    if (
      String(slotBooking.status || '') === 'reserved' &&
      slotBooking.reservation_id &&
      String(slotBooking.reservation_id) !== String(resRef.id)
    ) {
      return
    }

    const resSnap = await tx.get(resRef)
    const res = resSnap.data() || {}
    if (String(res.status || '') !== 'reserved') return

    const exp = normalizePlate(res.vehicle_plate || '')
    if (!exp) return
    const txCreatedMs = Math.max(toMillisSafe(res.created_at), Number(res.booked_at_ms || 0))
    const txSeenMs = logDetectionMs(data)
    if (txSeenMs <= 0) return
    if (txCreatedMs > 0 && txSeenMs > 0 && txSeenMs + 5000 < txCreatedMs) return

    const dist = getLevenshteinDistance(carNo, exp)
    const isManualMatch = carNo === 'NOPLATEFOUND' || (dist > 0 && dist <= 2)

    if (carNo === exp) {
      tx.set(newSessionRef, {
        plate_number: carNo,
        entry_time: data.processed_at || serverTimestamp(),
        exit_time: null,
        duration_mins: 0,
        fee: 0,
        status: 'parked',
        user_uid: res.user_uid || null,
        device_id: data.device_id || data.slot_id || slotCode,
        slot_id: slotCode,
        image_url: data.image_url || null,
        reservation_id: resRef.id,
        verified_from_log_id: logId
      })

      tx.set(
        resRef,
        {
          status: 'arrived',
          arrived_at: serverTimestamp(),
          verification_outcome: 'ok',
          verification_seen_plate: carNo,
          verification_source_log_id: logId,
          verification_updated_at: serverTimestamp()
        },
        { merge: true }
      )

      tx.set(
        slotRef,
        {
          booking: {
            status: 'occupied',
            reserved_by: res.user_uid || null,
            reservation_id: resRef.id,
            reserved_until: null,
            updated_at: serverTimestamp()
          },
          hardware: {
            led_mode: 'verified',
            capture_enabled: false,
            verification_state: 'verified',
            last_seen_plate: carNo,
            last_log_id: logId,
            updated_at: serverTimestamp()
          },
          esp_led_mode: 'verified',
          esp_capture_enabled: false
        },
        { merge: true }
      )
    } else if (isManualMatch) {
      tx.set(
        resRef,
        {
          verification_outcome: 'manual_confirmation_needed',
          verification_seen_plate: carNo,
          verification_expected_plate: exp,
          verification_source_log_id: logId,
          verification_updated_at: serverTimestamp()
        },
        { merge: true }
      )

      const notifRef = doc(collection(db, 'notifications', res.user_uid, 'items'))
      tx.set(notifRef, {
        message: carNo === 'NOPLATEFOUND' ? `Camera couldn't read your plate at bay ${slotCode}. Is your car parked there?` : `Camera read ${carNo} at bay ${slotCode}. Is this your car?`,
        read: false,
        created_at: serverTimestamp(),
        type: 'manual_verify',
        reservation_id: resRef.id
      })

      tx.set(
        slotRef,
        {
          hardware: {
            led_mode: 'pending',
            capture_enabled: true,
            verification_state: 'pending',
            last_seen_plate: carNo,
            last_mismatch_at: serverTimestamp(),
            last_log_id: logId,
            updated_at: serverTimestamp()
          },
          esp_led_mode: 'pending',
          esp_capture_enabled: true
        },
        { merge: true }
      )
    } else {
      tx.set(
        resRef,
        {
          verification_outcome: 'mismatch',
          verification_seen_plate: carNo,
          verification_expected_plate: exp,
          verification_source_log_id: logId,
          verification_updated_at: serverTimestamp()
        },
        { merge: true }
      )

      tx.set(
        slotRef,
        {
          hardware: {
            led_mode: 'mismatch',
            capture_enabled: true,
            verification_state: 'failed',
            last_seen_plate: carNo,
            last_mismatch_at: serverTimestamp(),
            last_log_id: logId,
            updated_at: serverTimestamp()
          },
          esp_led_mode: 'mismatch',
          esp_capture_enabled: true
        },
        { merge: true }
      )
    }
  })
}

export async function forceVerifyReservationClient(resId, logId) {
  const resRef = doc(db, COLLECTIONS.parkingReservations, resId)
  const resSnap = await getDoc(resRef)
  if (!resSnap.exists()) return
  const res = resSnap.data()
  if (String(res.status || '') !== 'reserved') return

  const slotCode = normalizeSlotCode(res.slot_id)
  const slotSnapQ = await getDocs(query(collection(db, COLLECTIONS.parkingSlots), where('code', '==', slotCode), limit(1)))
  if (slotSnapQ.empty) return
  const slotRef = slotSnapQ.docs[0].ref
  
  const carNo = res.verification_seen_plate || 'CONFIRMED_MANUALLY'

  const newSessionRef = doc(collection(db, COLLECTIONS.parkingSessions))

  await runTransaction(db, async (tx) => {
    const slotTxSnap = await tx.get(slotRef)
    const slotTx = slotTxSnap.data() || {}
    const slotBooking = slotTx.booking || {}
    if (String(slotBooking.status || '') === 'reserved' && slotBooking.reservation_id && String(slotBooking.reservation_id) !== String(resRef.id)) {
      return
    }

    tx.set(newSessionRef, {
      plate_number: carNo,
      entry_time: serverTimestamp(),
      exit_time: null,
      duration_mins: 0,
      fee: 0,
      status: 'parked',
      user_uid: res.user_uid || null,
      device_id: slotCode,
      slot_id: slotCode,
      image_url: null,
      reservation_id: resRef.id,
      verified_from_log_id: logId || res.verification_source_log_id || 'manual'
    })

    tx.set(resRef, {
      status: 'arrived',
      arrived_at: serverTimestamp(),
      verification_outcome: 'ok',
      verification_updated_at: serverTimestamp()
    }, { merge: true })

    tx.set(slotRef, {
      booking: {
        status: 'occupied',
        reserved_by: res.user_uid || null,
        reservation_id: resRef.id,
        reserved_until: null,
        updated_at: serverTimestamp()
      },
      hardware: {
        led_mode: 'verified',
        capture_enabled: false,
        verification_state: 'verified',
        last_seen_plate: carNo,
        last_log_id: logId || res.verification_source_log_id || 'manual',
        updated_at: serverTimestamp()
      },
      esp_led_mode: 'verified',
      esp_capture_enabled: false
    }, { merge: true })
  })
}

export async function rejectManualVerificationClient(resId, logId) {
  const resRef = doc(db, COLLECTIONS.parkingReservations, resId)
  const resSnap = await getDoc(resRef)
  if (!resSnap.exists()) return
  const res = resSnap.data()
  if (String(res.status || '') !== 'reserved') return

  const slotCode = normalizeSlotCode(res.slot_id)
  const slotSnapQ = await getDocs(query(collection(db, COLLECTIONS.parkingSlots), where('code', '==', slotCode), limit(1)))
  if (slotSnapQ.empty) return
  const slotRef = slotSnapQ.docs[0].ref
  const carNo = res.verification_seen_plate || 'UNKNOWN'

  await runTransaction(db, async (tx) => {
    tx.set(resRef, {
      verification_outcome: 'mismatch',
      verification_updated_at: serverTimestamp()
    }, { merge: true })

    tx.set(slotRef, {
      hardware: {
        led_mode: 'mismatch',
        capture_enabled: true,
        verification_state: 'failed',
        last_seen_plate: carNo,
        last_mismatch_at: serverTimestamp(),
        last_log_id: logId || res.verification_source_log_id,
        updated_at: serverTimestamp()
      },
      esp_led_mode: 'mismatch',
      esp_capture_enabled: true
    }, { merge: true })
  })
}

export async function maybeCloseParkingSessionClient(logId, data) {
  const carNo = plateFromParkingLog(data)
  if (!carNo || !logStatusIsDetected(data)) return

  const t = data.processed_at?.toDate?.() || new Date()
  const slotCode = inferSlotCodeFromParkingLog(logId, data)

  const openQ = await getDocs(
    query(collection(db, COLLECTIONS.parkingSessions), where('status', '==', 'parked'), limit(100))
  )
  const openDoc = openQ.docs.find((d) => String(d.data()?.plate_number || '') === carNo)
  if (!openDoc) return
  const open = openDoc.data() || {}
  const uid = String(open.user_uid || '')
  const entry = open.entry_time?.toDate?.()
  if (!entry) return
  const mins = Math.round((t.getTime() - entry.getTime()) / 60000)
  if (mins <= 5) return

  const RATE_PER_HOUR = 30
  const fee = Math.max(0, (mins / 60) * RATE_PER_HOUR)
  const roundedFee = Math.round(fee)
  const closedAt = data.processed_at || serverTimestamp()
  await openDoc.ref.update({
    exit_time: closedAt,
    duration_mins: mins,
    fee: roundedFee,
    status: 'exited'
  })

  // ── Wallet auto-deduction on exit ──
  if (uid && roundedFee > 0) {
    const walletBatch = writeBatch(db)
    walletBatch.update(doc(db, 'users', uid), { wallet_balance: increment(-roundedFee) })
    const txRef = doc(collection(db, 'wallet_transactions'))
    walletBatch.set(txRef, {
      user_id: uid,
      amount: roundedFee,
      type: 'debit',
      timestamp: serverTimestamp(),
      description: `Parking fee for ${mins} min at bay ${slotCode || '?'} (₹30/hr)`
    })
    await walletBatch.commit()
  }

  const reservationId = String(open.reservation_id || '')
  if (reservationId) {
    const resBatch = writeBatch(db)
    resBatch.set(
      doc(db, COLLECTIONS.parkingReservations, reservationId),
      { status: 'completed', completed_at: serverTimestamp() },
      { merge: true }
    )
    await resBatch.commit()
  }

  if (!slotCode) return

  const slotQ = await getDocs(
    query(collection(db, COLLECTIONS.parkingSlots), where('code', '==', slotCode), limit(1))
  )
  if (slotQ.empty) return
  const slotRef = slotQ.docs[0].ref
  const booking = slotQ.docs[0].data()?.booking || {}
  if (booking.status === 'occupied' && String(booking.reserved_by || '') === uid) {
    const batch = writeBatch(db)
    batch.set(
      slotRef,
      {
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
          updated_at: serverTimestamp()
        },
        esp_led_mode: 'idle',
        esp_capture_enabled: true
      },
      { merge: true }
    )
    await batch.commit()
  }
}

/**
 * Read latest `parking_logs` for the bay (`slot_id` and optional `device_id`) and run
 * `processLogVerificationClient` so plate vs booking is checked without waiting for other tabs.
 */
export async function fetchAndVerifyLatestLogForSlot(slotCodeRaw, deviceIdRaw) {
  const slotCode = normalizeSlotCode(slotCodeRaw)
  const dev = normalizeSlotCode(deviceIdRaw)
  if (!slotCode) return

  const resSnap = await getDocs(
    query(
      collection(db, COLLECTIONS.parkingReservations),
      where('slot_id', '==', slotCode),
      where('status', '==', 'reserved'),
      limit(10)
    )
  )
  const activeRes =
    resSnap.docs
      .map((d) => ({
        d,
        t: Math.max(
          Number(d.data()?.booked_at_ms || 0),
          toMillisSafe(d.data()?.created_at),
          toMillisSafe(d.data()?.processed_at)
        )
      }))
      .sort((a, b) => b.t - a.t)[0]?.d || null
  if (!activeRes) return
  const activeResData = activeRes.data() || {}
  const activeResMs = Math.max(
    Number(activeResData.booked_at_ms || 0),
    toMillisSafe(activeResData.created_at),
    toMillisSafe(activeResData.processed_at)
  )
  // New booking must wait for a fresh post-booking detection log.
  const minDetectMs = activeResMs > 0 ? activeResMs + 2000 : 0

  const run = async (field, val) => {
    if (!val) return
    const q = query(
      collection(db, COLLECTIONS.parkingLogs),
      where(field, '==', val),
      orderBy('processed_at', 'desc'),
      limit(1)
    )
    const snap = await getDocs(q)
    const d = snap.docs[0]
    if (!d) return
    const data = d.data() || {}
    if (!plateFromParkingLog(data)) return
    if (!logStatusIsDetected(data)) return
    const detectedMs = logDetectionMs(data)
    if (!detectedMs || (minDetectMs > 0 && detectedMs < minDetectMs)) return
    await processLogVerificationClient(d.id, { ...data, status: 'detected' })
  }
  await run('slot_id', slotCode)
  if (dev && dev !== slotCode) await run('device_id', dev)

  const bySlotDoc = await getDoc(doc(db, COLLECTIONS.parkingLogs, slotCode))
  if (bySlotDoc.exists()) {
    const row = bySlotDoc.data() || {}
    if (plateFromParkingLog(row) && logStatusIsDetected(row)) {
      const detectedMs = logDetectionMs(row)
      if (!detectedMs || (minDetectMs > 0 && detectedMs < minDetectMs)) return
      await processLogVerificationClient(bySlotDoc.id, {
        ...row,
        slot_id: row.slot_id || slotCode,
        device_id: row.device_id || dev || slotCode,
        status: 'detected'
      })
    }
  }
}

let parkingLogUnsub = null
/** Second stream: equality on `status` so docs without `processed_at` still enter the client (ordered query omits them). */
let parkingLogDetectedUnsub = null
let slotsListUnsub = null
const slotDocUnsubs = /** @type {Array<() => void>} */ ([])
/** @type {null | (() => void)} */
let parkingRealtimeTeardown = null
const lastVacancyCloseBySlot = /** @type {Map<string, number>} */ (new Map())
const lastVacancyCloseByReservation = /** @type {Map<string, number>} */ (new Map())

const VERIFY_ADDED_MAX_AGE_MS = 1 * 60 * 60 * 1000  // 1 hour — stale logs are irrelevant

/**
 * Whether this snapshot change should run verification.
 * - `orderBy(processed_at)` excludes docs with no `processed_at`, so many device writes only appear
 *   on the companion `where(status==detected)` sweep — this gate must be permissive for `added`
 *   (pending server timestamps, alternate time fields) and for `modified` (OCR merging plate).
 */
function shouldProcessLogVerificationChange(logId, changeType, data) {
  const plate = plateFromParkingLog(data)
  if (!plate) return false
  if (!logStatusIsDetected(data)) return false
  let accept = false
  if (changeType === 'modified') {
    accept = true
  } else if (changeType === 'added') {
    const seen = logSeenMs(data)
    const now = Date.now()
    if (seen > 0) {
      const age = now - seen
      const skew = seen - now
      accept = age >= 0 && age < VERIFY_ADDED_MAX_AGE_MS && skew < 10 * 60 * 1000
    } else {
      accept = !!(data?.image_path || data?.image_url || data?.seq_index != null)
    }
  } else {
    return false
  }
  if (!accept) return false
  if (shouldSkipVerificationDebounce(logId, plate)) return false
  return true
}

const DETECTED_STATUS_IN = ['detected', 'Detected', 'DETECTED']

/** Catches logs missing `processed_at` (excluded from the ordered listener) or missed snapshot edges. */
async function sweepDetectedLogsForVerification() {
  try {
    const snap = await getDocs(
      query(collection(db, COLLECTIONS.parkingLogs), where('status', 'in', DETECTED_STATUS_IN), limit(20))
    )
    for (const d of snap.docs) {
      const data = d.data() || {}
      if (!plateFromParkingLog(data)) continue
      if (!logStatusIsDetected(data)) continue
      if (shouldSkipVerificationDebounce(d.id, plateFromParkingLog(data))) continue
      await processLogVerificationClient(d.id, data)
      await maybeCloseParkingSessionClient(d.id, data)
    }
  } catch (e) {
    console.warn('sweepDetectedLogsForVerification', e)
  }
}

async function closeParkedSessionsFromSlotVacancy(slotDocId, slotCodeRaw) {
  const code = normalizeSlotCode(slotCodeRaw || slotDocId)
  if (!code) return

  // REMOVED 10-SECOND DEBOUNCE
  // The debounce was causing a fatal race condition with the ESP32's ghost-killing loop.

  const snap = await getDocs(
    query(collection(db, COLLECTIONS.parkingSessions), where('status', '==', 'parked'), limit(100))
  )
  const parked = snap.docs.filter((d) => {
    const x = d.data() || {}
    return normalizeSlotCode(x.slot_id) === code
  })

  const batch = writeBatch(db)
  const reservationIds = new Set()
  /** @type {Array<{uid: string, fee: number, mins: number, slotCode: string}>} */
  const walletDeductions = []

  parked.forEach((d) => {
    const x = d.data() || {}
    if (x.reservation_id) reservationIds.add(String(x.reservation_id))
    const entry = x.entry_time?.toDate?.()
    const mins = entry ? Math.max(1, Math.round((Date.now() - entry.getTime()) / 60000)) : 1
    const fee = Math.round((mins / 60) * 30)
    batch.update(d.ref, {
      status: 'exited',
      exit_time: serverTimestamp(),
      duration_mins: mins,
      fee
    })
    // Collect wallet deduction info for each user
    const uid = String(x.user_uid || '')
    if (uid && fee > 0) {
      walletDeductions.push({ uid, fee, mins, slotCode: code })
    }
  })

  // ── Wallet auto-deduction: deduct parking fee + log transaction ──
  for (const { uid, fee, mins, slotCode } of walletDeductions) {
    const userRef = doc(db, 'users', uid)
    batch.update(userRef, {
      wallet_balance: increment(-fee)
    })
    const txRef = doc(collection(db, 'wallet_transactions'))
    batch.set(txRef, {
      user_id: uid,
      amount: fee,
      type: 'debit',
      timestamp: serverTimestamp(),
      description: `Parking fee for ${mins} min at bay ${slotCode} (₹30/hr)`
    })
  }
  
  if (slotDocId) {
    batch.update(doc(db, COLLECTIONS.parkingSlots, slotDocId), {
      'booking.status': 'available',
      'booking.reserved_by': '',
      'booking.reservation_id': '',
      'hardware.bay_occupied': false,
      'hardware.vehicle_present': false,
      'hardware.verification_state': 'idle',
      'hardware.led_mode': 'idle',
      esp_capture_enabled: true,
      lcd_message: ''
    })
  }

  reservationIds.forEach((rid) => {
    batch.set(
      doc(db, COLLECTIONS.parkingReservations, rid),
      { status: 'completed', completed_at: serverTimestamp() },
      { merge: true }
    )
  })
  const arrivedSnap = await getDocs(
    query(
      collection(db, COLLECTIONS.parkingReservations),
      where('slot_id', '==', code),
      where('status', '==', 'arrived'),
      limit(20)
    )
  )
  arrivedSnap.docs.forEach((d) => {
    batch.set(
      d.ref,
      { status: 'completed', completed_at: serverTimestamp() },
      { merge: true }
    )
  })
  if (parked.length || reservationIds.size || !arrivedSnap.empty || slotDocId) {
    await batch.commit()
  }
}

export async function closeArrivedReservationFromVacancy(reservationLike, slotLike) {
  const reservation = reservationLike || {}
  const slot = slotLike || {}
  const rid = String(reservation.id || '')
  const slotCode = normalizeSlotCode(reservation.slot_id || slot.code || slot.id)
  if (!rid || !slotCode) return
  if (String(reservation.status || '').toLowerCase() !== 'arrived') return

  const booking = slot.booking || {}
  const hardware = slot.hardware || {}
  const espMode = String(slot.esp_led_mode || '').toLowerCase()
  const bookingStatus = String(booking.status || '').toLowerCase()
  const tofState = String(hardware.tof_bay_state || '').toLowerCase()
  const vehiclePresent =
    (hardware.vehicle_present === true || hardware.bay_occupied === true) && tofState !== 'empty'

  // Same source of truth as firmware red-after-departure path.
  const slotIsVacant =
    (espMode === 'idle' || bookingStatus === 'available' || tofState === 'empty') &&
    espMode !== 'verified' &&
    bookingStatus !== 'occupied' &&
    (!vehiclePresent || espMode === 'idle' || tofState === 'empty')

  if (!slotIsVacant) return
  const now = Date.now()
  const last = lastVacancyCloseByReservation.get(rid) || 0
  if (now - last < 10000) return
  lastVacancyCloseByReservation.set(rid, now)

  const snap = await getDocs(
    query(collection(db, COLLECTIONS.parkingSessions), where('status', '==', 'parked'), limit(100))
  )
  const docs = new Map()
  snap.docs.forEach((d) => {
    const x = d.data() || {}
    if (x.reservation_id === rid || normalizeSlotCode(x.slot_id) === slotCode) {
      docs.set(d.id, d)
    }
  })

  const batch = writeBatch(db)
  let closed = 0
  docs.forEach((d) => {
    const x = d.data() || {}
    if (String(x.status || '') !== 'parked') return
    const entry = x.entry_time?.toDate?.()
    const mins = entry ? Math.max(1, Math.round((Date.now() - entry.getTime()) / 60000)) : 1
    const fee = Math.round((mins / 60) * 30)
    batch.update(d.ref, {
      status: 'exited',
      exit_time: serverTimestamp(),
      duration_mins: mins,
      fee
    })
    // ── Wallet auto-deduction on exit ──
    const uid = String(x.user_uid || '')
    if (uid && fee > 0) {
      const userRef = doc(db, 'users', uid)
      batch.update(userRef, { wallet_balance: increment(-fee) })
      const txRef = doc(collection(db, 'wallet_transactions'))
      batch.set(txRef, {
        user_id: uid,
        amount: fee,
        type: 'debit',
        timestamp: serverTimestamp(),
        description: `Parking fee for ${mins} min at bay ${slotCode} (₹30/hr)`
      })
    }
    closed++
  })
  batch.set(doc(db, COLLECTIONS.parkingReservations, rid), {
    status: 'completed',
    completed_at: serverTimestamp()
  }, { merge: true })
  await batch.commit()
}

function clearSlotDocListeners() {
  while (slotDocUnsubs.length) {
    const u = slotDocUnsubs.pop()
    try {
      u?.()
    } catch {
      /* ignore */
    }
  }
}

function stopParkingRealtimeInternal() {
  parkingLogUnsub?.()
  parkingLogUnsub = null
  parkingLogDetectedUnsub?.()
  parkingLogDetectedUnsub = null
  slotsListUnsub?.()
  slotsListUnsub = null
  clearSlotDocListeners()
}

/**
 * Real-time: `parking_logs` stream + per-slot doc `parking_logs/{SLOT}` for console-style layout.
 * Idempotent: remount tears down the previous listeners (React Strict Mode safe).
 */
export function setupClientParkingRealtime() {
  parkingRealtimeTeardown?.()
  parkingRealtimeTeardown = null
  stopParkingRealtimeInternal()

  const q = query(
    collection(db, COLLECTIONS.parkingLogs),
    orderBy('processed_at', 'desc'),
    limit(120)
  )

  const runVerifyFromPayload = (logId, payload) => {
    void (async () => {
      try {
        await processLogVerificationClient(logId, payload)
        await maybeCloseParkingSessionClient(logId, payload)
      } catch (e) {
        console.warn('clientParkingSync', logId, e)
      }
    })()
  }

  parkingLogUnsub = onSnapshot(
    q,
    (snap) => {
      snap.docChanges().forEach((ch) => {
        if (ch.type === 'removed') return
        const d = ch.doc
        const payload = d.data() || {}
        if (!shouldProcessLogVerificationChange(d.id, ch.type, payload)) return
        runVerifyFromPayload(d.id, payload)
      })
    },
    (e) => console.error('parking_logs listener', e)
  )

  const qDetected = query(collection(db, COLLECTIONS.parkingLogs), where('status', 'in', DETECTED_STATUS_IN), limit(60))
  parkingLogDetectedUnsub = onSnapshot(
    qDetected,
    (snap) => {
      snap.docChanges().forEach((ch) => {
        if (ch.type === 'removed') return
        const d = ch.doc
        const payload = d.data() || {}
        if (!shouldProcessLogVerificationChange(d.id, ch.type, payload)) return
        runVerifyFromPayload(d.id, payload)
      })
    },
    (e) => console.error('parking_logs status listener', e)
  )

  /** Console / manual pattern: one doc per bay `parking_logs/{SLOT_CODE}` (same id as `parking_slots.code`). */
  slotsListUnsub = onSnapshot(collection(db, COLLECTIONS.parkingSlots), (slotSnap) => {
    clearSlotDocListeners()
    slotSnap.docs.forEach((sd) => {
      const code = normalizeSlotCode(sd.data()?.code || sd.id)
      if (!code) return
      const slot = sd.data() || {}
      const booking = slot.booking || {}
      const hardware = slot.hardware || {}
      const bookingStatus = String(booking.status || '').toLowerCase()
      const esp = String(slot.esp_led_mode || '').toLowerCase()
      const tof = String(hardware.tof_bay_state || '').toLowerCase()
      
      const needsCleanup = bookingStatus === 'occupied' || bookingStatus === 'reserved' || 
                           hardware.vehicle_present === true || hardware.bay_occupied === true || 
                           hardware.verification_state === 'verified'
      
      // RELY ONLY ON TOP-LEVEL ESP FLAG. 
      // Hardware sets esp_led_mode='idle' when the car departs.
      const hardwareSignaledVacant = esp === 'idle'
      const uiSignaledVacant = bookingStatus === 'available' && esp !== 'verified'
      
      // ESP32 now sends a single top-level payload to avoid nested JSON crash.
      // If hardware signals vacant, frontend takes over the complex database cleanup.
      if ((hardwareSignaledVacant || uiSignaledVacant) && needsCleanup) {
        void closeParkedSessionsFromSlotVacancy(sd.id, code).catch((e) =>
          console.warn('closeParkedSessionsFromSlotVacancy', code, e)
        )
      }
      const slotDevice = normalizeSlotCode(sd.data()?.device_id || '')
      const logRef = doc(db, COLLECTIONS.parkingLogs, code)
      const u = onSnapshot(logRef, (ls) => {
        if (!ls.exists()) return
        const raw = ls.data() || {}
        const payload = {
          ...raw,
          slot_id: raw.slot_id || code,
          device_id: raw.device_id || slotDevice || code
        }
        if (!plateFromParkingLog(payload) || !logStatusIsDetected(payload)) return
        if (shouldSkipVerificationDebounce(ls.id, plateFromParkingLog(payload))) return
        runVerifyFromPayload(ls.id, { ...payload, status: 'detected' })
      })
      slotDocUnsubs.push(u)
    })
  })

  const expireTimer = window.setInterval(() => {
    void expireStaleReservationsClient().catch((e) => console.warn('expireStale', e))
  }, 15_000)
  const sweepTimer = window.setInterval(() => {
    void sweepDetectedLogsForVerification()
  }, 5_000)
  void expireStaleReservationsClient().catch(() => {})
  void sweepDetectedLogsForVerification()

  parkingRealtimeTeardown = () => {
    window.clearInterval(expireTimer)
    window.clearInterval(sweepTimer)
    stopParkingRealtimeInternal()
    parkingRealtimeTeardown = null
  }

  return parkingRealtimeTeardown
}
