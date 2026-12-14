let expoCryptoMod: {
  getRandomValues?: <T extends ArrayBufferView>(typedArray: T) => T;
  getRandomBytes?: (n: number) => Uint8Array;
} | null = null;

try {
  // Loaded dynamically so pure Node/Jest unit tests can fall back to WebCrypto
  // while Hermes (Expo Go and EAS release builds) always uses native expo-crypto.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const loaded = require('expo-crypto') as {
    getRandomValues?: <T extends ArrayBufferView>(typedArray: T) => T;
    getRandomBytes?: (n: number) => Uint8Array;
  };
  if (
    typeof loaded?.getRandomValues === 'function' ||
    typeof loaded?.getRandomBytes === 'function'
  ) {
    expoCryptoMod = loaded;
  }
} catch {
  expoCryptoMod = null;
}

export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length <= 0) {
    throw new RangeError('Byte length must be a positive integer');
  }
  if (expoCryptoMod?.getRandomValues) {
    const out = new Uint8Array(length);
    expoCryptoMod.getRandomValues(out);
    return out;
  }
  if (expoCryptoMod?.getRandomBytes) {
    return expoCryptoMod.getRandomBytes(length);
  }
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const out = new Uint8Array(length);
    globalThis.crypto.getRandomValues(out);
    return out;
  }
  throw new Error('No cryptographically secure random generator available');
}

export function getActiveRandomSource():
  | 'expo-crypto:getRandomValues'
  | 'expo-crypto:getRandomBytes'
  | 'globalThis.crypto.getRandomValues'
  | 'unavailable' {
  if (expoCryptoMod?.getRandomValues) return 'expo-crypto:getRandomValues';
  if (expoCryptoMod?.getRandomBytes) return 'expo-crypto:getRandomBytes';
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    return 'globalThis.crypto.getRandomValues';
  }
  return 'unavailable';
}
