# Flowly Compliance & Privacy Audit Report

**Status:** Phase 1 Complete (Awaiting User Approval for Phase 2)  
**Audit Date:** December 14, 2026  
**Primary Jurisdiction:** India (Digital Personal Data Protection Act, 2023; CCPA Guidelines for Prevention and Regulation of Dark Patterns, 2023)  
**Secondary Design Target:** GDPR extensibility; Google Play Android distribution & Expo Go testing  

---

## Phase 0 Summary

Flowly is currently a local-first Expo (React Native) menstrual cycle companion (`src/`) paired with an optional end-to-end encrypted (E2EE) sync SDK (`/client-crypto`, `/client-sdk`) and Fastify/PostgreSQL backend (`/server`). No ad SDKs, third-party analytics, or crash-reporting SDKs are present, and no fabricated testimonials or reviews exist.

However, **several critical DPDP Act, Dark Patterns, Google Play, storage-encryption, and accessibility gaps were found** and must be addressed in Phases 1–6 before release:
1. **No first-launch granular consent flow or age gate** (`onboarding.tsx` goes straight to cycle inputs; `periodAlertEnabled` and `dailyLogEnabled` default to `true`).
2. **Local health logs are stored in plaintext JSON inside `AsyncStorage`** (`@flowly/state/v1` in `src/lib/storage.ts`) when cloud sync is off (encrypted-at-rest local cache exists only inside `client-sdk` when sync is active).
3. **No in-app or `/legal/` Privacy Policy, Terms of Service, or public account-deletion web form** (Google Play mandatory).
4. **In-app `"Delete all data"` only wipes local AsyncStorage**—it does not trigger cloud `DELETE /v1/account` when sync is active.
5. **Contrast and color-only UI gaps**: `coral` (`2.29:1`), `sage` (`2.20:1`), and `gold` (`1.62:1`) fail WCAG 2.1 AA `3:1` graphical contrast against `#FFFFFF` in `CycleRing` / `MoodTrendChart`, and `calendar.tsx` relies heavily on color/border style without text/icon badges for color-blind users.
6. **Web target ambiguity:** `app.json` has `"web": { "favicon": "./assets/favicon.png" }` and `package.json` has `"web": "expo start --web"`, even though `react-native-web` / `react-dom` are not installed.

---

## (a) Inventory of Every Piece of Personal & Health Data Collected

### 1. Client Form Inputs & Interactive Controls

