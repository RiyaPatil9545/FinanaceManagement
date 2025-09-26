import crypto from 'crypto';

function getKey() {
  const raw = process.env.DATA_ENC_KEY || '';
  if (!raw) throw new Error('DATA_ENC_KEY is not set');
  // Try base64 first
  let key;
  try {
    key = Buffer.from(raw, 'base64');
    if (key.length === 32) return key;
  } catch {}
  // Fallback: use utf8 and hash to 32 bytes
  const utf = Buffer.from(raw, 'utf8');
  if (utf.length === 32) return utf;
  return crypto.createHash('sha256').update(utf).digest();
}

export function encryptText(plain) {
  if (plain === undefined || plain === null) return null;
  const key = getKey();
  const iv = crypto.randomBytes(12); // GCM IV 96-bit
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: data.toString('base64'),
  };
}

export function decryptText(enc) {
  if (!enc || !enc.iv || !enc.tag || !enc.data) return '';
  const key = getKey();
  const iv = Buffer.from(enc.iv, 'base64');
  const tag = Buffer.from(enc.tag, 'base64');
  const data = Buffer.from(enc.data, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(data), decipher.final()]);
  return plain.toString('utf8');
}
