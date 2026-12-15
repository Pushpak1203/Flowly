# Flowly Third-Party & Supply-Chain Register (Phase 4 & Phase 5 Update)

**Audit Date:** December 15, 2026 (Phase 4 baseline: December 14, 2026)  
**Baseline Compared Against:** Phase 0 (`b7d12ff`) -> Phase 4 (`8d1a6ae`) -> Phase 5 (`477c046` + cleanup)

---

## 1. Dependency Diff vs Phase 0 & Phase 4 (`package.json` & `package-lock.json`)

**Current `package.json` counts:** **30** runtime `dependencies`, **9** `devDependencies` (`+2` devDependencies in Phase 5), **1** local zero-dependency lint plugin (`scripts/eslint-rn-a11y.cjs`).

| Package | Change in Phases 1–5 | Maintainer / Publisher | Reason / Notes |
| :--- | :--- | :--- | :--- |
| `react-dom` | **Removed** (Phase 4) | Meta Platforms / React | Leftover web renderer from removed web target (`commit 3a43862`); unused in Android-first app. |
| `@react-navigation/bottom-tabs` | **Removed** (Phase 4) | React Navigation | Unused; `expo-router` SDK 58 bundles its own navigation core. |
| `@react-navigation/native` | **Removed** (Phase 4) | React Navigation | Unused; zero imports in `src/`. |
| `eslint-config-expo` | **Moved** from `dependencies` -> `devDependencies` (Phase 4) | Expo / 650 Industries | Dev lint config should not live in runtime `dependencies`. |
| `@types/node` | **Moved** from `dependencies` -> `devDependencies` (Phase 4) | DefinitelyTyped | Dev/Jest type definitions only; zero runtime need. |
| `@testing-library/react-native` (`14.1.1`) | **Added** to `devDependencies` (Phase 5) | Callstack | Automated React Native Testing Library accessibility assertions in `src/lib/__tests__/accessibilityAudit.test.tsx`. |
| `test-renderer` (`1.3.3`) | **Added** to `devDependencies` (Phase 5) | React / community | Required peer dependency of `@testing-library/react-native@14.1.1` for React 19 rendering in Jest. |
| `scripts/eslint-rn-a11y.cjs` (local plugin) | **Added** locally (Phase 5) | Flowly (in-repo, 0 external deps) | Enforces `no-disabled-font-scaling` and `interactive-needs-role-and-label` under ESLint 9 flat config (`eslint@^9.39.5`). `eslint-plugin-react-native-a11y` was **rejected** because `npm view eslint-plugin-react-native-a11y peerDependencies` outputs `{ eslint: '^3 \|\| ^4 \|\| ^5 \|\| ^6 \|\| ^7 \|\| ^8' }`, excluding ESLint 9. |
| All 30 runtime `dependencies` + other 7 `devDependencies` | Unchanged versions (installed via `npx expo install` / SDK 58 pinned) | Expo / Meta / Software Mansion / Paul Miller (@noble) / Poimandres (zustand) / date-fns | Zero runtime third-party dependencies added across Phases 1–5. |

### Phase 5 `devDependencies` & Transitive Additions Inventory

