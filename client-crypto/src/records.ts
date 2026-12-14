import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import {
  base64ToBytes,
  bytesToBase64,
  bytesToUtf8,
  utf8ToBytes,
} from './encoding';
import { randomBytes } from './random';

export interface EncryptedRecordPayload {
  recordId: string;
  schemaVersion: number;
  ciphertextB64: string;
  nonceB64: string;
}

export function buildRecordAad(
  userId: string,
  recordId: string,
  schemaVersion: number
): Uint8Array {
  if (!userId || !recordId) {
    throw new Error('userId and recordId are required for AAD');
  }
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
    throw new Error('schemaVersion must be a positive integer');
  }
  return utf8ToBytes(
    `flowly:v1|user:${userId}|record:${recordId}|schema:${schemaVersion}`
  );
}

/**
 * Encrypts an arbitrary JSON-serializable record using XChaCha20-Poly1305
 * with a fresh 24-byte CSPRNG nonce and mandatory AAD binding userId,
 * recordId, and schemaVersion.
 */
export function encryptRecord<T>(
  dek: Uint8Array,
  userId: string,
  recordId: string,
  plaintextObj: T,
  schemaVersion: number = 1
): EncryptedRecordPayload {
  if (dek.length !== 32) {
    throw new Error('DEK must be 32 bytes');
  }
  const nonce = randomBytes(24);
  const aad = buildRecordAad(userId, recordId, schemaVersion);
  const plaintext = utf8ToBytes(JSON.stringify(plaintextObj));
  const ciphertext = xchacha20poly1305(dek, nonce, aad).encrypt(plaintext);

  return {
    recordId,
    schemaVersion,
    ciphertextB64: bytesToBase64(ciphertext),
    nonceB64: bytesToBase64(nonce),
  };
}

/**
 * Decrypts and authenticates an encrypted record, verifying the Poly1305 tag
 * against the supplied userId, recordId, and schemaVersion.
 */
export function decryptRecord<T>(
  dek: Uint8Array,
  userId: string,
  payload: EncryptedRecordPayload
): T {
  if (dek.length !== 32) {
    throw new Error('DEK must be 32 bytes');
  }
  const nonce = base64ToBytes(payload.nonceB64);
  if (nonce.length !== 24) {
    throw new Error('Invalid nonce length');
  }
  const ciphertext = base64ToBytes(payload.ciphertextB64);
  const aad = buildRecordAad(userId, payload.recordId, payload.schemaVersion);
  const plaintextBytes = xchacha20poly1305(dek, nonce, aad).decrypt(ciphertext);
  return JSON.parse(bytesToUtf8(plaintextBytes)) as T;
}