| Screen / Component | Field / Control | Data Collected | Purpose | Storage Location | Necessary for Core 5 Features? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `src/app/onboarding.tsx` | Last period start date (`RoseCalendarPickerModal` / `"I'm not sure"`) | Calendar date `YYYY-MM-DD` (or ~14d estimate) | Anchor cycle tracking & prediction | Device (`AsyncStorage` `@flowly/state/v1`); optional E2EE cloud blob if sync enabled | **Yes** (Feature 1) |
| `src/app/onboarding.tsx` | Average cycle length stepper | Integer `20–45` (default `28`) | Baseline cycle prediction | Device (`AsyncStorage`); optional E2EE blob | **Yes** (Feature 1) |
| `src/app/onboarding.tsx` | Average period length stepper | Integer `2–10` (default `5`) | Baseline period phase length | Device (`AsyncStorage`); optional E2EE blob | **Yes** (Feature 1) |
| `src/app/onboarding.tsx` | Period reminder preference (`1d–5d`) | Integer `1–5` (default `2`) | Schedule local pre-period alert | Device (`AsyncStorage`) | **Optional** (Feature 2 — should require opt-in consent) |
| `src/app/(tabs)/index.tsx` | `"Log period started"` / `"Log period ended"` | `YYYY-MM-DD` start/end dates | Update cycle history & recalculate window | Device (`AsyncStorage`); optional E2EE blob (`period:<id>`) | **Yes** (Feature 1) |
| `src/features/tracking/DayLogBottomSheet.tsx` | Flow level pills | `'Light' \| 'Medium' \| 'Heavy' \| null` | Daily cycle tracking | Device (`AsyncStorage`); optional E2EE blob (`log:<date>`) | **Yes** (Feature 1) |
| `src/features/tracking/DayLogBottomSheet.tsx` | Symptom chips | Array from `Cramps, Headache, Bloating, Fatigue, Cravings` | Symptom history | Device (`AsyncStorage`); optional E2EE blob | **Yes** (Feature 1) |
| `src/features/tracking/DayLogBottomSheet.tsx` | Mood selector | `'Calm' \| 'Happy' \| 'Tired' \| 'Sensitive' \| 'Low'` | Mood check-in & trend | Device (`AsyncStorage`); optional E2EE blob | **Yes** (Features 1 & 4) |
| `src/features/tracking/DayLogBottomSheet.tsx` | Free-text Notes (`TextInput`) | Arbitrary user text | Personal daily reflection | Device (`AsyncStorage`); optional E2EE blob | **Optional** (helpful UX; add clear purpose line + local encryption) |
| `src/app/(tabs)/relief.tsx` | Pain slider (`RoseSlider`) | Integer `1–10` | Rank relief tips & detect high pain across cycles | Device (`AsyncStorage`); optional E2EE blob | **Yes** (Feature 3) |
| `src/app/(tabs)/mood.tsx` | Quick mood check-in | Mood ID (`Calm`, `Happy`, `Tired`, `Sensitive`, `Low`) | Mood insight & cycle chart | Device (`AsyncStorage`); optional E2EE blob | **Yes** (Feature 4) |
| `src/app/(tabs)/nutrition.tsx` | Craving swap checkboxes | Swap IDs (`m-choc`, `l-choc`, etc.) | UI checklist persistence | Device (`AsyncStorage`) | **Optional** (Feature 5 UX convenience) |
| `src/app/settings.tsx` | Reminder toggles & time | `periodAlertEnabled`, `periodDaysBefore`, `dailyLogEnabled`, `dailyLogHour/Minute`, `reliefReminderEnabled` | Local notification scheduling | Device (`AsyncStorage`) + OS local notification queue | **Optional** (Feature 2) |
| `src/app/settings.tsx` | Optional Encrypted Sync Modal | `email`, `loginPassword` (derived to `authSecret` on device, never sent raw), separate `e2eePassphrase` | Optional cloud auth & E2EE key wrapping | `authSecret` -> server Argon2id; `DEK`/tokens -> `expo-secure-store`; `passphrase` never stored | **Optional** (only if user opts into cloud sync) |

### 2. Device Storage & Export Artifacts

| Store | Keys / Contents | Encryption Status (Current) | Audit Finding |
| :--- | :--- | :--- | :--- |
| `AsyncStorage` (`@flowly/state/v1`) in `src/lib/storage.ts` | `periods`, `dailyLogs` (flow, symptoms, mood, painLevel, notes), `reminderSettings`, `completedSwaps`, `defaultCycleLength`, `defaultPeriodLength` | **Plaintext JSON** | **Needs Phase 1 fix:** Health entries in `AsyncStorage` should be encrypted with a device key stored in `expo-secure-store` even when cloud sync is off. |
| `expo-secure-store` in `client-sdk/src/secureStore.ts` | `flowly_sec_access_token`, `flowly_sec_refresh_token`, `flowly_sec_user_id`, `flowly_sec_device_id`, `flowly_sec_email_verified`, `flowly_sec_dek_b64`, `flowly_sec_sync_cursor`, `flowly_sec_queue_enc`, `flowly_sec_cache_enc`, `flowly_sec_last_synced` | Hardware-backed Keychain/Keystore + `XChaCha20-Poly1305` for queue/cache | **Good** (only active when opt-in sync is enabled). |
| JSON File Export (`src/lib/storage.ts`) | `flowly-export-YYYY-MM-DD.json` containing full `PersistedFlowlyData` | Plaintext JSON (user-initiated export via OS Share sheet) | **Good** (explicit user action). |

### 3. Backend API Payloads & Database Columns (`/server`)

