// Product photos are stored in MongoDB GridFS, so they survive redeploys on hosts
// with temporary disks (Render, Railway, Heroku). Served at /media/:id.
const crypto = require('crypto');
const { mongoose } = require('../db');

const ALLOWED = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' };

function bucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'media' });
}

// Check the real file signature, not just the declared type.
function sniffImage(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.toString('ascii', 4, 12) === 'ftypavif') return 'image/avif';
  return null;
}

async function saveImage(buffer, originalName = 'image') {
  const type = sniffImage(buffer);
  if (!type) {
    const e = new Error('Only JPEG, PNG, WebP or AVIF images are allowed.');
    e.status = 400;
    throw e;
  }
  const filename = `${crypto.randomBytes(8).toString('hex')}.${ALLOWED[type]}`;
  return new Promise((resolve, reject) => {
    const up = bucket().openUploadStream(filename, { contentType: type, metadata: { originalName } });
    up.on('error', reject);
    up.on('finish', () => resolve({ id: up.id.toString(), url: `/media/${up.id}`, contentType: type }));
    up.end(buffer);
  });
}

async function streamImage(id, res) {
  let oid;
  try {
    oid = new mongoose.Types.ObjectId(id);
  } catch {
    return res.status(404).end();
  }
  const files = await bucket().find({ _id: oid }).limit(1).toArray();
  if (!files.length) return res.status(404).end();
  const f = files[0];
  res.set({
    'Content-Type': f.contentType || 'application/octet-stream',
    'Content-Length': f.length,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  bucket().openDownloadStream(oid).on('error', () => res.status(404).end()).pipe(res);
}

async function deleteImage(id) {
  try {
    await bucket().delete(new mongoose.Types.ObjectId(id));
  } catch {
    /* already gone */
  }
}

module.exports = { saveImage, streamImage, deleteImage, sniffImage };
