const { onObjectFinalized } = require('firebase-functions/v2/storage')
const { logger } = require('firebase-functions/logger')
const admin = require('firebase-admin')
const { DEFAULT_STORAGE_BUCKET, inferFromStorageObject } = require('./lib/platePipeline')

admin.initializeApp()
const db = admin.firestore()

/**
 * SmartPark OCR pipeline: Storage object finalized on the firmware bucket (Gen2, asia-south1).
 * Finds or creates `parking_logs`, runs Vision OCR, writes `plate_number` — unchanged contract for devices.
 *
 * Booking, verification, and reservation expiry run in the web app (`src/lib/clientParkingSync.js`), not here.
 */
exports.processPlateImage = onObjectFinalized(
  {
    bucket: DEFAULT_STORAGE_BUCKET,
    region: 'asia-south1',
    memory: '512MiB',
    timeoutSeconds: 120
  },
  async (event) => {
    const bucket = event.data?.bucket
    const name = event.data?.name
    const contentType = event.data?.contentType
    logger.info('processPlateImage.storage', { bucket, name, contentType })
    if (!name || !name.startsWith('parking_images/')) return
    try {
      await inferFromStorageObject(db, name)
    } catch (e) {
      logger.error('processPlateImage.failed', { bucket, name, err: String(e?.message || e) })
    }
  }
)
