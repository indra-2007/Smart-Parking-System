import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import {
  getFirestore,
  connectFirestoreEmulator
} from 'firebase/firestore'
import { getDatabase, connectDatabaseEmulator } from 'firebase/database'
import { getStorage } from 'firebase/storage'

/**
 * SmartPark — production configuration (project: smart-park-v2).
 * If Realtime DB lives on a custom URL, update `databaseURL` in the console.
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyD95b8bfesbMcxr6RqqTKsKrnPfW66Fsqw',
  authDomain: 'smart-park-v2.firebaseapp.com',
  projectId: 'smart-park-v2',
  storageBucket: 'smart-park-v2.firebasestorage.app',
  messagingSenderId: '849264424476',
  appId: '1:849264424476:web:f44feadb1cd905d950d1d9',
  databaseURL: 'https://smart-park-v2-default-rtdb.firebaseio.com'
}

const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const db = getFirestore(app)
export const rtdb = getDatabase(app)
export const storage = getStorage(app)

/** Collections / paths (single source of truth) */
export const COLLECTIONS = {
  parkingLogs: 'parking_logs',
  watchlist: 'watchlist',
  /** Wireless sensor “box” = one physical slot, keyed by `device_id` in logs. */
  parkingSlots: 'parking_slots',
  /** User slot holds from the public app (locking + expiry in `src/lib/clientParkingSync.js`). */
  parkingReservations: 'parking_reservations',
  parkingSessions: 'parking_sessions',
  appSettings: 'app_settings'
}

/** `app_settings/permissions` — optional `masterEmails: string[]` to gate slot/location config. */
export const SETTINGS_DOCS = {
  permissions: 'permissions'
}
export const RTDB_CAMERAS_PATH = 'cameras'

if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true') {
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectDatabaseEmulator(rtdb, '127.0.0.1', 9000)
}
