/**
 * Encryption for integration secrets (API keys, client secrets, passwords).
 *
 * AES-256-GCM. The key comes from INTEGRATIONS_ENCRYPTION_KEY when set, otherwise it
 * is derived from JWT_SECRET (which every service already has). It is never random:
 * a per-process random key would make saved secrets unreadable after a restart.
 * Changing whichever secret the key comes from makes stored secrets unreadable;
 * re-enter them in Admin > Integrations afterwards.
 *
 * Stored format: "enc:v1:" + base64(iv[12] | authTag[16] | ciphertext)
 */
const crypto = require('crypto');

const PREFIX = 'enc:v1:';

function getKey() {
  const explicit = process.env.INTEGRATIONS_ENCRYPTION_KEY;
  const base = explicit || process.env.JWT_SECRET;
  if (!base) {
    throw new Error('Cannot encrypt integration secrets: set INTEGRATIONS_ENCRYPTION_KEY or JWT_SECRET');
  }
  return crypto.createHash('sha256').update(`easyshop-integrations-v1:${base}`).digest();
}

const isEncrypted = (value) => typeof value === 'string' && value.startsWith(PREFIX);

function encrypt(plaintext) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return PREFIX + Buffer.concat([iv, tag, ciphertext]).toString('base64');
}

function decrypt(stored) {
  if (!isEncrypted(stored)) return stored;
  const raw = Buffer.from(stored.slice(PREFIX.length), 'base64');
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const ciphertext = raw.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}

// What the admin screen may show about a stored secret: whether it is set, and its last 4 characters
function describeSecret(stored) {
  if (!stored) return { set: false };
  try {
    const plain = decrypt(stored);
    return { set: true, hint: plain.length > 8 ? plain.slice(-4) : '' };
  } catch {
    return { set: true, unreadable: true };
  }
}

module.exports = { encrypt, decrypt, isEncrypted, describeSecret };
