# Flowly Compliance & Privacy Audit Report

**Status:** Phase 4 Complete; Age Consent Requirement Removed (Awaiting Review — Uncommitted)  
**Audit Date:** December 15, 2026  
**Primary Jurisdiction:** India (Digital Personal Data Protection Act, 2023; CCPA Guidelines for Prevention and Regulation of Dark Patterns, 2023)  
**Secondary Design Target:** GDPR extensibility; Google Play Android distribution & Expo Go testing  

---

## Phase 0 Summary

Flowly is currently a local-first Expo (React Native) menstrual cycle companion (`src/`) paired with an optional end-to-end encrypted (E2EE) sync SDK (`/client-crypto`, `/client-sdk`) and Fastify/PostgreSQL backend (`/server`). No ad SDKs, third-party analytics, or crash-reporting SDKs are present, and no fabricated testimonials or reviews exist.

However, **several critical DPDP Act, Dark Patterns, Google Play, storage-encryption, and accessibility gaps were found** and must be addressed in Phases 1–6 before release:
1. **No first-launch granular consent flow** (`onboarding.tsx` goes straight to cycle inputs; `periodAlertEnabled` and `dailyLogEnabled` default to `true`).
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

## (f) Date of Birth / Age Collection

- **Current State:** Flowly does **not** ask for, collect, or verify age, age range, or date of birth anywhere in `src/`, `client-crypto/`, `client-sdk/`, or `server/`.
- **Product Decision Recorded:** Any earlier experimental age gate was completely removed (`consent.tsx`, `storage.ts`, `store.ts`, `privacy.tsx`, `index.tsx`). Flowly opens directly to granular tracking/notification/sync consent without age checks. See **Known Legal Risk (Requires Legal Review)** below.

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
2. **Granular Versioned Consent (`src/app/consent.tsx`, `src/app/privacy.tsx`, `src/app/index.tsx`, `src/lib/store.ts`):**
   - Added first-launch unticked granular consent toggles (Required: local cycle data processing; Optional: local reminders; Optional: encrypted cloud sync; zero analytics/ads notice).
   - Consent is stored with `CURRENT_POLICY_VERSION` (`2026-12-15-v3`) and timestamp; users are re-prompted when `policyVersion` changes. Note legacy persisted blobs containing an obsolete `ageGate` property migrate cleanly without error via `normalizePersistedData` in `src/lib/storage.ts`.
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

## Phase 1 Fixes Record (Committed as `Phase 1 fixes`)

1. **CSPRNG Source Verification (`client-crypto/src/random.ts`):**
   - Local state key (`generateDek()` -> `LOCAL_KEY_ALIAS`), sync DEK (`generateDek()`), recovery key (`generateRecoveryKey()`), and XChaCha20-Poly1305 nonces (`encryptRecord()`) all use `randomBytes()` in `client-crypto/src/random.ts`.
   - Updated `client-crypto/src/random.ts` to prefer `expoCrypto.getRandomValues(new Uint8Array(length))` first (`expo-crypto` `~58.0.9`, already installed in `package.json`), which calls native `ExpoCrypto.getRandomValues` (Android `SecureRandom` / iOS `SecRandomCopyBytes`) directly on Hermes in both Expo Go and EAS release APK builds—bypassing even `getRandomBytes()`'s `__DEV__` remote-debugger fallback. Falls back to `globalThis.crypto.getRandomValues` in pure Node/Jest environments where native `expo-crypto` is not loaded.
2. **Encrypted Vault Recovery Screen (`src/lib/storage.ts`, `src/lib/store.ts`, `src/app/recovery.tsx`, `src/app/index.tsx`, `src/app/(tabs)/_layout.tsx`):**
   - Added typed `StorageDecryptionError` (`'missing_key' | 'corrupt_blob'`). `loadPersistedData()` no longer falls back to `INITIAL_PERSISTED_DATA` or overwrites `@flowly/state/v2` if decryption fails when `v2` is present.
   - `hydrate()` catches `StorageDecryptionError`, sets `recoveryError` in Zustand, leaves `v2` untouched, and `IndexGate` / `TabsLayout` redirect to `/recovery`.
   - `recovery.tsx` explains why reading failed and provides **"Try again"** plus a separate confirmed **"Erase and start fresh"** modal (`eraseCorruptLocalDataAndReset`).
