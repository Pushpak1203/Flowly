let expoGetRandomBytes: ((byteCount: number) => Uint8Array) | null = null;

try {
  // Dynamically require expo-crypto so pure Node/Jest unit tests work cleanly
  // while Expo Go runtime always uses native expo-crypto CSPRNG.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const expoCrypto = require('expo-crypto') as {
    getRandomBytes?: (n: number) => Uint8Array;
  };
  if (typeof expoCrypto.getRandomBytes === 'function') {
    expoGetRandomBytes = expoCrypto.getRandomBytes;
  }
} catch {
  expoGetRandomBytes = null;
}

export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length <= 0) {
    throw new RangeError('Byte length must be a positive integer');
  }
  if (expoGetRandomBytes) {
    return expoGetRandomBytes(length);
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
