import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { argon2idAsync } from '@noble/hashes/argon2.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import {
  base64ToBytes,
  bytesToBase64,
  bytesToBase64Url,
  utf8ToBytes,
} from './encoding';
import { randomBytes } from './random';

export interface KdfParams {
  alg: 'argon2id';
  m: number; // KiB
  t: number;
  p: number;
}

export const DEFAULT_CLIENT_KDF_PARAMS: KdfParams = {
  alg: 'argon2id',
  m: 16384, // 16 MiB mobile-friendly memory-hard profile
  t: 3,
  p: 1,
};

export interface WrappedKeyEnvelope {
  keyType: 'passphrase' | 'recovery';
  wrappedDekB64: string;
  nonceB64: string;
  saltB64: string;
  kdfParams: KdfParams | { alg: 'hkdf-sha256' };
  version: number;
}

/**
 * Derives a domain-separated authentication verifier from the user's login password
 * BEFORE sending over TLS. The server never sees the raw login password, and this
 * key is strictly domain-separated from the E2EE KEK.
 */
export function deriveAuthSecret(
  loginPassword: string,
  email: string
): string {
  const normalizedEmail = email.trim().toLowerCase();
  if (loginPassword.length < 12) {
    throw new Error('Login password must be at least 12 characters');
  }
  const salt = utf8ToBytes(`flowly-auth-v1:${normalizedEmail}`);
  const info = utf8ToBytes('flowly-client-auth-verifier-v1');
  const derived = hkdf(sha256, utf8ToBytes(loginPassword), salt, info, 32);
  return bytesToBase64Url(derived);
}

export function generateDek(): Uint8Array {
  return randomBytes(32);
}

export async function deriveKekFromPassphrase(
  passphrase: string,
  salt: Uint8Array,
  kdfParams: KdfParams = DEFAULT_CLIENT_KDF_PARAMS
): Promise<Uint8Array> {
  if (passphrase.length < 12) {
    throw new Error('Encryption passphrase must be at least 12 characters');
  }
  if (salt.length < 16) {
    throw new Error('Salt must be at least 16 bytes');
  }
  const rawArgon = await argon2idAsync(utf8ToBytes(passphrase), salt, {
    m: kdfParams.m,
    t: kdfParams.t,
    p: kdfParams.p,
    dkLen: 32,
  });
  return hkdf(
    sha256,
    rawArgon,
    salt,
    utf8ToBytes('flowly-e2ee-kek-v1'),
    32
  );
}

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function generateRecoveryKey(): {
  formatted: string;
  bytes: Uint8Array;
} {
  const bytes = randomBytes(32);
  // Encode 32 bytes cleanly in readable 4-char hex groups prefixed by FLWY
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(
    ''
  ).toUpperCase();
  const groups = hex.match(/.{1,8}/g) ?? [hex];
  return {
    formatted: `FLWY-${groups.join('-')}`,
    bytes,
  };
}

