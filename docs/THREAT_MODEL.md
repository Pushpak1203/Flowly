# Flowly Backend & Sync Threat Model (STRIDE)

**Version:** 1.0  
**Scope:** Flowly E2EE Sync Backend (`/server`), Client Crypto Library (`/client-crypto`), Client SDK (`/client-sdk`), and PostgreSQL/Redis data stores.  
**Core Principle:** Menstrual, mood, symptom, pain, and pregnancy-adjacent logs are among the most sensitive categories of personal health data. **Even a complete compromise of the server and PostgreSQL database must not reveal any user's health data.**

---

## 1. System Trust Boundaries & Assets

### High-Value Assets
1. **User Health Records** (cycle dates, flow intensity, symptoms, pain scores, mood entries, personal notes) — **must never exist in plaintext outside the user's device**.
2. **Cryptographic Keys** (`DEK`, `KEK`, `Recovery Key`, E2EE passphrase) — **must never leave the device in plaintext**.
3. **Authentication Credentials & Tokens** (client-derived `authSecret`, Argon2id password hashes, TOTP secrets, refresh tokens, access JWTs, email verification & password-reset tokens).
4. **Minimal Account Metadata** (email address, device label, IP address, sync timestamps, encrypted blob sizes/counts) — **minimized, never shared, never logged in plaintext where sensitive**.

### Trust Boundaries
- **TB1 — Device Hardware Boundary:** `expo-secure-store` (iOS Keychain / Android Keystore) vs application memory / AsyncStorage.
- **TB2 — Client-to-Server Network Boundary:** Mobile device <-> TLS 1.2+ Load Balancer <-> Fastify API.
- **TB3 — API-to-Data Boundary:** Fastify API <-> PostgreSQL (least-privilege app role + RLS) and Redis (rate limiting + JWT denylist).
- **TB4 — Admin / Operator / Backup Boundary:** Infrastructure operators, CI/CD, encrypted DB backups, and third-party legal requests.

---

## 2. Explicit Adversaries

| Adversary | Capabilities & Goals |
| :--- | :--- |
| **External Attacker** | Scans public API, attempts injection, SSRF, malformed/oversized payload DoS, JWT forgery, replay attacks. |
| **Credential Stuffer** | Replays leaked email/password pairs from other breaches against `/v1/auth/login`. |
| **Malicious Authenticated User** | Holds valid JWT for Account A; attempts IDOR/BOLA to read, overwrite, or delete Account B's blobs, wrapped keys, or devices. |
| **Compromised Server / Full DB Leak** | Gains read access to PostgreSQL tables, backups, or server environment variables. |
| **Malicious Insider / Rogue Operator** | Inspects production logs, database rows, or backup snapshots seeking user health insights. |
| **Legal / Unauthorized Data Request** | Subpoena or warrant demanding a user's cycle history, pregnancy-adjacent logs, or notes. |
| **Stolen or Lost Phone** | Physical possession of unlocked or locked device, or extraction of non-secure app storage. |

---

## 3. STRIDE Analysis & Concrete Mitigations

### S — Spoofing Identity
| Threat | Mitigation | Verification |
| :--- | :--- | :--- |
| Password brute force & credential stuffing | Argon2id (OWASP params), minimum length 12, breached-password check, per-IP + per-account exponential lockout/rate limits via Redis, generic uniform-timing errors (`401 Invalid credentials`). | Integration tests (`auth.test.ts`, `rateLimit.test.ts`) |
| Client password reuse across sites | Client SDK derives a domain-separated `authSecret` via `HKDF-SHA256` before transmission; server hashes `authSecret` with per-user random salt + Argon2id. | `/docs/CRYPTO.md`, `client-crypto` tests |
| Session / JWT forgery | Short-lived (`<= 15 min`) JWT signed with asymmetric/strong secret (`HS256` 256-bit+ or `EdDSA`) + `jti` checked against Redis denylist on logout/revocation; `alg` pinned explicitly. | `auth.test.ts` |
| Stolen refresh token replay | Opaque 256-bit random refresh tokens stored **SHA-256 hashed** in DB; rotated on every `/v1/auth/refresh`; reuse of an already-rotated token immediately revokes the entire `refresh_token_family`. | `tokenRotation.test.ts` |
| Unverified email sync abuse | Sync endpoints reject unverified accounts (`403 Email verification required`). Verification uses single-use 256-bit hashed token (30-min TTL). | `auth.test.ts` |
| Account takeover via missing 2FA | Optional TOTP 2FA (RFC 6238) + schema support (`webauthn_credentials`) for future passkeys. Password reset revokes all active sessions & refresh families. | `auth.test.ts` |