| Package | Exact Version | Dev-Only? | Last Modified (`npm view <pkg> time.modified`) | Install Scripts? | Licence | Why Added |
| :--- | :---: | :---: | :--- | :---: | :---: | :--- |
| `@testing-library/react-native` | `14.1.1` | **Yes** (`devDependencies`; note below on `peerOptional`) | `2026-12-01T10:42:26.975Z` | **No** (`false`) | MIT | Component & screen accessibility test runner (`accessibilityAudit.test.tsx`). |
| `test-renderer` | `1.3.3` | **Yes** (`devDependencies`; peer of RNTL) | `2026-12-07T08:12:23.093Z` | **No** (`false`) | MIT | React 19 test tree renderer required by `@testing-library/react-native@14.1.1`. |
| `react-reconciler` | `0.34.0` | **Yes** (transitive via `test-renderer`) | `2026-12-14T16:25:11.299Z` | **No** (`false`) | MIT | Transitive dependency of `test-renderer@1.3.3`. |
| `@types/react-reconciler` | `0.34.1` | **Yes** (transitive via `test-renderer`) | `2026-10-21T09:05:54.730Z` | **No** (`false`) | MIT | Type definitions pulled by `test-renderer@1.3.3`. |
| `redent` | `3.0.0` | **Yes** (transitive via RNTL) | `2022-06-26T09:41:12.754Z` (4.0.0 also 2022-06-26; >2 yrs stable string util) | **No** (`false`) | MIT | Dedents formatted test failure output for `@testing-library/react-native`. |
| `indent-string` | `4.0.0` | **Yes** (transitive via `redent`) | `2026-11-15T16:42:56.082Z` | **No** (`false`) | MIT | Transitive helper pulled by `redent@3.0.0`. |
| `strip-indent` | `3.0.0` | **Yes** (transitive via `redent`) | `2025-10-12T14:55:54.644Z` | **No** (`false`) | MIT | Transitive helper pulled by `redent@3.0.0`. |
| `min-indent` | `1.0.1` | **Yes** (transitive via `strip-indent`) | `2022-06-19T20:15:06.658Z` (>2 yrs unmaintained tiny string helper) | **No** (`false`) | MIT | Transitive helper pulled by `strip-indent@3.0.0`. |

> **Important `npm ls --omit=dev` / `peerOptional` Note:** Neither `@testing-library/react-native` nor `test-renderer` is listed in `package.json` `"dependencies"`, and neither is imported by any app source file outside `src/lib/__tests__/`. However, `expo-router@58.1.0` (a production dependency) declares an optional peer dependency (`peerOptional @testing-library/react-native >= 14.0.0`), and `@testing-library/react-native@14.1.1` declares `peerOptional jest >= 29.0.0`. When `@testing-library/react-native` is present in `node_modules/`, npm's tree solver resolves those optional peer edges from `expo-router` onto RNTL and `jest`, causing `npm ls --omit=dev --all` and `npm audit --omit=dev` to include those dev/test packages in their traversal even though Metro/EAS never bundle test packages into the production APK.

### Maintenance & Install-Scripts Audit
- **Install scripts (`package-lock.json` `hasInstallScript`):** Across all **8** Phase 5 package additions, `hasInstallScript` is **`false` (`0` new install scripts)**. Overall, only **`node_modules/@parcel/watcher`** (`@parcel/watcher@2.6.0`, dev/Metro file-watching utility pulled transitively by `@expo/metro-runtime`) defines an install script. Zero runtime mobile libraries execute `postinstall` or `preinstall` scripts.
- **Unmaintained packages (2+ years):** **0** in runtime `dependencies` (all 30 updated 2025–2026). In the new transitive Jest test tree, `redent@3.0.0` (June 2022) and `min-indent@1.0.1` (June 2022) are stable zero-IO string utilities >2 years since last publish (dev/test-only).

---

## 2. Network Audit (Client & Server)

Searched `src/`, `client-crypto/`, `client-sdk/`, and `server/src/` for `fetch`, `XMLHttpRequest`, `WebSocket`, `axios`, `Linking.openURL`, `Linking.openSettings`, `WebView`, `expo-web-browser`, and URL literals:

| File & Line | Destination / Target | Trigger | Data Sent |
| :--- | :--- | :--- | :--- |
| `src/app/(tabs)/mood.tsx:30, 35, 40, 408` | `tel:14416`, `tel:18008914416`, `tel:112` via `Linking.openURL` | **User action only** (tapping helpline inside static `"If you're struggling"` modal) | Hands phone URI to OS dialer; zero network data sent by Flowly. |
| `src/app/settings.tsx:240` | OS App Settings via `Linking.openSettings()` | **User action only** (tapping `"Open OS Settings"` when notifications denied) | Opens OS screen locally; zero network call. |
| `src/lib/syncBridge.ts:7`; `client-sdk/src/client.ts:101-676` | `EXPO_PUBLIC_SYNC_API_URL` (placeholder `https://api.flowly.example`) -> `/v1/*` endpoints | **User action only** (strictly gated on opt-in `consent?.syncAccepted` + explicit registration/login/`Sync now`/account delete) | Auth: email, HKDF-derived `authSecret` (never raw password), optional TOTP code, device label (`"Flowly Mobile"`). Sync: wrapped DEKs and client-encrypted `XChaCha20-Poly1305` ciphertexts. |
| `server/src/security/breachedPasswords.ts:58` | `https://api.pwnedpasswords.com/range/<5-hex>` | **Server opt-in (`HIBP_ENABLED=true`; defaults `false`)** on account register/password change | Only the **first 5 hex characters of SHA-1** of the client-derived auth secret (k-anonymity range check; email & full hash never sent). |
| `server/src/security/alerts.ts:28` | `config.ALERT_WEBHOOK_URL` | **Server opt-in (`ALERT_WEBHOOK_URL` unset/empty by default)** on security events | `{ service, timestamp, type, userId, ipHash, detail }` — zero emails, tokens, or health payloads. |
| `WebView` / `expo-web-browser` / `XMLHttpRequest` / `WebSocket` / `axios` | None | N/A | **0 occurrences** across repo. |

