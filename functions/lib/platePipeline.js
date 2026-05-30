const admin = require('firebase-admin')
const { logger } = require('firebase-functions/logger')
const { readPlateFromImageBuffer } = require('./plateOcr')

const DEFAULT_STORAGE_BUCKET = 'smart-park-v2.firebasestorage.app'
const LEGACY_APPSPOT_BUCKET = 'smart-park-v2.appspot.com'

function storageBucketForApp() {
  const b = admin.app().options.storageBucket
  return b || DEFAULT_STORAGE_BUCKET
}

function normalizeStorageObjectPath(imagePath) {
  return String(imagePath || '')
    .trim()
    .replace(/^\/+/, '')
}

/**
 * @param {import('firebase-admin/firestore').Firestore} db
 * @param {string} logId
 * @param {Record<string, unknown>} d — parking_logs document fields
 * @param {{ source?: string }} [meta]
 */
const TERMINAL_INFERENCE = new Set(['ok', 'error', 'no_match', 'skipped_no_image_path', 'handler_crash'])

async function inferAndUpdateParkingLog(db, logId, d, meta = {}) {
  const source = meta.source || 'unknown'
  const ref = db.collection('parking_logs').doc(logId)

  if (TERMINAL_INFERENCE.has(String(d.plate_inference_status || '').trim())) {
    logger.info('platePipeline.skip_already_terminal', { logId, source, status: d.plate_inference_status })
    return
  }

  if (String(d.status || '') !== 'detected') {
    logger.info('platePipeline.skip_wrong_status', { logId, source, status: d.status })
    return
  }
  if (String(d.plate_number || d.car_no || '').trim()) {
    logger.info('platePipeline.skip_has_plate', { logId, source })
    return
  }

  const imagePath = normalizeStorageObjectPath(d.image_path)
  if (!imagePath) {
    await ref.set(
      {
        plate_inference_status: 'skipped_no_image_path',
        plate_inferred_at: admin.firestore.FieldValue.serverTimestamp(),
        plate_inference_source: source
      },
      { merge: true }
    )
    return
  }

  const primaryBucket = storageBucketForApp()
  const bucketsToTry = [primaryBucket]
  if (!bucketsToTry.includes(LEGACY_APPSPOT_BUCKET)) bucketsToTry.push(LEGACY_APPSPOT_BUCKET)

  let plate = null
  let errMsg = null
  let rawSnippet = ''
  let usedBucket = ''

  try {
    let buf = null
    let lastErr = null
    for (const bucketName of bucketsToTry) {
      try {
        const bucket = admin.storage().bucket(bucketName)
        const [b] = await bucket.file(imagePath).download()
        buf = b
        usedBucket = bucketName
        break
      } catch (e) {
        lastErr = e
      }
    }
    if (!buf) {
      throw lastErr || new Error('download_failed_all_buckets')
    }

    const out = await readPlateFromImageBuffer(buf)
    plate = out.plate
    rawSnippet = out.rawSnippet
    logger.info('platePipeline.vision_done', {
      logId,
      source,
      usedBucket,
      hasPlate: !!plate,
      imagePath
    })
  } catch (e) {
    errMsg = e?.message || String(e)
    logger.error('platePipeline.ocr_failed', { logId, source, imagePath, err: errMsg })
  }

  const patch = {
    plate_inference_status: plate ? 'ok' : errMsg ? 'error' : 'no_match',
    plate_inferred_at: admin.firestore.FieldValue.serverTimestamp(),
    plate_inference_source: source
  }
  if (usedBucket) patch.plate_inference_bucket = usedBucket
  if (plate) {
    patch.plate_number = plate
    patch.car_no = plate
  }
  if (errMsg) patch.plate_inference_error = String(errMsg).slice(0, 500)
  if (rawSnippet && !plate) patch.plate_ocr_preview = String(rawSnippet).slice(0, 500)

  await ref.set(patch, { merge: true })
}

/**
 * Find parking_logs row for a Storage object (firmware writes image_path with or without leading slash).
 * @param {import('firebase-admin/firestore').Firestore} db
 * @param {string} objectName — e.g. parking_images/S001/000001_RVB.jpg
 */
async function findLogByStorageObject(db, objectName) {
  const name = normalizeStorageObjectPath(objectName)
  const variants = [name, `/${name}`]
  for (const p of variants) {
    const q = await db.collection('parking_logs').where('image_path', '==', p).limit(3).get()
    if (!q.empty) return q.docs[0]
  }
  return null
}

/**
 * Parse `parking_images/<slot>/<seq>_<LOC>.jpg` (firmware layout).
 * @returns {{ slotId: string, seq: number, locCode: string } | null}
 */
function parseParkingImageObjectPath(objectName) {
  const n = normalizeStorageObjectPath(objectName)
  // e.g. parking_images/S001/000123_RVB.jpg — also allows .jpeg / .png
  const m = n.match(/^parking_images\/([^/]+)\/(\d+)_(.+)\.(jpe?g|png|webp)$/i)
  if (!m) return null
  return {
    slotId: String(m[1]).toUpperCase(),
    seq: parseInt(m[2], 10),
    locCode: String(m[3]).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'UNK'
  }
}

/**
 * Storage-only upload (no device Firestore write): create parking_logs so OCR + dashboard work.
 */
async function createParkingLogFromStorageObject(db, objectName) {
  const n = normalizeStorageObjectPath(objectName)
  const parsed = parseParkingImageObjectPath(n)
  if (!parsed) {
    logger.warn('platePipeline.orphan_skip_unrecognized_path', { objectName: n })
    return null
  }
  const image_path = `/${n}`
  const ref = await db.collection('parking_logs').add({
    device_id: parsed.slotId,
    slot_id: parsed.slotId,
    loc_code: parsed.locCode,
    seq_index: parsed.seq,
    image_path,
    image_url: null,
    status: 'detected',
    distance_mm: null,
    processed_at: admin.firestore.FieldValue.serverTimestamp(),
    storage_console_import: true
  })
  logger.info('platePipeline.created_log_from_storage', { logId: ref.id, image_path })
  return ref
}

async function inferFromStorageObject(db, objectName, attempts = 10, delayMs = 700) {
  const name = normalizeStorageObjectPath(objectName)
  for (let i = 0; i < attempts; i++) {
    if (i > 0) {
      await new Promise((r) => setTimeout(r, delayMs))
    }
    const doc = await findLogByStorageObject(db, name)
    if (doc) {
      const d = doc.data() || {}
      if (String(d.plate_number || d.car_no || '').trim()) return
      await inferAndUpdateParkingLog(db, doc.id, d, { source: 'storage_finalize' })
      return
    }
  }

  const createdRef = await createParkingLogFromStorageObject(db, name)
  if (createdRef) {
    const snap = await createdRef.get()
    await inferAndUpdateParkingLog(db, createdRef.id, snap.data() || {}, { source: 'storage_orphan_ocr' })
    return
  }

  logger.warn('platePipeline.storage_no_matching_log', { objectName: name, attempts })
}

module.exports = {
  DEFAULT_STORAGE_BUCKET,
  LEGACY_APPSPOT_BUCKET,
  inferAndUpdateParkingLog,
  inferFromStorageObject,
  normalizeStorageObjectPath,
  storageBucketForApp
}