| Endpoint / Table | Data Stored / Transmitted | Purpose | Necessity |
| :--- | :--- | :--- | :--- |
| `users` (`POST /v1/auth/register`, `login`, `verify-email`) | `id` (UUID), `email`, `password_hash` (Argon2id of client-derived `authSecret`), `email_verified_at`, `totp_secret_enc` (AES-256-GCM), `failed_login_attempts`, `locked_until`, `consent_version`, `consent_given_at`, `sync_cursor` | Account authentication, abuse prevention, consent record | Necessary **only** if user opts into cloud sync. |
| `devices` (`GET/DELETE /v1/devices`) | `id` (UUID), `user_id`, `label` (default `"Flowly Mobile"`), `last_seen_at`, `revoked_at`, `created_at` | Multi-device session listing & revocation | Necessary for opt-in sync. |
| `refresh_token_families`, `email_tokens` | SHA-256 hashes of 256-bit tokens, expiry, `used_at` / `family_revoked_at` | Session rotation, reuse detection, email verification/reset | Necessary for opt-in sync. |
| `wrapped_keys` (`PUT/GET /v1/keys`) | `key_type` (`passphrase`/`recovery`), `wrapped_dek`, `nonce`, `salt`, `kdf_params` | Cross-device E2EE key recovery | Necessary for opt-in E2EE sync. |
| `encrypted_records` (`POST /v1/sync/push`, `GET /v1/sync/pull`, `GET /v1/account/export`) | `user_id`, `record_id`, `ciphertext` (`bytea`), `nonce` (`bytea`), `schema_version`, `version`, `server_seq`, `updated_at`, `deleted_at` | Syncing opaque encrypted blobs | Necessary for opt-in E2EE sync. Zero plaintext health columns. |
| `audit_events` | `user_id`, `device_id`, `event_type`, `ip_hash` (24-hex HMAC-SHA256), `metadata` (`emailMasked` on registration, `revokedDeviceId`), `created_at` | Non-sensitive security audit trail | Necessary for security monitoring; retention-limited (90 days). |

### 4. Log Lines Audit (`server/src/app.ts`, `server/src/logger.ts`, `server/src/security/alerts.ts`)
- **Server Pino logs:** `disableRequestLogging: true`; manual `onRequest` hook logs only `{ reqId, method, url (query stripped) }`. `redact` censors `req.headers.authorization`, `req.headers.cookie`, passwords, tokens, `ciphertextB64`, `wrappedDekB64`. `maskEmail` masks email to `al***@domain.com`. Request bodies are never logged.
- **Security alerts (`alerts.ts`):** Logs `{ type, userId, ipHash, detail }` (no emails, no tokens, no health payloads).
- **Client `console.*`:** Zero `console.log` / `console.error` calls containing health data anywhere in `src/`, `client-crypto/`, or `client-sdk/`.

---

## (b) Every Third-Party Package, SDK, Plugin & Network Call

### 1. Client Dependencies (`package.json` & `app.json`)

| Package / Plugin | Data Received | Necessary? | Audit / Vulnerability Status | Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| `expo`, `expo-router`, `expo-constants`, `expo-linking`, `expo-status-bar`, `react`, `react-native`, `react-native-screens`, `react-native-safe-area-context` | App runtime, navigation routes (local) | **Yes** | `minimatch` moderate ReDoS in `@expo/fingerprint` (dev/CLI tooling via `expo`) | **Keep** |
| `@expo-google-fonts/nunito`, `expo-font` | None at runtime (fonts are bundled locally as `.ttf` assets in build) | **Yes** | Clean | **Keep** |
| `@expo/vector-icons` | None (bundled icon font) | **Yes** | Clean | **Keep** |
| `react-native-svg` | None (renders local SVG graphics) | **Yes** | `css-what` moderate advisory via `css-select` (build/SVG parsing; no untrusted CSS input) | **Keep** (monitor upstream update) |
| `react-native-reanimated`, `react-native-gesture-handler`, `react-native-worklets` | None (local UI animations & gestures) | **Yes** | Clean | **Keep** |
| `zustand`, `date-fns` | None (local in-memory state & date math) | **Yes** | Clean | **Keep** |
| `@react-native-async-storage/async-storage` | Local persisted JSON (currently plaintext!) | **Yes** (or encrypted wrapper over it) | Clean | **Keep**, but encrypt health payloads at rest before writing in Phase 1 |
| `expo-secure-store` | Keychain/Keystore secrets (`DEK`, auth tokens, encrypted cache) | **Yes** | Clean | **Keep** (extend to store device local encryption key in Phase 1) |
| `expo-crypto`, `@noble/ciphers`, `@noble/hashes` | Local CSPRNG & pure-JS E2EE crypto | **Yes** | Clean | **Keep** |
| `expo-notifications` | Local reminder text scheduled on-device (`POST_NOTIFICATIONS` on Android 13+; no remote push token registered) | **Yes** (Feature 2) | Clean | **Keep** (gate behind explicit opt-in consent) |
| `expo-audio`, `expo-asset` | Local audio file (`warm-rain-chimes.wav`) | **Yes** (Feature 3) | Clean | **Keep** |
| `expo-haptics` | None (local tactile feedback) | **Yes** | Clean | **Keep** |
| `expo-file-system`, `expo-sharing` | User-initiated JSON export passed to OS Share sheet | **Yes** (user export right) | Clean | **Keep** |
| `expo-splash-screen` | None (local static splash asset) | **Yes** | Clean | **Keep** |
| Analytics / Ads / Crash Reporting / CDN Images | **None installed** | N/A | N/A | **None to remove** (confirmed zero trackers, zero ads, zero CDN image URLs) |

