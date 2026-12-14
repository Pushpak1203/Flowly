# Google Play Store Listing Draft — Flowly

> **Policy Check:** Built exclusively from claims marked **`keep`** in [CLAIMS_REGISTER.md](../CLAIMS_REGISTER.md). Contains zero testimonials, user counts, ratings, unsupported superlatives, or diagnostic/contraception claims. All health features are described as estimates or general wellness ideas only.

---

## Short Description (79 characters; Play limit: 80)

> Encrypted on-device period tracker & wellness notes. Estimates only, zero ads.

---

## Full Description

Flowly is a personal menstrual cycle log and general wellness companion designed to work offline on your device by default.

**What you can do in Flowly**
- **Cycle log & estimates:** Record period start and end dates. Flowly calculates a predicted date window (`±1 SD` range based on your last 3–6 logged cycles, or your setup defaults when you start).
- **Daily check-ins:** Log flow intensity, physical symptoms, mood check-ins, pain ratings (1–10), and personal notes in a monthly calendar.
- **Breathing & audio timer:** Use a paced breathing exercise timer and a bundled offline relaxation soundscape. Audio and exercises are for general relaxation only—not a medical treatment.
- **Mood journal & charts:** Record how you feel and view trends across your cycle. Flowly is a personal reflection tool only and does not provide therapy or mental-health treatment.
- **Cycle-phase food ideas:** Browse general meal ideas and craving swaps organized by cycle phase. General food inspiration only—not dietary or medical advice.
- **Neutral optional reminders:** Local notifications are off by default. If you turn them on, Flowly schedules neutral device reminders (no period or health details shown on the lock screen) with zero remote push tokens.

**Privacy & Encryption**
- **Encrypted on your device:** Your health entries, moods, symptoms, notes, and consent records are encrypted locally with XChaCha20-Poly1305 using a 256-bit key stored in Android Keystore (`expo-secure-store`), with Android Auto Backup disabled (`allowBackup=false`).
- **Zero ads & zero analytics SDKs:** Flowly includes no ad SDKs, analytics trackers, or cross-app tracking.
- **Optional encrypted cloud sync:** Cloud sync is off by default and requires explicit opt-in consent. If enabled, your health records are end-to-end encrypted before leaving your device using a separate encryption passphrase you choose (our server never holds your decryption key, passphrase, or recovery key; the sync server still sees your email address, hashed IP address, encrypted record sizes, timestamps, and security audit event types).
- **You stay in control:** Export a JSON copy of your local data anytime, withdraw individual permissions in Settings, or delete local data and optional cloud sync accounts in-app.

**Important Notice**
- Intended for adults **18 years and older**.
- Predictions and estimated windows are statistical estimates only—Flowly is **not** a medical device, contraception, or fertility-planning tool. Always consult a qualified doctor for severe pain, very heavy bleeding, unexpected missed periods, or symptoms disrupting daily life.

---

## What's New (Play Release Notes Draft)

- Added first-launch 18+ age check and separate, off-by-default privacy controls for local tracking, neutral local reminders, and optional encrypted sync.
- Encrypted local app state on-device with XChaCha20-Poly1305 and Android Keystore key storage, plus an explicit data-recovery screen if a key cannot be read.
- Added in-app Privacy Policy, Terms of Service, and Medical Disclaimer screens with same-screen prediction qualifiers.