3. **Required Local Processing Consent Withdrawal (`src/lib/store.ts`, `src/app/privacy.tsx`, `src/app/(tabs)/_layout.tsx`):**
   - Withdrawing `coreProcessingAccepted` immediately resets computed predictions, cancels all scheduled local notifications, clears `remindersAccepted` if active, logs out sync sessions if active, blocks all tracking/onboarding mutations (`completeOnboarding`, `logPeriodStarted`, `logPeriodEnded`, `upsertDailyLog`, `updateReminderSettings`), and redirects to `/consent`.
   - The withdrawal confirmation modal in `privacy.tsx` explains exactly what stops and offers both **"Withdraw & stop processing"** and confirmed **"Delete all my local data now"**.
4. **Cloud Sync Consent Withdrawal & Hard Account Deletion (`src/lib/store.ts`, `src/app/privacy.tsx`, `src/app/settings.tsx`):**
   - Withdrawing `syncAccepted` while signed in opens a withdrawal modal explaining that signing out keeps previously uploaded encrypted records on the server until deleted, and offers **"Delete my cloud data now"** (re-authenticates via email/password + `"DELETE"` confirmation and calls `syncClient.deleteCloudAccount` -> `DELETE /v1/account`) alongside **"Sign out only (cloud data stays)"**.
   - If the user chooses `"Sign out only"`, `Privacy & Consent` and `Settings` show a persistent `"Cloud data remains until deleted"` banner with a direct **"Delete my cloud data now"** action.
5. **Storage & Crypto Tests (`src/lib/__tests__/storageMigration.test.ts`):**
   - Removed the `expo-crypto` mock completely (`randomBytes` runs real `globalThis.crypto.getRandomValues` under Node/Jest).
   - Non-crypto native RN/Expo import shims remaining in `storageMigration.test.ts` (`@react-native-async-storage/async-storage`, `expo-file-system`, `expo-sharing`, `expo-secure-store`, `expo-notifications`, `react-native`, `expo/virtual/env`) exist solely so top-level module imports resolve in Jest's `node` testEnvironment while testing real storage/store logic via in-memory stores.
   - Added a test verifying `savePersistedData` ciphertext decrypts directly via `@noble/ciphers/chacha.js` `xchacha20poly1305` (zero mocked crypto), plus tests for `StorageDecryptionError`, `hydrate` recovery state, core-consent mutation blocking, and sync-withdrawal hard deletion vs retained-notice flows.

---

## Phase 2 Implementation Record (Legal Pages & Disclaimers)

- **Structured Source & Markdown Exports:** Created `src/content/legal.ts` and exported matching Markdown files `/legal/privacy-policy.md`, `/legal/terms-of-service.md`, `/legal/medical-disclaimer.md`, plus Google Play Data Safety draft `/legal/play-data-safety-draft.md`.
- **Static Tracker-Free Hosted HTML Site (`/legal/site/`):** Generated `index.html`, `privacy-policy.html`, `terms-of-service.html`, and `medical-disclaimer.html` with inline CSS only (zero JavaScript, zero cookies, zero analytics, zero external fonts/images).
- **In-App Routes & Banners:** Added Expo Router routes `/privacy-policy`, `/terms`, and `/medical-disclaimer` via shared `src/components/LegalDocumentScreen.tsx`; linked them from `/consent` (prior to acceptance), `Settings`, `Settings > Privacy & Consent`, and the Optional Encrypted Sync setup modal. Added `MedicalDisclaimerBanner` linking to `/medical-disclaimer` across all 5 core tabs (`index.tsx`, `calendar.tsx`, `relief.tsx`, `mood.tsx`, `nutrition.tsx`).
- **Policy Version Bump & Re-Consent:** Bumped `CURRENT_POLICY_VERSION` to `'2026-12-14-v2'` and added a `"What changed"` notice on `/consent` whenever an existing consent record predates `'2026-12-14-v2'`.