**Automatic background network calls:** **0** (app makes zero analytics, ad, telemetry, font, CDN image, or automatic cloud requests).

---

## 3. Merged Android Manifest Permissions (`npx expo config --type introspect --json`)

| Android Permission | Source | Needed for Core 5 Features? | Status & Plain-Language Explanation |
| :--- | :--- | :--- | :--- |
| `android.permission.INTERNET` | React Native / Expo base | Needed only for opt-in sync (and Expo Go/Metro dev debugging) | **Kept** (zero sync calls occur while Optional Encrypted Sync is off). |
| `android.permission.POST_NOTIFICATIONS` | `expo-notifications` AAR (Android 13+ runtime) | Optional Feature 2 (local reminders) | **Kept**; off by default; requested at runtime **only** if user turns a reminder toggle ON. |
| `android.permission.VIBRATE` | `expo-notifications` / `expo-haptics` | Features 1–4 light tactile haptics & reminder channel | **Kept** (standard vibration-only hardware trigger, zero personal data). |
| `android.permission.MODIFY_AUDIO_SETTINGS` | `expo-audio` plugin | Feature 3 relaxation soundscape playback | **Kept** for in-app audio playback (`recordAudioAndroid: false` disables `RECORD_AUDIO` and `FOREGROUND_SERVICE_MICROPHONE`). |
| `android.permission.FOREGROUND_SERVICE` & `android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK` | `expo-audio` plugin (`AudioControlsService`) | Feature 3 relaxation soundscape controls | **Kept** (`mediaPlayback` only). |
| `android.permission.READ_EXTERNAL_STORAGE` & `android.permission.WRITE_EXTERNAL_STORAGE` | Expo/RN legacy storage defaults | **No** (exports use private cache + OS `FileProvider` share sheet) | **Blocked & Removed** in `app.json` via `android.blockedPermissions` (`tools:node="remove"` verified in introspect manifest). |
| `android.permission.SYSTEM_ALERT_WINDOW` | React Native debug overlay template | Debug/Expo Go overlay only (not requested in production UX) | Documented React Native base dev-overlay entry. |

---

## 4. Expo Config Plugins & Native Modules

| Plugin / Native Module | Capabilities Accessed | Works in Expo Go? | Needs Dev Build? |
| :--- | :--- | :--- | :--- |
| `expo-router` | Client navigation & deep linking (`scheme: flowly`) | Yes | No |
| `expo-font` + `@expo-google-fonts/nunito` + `@expo/vector-icons` | Local bundled `.ttf` fonts (offline, zero font CDN fetches) | Yes | No |
| `expo-splash-screen` | Native static splash asset (`#FFF6F3`) | Yes | No |
| `expo-audio` (`recordAudioAndroid: false`) | Playback of bundled local WAV soundscape only (`RECORD_AUDIO` disabled) | Yes | No |
| `expo-asset` | Resolves bundled local soundscape/assets offline | Yes | No |
| `expo-notifications` | Local scheduled notifications only (zero push tokens collected) | Yes (local) | APK uses own channel/monochrome icon |
| `expo-haptics` | Light vibration feedback | Yes | No |
| `expo-file-system` + `expo-sharing` | Writes user-requested JSON export to cache + opens OS share sheet | Yes | No |
| `expo-secure-store` | OS Keychain / Android Keystore (stores 256-bit local key & sync tokens/DEK) | Yes | No |
| `expo-crypto` | OS CSPRNG (`ExpoCrypto.getRandomValues`) for 256-bit keys and nonces | Yes | No |
| `@react-native-async-storage/async-storage` | Persists XChaCha20-Poly1305 encrypted `@flowly/state/v2` envelope | Yes | No |
| `react-native-gesture-handler`, `react-native-reanimated`, `react-native-screens`, `react-native-safe-area-context`, `react-native-svg`, `react-native-worklets`, `expo-constants`, `expo-linking`, `expo-status-bar` | Core RN UI, animations, SVG charts/rings, screen metrics | Yes | No |
| `expo-updates` / EAS Update | **NOT INSTALLED** | Verified absent (`package.json`, `package-lock.json`, `app.json`; CNG meta-data explicitly sets `expo.modules.updates.ENABLED = "false"`). | N/A |

