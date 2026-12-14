# Flowly Security Checklist (OWASP API Top 10 2023 & ASVS Level 2)

This document maps Flowly's security controls to the **OWASP API Security Top 10 (2023)** and **OWASP ASVS v4.0.3 Level 2**, citing exact implementation files and automated tests.

---

## 1. OWASP API Security Top 10 (2023) Mapping

| OWASP API Item | Mitigation in Flowly | Code Location | Proving Test |
| :--- | :--- | :--- | :--- |
| **API1:2023 Broken Object Level Authorization (BOLA / IDOR)** | Every authenticated route reads `userId` exclusively from verified JWT claims (`request.auth.userId`), never from request params/body. All queries filter by `user_id`. Postgres RLS (`FORCE ROW LEVEL SECURITY`) enforces `app.current_user_id` at the DB engine layer. | `server/src/http/authMiddleware.ts`, `server/src/routes/devices.ts`, `server/src/routes/sync.ts`, `server/drizzle/0001_init.sql` | `server/tests/syncAndIdor.test.ts` (`prevents cross-user IDOR/BOLA on devices, keys, and encrypted records`) |
| **API2:2023 Broken Authentication** | Argon2id password hashing (OWASP params), `>= 12` char policy, breached password blocking, uniform timing & generic responses (no enumeration), exponential lockout, optional TOTP 2FA, 15-min JWT + 256-bit SHA-256-hashed rotating refresh tokens with reuse detection, single-flight refresh on client. | `server/src/routes/auth.ts`, `server/src/security/crypto.ts`, `server/src/security/tokens.ts`, `client-sdk/src/client.ts` | `server/tests/auth.test.ts`, `server/tests/tokenRotation.test.ts`, `client-sdk/__tests__/clientSdk.test.ts` |
| **API3:2023 Broken Object Property Level Authorization** | Strict Zod `.strict()` schemas on every request and response reject unknown fields and enforce explicit allow-listed output DTOs (never returning `passwordHash`, `totpSecretEnc`, or internal fields). | `server/src/schemas/v1.ts`, `server/src/http/validation.ts` | `server/tests/validationAndFuzz.test.ts` (`rejects unknown fields...`) |
| **API4:2023 Unrestricted Resource Consumption** | Fastify `bodyLimit: 262144` (256 KB), `requestTimeout: 15000`, `connectionTimeout: 10000`, strict Zod batch/array limits (`max(50)`), Redis-backed per-IP & per-account rate limits returning `429` + `Retry-After`. | `server/src/app.ts`, `server/src/security/cache.ts`, `server/src/http/validation.ts` | `server/tests/validationAndFuzz.test.ts` (`413` oversized body, `429` rate limits, 12+ fuzz payloads) |
| **API5:2023 Broken Function Level Authorization** | Clear route separation between unauthenticated auth routes, authenticated device/account routes (`authGuard`), and email-verified sync routes (`verifiedGuard` enforcing `emailVerifiedAt !== null`). No admin endpoints exposed. | `server/src/http/authMiddleware.ts`, `server/src/routes/sync.ts` | `server/tests/auth.test.ts` (`gates sync on email verification` -> `403 EMAIL_NOT_VERIFIED`) |
| **API6:2023 Unrestricted Access to Sensitive Business Flows** | Per-IP and per-account rate limits on register, resend-verification, login, password reset, and sync push; exponential account lockout; unusual sync volume alert hook. | `server/src/routes/auth.ts`, `server/src/routes/sync.ts`, `server/src/security/alerts.ts` | `server/tests/auth.test.ts`, `server/tests/validationAndFuzz.test.ts` |
| **API7:2023 Server Side Request Forgery (SSRF)** | The server never fetches user-supplied URLs. Optional HIBP k-anonymity check queries only a hardcoded constant HTTPS URL (`https://api.pwnedpasswords.com/range/<5-hex>`). | `server/src/security/breachedPasswords.ts`, `server/src/schemas/v1.ts` | Static verification + schema audit (no URL fields accepted in API) |
| **API8:2023 Security Misconfiguration** | `@fastify/helmet` (HSTS, `nosniff`, CSP `default-src 'none'`, `hidePoweredBy`), strict CORS allow-list, no verbose errors in prod, non-root `node` Docker container with `read_only: true` and `cap_drop: [ALL]`. | `server/src/app.ts`, `server/Dockerfile`, `docker-compose.yml` | `server/tests/validationAndFuzz.test.ts` (`enforces helmet headers, hides x-powered-by, and rejects untrusted CORS origins`) |
| **API9:2023 Improper Inventory Management** | All APIs versioned under `/v1`, documented from live Zod schemas into `server/openapi.json`; unused legacy endpoints do not exist. | `server/src/openapi/generate.ts`, `server/openapi.json` | `npm run openapi` + schema tests |
| **API10:2023 Unsafe Consumption of APIs** | External HIBP fetch uses strict 2s `AbortController` timeout, validates response OK status, and sends only 5-char SHA-1 prefix (`k`-anonymity); alert webhook uses 2s timeout and non-fatal error handling. | `server/src/security/breachedPasswords.ts`, `server/src/security/alerts.ts` | Code audit + unit tests |