### 2. Server Dependencies (`server/package.json`) & Outbound Network Calls

| Package / Network Call | Data Received | Necessary? | Audit Status | Recommendation |
| :--- | :--- | :--- | :--- | :--- |
| `fastify`, `@fastify/helmet`, `@fastify/cors`, `zod`, `@asteasolutions/zod-to-openapi`, `pino`, `argon2`, `jose`, `otpauth`, `drizzle-orm`, `pg`, `ioredis` | Account email, Argon2id auth verifier, device label, IP hash, opaque ciphertexts | **Yes** (for opt-in E2EE sync) | `npm audit --omit=dev --audit-level=high`: **0 vulnerabilities** | **Keep** |
| Client -> Sync Server (`EXPO_PUBLIC_SYNC_API_URL`) | Only when user opts into cloud sync: email, `authSecret`, wrapped DEKs, encrypted blobs | **Optional** | Default placeholder `https://api.flowly.example` | **Keep** (strictly opt-in; replace placeholder URL via env) |
| Server -> HIBP (`https://api.pwnedpasswords.com/range/<5-hex>`) | First 5 hex chars of SHA-1 of `authSecret`/password only when `HIBP_ENABLED=true` | **Optional** | Hardcoded URL, 2s timeout | **Keep** (document in Privacy Policy if enabled; consider running k-anonymity check on raw password client-side in Phase 1) |
| Server -> `ALERT_WEBHOOK_URL` | Non-sensitive alert metadata (`type`, `userId`, `ipHash`) only if configured | **Optional** | Empty by default | **Keep** (document if used) |

---

## (c) User-Facing Claims, Badges & Medical/Privacy Statements

*Fabricated testimonials, ratings, reviews, user counts:* **None found** anywhere in the repository.  
*All factual/medical/privacy claims currently in the UI that require audit/refinement in Phase 3:*

1. **`src/app/settings.tsx:408`:** `"Flowly never sells, shares, or uploads your personal cycle logs. Everything you track is stored privately right here on your phone."`
   - **Issue:** Directly above the `"Optional Encrypted Sync"` card. Saying `"never ... uploads"` is inaccurate if the user turns on Optional Encrypted Sync (even though uploads are end-to-end encrypted ciphertexts). Needs truthful conditional wording in Phase 3.
2. **`src/app/(tabs)/index.tsx:168-174`:** `"High confidence"` / `"Medium confidence"` / `"Low confidence"` badge.
   - **Review:** Acceptable statistical label for cycle variability (`SD <= 2` / `<= 4`), but should clearly communicate via subtitle/disclaimer that predictions are estimates and **not for contraception or medical diagnosis**.
3. **`src/lib/prediction.ts:180,223,226,229` & `src/app/(tabs)/relief.tsx:249`:** `"consider consulting a doctor"` / `"Please consider seeing a doctor"` / `"Talk to a doctor — tap for gentle guidance."`
   - **Review:** Appropriate escalation cues (no `"doctor approved"` or `"clinically proven"` claim), though `relief.tsx` modal text (`"When to check in with a doctor"`) should explicitly link to the Terms/Medical Disclaimer and stay strictly non-diagnostic.
