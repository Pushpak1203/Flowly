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
| **Financial, Location, Contacts, Photos, Audio Recording, Messages, Search History** | **No** | **No** | Not collected anywhere. | N/A | N/A | Verified via `npx expo config --type introspect --json` and `app.json:30-53`: `recordAudioAndroid: false` disables `RECORD_AUDIO`, `blockedPermissions` strips `READ/WRITE_EXTERNAL_STORAGE`; kept permissions are `INTERNET` (opt-in sync), `POST_NOTIFICATIONS` (opt-in local alerts), `VIBRATE`, and `MODIFY_AUDIO_SETTINGS`/`FOREGROUND_SERVICE_MEDIA_PLAYBACK` (local soundscape playback only). |

---

## 3. Items NOT Collected or Shared (Confirmed Absent in Code)
- **Analytics / Usage Telemetry / Crash Diagnostics:** Zero analytics SDKs (`package.json`, `THIRD_PARTY_REGISTER.md`).
- **Advertising ID / Ad SDKs:** None present (`package.json`).
- **Push Notification Tokens:** Zero remote push tokens requested (`src/features/reminders/notifications.ts` schedules local notifications only; zero `getExpoPushTokenAsync` or `getDevicePushTokenAsync` calls).
- **Date of Birth / Age:** Flowly does not ask for, collect, or verify age or date of birth (`src/app/consent.tsx`, `src/lib/storage.ts`). Menstrual health data is stored on-device by default, and cloud sync is optional and opt-in.
- **Optional HIBP Check (`HIBP_ENABLED` defaults `'false'`) & Alert Webhook (`ALERT_WEBHOOK_URL` unset by default):** When HIBP is enabled on server, sends only the first 5 hex characters of SHA-1 of the client-derived auth verifier (`server/src/security/breachedPasswords.ts:47-60`, `server/src/config.ts:25-30`).
- **Phone Dialer Links (`tel:14416`, `tel:18008914416`, `tel:112`):** User-tapped OS dialer handoff only (`src/app/(tabs)/mood.tsx:26-43, 408`); sends no data over any API.

---

## 4. Play Store Declarations Checklist Before Submission
1. **DECISION REQUIRED — Target Audience & Content (Play Console):** Because Flowly does not ask for or verify user age, **do not** declare that the app restricts access to adults or requires age confirmation. You (with legal counsel) must decide and configure Google Play Console's **Target audience and content** age-band declaration before submission, and check Google Play Families / COPPA / GDPR-K / DPDP Act obligations.
2. Host `/legal/site/privacy-policy.html` at a public HTTPS URL (`[PUBLIC_PRIVACY_POLICY_URL]`) and paste into Google Play Console -> App content -> Privacy policy AND Data Safety.
3. Host a public account-deletion page (`[PUBLIC_DELETE_ACCOUNT_URL]`, to be created in Phase 6) and paste into Data Safety -> Delete account URL.
4. Confirm whether `[HOSTING_PROVIDER_AND_REGION]` is AWS Mumbai (`ap-south-1`) or another region and update placeholders before publishing.