---

## 5. Secrets Scan (Working Tree + Git History)

- **Working tree scan (`git ls-files`):** Zero API keys, zero private keys (`BEGIN ... PRIVATE KEY`), zero hardcoded credentials. Only template placeholder URLs appear in `.env.example` and `docker-compose.yml` (`${REDIS_PASSWORD}` env var).
- **Git history scan (`git log -p` / `git log --all --full-history`):** Zero `.env`, `.pem`, `.key`, `.p8`, `.p12`, or leaked secrets in commit history.
- **`.gitignore` gap fixed (Phase 4):** `.gitignore` previously ignored `.env*.local` only; updated to ignore `.env`, `.env.*`, and `.env*.local` while preserving `!.env.example`.

---

## 6. Server Supply-Chain Audit (`/server`)

- **Direct production dependencies (`server/package.json`):** `@asteasolutions/zod-to-openapi`, `@fastify/cors`, `@fastify/helmet`, `argon2`, `drizzle-orm`, `fastify`, `ioredis`, `jose`, `otpauth`, `pg`, `pino`, `zod`.
- **Direct devDependencies:** `@types/node`, `@types/pg`, `@types/supertest`, `@vitest/coverage-v8`, `supertest`, `tsx`, `typescript`, `vitest`.
- **Audit results in `/server`:**
  - `npm audit --omit=dev --audit-level=low`: **`found 0 vulnerabilities`**.
  - Full `npm audit --audit-level=low` (dev tools): **7 vulnerabilities** (5 moderate, 2 critical) in `vitest`, `@vitest/mocker`, `tinypool` (test runner worker RCE/prototype gadget), `glob`, `minimatch` — test-suite `devDependencies` only, not included in production server builds (`dist/`). Safe fix when updating test tooling: upgrade `vitest` / `@vitest/coverage-v8` (`5.x`) and re-run Vitest suite.
- **Env defaults verified (`server/src/config.ts:25-30`):** `HIBP_ENABLED` defaults to `'false'` (`false`); `ALERT_WEBHOOK_URL` defaults optional/unset (`undefined`).
- **All possible outbound server calls:** Only `HIBP` range prefix (`api.pwnedpasswords.com/range/<5-hex>`) when `HIBP_ENABLED=true`, and webhook `POST` to `ALERT_WEBHOOK_URL` when configured.

---

## 7. Root Production & `omit=dev` Advisories (`npm audit --omit=dev`)