4. **`src/content/mood.json` & `src/content/nutrition.json`:** Hormone-phase educational copy (e.g., `"As progesterone rises and shifts, your nervous system naturally asks for slower mornings..."`, `"Your resting metabolism nudges upward in the luteal phase..."`).
   - **Flag for Phase 3 / Human Reviewer:** Educational physiology generalizations are phrased supportively, not as medical treatment, but phrases like `"biological signal"` / `"resting metabolism nudges upward"` should be flagged for clinical/copy review or linked visibly to the wellness disclaimer on the Mood screen as well (Nutrition and Relief already show disclaimers; Mood currently lacks a visible wellness note).
5. **`src/app/settings.tsx:519`:** `"Flowly is designed for personal wellness tracking and cycle awareness. It is not intended to diagnose, treat, or replace professional medical advice..."`
   - **Review:** Good foundation; needs expansion in Terms & Settings to explicitly state **"not for contraception or fertility planning/diagnosis"**.

---

## (d) UI Patterns Audited for CCPA Dark Patterns Guidelines (2023)

| Pattern Check | Current State in Repo | Finding / Action for Phases 1–3 |
| :--- | :--- | :--- |
| Pre-ticked boxes / Auto-enrolment | `DEFAULT_REMINDER_SETTINGS` (`src/lib/storage.ts:44-50`) defaults `periodAlertEnabled: true` and `dailyLogEnabled: true`. Onboarding Card 4 pre-selects `2d` reminder (`onboarding.tsx:41`). | **Dark-pattern risk (auto-enrolment):** Change all optional consents (notifications, optional cloud sync) to **unticked / OFF by default** until the user explicitly opts in during first-launch consent. |
| Bundled consent | No first-launch consent screen exists yet; tapping `"Start tracking"` immediately initializes tracking and calls `syncLocalReminders(..., requestIfNeeded: true)`. | **Fix in Phase 1:** Introduce granular, unbundled first-launch consent toggles with plain-language purposes. |
| Confirmshaming / Fake urgency / Scarcity / Nagging | None found (`"I'm not sure"` is neutral; no countdowns or nagging modals). | **Clean** — preserve neutral wording. |
| Hidden or asymmetrical opt-out / withdrawal | Consent cannot currently be viewed or withdrawn per-purpose in Settings. | **Fix in Phase 1 & 6:** Add `Settings > Privacy & Consent` where withdrawing any consent is as easy as granting it. |
| Asymmetrical deletion & missing cloud deletion | `"Delete all data"` (`settings.tsx`) deletes only local `AsyncStorage` (`resetAllData`)—if the user enabled cloud sync, cloud records remain unless deleted via SDK. No public web deletion URL exists for uninstalled users. | **Fix in Phase 6:** Wire `"Delete my account and all my data"` in-app to wipe both local storage + `SecureStore` + backend `DELETE /v1/account`, and provide a static public deletion-request web page/form. |
| Missing input purpose lines & legal links | `DayLogBottomSheet` (`notes`), `onboarding.tsx` inputs, and `settings.tsx` sync modal lack short purpose lines and links to Privacy Policy / Terms of Service. | **Fix in Phases 1 & 2.** |
| Misleading privacy reassurance | `"never ... uploads"` in `settings.tsx:408` even when optional sync exists. | **Fix in Phase 3:** Make privacy statement conditional and 100% accurate. |

---

## (e) Web Build Target Audit

- **`app.json` (lines 27–29):** Defines `"web": { "favicon": "./assets/favicon.png" }`.
- **`package.json` (line 10):** Defines `"web": "expo start --web"`.
- **Dependencies:** `react-native-web` and `react-dom` are **not** installed in `package.json`, and `src/` uses React Native primitives + `expo-secure-store` / `expo-notifications` / `expo-file-system` (mobile-first).
- **Decision needed before Phase 2:**
  - Because the prompt specifies *"Platforms: Android first (Google Play), Expo Go for testing"*, either:
    1. **Remove `"web"` from `app.json` and `package.json`** (recommended for mobile-only launch -> skip Cookie Policy & cookie banner cleanly per prompt), **OR**
    2. **Keep `"web"`** (requires installing `react-native-web`, adding `/legal/cookie-policy.md`, cookie consent banner, and full keyboard web testing).
