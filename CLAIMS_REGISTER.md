# Flowly Claims Register

Every user-facing health, prediction, safety, privacy, and security claim across the app (`src/`, `app.json`, `README.md`) and `/store-listing/` is cataloged below. Store copy in `/store-listing/google-play-draft.md` is permitted to use **only** claims marked `keep`.

> **Account Recovery Verification (`end-to-end encrypted`):** Checked `client-sdk/src/client.ts:261-331` and `server/src/routes/sync.ts:34-85`. Password reset updates only the client-derived `authSecret` hash (`POST /v1/auth/password-reset/confirm`). DEK recovery (`unlockWithRecoveryKey`) downloads wrapped key ciphertexts (`PUT/GET /v1/keys`) and unwraps the 256-bit DEK locally on the user's device using the one-time Recovery Key (`FLWY-...`). **No account recovery path gives the server a decryption key**, so `"end-to-end encrypted"` and `"encrypted before leaving your device"` remain verified.

---

## Claims Inventory

| Exact / Representative Text | File & Line | Category | Evidence Needed | Action |
| :--- | :--- | :--- | :--- | :--- |
| `"Est. next period in X days (MMM d–d)"` + `"Estimated range based on your last N logged cycles. Estimate only—not contraception and not for fertility planning."` | `src/app/(tabs)/index.tsx:73-107, 202-209`; `src/lib/prediction.ts:187-245` | Prediction | Weighted average (`[1..n]`) + `±1 SD` window math in `prediction.ts` + explicit UI qualification | **keep** (qualified in Phase 3) |
| `"Est. Ovulation Window"` / `"Est. fertile*"` + `"*Estimated fertile and ovulation days are mathematical estimates only—not contraception and not for fertility planning."` | `src/components/CycleRing.tsx:116`; `src/app/(tabs)/calendar.tsx:267-288` | Prediction | Fixed-formula mid-cycle estimate (`cycleLength - 14`) in `phase.ts` + same-screen non-contraception warning | **keep** (qualified on same screen in Phase 3) |
| `"High / Medium / Low estimate • ±Nd"` | `src/app/(tabs)/index.tsx:195-199`; `src/lib/prediction.ts:209-214` | Prediction | SD thresholds (`<=2d`, `<=4d`) & cycle count (`>=3`, `>=2`) | **keep** (reworded from `confidence` in Phase 3) |
| `"When to see a doctor: Consult a healthcare provider for severe pain, very heavy bleeding, missed periods when not expected, or symptoms that disrupt daily life."` | `src/app/(tabs)/index.tsx:218-228`; `src/app/(tabs)/calendar.tsx:385-395`; `src/app/(tabs)/relief.tsx:287-291`; `src/content/relief.json:3` | Prediction / Pain relief | Clinical wording validation (`[CLINICAL_REVIEWER_NAME]`) | **needs professional review** (`[CLINICAL_REVIEWER_NAME]`) |
| `"One or more recent cycles fell outside the typical 21–35 day range. If this happens often, consider consulting a doctor."` | `src/lib/prediction.ts:221-230` | Prediction | Clinical cycle-range escalation review (`[CLINICAL_REVIEWER_NAME]`) | **needs professional review** (`[CLINICAL_REVIEWER_NAME]`) |
| `"For general relaxation only. Not a medical treatment or pain cure."` | `src/content/relief.json:2, 87` | Pain relief | Direct product scope statement | **keep** |
| `"Some people find soft lower-back stretches comfortable..."` / `"gentle warmth... relaxing"` / `"slow, paced breathing calming"` / `"restorative cushions"` | `src/content/relief.json:16, 35, 54, 73` | Pain relief | General wellness suggestions reviewed by clinical advisor (`[CLINICAL_REVIEWER_NAME]`) | **needs professional review** (reworded to non-causal suggestions in Phase 3) |
| `"Soothing"` (`tagLabel` on heat therapy) | `src/content/relief.json:30` | Pain relief | General comfort adjective | **keep** |
| `"Hormone levels are at their lowest..."`, `"As estrogen gently rises..."`, `"Your resting metabolism nudges upward in the luteal phase..."` (before Phase 3) | `src/content/mood.json:13, 39, 91, 99` (prior) | Mood | Unqualified physiology claims removed/softened; remaining phase-mood insights reviewed (`[CLINICAL_REVIEWER_NAME]`) | **reword** + **needs professional review** (`[CLINICAL_REVIEWER_NAME]`) |
| `"Rest and quiet inward care suit period days for many people"` & other phase/mood reflections | `src/content/mood.json:9-114` (updated) | Mood | Clinical/mental-health tone review (`[CLINICAL_REVIEWER_NAME]`) | **needs professional review** (softened in Phase 3) |
| `"Flowly is not therapy or mental-health treatment. Tap to see India national mental-health helpline information."` (`[INDIA_HELPLINE_NUMBER_PENDING_CONFIRMATION]`) | `src/app/(tabs)/mood.tsx:333-387` | Mood | Static link; number awaiting operator confirmation (`Tele-MANAS 14416 / 1800-891-4416`) | **keep** (needs number confirmation by user) |
| `"Iron-rich..."`, `"Vitamin C... for absorption"`, `"Omega-3s... for restful sleep"`, `"to ease bloating"`, `"triggers puffiness"`, `"clean protein"` (before Phase 3) | `src/content/nutrition.json` (prior) | Nutrition | Causal nutrition claims & `"clean protein"` removed/softened (`[NUTRITION_REVIEWER_NAME]`) | **remove** / **reword** |
| `"Some people find warm, comforting meals with lentils, greens, and mild spices gentle..."`, food ideas & swaps | `src/content/nutrition.json:3-220` (updated) | Nutrition | Qualified food-safety & dietary accuracy review (`[NUTRITION_REVIEWER_NAME]`) | **needs professional review** (`[NUTRITION_REVIEWER_NAME]`) |
| `"General food ideas only—not medical, dietary, or nutrition therapy."` | `src/content/nutrition.json:2` | Nutrition | Direct non-medical disclaimer | **keep** |
| `"Steady complex carbs and magnesium-rich snacks help smooth late-luteal cravings."` / `"body temperature peaks"` / `"Flowly learns your unique personal rhythm"` (before Phase 3) | `src/content/tips.json:15, 18, 22` (prior) | Nutrition / Mood / Prediction | Causal/AI claims removed & softened (`[CLINICAL_REVIEWER_NAME]`) | **reword** |
| `"Your cycle, mood, and symptom logs are encrypted on this device with a key stored in OS Keychain/Keystore (expo-secure-store)."` | `src/app/settings.tsx:440`; `src/lib/storage.ts:169-287` | Privacy / Security | Verified in `storage.ts` & `client-crypto/src/records.ts` | **keep** |
| `"If you leave Optional Encrypted Sync off, nothing is uploaded."` | `src/app/settings.tsx:440`; `src/lib/store.ts:353, 445` | Privacy | Verified (`enqueueAndSync` gated by `consent?.syncAccepted && encryptionActive`) | **keep** |
| `"Records are end-to-end encrypted before leaving your device; the sync server still sees your email, hashed IP, ciphertext sizes, timestamps, and audit event types."` | `src/app/settings.tsx:440, 623`; `src/lib/syncBridge.ts:55-56` | Privacy / Security | Verified across `client-crypto/src`, `client-sdk/src/client.ts`, `server/src/db/schema.ts` | **keep** |
| `"No analytics or ad trackers: Flowly includes zero analytics SDKs and never sells or shares your health data."` | `src/app/consent.tsx:359`; `package.json:13-49` | Privacy | Verified (`package.json` dependency audit + no remote analytics) | **keep** |
| `"Zero backend, zero accounts, zero analytics: ... AsyncStorage (@flowly/state/v1)"` (before Phase 3) | `README.md:5` (prior) | Privacy | Stale after v2 encryption & optional sync backend | **reword** (updated in Phase 3) |
| `"Estimates only. Not a medical device, contraception, or diagnosis. See a doctor for severe pain or irregular cycles."` | `src/content/legal.ts:15` | Prediction / Safety | Direct product scope & legal disclaimer | **keep** |

---

## Summary of Reviewer Placeholders Needed Before Release
- `[CLINICAL_REVIEWER_NAME]` — Gynecologist / registered medical practitioner to review red-flag copy, irregularity cutoffs (`<21d / >35d / >90d`), pain escalation (`8+/10`), relaxation summaries, and phase/mood wording.
- `[NUTRITION_REVIEWER_NAME]` — Registered dietitian / clinician to review phase food suggestions in `src/content/nutrition.json` and `src/content/tips.json`.
- **Helpline Confirmation (Open User Question):** Confirm MoHFW **Tele-MANAS** numbers (`14416` / `1800-891-4416`) to replace `[INDIA_HELPLINE_NUMBER_PENDING_CONFIRMATION]` in `src/app/(tabs)/mood.tsx`.
