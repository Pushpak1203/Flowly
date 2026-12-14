# Google Play Data Safety Draft — Flowly

> **Draft Notice:** Every answer below is derived directly from Flowly's current source code. Review and verify against your final hosting, operator, and release configuration before submitting in Google Play Console.

---

## 1. Overview & High-Level Answers

| Play Console Question | Draft Answer | Source Justification |
| :--- | :--- | :--- |
| Does your app collect or share any of the required user data types? | **Yes (optional only)** — Only if the user creates an **Optional Encrypted Sync** account (`Email address`, `User ID`, and `Encrypted Health/App Activity ciphertexts`). When sync is off (default), **zero user data leaves the device**. | `src/lib/storage.ts:75-95` (local-only default); `client-sdk/src/client.ts:101-139, 407-500` (opt-in sync only); `src/app/privacy.tsx:58, 184-206`. |
| Is all of the user data collected by your app encrypted in transit? | **Yes** — Sync client defaults to HTTPS (`https://...`) and sends bearer-token API requests only over TLS. Production server enforces HSTS + TLS 1.2+ behind reverse proxy. | `src/lib/syncBridge.ts:6-11`; `server/src/app.ts:62-66` (HSTS); `docs/DEPLOYMENT.md`. Ensure release builds never use `http://` URLs. |
| Do you provide a way for users to request that their data is deleted? | **Yes (in-app + web placeholder pending Phase 6)** — In-app `"Delete all data"` / `"Delete my cloud data now"` calls `DELETE /v1/account` + clears device storage (`clearPersistedData`) and `SecureStore`. A public web deletion URL (`[PUBLIC_DELETE_ACCOUNT_URL]`) will be finalized in Phase 6. | `client-sdk/src/client.ts:659-676`; `server/src/routes/account.ts:70-108`; `src/app/privacy.tsx:96-118, 391-509`. |
| Independent security review badge? | **No** (do not claim MASA / independent audit unless completed). | Verified: no external security audit performed. |

---

## 2. Data Types Breakdown (Code-Verified)

### A. Offline / Local-Only Mode (Default)
All health data (`periods`, `dailyLogs` including flow, symptoms, mood, pain 1–10, notes, reminder settings, and craving swap checkboxes) is stored **exclusively on the user's phone**, encrypted with `XChaCha20-Poly1305` under a 256-bit key held in OS Keychain / Keystore (`expo-secure-store`), with Android Auto Backup disabled (`allowBackup: false`). Under Google Play's Data Safety definitions, data processed strictly on-device without transmission off the device is **not transmitted/collected off-device** — **except** if the user turns on Optional Encrypted Sync.

- Evidence: `app.json` (`android.allowBackup: false`), `src/lib/storage.ts:68-73, 169-202, 269-287`, `src/lib/store.ts:353, 445`.

### B. Optional Encrypted Cloud Sync Mode (Only When User Opts In)

| Google Play Data Category / Type | Collected? | Shared with Third Parties? | Purpose(s) | Ephemeral? | Optional or Required? | Code Evidence |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Personal Info -> Email address** | **Yes** (only if user enables sync) | **No** | Account management (login, email verification, password reset, account deletion). | No | **Optional** (app works offline with no account) | `server/src/db/schema.ts:23`; `server/src/routes/auth.ts:62-135`; `src/app/settings.tsx:601-614`. |
| **Personal Info -> User IDs** | **Yes** (`user_id`, `device_id` UUIDs) | **No** | Account & multi-device session management, per-user encrypted sync scoping. | No | **Optional** (sync only) | `server/src/db/schema.ts:22, 44-47`; `client-sdk/src/client.ts:68-69, 244-245`. |
| **Health and fitness** (stored on server strictly as opaque client-encrypted ciphertext blobs) | **Yes** (E2EE ciphertexts only; only if user enables sync) | **No** | App functionality (cross-device encrypted backup & restore of cycle dates, flow, symptoms, mood, pain, notes). | No | **Optional** (requires sync consent + setup) | `client-crypto/src/records.ts:38-59`; `client-sdk/src/client.ts:407-500`; `server/src/db/schema.ts:112-130`. |
| **Device or other IDs / IP metadata** | Server rate-limits & audit logs store **HMAC-SHA256 IP hash** (not raw IP in DB audit table) + user-chosen device label (`"Flowly Mobile"`). Zero Android Ad ID / SSAID / fingerprinting. | Only if operator configures `ALERT_WEBHOOK_URL` (`type`, `userId`, `ipHash` security alerts). | Fraud prevention, security, and compliance (rate limiting, brute-force & token-reuse detection). | Security audit events retention-limited (`[RETENTION_PERIODS]`). | **Optional** (sync server only) | `server/src/http/validation.ts`; `server/src/db/schema.ts:48, 132-142`; `server/src/security/alerts.ts:16-43`. |
| **Financial, Location, Contacts, Photos, Audio, Messages, Search History** | **No** | **No** | Not collected anywhere. | N/A | N/A | Verified across `app.json` permissions (`POST_NOTIFICATIONS` only, `app.json:27`), `package.json`, `src/`, `server/`. |

---

## 3. Items NOT Collected or Shared (Confirmed Absent in Code)
- **Analytics / Usage Telemetry / Crash Diagnostics:** Zero analytics SDKs (`package.json`, `COMPLIANCE_REPORT.md` Section (b)).
- **Advertising ID / Ad SDKs:** None present (`package.json`).
- **Push Notification Tokens:** Zero remote push tokens requested (`src/features/reminders/notifications.ts` schedules local notifications only; zero `getExpoPushTokenAsync` or `getDevicePushTokenAsync` calls).
- **Date of Birth / Exact Age:** Never collected (`src/app/consent.tsx:143-191`; `src/lib/storage.ts:41-44`).
- **Optional HIBP Check (`HIBP_ENABLED`):** When enabled on server, sends only the first 5 hex characters of SHA-1 of the client-derived auth verifier (not the user's raw password or email) to `api.pwnedpasswords.com` (`server/src/security/breachedPasswords.ts:47-60`).

---

## 4. Play Store Declarations Checklist Before Submission
1. Host `/legal/site/privacy-policy.html` at a public HTTPS URL (`[PUBLIC_PRIVACY_POLICY_URL]`) and paste into Google Play Console -> App content -> Privacy policy AND Data Safety.
2. Host a public account-deletion page (`[PUBLIC_DELETE_ACCOUNT_URL]`, to be created in Phase 6) and paste into Data Safety -> Delete account URL.
3. Confirm whether `[HOSTING_PROVIDER_AND_REGION]` is AWS Mumbai (`ap-south-1`) or another region and update placeholders before publishing.
