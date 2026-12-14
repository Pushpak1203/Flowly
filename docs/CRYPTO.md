# Flowly End-to-End Encryption (E2EE) Cryptography Specification

**Library Location:** `/client-crypto`  
**Runtime Compatibility:** Pure JavaScript / Web-standard typed arrays — **100% compatible with Expo Go** (`@noble/ciphers`, `@noble/hashes`, `expo-crypto`), no native crypto dev-client modules required.

---

## 1. Audited Libraries Used (Zero Custom Cryptography)

| Purpose | Library | Primitive |
| :--- | :--- | :--- |
| Authenticated record & key encryption | `@noble/ciphers` | `XChaCha20-Poly1305` (256-bit key, 192-bit nonce, 128-bit Poly1305 tag) |
| Passphrase KDF (client) | `@noble/hashes` | `Argon2id` (`@noble/hashes/argon2`) |
| Key derivation & domain separation | `@noble/hashes` | `HKDF-SHA256` (`@noble/hashes/hkdf` + `@noble/hashes/sha2`) |
| Cryptographically secure random bytes | `expo-crypto` (with Node `crypto.getRandomValues` fallback in tests) | `getRandomBytes` (CSPRNG) |
| Server-side authentication password hash | `argon2` (Node native binding) | `Argon2id` (OWASP recommended parameters) |

---

## 2. Key Hierarchy & Domain Separation

```
  [Login Password]                               [E2EE Passphrase]            [256-bit Recovery Key]
         │                                               │                              │
         ▼ HKDF-SHA256                                   ▼ Argon2id                     │
  (salt = "flowly-auth-v1:" + email)              (random 16B kekSalt)                  │
         │                                               │                              │
         ▼                                               ▼                              ▼
  [authSecret] ──TLS──▶ Server Argon2id           [KEK (256-bit)]               [RK_KEK (256-bit)]
  (server never sees raw password)                       │                              │
                                                         ├── wraps ──▶ [DEK (256-bit)] ◀┴── wraps
                                                         │                  │
                                                         ▼                  ▼
                                                Server stores ONLY    [Record Plaintext]
                                                wrapped DEKs + salts        │
                                                                            ▼ XChaCha20-Poly1305
                                                                   (unique 24B random nonce + AAD)
                                                                            │
                                                                            ▼
                                                                  [Ciphertext uploaded to server]
```

### Why the Encryption Passphrase Is Separate from the Login Password
- **Domain Separation:** Even if a user chooses a login password, the client derives `authSecret = HKDF-SHA256(loginPassword, "flowly-auth-v1:" + normalizedEmail, "auth")` before transmitting over TLS.
- The **server never receives the raw login password**, and the E2EE Key Encryption Key (`KEK`) is derived from a **separate E2EE passphrase** using `Argon2id` with a random 16-byte `kekSalt` and `HKDF` domain context `flowly-e2ee-kek-v1`.
- **Honest comparison with OPAQUE:** Because we use client-derived `authSecret` over TLS + server-side Argon2id (rather than full OPAQUE aPAKE), a compromised live server *during* a `/v1/auth/login` request observes `authSecret` for that account. However, the server still **cannot** recover the user's raw login password and **cannot** derive the `KEK` or unwrap the `DEK`.

---

## 3. Parameter Choices

### Record Encryption (`XChaCha20-Poly1305`)
- **Why XChaCha20-Poly1305 over AES-GCM:** 192-bit (24-byte) random nonces eliminate practical nonce-collision risk across thousands of sync edits without requiring a stateful counter, and `@noble/ciphers` provides constant-time pure-JS execution without hardware AES-NI assumptions.
- **Associated Authenticated Data (`AAD`):** Every encrypted record binds a canonical JSON/delimited AAD string:
  ```
  flowly:v1|user:<userId>|record:<recordId>|schema:<schemaVersion>
  ```
  If an attacker or compromised server swaps a ciphertext between two `recordId`s, two `userId`s, or downgrades `schemaVersion`, Poly1305 authentication **fails deterministically**.

### Key Derivation Parameters
- **Client KEK (`Argon2id` in `@noble/hashes/argon2`):**
  - Default interactive mobile profile: `m = 16384` (16 MiB), `t = 3` iterations, `p = 1` parallelism, `dkLen = 32` bytes.
  - *Trade-off:* Full 64 MiB Argon2id in single-threaded pure JS inside Hermes (Expo Go) can exceed ~1.5–3s or cause memory pressure on entry-level Android devices. `16 MiB / t=3` keeps key unwrapping responsive (~250–600ms) while remaining memory-hard; higher `m` profiles can be stored per-key in `kdf_params` metadata for seamless future upgrades.
- **Server Auth Password Hash (`argon2` C++ binding):**
  - Full OWASP Argon2id: `memoryCost = 19456` (19 MiB) or `65536` (64 MiB in prod), `timeCost = 3`, `parallelism = 1`, `hashLength = 32` (configured via env, defaulting to `65536 KiB / t=2 / p=1` >= OWASP minimum `19 MiB / t=2 / p=1`).

### Recovery Key
- Generated once on-device: 256-bit random key formatted as 8 hyphenated Base32/hex groups (`FLWY-XXXX-...`) for readability/printing.
- Used to derive `RK_KEK = HKDF-SHA256(recoveryKeyBytes, rkSalt, "flowly-recovery-kek-v1")` which wraps a second copy of the same `DEK`.
- **User warning (enforced in UI):** *"If you lose your passphrase and recovery key, we cannot recover your data."*

---

## 4. Device Key Storage Rules
- Active `DEK`, access token, and refresh token are stored **only** in `expo-secure-store` (iOS Keychain / Android Keystore).
- **Never** stored in `AsyncStorage`, Redux/Zustand persistence, console logs, error boundaries, or analytics.
- Local offline sync cache is encrypted at rest using the `DEK` before writing to disk.
