# Flowly

Flowly is a warm, local-first menstrual cycle companion built with Expo (SDK 58), React Native, TypeScript, Expo Router, and Zustand from Google Stitch project `10546345320036840325`.

- **Local-first encrypted storage, zero analytics:** Cycle history, symptoms, moods, and consent preferences are stored encrypted on your device (`@flowly/state/v2`, `XChaCha20-Poly1305` with a 256-bit key in `expo-secure-store`). Optional end-to-end encrypted sync is off by default and requires explicit opt-in consent. Zero ad SDKs or analytics trackers.
- **Medical disclaimer:** Cycle predictions, phases, pain relief exercises, and food ideas are statistical estimates and general wellness suggestions only—not a medical device, contraception, fertility planning, or medical diagnosis/treatment.
- **Strict warm botanical palette:** Rose (`#E8607A`), Deep Rose (`#B83A5A`), Coral (`#FF8A7A`), Peach (`#FFD9C7`), Blush (`#FFF6F3`), Sage (`#8FB996`), Gold (`#F2C56B`), and Warm Charcoal (`#3B2A2E`) with **zero blue or purple** anywhere in the UI or native defaults.

---

## Running in Expo Go

```bash
npm install
npx expo start
```

Scan the QR code with **Expo Go** on Android or iOS. All libraries used (`expo-router`, `expo-notifications`, `expo-audio`, `expo-haptics`, `expo-file-system`, `expo-sharing`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`, `@react-native-async-storage/async-storage`, `@expo-google-fonts/nunito`) are Expo Go compatible—no custom dev client is required.

### Expo Go vs Built APK Differences

- **Local notifications (`expo-notifications`):** In Expo Go on Android (SDK 53+), remote push notifications are disabled by Expo Go, while local scheduled notifications work with OS notification permission. A standalone APK built with EAS uses Flowly's own `com.flowly.app` notification channel, monochrome rose-accented status-bar icon (`assets/android-icon-monochrome.png`), and `POST_NOTIFICATIONS` permission prompt. If permission is denied or scheduling fails in Expo Go, Flowly displays the real status in **Reminders & Settings** and shows a gentle fallback banner on **Home**.
- **App icon, splash screen & adaptive icon:** Expo Go uses its own launcher shell; the custom Blush/Rose lotus icon (`assets/icon.png`), adaptive icon layers, and `#FFF6F3` splash screen appear in the built APK.
- **Relaxation audio (`expo-audio`):** Plays the bundled offline soundscape (`assets/audio/warm-rain-chimes.wav`) in both Expo Go and APK; background audio lock-screen behavior on iOS/Android is fully active in standalone builds.

---

## Prediction Algorithm (`src/lib/prediction.ts`)

1. **Completed cycle extraction:** Consecutive period start dates (stored as timezone-safe `YYYY-MM-DD` calendar dates) are diffed with `differenceInCalendarDays`. Intervals `< 15` days are ignored as duplicates; intervals `> 90` days are flagged as skipped/unlogged gaps so they do not distort the cycle average.
2. **Recency-weighted mean:** Takes the most recent 3–6 completed cycles `[c_1, ..., c_n]` with linearly increasing weights `[1, 2, ..., n]` so newer cycles carry more weight. Falls back to the user's onboarding cycle length (default `28` days) when fewer than 2 periods exist.
3. **Uncertainty window (`±1 SD`):** Computes standard deviation across the recent completed cycles (`windowHalfWidth = max(1, round(SD))`, or `±3` days when `< 2` completed cycles exist). The Home screen and Calendar show the **predicted window** (`expectedStartDate ± windowHalfWidth`) rather than a false-precise single day.
4. **Confidence label:**
   - **High:** `>= 3` completed cycles and `SD <= 2` days
   - **Medium:** `>= 2` completed cycles and `SD <= 4` days
   - **Low:** `< 2` completed cycles or `SD > 4` days
5. **Irregularity detection:** Flags `isIrregular` with a gentle `"consider consulting a doctor"` note when `SD > 4` days, any recent cycle falls outside `21–35` days, or a `> 90`-day skipped-period gap is detected.

---

## Content-Editing Workflow (`src/content/`)

All phase tips, relief exercises, mood insights, affirmations, and nutrition plans live in typed local JSON files:

- `src/content/tips.json` — Phase-keyed daily tips rotated deterministically by `YYYY-MM-DD`.
- `src/content/relief.json` — Yoga, heat therapy, 4-7-8 breathing steps, pain thresholds (`minPain`–`maxPain`), and relaxation audio metadata. To swap the relaxation audio track, replace `assets/audio/warm-rain-chimes.wav` (or update the `require(...)` path in `src/app/(tabs)/relief.tsx`).
- `src/content/mood.json` — Mood options, phase-aware insights keyed by `(phase, mood)`, and affirmations.
- `src/content/nutrition.json` — Phase-keyed `eatMore`, `goEasyOn`, `cravingSwaps`, 3 daily meals, and non-medical disclaimer.

After editing any JSON file, run `npm test`, `npm run typecheck`, and `npm run lint`.

---

## Re-syncing with Google Stitch

Flowly's visual tokens and 7 screens come from Stitch project `10546345320036840325` (*Warm Botanical Wellness*):

1. Open Stitch MCP (`get_project` / `list_screens` / `get_screen` / `download_file`) for `projects/10546345320036840325`.
2. Update colors, radii, spacing, typography, and shadows in `src/theme/tokens.ts` from `designTheme.namedColors` and `designTheme.designMd` (verifying **zero blue/purple** with `npm test`).
3. Translate any updated screen HTML/CSS into pure React Native primitives inside `src/app/` and `src/components/` (never WebView/HTML).

---

## Building the Android APK with EAS Build

1. Install and sign in to EAS CLI (no local Android Studio required):
   ```bash
   npx eas-cli@latest login
   ```
2. Configure the EAS project if not yet linked:
   ```bash
   npx eas-cli@latest init
   ```
3. Build the installable **Android APK** (`preview` profile in `eas.json`):
   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```
4. Build the Google Play **AAB** (`production` profile in `eas.json`):
   ```bash
   npx eas-cli@latest build --platform android --profile production
   ```

---

## Verification Commands

```bash
npm run typecheck   # npx tsc --noEmit
npm run lint        # npx expo lint
npm test            # Jest unit tests + zero blue/purple palette audit
npx expo-doctor     # Dependency & Expo config diagnostics
```
