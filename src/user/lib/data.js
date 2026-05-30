import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from 'firebase/firestore'
import { db, COLLECTIONS } from '../../firebase'
import { bookSlotWithTransaction } from '../../lib/clientParkingSync'

/** Sort key for “newest first” without relying on `orderBy` in Firestore (avoids dropping rows with no `created_at`). */
function reservationRecencyMs(r) {
  const x = r || {}
  return (
    x.created_at?.toMillis?.() ||
    x.reserved_until?.toMillis?.() ||
    x.processed_at?.toMillis?.() ||
    x.arrived_at?.toMillis?.() ||
    0
  )
}

export function sortReservationsNewestFirst(rows) {
  return [...(rows || [])].sort((a, b) => reservationRecencyMs(b) - reservationRecencyMs(a))
}

/** One-shot load (e.g. after refresh) — uses only `user_uid` + `limit` so every row is returned regardless of `created_at`. */
export async function fetchMyReservationsOnce(uid, max = 100) {
  const q = query(
    collection(db, COLLECTIONS.parkingReservations),
    where('user_uid', '==', uid),
    limit(max)
  )
  const snap = await getDocs(q)
  return sortReservationsNewestFirst(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
}

export function listenUserDoc(uid, cb, onErr) {
  return onSnapshot(doc(db, 'users', uid), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null), onErr)
}

export async function ensureUserDoc(uid, data) {
  const ref = doc(db, 'users', uid)
  const snap = await getDoc(ref)
  const mergeData = {
    uid,
    name: data?.name || '',
    email: data?.email || '',
    vehicles: data?.vehicles || [],
    created_at: serverTimestamp(),
    email_notifications: true
  }
  // Only set wallet_balance on first creation (never overwrite existing balance)
  if (!snap.exists() || snap.data()?.wallet_balance === undefined) {
    mergeData.wallet_balance = snap.exists() ? (snap.data()?.wallet_balance ?? 0) : 0
  }
  await setDoc(ref, mergeData, { merge: true })
}

function sessionRecencyMs(s) {
  const x = s || {}
  return x.entry_time?.toMillis?.() || x.exit_time?.toMillis?.() || 0
}

function sortSessionsNewestFirst(rows) {
  return [...(rows || [])].sort((a, b) => sessionRecencyMs(b) - sessionRecencyMs(a))
}

export async function fetchMySessionsOnce(uid, max = 80) {
  const q = query(collection(db, COLLECTIONS.parkingSessions), where('user_uid', '==', uid), limit(max))
  const snap = await getDocs(q)
  return sortSessionsNewestFirst(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
}

export function listenMySessions(uid, max = 80, cb, onErr) {
  const q = query(collection(db, COLLECTIONS.parkingSessions), where('user_uid', '==', uid), limit(max))
  return onSnapshot(
    q,
    (s) => cb(sortSessionsNewestFirst(s.docs.map((d) => ({ id: d.id, ...d.data() })))),
    (e) => {
      console.error('listenMySessions', e?.code || '', e?.message || e)
      onErr?.(e)
      void fetchMySessionsOnce(uid, max)
        .then(cb)
        .catch((e2) => console.error('fetchMySessionsOnce', e2))
    }
  )
}

/**
 * Live list of this user’s reservations.
 * Uses **no `orderBy` in Firestore** so documents without `created_at` (or index gaps) are not silently omitted;
 * we sort in the client instead. `limit` caps reads — raise if you have many rows per user.
 */
export function listenMyReservations(uid, cb, onErr) {
  const q = query(collection(db, COLLECTIONS.parkingReservations), where('user_uid', '==', uid), limit(100))
  return onSnapshot(
    q,
    (s) => cb(sortReservationsNewestFirst(s.docs.map((d) => ({ id: d.id, ...d.data() })))),
    (e) => {
      console.error('listenMyReservations', e?.code || '', e?.message || e)
      onErr?.(e)
      void fetchMyReservationsOnce(uid, 100)
        .then(cb)
        .catch((e2) => console.error('fetchMyReservationsOnce', e2))
    }
  )
}

export function listenMyNotifications(uid, cb, onErr) {
  const q = query(
    collection(db, 'notifications', uid, 'items'),
    orderBy('created_at', 'desc'),
    limit(200)
  )
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))), onErr)
}

export async function markAllRead(uid) {
  const snap = await getDocs(collection(db, 'notifications', uid, 'items'))
  await Promise.all(
    snap.docs
      .filter((d) => !d.data()?.read)
      .map((d) => updateDoc(doc(db, 'notifications', uid, 'items', d.id), { read: true }))
  )
}

export async function dismissNotification(uid, id) {
  await deleteDoc(doc(db, 'notifications', uid, 'items', id))
}

export async function addVehicle(uid, plate) {
  await updateDoc(doc(db, 'users', uid), { vehicles: arrayUnion(plate.toUpperCase().trim()) })
}

export async function removeVehicle(uid, plate) {
  await updateDoc(doc(db, 'users', uid), { vehicles: arrayRemove(plate.toUpperCase().trim()) })
}

export async function updateUserName(uid, name) {
  await updateDoc(doc(db, 'users', uid), { name: name.trim() })
}

export async function updateEmailPrefs(uid, yes) {
  await updateDoc(doc(db, 'users', uid), { email_notifications: !!yes })
}

function normalizeVehiclePlate(plate) {
  return String(plate || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
}

/**
 * Atomically reserves the bay (client transaction). Status is `reserved` immediately for live UI.
 * @returns {Promise<string>} reservation document id
 */
export async function createReservation(uid, email, slotId, vehiclePlate, lcdMessage) {
  return bookSlotWithTransaction(uid, email, slotId, vehiclePlate, lcdMessage || '')
}

export async function cancelReservation(id) {
  const ref = doc(db, COLLECTIONS.parkingReservations, id)
  const snap = await getDoc(ref)
  if (!snap.exists()) return
  const x = snap.data() || {}
  const st = String(x.status || '')
  const batch = writeBatch(db)
  batch.set(
    ref,
    {
      status: 'cancelled',
      cancelled_at: serverTimestamp()
    },
    { merge: true }
  )
  if (x.slot_doc_id && ['booked', 'reserved', 'arrived'].includes(st)) {
    batch.set(
      doc(db, COLLECTIONS.parkingSlots, x.slot_doc_id),
      {
        booking: {
          status: 'available',
          reserved_by: null,
          reservation_id: null,
          reserved_until: null
        },
        hardware: {
          led_mode: 'idle',
          capture_enabled: true,
          verification_state: 'idle'
        },
        esp_led_mode: 'idle',
        esp_capture_enabled: true,
        lcd_message: ''
      },
      { merge: true }
    )
  }
  await batch.commit()
}

export function listenLatestLogForPlate(plate, cb, onErr) {
  const q = query(
    collection(db, COLLECTIONS.parkingLogs),
    where('plate_number', '==', plate),
    orderBy('processed_at', 'desc'),
    limit(1)
  )
  return onSnapshot(q, (s) => cb(s.docs[0] ? { id: s.docs[0].id, ...s.docs[0].data() } : null), onErr)
}

export function listenLatestLogsForPlates(plates, cb, onErr) {
  if (!plates?.length) {
    cb([])
    return () => {}
  }
  const unsubs = plates.map((p) => listenLatestLogForPlate(p, (x) => cb((prev) => ({ ...prev, [p]: x })), onErr))
  return () => unsubs.forEach((u) => u?.())
}

export function listenSlots(cb, onErr) {
  return onSnapshot(collection(db, COLLECTIONS.parkingSlots), (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))), onErr)
}