---

## CLAIMS TRACE (Phase 2 Legal & Data-Handling Statements -> Code Proof)

| Policy / UI Claim | Verified File & Line Evidence |
| :--- | :--- |
| Flowly does not ask for or verify the user's age, stores no age/DOB fields, keeps data on-device by default, and offers opt-in sync deletion (`DELETE /v1/account` or `[CONTACT_EMAIL]`). | `src/app/consent.tsx:1-340`; `src/lib/storage.ts:41-65, 114-145`; `server/src/routes/account.ts:70-108`. |
| Cycle defaults, period history, daily logs (`flow`, `symptoms`, `mood`, `painLevel`, `notes`), reminder settings, and craving swaps power local features without requiring an account. | `src/lib/storage.ts:21-65`; `src/app/onboarding.tsx:70-76`; `src/features/tracking/DayLogBottomSheet.tsx:168-300`; `src/app/(tabs)/relief.tsx:117-146`; `src/app/(tabs)/mood.tsx:110-156`; `src/app/(tabs)/nutrition.tsx:19, 226-232`. |
| Local `@flowly/state/v2` health entries, notes, and consent are encrypted on-device with `XChaCha20-Poly1305` and a 256-bit key held in `expo-secure-store` (`flowly_local_state_key_v1`); `android.allowBackup` is `false`. | `src/lib/storage.ts:68-73, 169-202, 269-287`; `client-crypto/src/records.ts:38-59`; `app.json:19` (`"allowBackup": false`). |
| Decrypting failure (`@flowly/state/v2` missing key or corrupted blob) shows a recovery screen (`Try again` / `Erase and start fresh`) instead of starting blank or overwriting. | `src/lib/storage.ts:182-270`; `src/lib/store.ts:144-164`; `src/app/recovery.tsx:14-141`; `src/app/index.tsx:28-30`. |
| Flowly includes zero ad SDKs, zero analytics SDKs, zero crash reporters, zero remote push tokens, and `expo-updates` is not installed. | `package.json:13-49`; `src/features/reminders/notifications.ts:1-215` (local `scheduleNotificationAsync` only; zero push token calls); `Select-String` returned 0 matches for `expo-updates`/`getExpoPushTokenAsync`. |
| When cloud sync is enabled, raw login password is never sent (HKDF `deriveAuthSecret` on device), and records are encrypted on-device (`DEK` in `expo-secure-store`, `KEK` via Argon2id+HKDF from E2EE passphrase) before upload; server stores only wrapped key envelopes and `ciphertext`/`nonce`. | `client-crypto/src/keys.ts:41-83, 102-238`; `client-sdk/src/client.ts:205-291, 407-500`; `server/src/routes/sync.ts:34-69, 87-140`; `server/src/db/schema.ts:92-130`. |
| Server still sees email, HMAC-hashed IP (`ipHash`), encrypted record IDs/timestamps/sizes, device labels, sync timing, and audit event types; request bodies/tokens/ciphertexts are redacted and emails masked in Pino logs. | `server/src/db/schema.ts:21-56, 112-142`; `server/src/app.ts:27-30, 94-109`; `server/src/logger.ts`; `server/src/routes/auth.ts:13`. |
| Optional server HIBP check (only when `HIBP_ENABLED=true`) sends 5-hex SHA-1 prefix of the client auth secret; optional alert webhook (only when `ALERT_WEBHOOK_URL` set) sends `{ type, userId, ipHash }` only. | `server/src/security/breachedPasswords.ts:27-60`; `server/src/security/alerts.ts:16-43`; `server/src/config.ts:25-30`. |
| Granular consents start unticked; withdrawing core processing halts mutations/predictions/alerts and offers local deletion; withdrawing sync signs out and offers hard delete via `DELETE /v1/account`; JSON export available locally and via `/v1/account/export`. | `src/app/consent.tsx:35-38`; `src/lib/store.ts:242-360`; `src/app/privacy.tsx:57-115, 240-540`; `client-sdk/src/client.ts:659-676`; `server/src/routes/account.ts:21-108`; `src/lib/storage.ts:320-354`. |
| Hosted static legal HTML pages (`/legal/site/*.html`) load no external fonts, scripts, images, cookies, or trackers. | `legal/site/index.html`, `legal/site/privacy-policy.html`, `legal/site/terms-of-service.html`, `legal/site/medical-disclaimer.html` (verified inline `<style>` only, zero `<script>`, zero external `http/https` asset links). |

