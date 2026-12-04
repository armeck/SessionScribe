import crypto from 'node:crypto';

const CIPHER_ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const PREFIX = 'enc:v1:';

let cachedKey: Buffer | null = null;
let usingEphemeralKey = false;

export function hasConfiguredEncryptionKey(): boolean {
  const raw = (process.env.FIELD_ENCRYPTION_KEY || '').trim();
  return Boolean(raw && raw !== 'replace-with-a-32-byte-base64-key');
}

function getEncryptionKey(): Buffer {
  if (cachedKey) return cachedKey;

  const raw = (process.env.FIELD_ENCRYPTION_KEY || '').trim();
  if (raw && raw !== 'replace-with-a-32-byte-base64-key') {
    const base64Buf = Buffer.from(raw, 'base64');
    if (base64Buf.length === 32) {
      cachedKey = base64Buf;
      return cachedKey;
    }
    const hexBuf = Buffer.from(raw, 'hex');
    if (hexBuf.length === 32) {
      cachedKey = hexBuf;
      return cachedKey;
    }
    // Derive a deterministic 32-byte key from any other provided secret string
    cachedKey = crypto.createHash('sha256').update(raw, 'utf8').digest();
    return cachedKey;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('FIELD_ENCRYPTION_KEY is required in production.');
  }

  // Dev/preview fallback: ephemeral in-memory key (never written to disk)
  usingEphemeralKey = true;
  cachedKey = crypto.randomBytes(32);
  return cachedKey;
}

export function isUsingEphemeralKey(): boolean {
  getEncryptionKey();
  return usingEphemeralKey;
}

export function encryptField(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(CIPHER_ALGO, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(String(value), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptField(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  if (!value.startsWith(PREFIX)) {
    return value;
  }
  try {
    const parts = value.slice(PREFIX.length).split(':');
    if (parts.length !== 3) return '[Unable to decrypt]';
    const [ivStr, tagStr, dataStr] = parts;
    const key = getEncryptionKey();
    const iv = Buffer.from(ivStr, 'base64url');
    const authTag = Buffer.from(tagStr, 'base64url');
    const ciphertext = Buffer.from(dataStr, 'base64url');
    const decipher = crypto.createDecipheriv(CIPHER_ALGO, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '[Unable to decrypt]';
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, hexKey] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexKey, 'hex');
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Compare against dummy buffer to keep timing constant
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('base64url');
}

export function generateClientCode(): string {
  return `SS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}