| Advisory / Package | Severity | Chain | Reachable at Runtime? | Safe Upgrade Path |
| :--- | :---: | :--- | :--- | :--- |
| `css-what` `2.0.0 - 8.0.0` (3 advisories: GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff -> `css-what`, `css-select`, `react-native-svg`) | Moderate | `css-what` -> `css-select` -> `react-native-svg` | **No** in practice (parses only Flowly's bundled JSX `<Svg>` styles, never untrusted external CSS/SVG selectors). | Do **not** run `--force` (would downgrade `react-native-svg` to `10.0.0`, breaking SDK 58). Monitor Expo SDK / `react-native-svg` upstream patch updating `css-select` / `css-what`. |
| `minimatch` `7.0.0 - 11.0.7` (2 advisories: GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4 -> `minimatch`, `@expo/fingerprint`, `expo`) | Moderate | `minimatch` -> `@expo/fingerprint` -> `expo` | **No** (CLI/EAS build-time fingerprinting only; never bundled into device app). | Do **not** run `--force` (would downgrade `expo` to `52.0.49`). Monitor Expo SDK patch updating `@expo/fingerprint`. |
| `glob` `<= 14.0.5` & `minimatch` (17 new entries under `--omit=dev` in Phase 5: `glob`, `test-exclude`, `babel-plugin-istanbul`, `babel-jest`, `jest`, `jest-cli`, `jest-config`, `jest-runner`, `jest-runtime`, `jest-circus`, `jest-snapshot`, `jest-resolve-dependencies`, `@jest/*`) | Moderate | `expo-router` (`peerOptional`) -> `@testing-library/react-native` (`peerOptional`) -> `jest` -> `glob` / `test-exclude` | **No** (Jest test runner dev-tree only; surfaced under `--omit=dev` solely because `expo-router@58.1.0` declares optional peer dependency on RNTL). | Update `jest` when `glob > 14.0.5` is supported upstream; zero runtime exposure on Android. |

---

## 8. Third-Party Register Summary

| Package / Service | Purpose | Data Received | Action |
| :--- | :--- | :--- | :--- |
| Core React Native + Expo SDK 58 runtime (`expo`, `react`, `react-native`, `expo-router`, `expo-splash-screen`, `expo-status-bar`, `expo-constants`, `expo-linking`, `react-native-screens`, `react-native-safe-area-context`, `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets`, `react-native-svg`, `zustand`, `date-fns`) | Local UI, animations, SVG graphics, navigation, local state & date math | None transmitted externally | **Keep** |
| Bundled fonts & icons (`expo-font`, `@expo-google-fonts/nunito`, `@expo/vector-icons`) | Local typography & icons bundled as `.ttf` | None (offline assets) | **Keep** |
| Local crypto & Keystore (`expo-crypto`, `expo-secure-store`, `@noble/ciphers`, `@noble/hashes`) | Local key generation, `XChaCha20-Poly1305` encryption, optional Argon2id KEK derivation | Encryption keys & tokens stay on-device | **Keep** |
| `@react-native-async-storage/async-storage` | Stores encrypted `@flowly/state/v2` ciphertext blob | Ciphertext envelope only | **Keep** |
| `expo-notifications` | Local on-device reminder scheduling (Android 13+ `POST_NOTIFICATIONS`) | User reminder settings locally; zero remote push tokens | **Keep** |
| `expo-audio`, `expo-asset`, `expo-haptics` | Offline relaxation WAV playback & light haptics | Local audio asset only (`recordAudioAndroid: false`) | **Keep** |
| `expo-file-system`, `expo-sharing` | User-initiated local JSON export via OS share sheet | User-initiated export file | **Keep** |
| `react-dom`, `@react-navigation/bottom-tabs`, `@react-navigation/native` | Unused web / redundant navigation deps | N/A | **Removed** (Phase 4) |
| `eslint-config-expo`, `@types/node`, `@testing-library/react-native`, `test-renderer` (+ transitives), local `scripts/eslint-rn-a11y.cjs` | Dev lint, type defs & React Native accessibility test tooling (`eslint-plugin-react-native-a11y` rejected due to ESLint <= 8 peer range) | None at runtime (Jest/ESLint dev tooling only) | **Keep in `devDependencies` / local scripts only** |
| Optional Sync Backend (`fastify` + PostgreSQL + Redis hosted at `[HOSTING_PROVIDER_AND_REGION]`) | Optional cross-device encrypted backup | Email, HKDF auth verifier, device label, HMAC IP hash, opaque ciphertexts (only on opt-in) | **Keep** (strictly opt-in) |
| Have I Been Pwned API (`api.pwnedpasswords.com`, server `HIBP_ENABLED`) | Optional breached-password prefix check | 5-hex SHA-1 prefix of client auth secret (default `false`) | **Keep** (documented; default off) |
| Security Alert Webhook (`ALERT_WEBHOOK_URL`) | Optional operator security alerts | Non-sensitive `{ type, userId, ipHash }` (default unset) | **Keep** (documented; default unset) |