---

## 2. OWASP ASVS Level 2 Mapping (Key Controls)

| ASVS Section | Control | Implementation | Verification |
| :--- | :--- | :--- | :--- |
| **V2 Authentication** | Minimum 12-char passwords, no composition rules, breached-password check, Argon2id, constant-time/uniform timing, lockout, MFA (TOTP), single-use hashed reset tokens invalidating all sessions. | `server/src/routes/auth.ts`, `server/src/security/crypto.ts`, `server/src/security/breachedPasswords.ts` | `server/tests/auth.test.ts` |
| **V3 Session Management** | `<= 15 min` JWT (`alg: HS256` pinned), opaque 256-bit refresh tokens stored SHA-256 hashed, rotation on every use, reuse detection revoking whole family, `jti` Redis denylist on logout, per-device listing & revocation, `logout-all`. | `server/src/security/tokens.ts`, `server/src/security/cache.ts`, `server/src/routes/devices.ts` | `server/tests/tokenRotation.test.ts` |
| **V4 Access Control** | Deny by default; token-derived `userId`; DB RLS; verified email gate for sync. | `server/src/http/authMiddleware.ts`, `server/drizzle/0001_init.sql` | `server/tests/syncAndIdor.test.ts` |
| **V5 Validation & Encoding** | Strict Zod schemas on all inputs & outputs, parameterized Drizzle queries only, max 256 KB body limit. | `server/src/schemas/v1.ts`, `server/src/db/postgresStore.ts` | `server/tests/validationAndFuzz.test.ts` |
| **V6 Stored Cryptography** | Client E2EE via audited `@noble/ciphers` (`XChaCha20-Poly1305`) + `@noble/hashes` (`Argon2id`, `HKDF-SHA256`) + `expo-crypto`; unique 24B random nonces; AAD binding `userId|recordId|schemaVersion`; device keys only in `expo-secure-store`; TOTP secrets encrypted via AES-256-GCM at rest. | `client-crypto/src/*`, `client-sdk/src/secureStore.ts`, `server/src/security/crypto.ts` | `client-crypto/__tests__/crypto.test.ts` |
| **V7 Error Handling & Logging** | Pino redaction on auth headers, passwords, tokens, and ciphertexts; masked emails; generic client errors; non-sensitive `audit_events`. | `server/src/logger.ts`, `server/src/app.ts` | `server/tests/validationAndFuzz.test.ts` |
| **V9 Communication** | TLS 1.2+ (enforced at edge/LB), HSTS, zero tokens in URLs. | `server/src/app.ts`, `docs/DEPLOYMENT.md` | Header tests & config audit |

---

## 3. Why CSRF Protection Is Not Required for This API
Flowly's mobile API authenticates exclusively via `Authorization: Bearer <JWT>` headers stored in `expo-secure-store` (not browser cookies), sets `credentials: false` on CORS, and rejects untrusted web `Origin` headers. Because browsers never automatically attach `Authorization: Bearer` headers to cross-site requests, CSRF attacks cannot forge authenticated calls.