---

## Known Legal Risk & Items Needing Legal Review

> **Known Legal Risk (Requires Legal Review):** Age consent and age checking were removed by product decision—Flowly does not ask for or verify the user's age, and users of any age can run the app. Menstrual health data is sensitive personal data. Open items requiring qualified legal counsel review before launch:
> 1. **DPDP Act 2023 child-data provisions (India):** Assess Section 9 obligations where no age check or guardian workflow is enforced for minors accessing health tracking or optional cloud sync.
> 2. **Google Play Families policy & Target Audience declaration:** Operator must choose and validate the Play Console target-audience age-band declaration accurately without claiming age restrictions that the app does not enforce.
> 3. **COPPA (US) and GDPR-K (EU):** If Flowly is reachable from the US or EU/EEA, evaluate COPPA and GDPR Article 8 applicability when no age check is present.
> *(Note: Flowly makes no claim of compliance with these child-privacy statutes pending legal review.)*

The following additional items **require qualified legal counsel review** before Google Play submission:
1. **Grievance Redressal & Breach Notification Notices:** Verify DPDP Act notice wording in `legal/privacy-policy.md`.
2. **Jurisdiction, Governing Law, and Liability Clauses:** Fill `[GOVERNING_LAW_AND_COURTS]` and review limitation-of-liability / warranty waivers under Indian Contract Act & Consumer Protection Act (CCPA) rules in `legal/terms-of-service.md`.
3. **Retention Periods & Deletion SLA:** Confirm concrete numbers for `[RETENTION_PERIODS]` (active accounts, inactive accounts, security `audit_events`, and rolling database backups) and `[DELETION_SLA_DAYS]` in `legal/privacy-policy.md`.
4. **Medical Device Boundary & Disclaimers:** Verify that India CDSCO / app-store software-as-a-medical-device (SaMD) wellness carve-outs are satisfied by `legal/medical-disclaimer.md` and UI wording (especially `"High/Medium/Low confidence"` and irregularity `"consider consulting a doctor"` notes).
5. **Cross-Border Transfers & Hosting:** Confirm `[HOSTING_PROVIDER_AND_REGION]` (e.g., AWS `ap-south-1` Mumbai), whether optional `HIBP_ENABLED` or `ALERT_WEBHOOK_URL` transfers metadata outside India, and whether GDPR Articles 6/9 disclosures are needed at launch.

---

## Placeholders Required Before Release

Every placeholder below appears across `/legal/*.md`, `/legal/site/*.html`, and `src/content/legal.ts` and must be replaced before public hosting:
1. `[COMPANY_LEGAL_NAME]`
2. `[CONTACT_EMAIL]`
3. `[GRIEVANCE_OFFICER_NAME_AND_EMAIL]`
4. `[REGISTERED_ADDRESS]`
5. `[HOSTING_PROVIDER_AND_REGION]`
6. `[GOVERNING_LAW_AND_COURTS]`
7. `[DELETION_SLA_DAYS]`
8. `[RETENTION_PERIODS]`