export function parseRecoveryKey(formatted: string): Uint8Array {
  const cleaned = formatted.trim().toUpperCase().replace(/^FLWY-/, '').replace(/-/g, '');
  if (!/^[0-9A-F]{64}$/.test(cleaned)) {
    throw new Error('Invalid recovery key format');
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    out[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function deriveRecoveryKek(
  recoveryKeyBytes: Uint8Array,
  salt: Uint8Array
): Uint8Array {
  if (recoveryKeyBytes.length !== 32) {
    throw new Error('Recovery key must be 32 bytes');
  }
  return hkdf(
    sha256,
    recoveryKeyBytes,
    salt,
    utf8ToBytes('flowly-recovery-kek-v1'),
    32
  );
}

function buildKeyWrapAad(
  userId: string,
  keyType: 'passphrase' | 'recovery',
  version: number
): Uint8Array {
  return utf8ToBytes(`flowly:keywrap:v${version}|user:${userId}|type:${keyType}`);
}

export async function wrapDekWithPassphrase(
  dek: Uint8Array,
  passphrase: string,
  userId: string,
  kdfParams: KdfParams = DEFAULT_CLIENT_KDF_PARAMS
): Promise<WrappedKeyEnvelope> {
  if (dek.length !== 32) throw new Error('DEK must be 32 bytes');
  const salt = randomBytes(16);
  const nonce = randomBytes(24);
  const kek = await deriveKekFromPassphrase(passphrase, salt, kdfParams);
  const aad = buildKeyWrapAad(userId, 'passphrase', 1);
  const wrapped = xchacha20poly1305(kek, nonce, aad).encrypt(dek);
  kek.fill(0);

  return {
    keyType: 'passphrase',
    wrappedDekB64: bytesToBase64(wrapped),
    nonceB64: bytesToBase64(nonce),
    saltB64: bytesToBase64(salt),
    kdfParams,
    version: 1,
  };
}

export async function unwrapDekWithPassphrase(
  envelope: WrappedKeyEnvelope,
  passphrase: string,
  userId: string
): Promise<Uint8Array> {
  if (envelope.keyType !== 'passphrase' || envelope.kdfParams.alg !== 'argon2id') {
    throw new Error('Invalid passphrase key envelope');
  }
  const salt = base64ToBytes(envelope.saltB64);
  const nonce = base64ToBytes(envelope.nonceB64);
  const wrapped = base64ToBytes(envelope.wrappedDekB64);
  const kek = await deriveKekFromPassphrase(
    passphrase,
    salt,
    envelope.kdfParams
  );
  try {
    const aad = buildKeyWrapAad(userId, 'passphrase', envelope.version);
    const dek = xchacha20poly1305(kek, nonce, aad).decrypt(wrapped);
    if (dek.length !== 32) throw new Error('Corrupted DEK length');
    return dek;
  } finally {
    kek.fill(0);
  }
}

export function wrapDekWithRecoveryKey(
  dek: Uint8Array,
  recoveryKeyFormatted: string,
  userId: string
): WrappedKeyEnvelope {
  if (dek.length !== 32) throw new Error('DEK must be 32 bytes');
  const rkBytes = parseRecoveryKey(recoveryKeyFormatted);
  const salt = randomBytes(16);
  const nonce = randomBytes(24);
  const rkKek = deriveRecoveryKek(rkBytes, salt);
  const aad = buildKeyWrapAad(userId, 'recovery', 1);
  const wrapped = xchacha20poly1305(rkKek, nonce, aad).encrypt(dek);
  rkBytes.fill(0);
  rkKek.fill(0);

  return {
    keyType: 'recovery',
    wrappedDekB64: bytesToBase64(wrapped),
    nonceB64: bytesToBase64(nonce),
    saltB64: bytesToBase64(salt),
    kdfParams: { alg: 'hkdf-sha256' },
    version: 1,
  };
}

export function unwrapDekWithRecoveryKey(
  envelope: WrappedKeyEnvelope,
  recoveryKeyFormatted: string,
  userId: string
): Uint8Array {
  if (envelope.keyType !== 'recovery') {
    throw new Error('Invalid recovery key envelope');
  }
  const rkBytes = parseRecoveryKey(recoveryKeyFormatted);
  const salt = base64ToBytes(envelope.saltB64);
  const nonce = base64ToBytes(envelope.nonceB64);
  const wrapped = base64ToBytes(envelope.wrappedDekB64);
  const rkKek = deriveRecoveryKek(rkBytes, salt);
  try {
    const aad = buildKeyWrapAad(userId, 'recovery', envelope.version);
    const dek = xchacha20poly1305(rkKek, nonce, aad).decrypt(wrapped);
    if (dek.length !== 32) throw new Error('Corrupted DEK length');
    return dek;
  } finally {
    rkBytes.fill(0);
    rkKek.fill(0);
  }
}

export { CROCKFORD };