### T — Tampering with Data
| Threat | Mitigation | Verification |
| :--- | :--- | :--- |
| Ciphertext bit-flipping / DB tampering | Authenticated encryption (`XChaCha20-Poly1305`) fails verification on any 1-bit modification to ciphertext, tag, or nonce. | `crypto.test.ts` |
| Ciphertext swapping across records, users, or schema versions | Mandatory Associated Data (`AAD`) binds `userId`, `recordId`, and `schemaVersion` into the Poly1305 tag. Moving Blob A into Record B or User B fails decryption. | `crypto.test.ts` |
| Server-side sync replay / silent overwrite | Per-record monotonic `version` integer + `updatedAt` + deterministic last-writer-wins with conflict detection (`409 Conflict` when client base version lags server version). | `sync.test.ts` |
| Unknown field injection / mass assignment | Strict Zod `.strict()` schemas on every request and response; Fastify strips/rejects unknown keys and enforces 256 KB max body size. | `validation.test.ts` |
| SQL injection | Drizzle ORM / parameterized queries exclusively; zero string interpolation; least-privilege DB role with no DDL/superuser privileges. | `securityChecklist` + code audit |

### R — Repudiation
| Threat | Mitigation | Verification |
| :--- | :--- | :--- |
| User or attacker denies login, device addition, export, or deletion | Non-sensitive `audit_events` table records event type (`LOGIN_SUCCESS`, `LOGIN_FAILURE`, `TOKEN_REUSE_DETECTED`, `DEVICE_REVOKED`, `EXPORT_REQUESTED`, `ACCOUNT_DELETED`), opaque `user_id`, `device_id`, masked/truncated IP hash or network, and timestamp — **zero health data, zero plaintext emails in logs**. | `audit.test.ts` |
| Sensitive leakage into Pino logs | Pino `redact` removes `req.headers.authorization`, `password`, `ciphertext`, `wrappedDek`, `totpCode`, `refreshToken`, and masks emails (`a***@domain.com`); request bodies are never logged. | `logging.test.ts` |

### I — Information Disclosure
| Threat | Mitigation | Verification |
| :--- | :--- | :--- |
| Full database leak / legal subpoena for cycle data | All cycle, symptom, mood, pain, and note payloads are E2EE on device before upload (`encrypted_records.ciphertext` is opaque `bytea`). Server holds only wrapped DEKs and cannot derive the KEK or Recovery Key. | `crypto.test.ts`, `sync.test.ts` |
| Cross-user access (IDOR / BOLA) | Every route extracts `userId` strictly from the verified access token (`request.auth.userId`), NEVER from URL params or JSON body. Every query filters by `user_id`. Postgres Row-Level Security (`RLS`) enforces `app.current_user_id` at the DB engine layer as defense in depth. | `idor.test.ts` |
| User enumeration on register / login / reset | Identical generic responses (`202` / `401`) and artificial uniform minimum response timing floor (`>= 200ms`) on login and password reset requests. | `auth.test.ts` |
| Lost or stolen device | Keys (`DEK`, session tokens) stored exclusively in `expo-secure-store` (Keychain/Keystore), never `AsyncStorage`. Offline cache in `client-sdk` is encrypted at rest with the device DEK. | `client-sdk` & `client-crypto` |
| Server-Side Request Forgery (SSRF) | Server never fetches user-supplied URLs. Optional HIBP k-anonymity check only contacts a hardcoded constant URL (`https://api.pwnedpasswords.com/range/<5-hex>`). | `securityChecklist` |

### D — Denial of Service
| Threat | Mitigation | Verification |
| :--- | :--- | :--- |
| Large payload / JSON bomb / Slowloris | Fastify `bodyLimit: 262144` (256 KB), `requestTimeout: 15000`, `connectionTimeout: 10000`, strict Zod array & string bounds on sync batches. | `fuzzSync.test.ts` |
| Auth / sync endpoint flooding | Redis-backed sliding-window rate limits per IP and per account/user across global, auth, and sync tiers, returning `429 Too Many Requests` with `Retry-After`. | `rateLimit.test.ts` |

### E — Elevation of Privilege
| Threat | Mitigation | Verification |
| :--- | :--- | :--- |
| DB compromise escalating to schema tamper or cross-tenant read | App connects as least-privilege role (`flowly_app`: `SELECT, INSERT, UPDATE, DELETE` only on app tables, no `SUPERUSER`, no `CREATEDB`, no DDL) + Postgres RLS policies enabled and forced (`FORCE ROW LEVEL SECURITY`). | `0001_init.sql` + `idor.test.ts` |
| Revoked device still syncing | Refresh token revocation + immediate JWT `jti` denylist in Redis + device `revoked_at` check on authenticated requests. | `devices.test.ts` |
| Prediction / reminders leaking metadata server-side | Cycle prediction, phase derivation, and local notifications stay 100% on-device (`src/lib/prediction.ts`, `src/lib/phase.ts`). Server never computes or stores cycle predictions. | Architecture audit |

---

## 4. Explicit Security Trade-Offs & Assumptions

1. **Zero-Knowledge Recovery Limit:** Because Flowly never receives the user's E2EE passphrase or Recovery Key, **password reset resets login access ONLY—it cannot decrypt existing cloud blobs.** Only the user's E2EE passphrase or 256-bit Recovery Key can unwrap the DEK.
2. **Offline-First Opt-In:** The Expo app remains 100% functional offline without creating an account. Sync is strictly opt-in.
3. **What the Server Can Still Learn (Metadata):** Even with E2EE, the server necessarily sees account email, login/sync timestamps, IP addresses at request time, device labels, number of synced records, and approximate ciphertext byte lengths.