*(Additional deployment config placeholders from Phase 0: `[PUBLIC_PRIVACY_POLICY_URL]`, `[PUBLIC_TERMS_URL]`, `[PUBLIC_DELETE_ACCOUNT_URL]`, `[SYNC_API_BASE_URL]`.)*

### Resolved Product Decisions
- **Age Consent Policy:** Age confirmation / age checking removed by product decision (`consent.tsx`, `storage.ts`); see **Known Legal Risk** above (`requires legal review`).
- **Web Target (`app.json`):** Removed `"web"` and `"web"` npm script; Android-first only; Cookie Policy & banner out of scope.

---

## Phase 3 Record: Dark Patterns, Fake Content & Unsupported Claims

### A. Dark Patterns Audit Table (CCPA Dark Patterns Guidelines 2023 + Privacy Practice)

| Location (`file:line`) | Pattern | Fix | Before Text | After Text |
| :--- | :--- | :--- | :--- | :--- |
| `src/features/reminders/notifications.ts:35, 148-151` | Lock-screen health/period disclosure | Replaced Android channel name and scheduled notification titles/bodies with completely neutral non-health phrasing (`Reminder from Flowly`) | `"Flowly Cycle Reminders"` / `"Your next period window begins in about ..."` | `"Flowly Reminders"` / `"You have an upcoming scheduled check-in."` |
| `src/features/reminders/notifications.ts:169-170, 186-187` | Sensitive cue text on lock screen | Neutralized daily check-in and self-care prompts | `"Daily Flowly check-in: How is your body and heart feeling today?"` | `"Reminder from Flowly: Take a quiet moment whenever you are ready."` |
| `src/app/onboarding.tsx:310-335` | Optional step missing equally visible Skip button | Added explicit `"Skip (keep off)"` button on Card 4 (`Period reminder (optional)`) with reminders defaulting OFF | Switch only (off by default, no Skip button) | `"Optional — skipped by default..."` + `"Skip (keep off)"` pill button |
| `src/app/settings.tsx:213-235` | Re-prompting after notification permission refusal (nagging) | Hid `"Allow notifications"` button once `permission === 'denied'`; kept only a calm status note + optional `"Open OS Settings"` action | `"Allow notifications"` shown even when `denied` | Shows `"Allow notifications"` only when `permission === 'unknown'`; when `denied`, shows `"Open OS Settings"` only |
| `src/app/consent.tsx:16-30` | Interface interference / pre-ticked defaults | All consent toggles unticked (`false`) by default; Legal links accessible prior to acceptance | (Implemented in Phase 1 + age check removed post-Phase 4) | All switches start `false` |
| All screens & content JSONs | Streaks / guilt copy / confirmshaming / disguised ads | Verified zero streaks (`"missed X days"`, `"broke streak"`), zero confirmshaming, zero urgency countdowns, and zero ads across all app/store files | None introduced | Verified absent (`claimsAudit.test.ts`) |

### B. Fake Content Re-Verification
- Re-checked `src/`, `app.json`, `README.md`, `legal/`, and `store-listing/`: **0 testimonials, 0 user ratings/reviews, 0 fabricated user counts (`"trusted by X"`), 0 fake badges, 0 stock user photos, and 0 invented statistics**.

