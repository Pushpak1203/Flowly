import {
  base64ToBytes,
  bytesToBase64,
  decryptRecord,
  deriveAuthSecret,
  deriveKekFromPassphrase,
  encryptRecord,
  generateDek,
  generateRecoveryKey,
  unwrapDekWithPassphrase,
  unwrapDekWithRecoveryKey,
  wrapDekWithPassphrase,
  wrapDekWithRecoveryKey,
} from '../src';

describe('client-crypto E2EE suite', () => {
  const userId = '6d69d18e-45c5-4e3c-9fb3-8e4c9f710001';
  const recordId = 'period-2026-03-01';
  const sampleData = {
    flow: 'Medium',
    symptoms: ['Cramps', 'Fatigue'],
    mood: 'Sensitive',
    notes: 'Warm tea helped today',
  };

  it('round-trips record encryption and decryption with XChaCha20-Poly1305', () => {
    const dek = generateDek();
    const encrypted = encryptRecord(dek, userId, recordId, sampleData, 1);
    const decrypted = decryptRecord<typeof sampleData>(dek, userId, encrypted);
    expect(decrypted).toEqual(sampleData);
  });

  it('fails decryption on a single flipped bit in ciphertext (tamper detection)', () => {
    const dek = generateDek();
    const encrypted = encryptRecord(dek, userId, recordId, sampleData, 1);
    const ct = base64ToBytes(encrypted.ciphertextB64);
    ct[0] ^= 0x01;
    const tampered = { ...encrypted, ciphertextB64: bytesToBase64(ct) };
    expect(() => decryptRecord(dek, userId, tampered)).toThrow();
  });

  it('fails decryption on a single flipped bit in nonce', () => {
    const dek = generateDek();
    const encrypted = encryptRecord(dek, userId, recordId, sampleData, 1);
    const nonce = base64ToBytes(encrypted.nonceB64);
    nonce[5] ^= 0x80;
    const tampered = { ...encrypted, nonceB64: bytesToBase64(nonce) };
    expect(() => decryptRecord(dek, userId, tampered)).toThrow();
  });

  it('fails decryption with the wrong DEK', () => {
    const dek1 = generateDek();
    const dek2 = generateDek();
    const encrypted = encryptRecord(dek1, userId, recordId, sampleData, 1);
    expect(() => decryptRecord(dek2, userId, encrypted)).toThrow();
  });

  it('generates unique 24-byte nonces across repeated encryptions', () => {
    const dek = generateDek();
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const enc = encryptRecord(dek, userId, recordId, sampleData, 1);
      expect(base64ToBytes(enc.nonceB64)).toHaveLength(24);
      seen.add(enc.nonceB64);
    }
    expect(seen.size).toBe(100);
  });

  it('fails decryption on AAD mismatch (cross-user, cross-record, or schema downgrade)', () => {
    const dek = generateDek();
    const encrypted = encryptRecord(dek, userId, recordId, sampleData, 2);

    // Cross-user swap
    expect(() =>
      decryptRecord(dek, '6d69d18e-45c5-4e3c-9fb3-8e4c9f719999', encrypted)
    ).toThrow();

    // Cross-record swap
    expect(() =>
      decryptRecord(dek, userId, { ...encrypted, recordId: 'other-record' })
    ).toThrow();

    // Schema version downgrade
    expect(() =>
      decryptRecord(dek, userId, { ...encrypted, schemaVersion: 1 })
    ).toThrow();
  });

  it('wraps & unwraps DEK with passphrase and recovery key, rejecting wrong secrets', async () => {
    const dek = generateDek();
    const passphrase = 'warm-botanical-passphrase-2026';
    const fastTestKdf = { alg: 'argon2id' as const, m: 512, t: 1, p: 1 };

    const passEnvelope = await wrapDekWithPassphrase(
      dek,
      passphrase,
      userId,
      fastTestKdf
    );
    const unwrappedFromPass = await unwrapDekWithPassphrase(
      passEnvelope,
      passphrase,
      userId
    );
    expect(unwrappedFromPass).toEqual(dek);

    await expect(
      unwrapDekWithPassphrase(passEnvelope, 'wrong-passphrase-1234', userId)
    ).rejects.toThrow();

    const recovery = generateRecoveryKey();
    const rkEnvelope = wrapDekWithRecoveryKey(dek, recovery.formatted, userId);
    const unwrappedFromRk = unwrapDekWithRecoveryKey(
      rkEnvelope,
      recovery.formatted,
      userId
    );
    expect(unwrappedFromRk).toEqual(dek);

    const wrongRecovery = generateRecoveryKey();
    expect(() =>
      unwrapDekWithRecoveryKey(rkEnvelope, wrongRecovery.formatted, userId)
    ).toThrow();
  });

  it('domain-separates auth secret from E2EE KEK even if inputs matched', async () => {
    const sharedSecret = 'same-secret-at-least-12-chars';
    const auth = deriveAuthSecret(sharedSecret, 'user@example.com');
    const kek = await deriveKekFromPassphrase(
      sharedSecret,
      new Uint8Array(16).fill(7),
      { alg: 'argon2id', m: 512, t: 1, p: 1 }
    );
    expect(auth).not.toBe(bytesToBase64(kek));
  });
});