- **Phase 1 Decision Recorded:** Removed `"web"` and `"extra.router"` from `app.json`, and removed the `"web"` script from `package.json`. Android-first only; Cookie Policy and cookie consent banner are **out of scope**. Legal pages will still be exported as Markdown files in `/legal/` for public web hosting (Google Play requirement).

---

## (f) Date of Birth / Age Collection & Age Gate

- **Current State:** Flowly collects **neither date of birth nor age** anywhere in `src/`, `client-crypto/`, `client-sdk/`, or `server/`.
- **Phase 1 Decision Recorded (DPDP Act 2023 Sec. 9):** Implemented a self-declared **18+ Yes/No age gate** at first launch (`src/app/consent.tsx`). Does **not** collect date of birth or numeric age. Selecting `"No, I am under 18"` shows a calm exit screen, stores zero personal/health data, and prevents sync account creation. Selecting `"Yes, I am 18 or older"` stores only `{ isAdultDeclared: true, declaredAt }` locally (`AgeGateRecord` inside encrypted `@flowly/state/v2`, never sent to the server).
- **Future Work Flagged:** If under-18 users are supported in a future release, verifiable parental consent must be implemented per DPDP Act 2023 Section 9 before storing any child data.

---

## Preliminary Phase 5 Audit Notes (WCAG 2.1 AA Contrast & Accessibility Baseline)

Measured contrast ratios from `src/theme/tokens.ts`:

| Pair | Current Ratio | WCAG AA Target | Status |
| :--- | :--- | :--- | :--- |
| `#1E1B19` on `#FFFFFF` (`onSurface` / card) | `17.13:1` | `4.5:1` | Pass |
| `#574144` on `#FFF8F6` (`onSurfaceVariant` / bg) | `8.91:1` | `4.5:1` | Pass |
| `#7A6368` on `#FBF2EF` (`mutedText` / low surface) | `5.00:1` | `4.5:1` | Pass |
| `#A72E4A` on `#FFD9DD` (`primary` / `primaryFixed` active tab) | `5.18:1` | `4.5:1` | Pass |
| `#FFFBFF` on `#C74762` (`onPrimaryContainer` / `primaryContainer`) | `4.55:1` | `4.5:1` | Pass (tight; darken slightly for margin) |
| `#F6FFF4` on `#567E5E` (`onTertiaryContainer` / `tertiaryContainer`) | `4.52:1` | `4.5:1` | Pass (tight; darken slightly for margin) |
| `#E8607A` on `#FFFFFF` (`rose` UI accents) | `3.29:1` | `3:1` UI / `4.5:1` text | Pass UI; **Fail small text** |
| `#FF8A7A` on `#FFFFFF` (`coral` ring arc / nutrition dot) | `2.29:1` | `3:1` UI graphics | **FAIL** |
| `#8FB996` on `#FFFFFF` (`sage` ring arc / breathing border) | `2.20:1` | `3:1` UI graphics | **FAIL** |
| `#F2C56B` on `#FFFFFF` (`gold` ring arc / mood chart dot) | `1.62:1` | `3:1` UI graphics | **FAIL** |

Other accessibility items observed for Phase 5:
- `calendar.tsx` relies on color/border style for Period / Predicted / Fertile / Today without non-color markers (icons/labels/dot patterns) inside day cells.
- `CycleRing.tsx` & `MoodTrendChart.tsx` decorative/graphic colors (`coral`, `sage`, `gold`) need deeper warm shades (`>= 3:1` against `#FFFFFF`) while remaining strictly within the rose/coral/peach/blush/sage/gold palette.
- `Illustrations.tsx` SVGs need explicit `accessible={false}` / `importantForAccessibility="no"` where decorative.
- Dynamic font scaling (`maxFontSizeMultiplier` / flexible heights instead of fixed `height` on cards/buttons) needs verification across all modals and `360dp` screens.

---

## Phase 1 Implementation Record

1. **Local Storage Encryption & Safe Migration (`src/lib/storage.ts`):**
   - Generates a random 256-bit local key stored in OS Keychain/Keystore via `expo-secure-store` (`flowly_local_state_key_v1`).
   - Encrypts all local state (`@flowly/state/v2`) using `XChaCha20-Poly1305` (`client-crypto/src/records.ts`) — zero new native modules, Expo Go compatible.
   - Safe migration reads legacy plaintext `@flowly/state/v1`, writes encrypted `v2`, verifies decryption round-trip and record counts, and **only then** deletes `v1`. If key creation or verification fails, `v1` is preserved intact.
   - Set `"allowBackup": false` under `expo.android` in `app.json` so Android Auto Backup cannot restore encrypted blobs without OS Keystore keys.
