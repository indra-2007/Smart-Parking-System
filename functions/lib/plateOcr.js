const vision = require('@google-cloud/vision')

/** Lazy init so a Vision misconfig does not crash module load / other functions. */
let _client = null
function getVisionClient() {
  if (!_client) _client = new vision.ImageAnnotatorClient()
  return _client
}

/**
 * Pick best Indian-style plate token from Vision full-text output.
 * Normalizes spaces, then matches common patterns (e.g. KA05AB1234).
 */
function extractPlateFromFullText(fullText) {
  if (!fullText || typeof fullText !== 'string') return null
  const compact = fullText.toUpperCase().replace(/\s+/g, '')
  const re = /([A-Z]{2}\d{1,2}[A-Z]{1,3}\d{3,4})/g
  const hits = []
  let m
  while ((m = re.exec(compact)) !== null) {
    hits.push(m[1])
  }
  if (!hits.length) return null
  hits.sort((a, b) => b.length - a.length)
  return hits[0]
}

/**
 * @param {Buffer} buf — JPEG/PNG bytes
 * @returns {Promise<{ plate: string | null, rawSnippet: string }>}
 */
async function readPlateFromImageBuffer(buf) {
  if (!buf || !Buffer.isBuffer(buf) || buf.length === 0) {
    return { plate: null, rawSnippet: '' }
  }
  if (buf.length > 20 * 1024 * 1024) {
    throw new Error('image_too_large_max_20mb')
  }
  const [result] = await getVisionClient().textDetection({ image: { content: buf } })
  if (result?.error?.message) {
    throw new Error(String(result.error.message))
  }
  const full = result.textAnnotations?.[0]?.description || ''
  const plate = extractPlateFromFullText(full)
  return { plate, rawSnippet: full.slice(0, 400) }
}

module.exports = { extractPlateFromFullText, readPlateFromImageBuffer }