### C. Unsupported Claims, Prediction Qualifiers, Red Flags & Helpline
- Full claim-by-claim log documented in [CLAIMS_REGISTER.md](./CLAIMS_REGISTER.md) with `needs professional review` placeholders (`[CLINICAL_REVIEWER_NAME]`, `[NUTRITION_REVIEWER_NAME]`).
- Hid all `"fertile"` / `"ovulation"` estimates behind an OFF-by-default Settings toggle (`"Show estimated fertile window (not for contraception)"`) in [settings.tsx](./src/app/settings.tsx), [CycleRing.tsx](./src/components/CycleRing.tsx), and [calendar.tsx](./src/app/(tabs)/calendar.tsx); when turned on, displays same-screen `"not contraception and not for fertility planning"` qualifiers.
- Added static `"When to see a doctor"` red-flag cards to cycle screens (`index.tsx`, `calendar.tsx`) and pain relief (`relief.tsx`), flagged for `[CLINICAL_REVIEWER_NAME]` (unreviewed).
- Added static non-triggered `"If you're struggling"` support card + modal on [mood.tsx](./src/app/(tabs)/mood.tsx) with tappable `tel:` links for MoHFW Tele-MANAS (`14416`, `1-800-891-4416`) and Emergency (`112`) (verified 2026-12-14 against Ministry of Health releases).
- Added explicit `"If you lose both your passphrase and your recovery key, your cloud data cannot be recovered by us."` warning before enabling sync on [consent.tsx](./src/app/consent.tsx).
- Audited sync key recovery: `unlockWithRecoveryKey` unwraps DEK locally; the server never receives a decryption key, so `"end-to-end encrypted"` stays verified alongside explicit server metadata visibility notes (`email, hashed IP, ciphertext sizes, timestamps, audit events`).

### D. Store Listing & Social Guidance
- Created [store-listing/google-play-draft.md](./store-listing/google-play-draft.md) (built strictly from `keep` claims) and [store-listing/social-post-guidance.md](./store-listing/social-post-guidance.md).
- Added [src/lib/__tests__/claimsAudit.test.ts](./src/lib/__tests__/claimsAudit.test.ts) blocking banned health/accuracy/security phrases and lock-screen medical terms in CI.

---

## Phase 4 Implementation Record (Third-Party & Supply-Chain Audit)