2. **Age Gate & Granular Versioned Consent (`src/app/consent.tsx`, `src/app/privacy.tsx`, `src/app/index.tsx`, `src/lib/store.ts`):**
   - Added first-launch 18+ self-declaration gate + unticked granular consent toggles (Required: local cycle data processing; Optional: local reminders; Optional: encrypted cloud sync; zero analytics/ads notice).
   - Consent is stored with `CURRENT_POLICY_VERSION = '2026-12-14-v1'` and timestamp; users are re-prompted if `policyVersion` changes.
   - Added `Settings > Privacy & Consent` (`src/app/privacy.tsx`) to inspect and withdraw any consent at any time (withdrawing reminder consent cancels scheduled local notifications; withdrawing sync consent disconnects `syncClient`).
   - Optional Encrypted Sync setup in `src/app/settings.tsx` is gated behind `consent.syncAccepted`.
3. **Reminders Default OFF & Local-Only Confirmation (`src/lib/storage.ts`, `src/app/onboarding.tsx`, `src/app/settings.tsx`, `src/features/reminders/notifications.ts`):**
   - `DEFAULT_REMINDER_SETTINGS` now defaults `periodAlertEnabled`, `dailyLogEnabled`, and `reliefReminderEnabled` to `false`.
   - Onboarding Card 4 defaults OFF with an opt-in switch; OS notification permission is requested **only** when the user enables a reminder.
   - Verified `notifications.ts` schedules local notifications only (`Notifications.scheduleNotificationAsync`); `getExpoPushTokenAsync` and `getDevicePushTokenAsync` are not called anywhere, so **zero remote push tokens are collected**.
4. **Input Purpose Lines & Claim Correction (`onboarding.tsx`, `DayLogBottomSheet.tsx`, `relief.tsx`, `mood.tsx`, `settings.tsx`):**
   - Added concise plain-language purpose lines under every data-collecting form/input.
   - Replaced the inaccurate `"never ... uploads your personal cycle logs"` text in `settings.tsx` with truthful disclosure of encrypted local storage and optional end-to-end encrypted sync.
5. **Updates & Advisories Status:**
   - `expo-updates` / EAS Update is **not installed** and not referenced in `package.json`, `package-lock.json`, or `app.json` (makes zero OTA update network requests).
   - `npm audit --omit=dev --audit-level=low` reports **6 remaining moderate advisories** (transitive dev/build dependencies `css-what` via `react-native-svg`, and `minimatch` via `@expo/fingerprint` in `expo`; fixing requires breaking downgrades via `--force`, which was intentionally skipped per instructions).

---

## Placeholders & Open Decisions Needed Before/During Phases 2–6

Please confirm these items (placeholders will be marked `[PLACEHOLDER]` until filled):
1. **Legal Entity & Contacts:** `[COMPANY_LEGAL_NAME]`, `[COMPANY_REGISTERED_ADDRESS]`, `[PRIVACY_CONTACT_EMAIL]`, `[GRIEVANCE_OFFICER_NAME]`, `[GRIEVANCE_OFFICER_EMAIL]`.
2. **Public Hosting URLs:** `[PUBLIC_PRIVACY_POLICY_URL]`, `[PUBLIC_TERMS_URL]`, `[PUBLIC_DELETE_ACCOUNT_URL]`, `[SYNC_API_BASE_URL]`.
3. **Age Policy Decision (DPDP Act Sec. 9):** *Resolved for v1:* Self-declared **18+ gate** (no DOB/age collected); under-18 parental-consent flow deferred to future release.
4. **Web Target Decision (`app.json`):** *Resolved:* `"web"` removed from `app.json` and `package.json` (Android-first; Cookie Policy out of scope).
5. **Cloud Deletion & Backup SLA:** Confirm whether `"immediate hard delete from live DB + 30-day rolling encrypted snapshot aging"` fits your operational SLA.