Full register documented in [THIRD_PARTY_REGISTER.md](./THIRD_PARTY_REGISTER.md):
1. **Dependencies Cleaned (`package.json` + `package-lock.json`):** Removed unused `react-dom`, `@react-navigation/bottom-tabs`, and `@react-navigation/native` (11 packages removed); moved `eslint-config-expo` and `@types/node` out of runtime `dependencies` into `devDependencies`. Zero unmaintained dependencies (`2+` years); only `@parcel/watcher@2.6.0` (dev Metro watcher) has an install script.
2. **Zero Automatic Network Calls:** Verified `fetch`, `Linking.openURL`, `WebView`, `XMLHttpRequest`, `WebSocket`, and `axios` across client and server; only user-initiated `tel:` dialer handoffs, user-triggered OS Settings link, and consent-gated E2EE `/v1/*` sync calls exist.
3. **Android Permissions Minimized (`app.json`):** Inspected `npx expo config --type introspect --json`; added `android.blockedPermissions` for `READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE` (`tools:node="remove"` verified), kept `recordAudioAndroid: false`, confirmed `expo-updates` is absent (`ENABLED="false"` in CNG), and documented every kept permission (`INTERNET`, `POST_NOTIFICATIONS`, `VIBRATE`, `MODIFY_AUDIO_SETTINGS`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`) in `legal/privacy-policy.md` and `legal/play-data-safety-draft.md`.
4. **Secrets & `.gitignore`:** Scanned working tree and git history (zero leaked credentials/keys/env files); strengthened `.gitignore` to ignore `.env` and `.env.*` while preserving `!.env.example`.
5. **Advisories:** Server `npm audit --omit=dev` = **0 vulnerabilities** (`7` dev-only advisories in `vitest`/`tinypool`/`glob`/`minimatch`). Root `npm audit --omit=dev` = **6 moderate advisories** (`css-what` via `react-native-svg` CSS parsing of local JSX SVGs; `minimatch` via `@expo/fingerprint` CLI/build fingerprinting tool — neither reachable via untrusted runtime input; documented safe upgrade paths without `--force`).

---

## Phase 5 Implementation Record (Accessibility & WCAG 2.2 AA Contrast Audit)

### 1. Verification Boundary (Automated vs. Manual)
> Automated checks cannot prove end-to-end accessibility compliance. Do not claim `"WCAG AA compliant"` anywhere. `"Designed to meet WCAG 2.2 AA"` is logged in [CLAIMS_REGISTER.md](./CLAIMS_REGISTER.md) as **unverified** until the user completes the physical-device test script in [ACCESSIBILITY_CHECKLIST.md](./ACCESSIBILITY_CHECKLIST.md).

- **Verified by script / automated tests:**
  - `node scripts/contrast-audit.mjs --strict` and `src/lib/__tests__/contrastAudit.test.ts`: **44 / 44** real foreground/background, UI icon, SVG ring/chart, border, focus-ring, pressed, selected, and error color pairings pass WCAG 2.2 AA (`>= 4.5:1` text, `>= 3.0:1` UI/SVG/borders/focus indicators) inside the warm rose/coral/peach/blush/sage/gold palette (zero blue/purple, `paletteAudit.test.ts`), and **0 hard-coded colors** remain outside `src/theme/tokens.ts`.
  - `src/lib/__tests__/accessibilityAudit.test.tsx` (`@testing-library/react-native`): verifies every screen and component contains zero `allowFontScaling={false}`, all interactive `Pressable`/`FocusablePressable`/`Switch` elements have `accessibilityRole` + label/text, decorative SVG illustrations are hidden (`accessible={false}` + `importantForAccessibility="no-hide-descendants"`), `CycleRing` exposes one summary `image` label respecting `showFertileWindow`, `RoseSlider` exposes `48x48dp` single-pointer `−`/`+` steppers outside the `adjustable` track, `ToastBanner` calls `AccessibilityInfo.announceForAccessibility`, `MoodScreen` helpline buttons announce both the number and `"Opens phone dialer."`, `ConsentScreen` exposes `disabled` state when required consent is off, and screen/section headings carry `accessibilityRole="header"`.
  - `npx expo lint` with custom ESLint 9 flat-config rules (`scripts/eslint-rn-a11y.cjs`): blocks `allowFontScaling={false}` and interactive pressables missing `accessibilityRole`/`accessibilityLabel`. (`eslint-plugin-react-native-a11y@3.5.1` could not be installed because its peerDependency `eslint <= 8` conflicts with Expo SDK 58's `eslint@^9.39.5`.)
- **Needs manual verification on physical Android device (`ACCESSIBILITY_CHECKLIST.md`):**
  - End-to-end Android TalkBack navigation, focus trap/return (`useModalFocus` / `accessibilityViewIsModal`), Switch Access & Bluetooth keyboard focus traversal, physical 200% font-scale visual inspection in portrait & landscape, `tel:` dialer handoff, and OS Reduce Motion behavior (`CycleRing`, `BreathingExerciseModal`, `SkeletonCard`, `mood.tsx`).

### 2. Before / After WCAG 2.2 AA Contrast Table (`scripts/contrast-audit.mjs`)

| Pair & Location | Threshold | Before Ratio (Status) | After Ratio (Status) | Token Fix Applied (`src/theme/tokens.ts`) |
| :--- | :---: | :---: | :---: | :--- |
| `onPrimaryFixed` on `primaryContainer` | 4.5:1 | 3.67:1 (FAIL) | **5.41:1** (`onPrimaryContainer` `#FFFFFF` on darkened `#B83A5A`) | Darkened `primaryContainer` `#C74762` -> `#B83A5A`; paired text `onPrimaryContainer` `#FFFFFF` |
| `onTertiaryContainer` on `tertiaryContainer` (Grounding CTA, `mood.tsx`) | 4.5:1 | 4.52:1 (borderline) | **5.60:1** (PASS) | Darkened `tertiaryContainer` `#567E5E` -> `#486F50` |
| `rose` (`#E8607A`) SVG arc on card `#FFFFFF` (`CycleRing.tsx`) | 3.0:1 | 3.24:1 / 2.78:1 on `#F5ECE9` (FAIL) | **4.64:1 / 3.99:1** (PASS) | Added `roseRing: '#CF3F5E'` for ring/chart strokes |
| `sage` (`#8FB996`) SVG arc on card / track (`CycleRing.tsx`, `MoodTrendChart.tsx`) | 3.0:1 | 2.20:1 / 1.89:1 (FAIL) | **5.32:1 / 4.57:1** (PASS) | Added `sageRing: '#497552'` |
| `gold` (`#F2C56B`) SVG arc on card / track (`CycleRing.tsx`, `MoodTrendChart.tsx`) | 3.0:1 | 1.62:1 / 1.39:1 (FAIL) | **4.95:1 / 4.26:1** (PASS) | Added `goldRing: '#9A650C'` |
| `coral` (`#FF8A7A`) SVG arc & slider fill (`CycleRing.tsx`, `RoseSlider.tsx`, `index.tsx`) | 3.0:1 | 2.29:1 / 1.97:1 (FAIL) | **4.81:1 / 4.14:1** (PASS) | Added `coralRing: '#C24B3C'` (track `#EDE2DF` ratio `3.92:1`) |
| Focus indicator ring on card / background (`FocusablePressable.tsx`) | 3.0:1 | None existed | **6.70:1 / 6.39:1** (PASS) | Added `focusRing: '#A72E4A'` (`2px` border on focus) |
| `outlineVariant` / `rgba(222,191,194,0.5)` input & pill borders (`settings.tsx`, `privacy.tsx`, `DayLogBottomSheet.tsx`, `onboarding.tsx`, `index.tsx`) | 3.0:1 | 1.29:1 – 1.54:1 (FAIL) | **4.06:1 / 4.48:1** (PASS) | Switched interactive borders from `outlineVariant`/rgba to `palette.outline` (`#8A7173`) |
| `Switch` off-track vs white card (`RoseSwitch.tsx`) | 3.0:1 | 1.29:1 (FAIL) | **4.48:1** (PASS) | Added `1.5px` `palette.outline` track border when OFF |
| `coralRing` meal slot label on `surfaceContainerLow` (`nutrition.tsx:227`) | 4.5:1 | 4.36:1 (FAIL in audit) | **5.85:1** (PASS) | Kept high-contrast `palette.secondary` (`#9E3B2E`) on `surfaceContainerLow` |
| Disabled buttons (`consent.tsx` CTA, `onboarding.tsx` date pill, etc.) | Exempt | Dimmed + missing state | Exempt + `accessibilityState={{ disabled }}` | Exposed programmatic disabled state + higher-contrast label (`onSurfaceVariant`) |

### 3. Enlarged Touch Targets (`>= 48x48dp`) & Non-Color Cues
- `src/app/(tabs)/calendar.tsx`: Enlarged calendar day cell touch target (`dayCircle`) from `height: 40` to `minWidth: 44, minHeight: 48` with `hitSlop={4}` inside `minHeight: 52` slots; added non-color indicators (`●` logged period, `◦` predicted period, `✦` estimated fertile when toggled on, `•` other logged entries, crisp `2px` border for Today) in both cells and legend.
- `src/components/RoseSlider.tsx`: Added explicit `48x48dp` single-pointer `−` / `+` stepper buttons alongside the slider track and separated the `adjustable` track from the 10-across tick dots (`minHeight: 48`, `minWidth: 28`, `hitSlop`) so screen readers can focus every control without trapping.
- `src/app/onboarding.tsx`: Replaced raw RN `<Switch>` with `<RoseSwitch>` (`minWidth: 56, minHeight: 48`).
- `src/app/(tabs)/_layout.tsx`, `DayLogBottomSheet.tsx`, `relief.tsx`, `mood.tsx`, `nutrition.tsx`: Removed `numberOfLines={1}` / `numberOfLines={2}` text truncation, stacked two-column nutrition cards cleanly at font scale `>= 1.35`, and enabled `flexWrap` on pill rows/modal actions for 200% font scaling and landscape scrolling.
