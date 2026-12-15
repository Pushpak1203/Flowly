# Social Post & Survey Guidance — Flowly

This checklist applies to all upcoming **LinkedIn posts**, **Instagram posts**, and **Instagram Story surveys** announcing or researching Flowly. Keep copy grounded strictly in verified claims (`keep` in [CLAIMS_REGISTER.md](../CLAIMS_REGISTER.md)) with **zero fabricated traction/testimonials**.

---

## 1. Allowed vs Forbidden Claims

### Safe to Say (Traced to Code & marked `keep`)
- *"Built Flowly as a local-first period log & wellness companion with zero ads and zero analytics SDKs."*
- *"Health logs stay encrypted on your device (`XChaCha20-Poly1305` + Keychain/Keystore)."*
- *"Cloud sync is optional and off by default; records are encrypted before leaving your device, so the server never holds your decryption key (only email, hashed IP, sizes, and timestamps)."*
- *"Predictions show an estimated range (`±1 SD`) from your own logged cycles—not a single false-exact date."*
- *"Notifications are off by default and lock-screen neutral (`Reminder from Flowly`)."*
- *"Estimates only—not a medical device, contraception, or fertility planning tool."*

### Never Say (Prohibited Across All Posts & Stories)
- No unsupported superlatives or claims: **`"clinically proven"`**, **`"doctor-approved"`**, **`"medically accurate"`**, **`"99% accurate"`**, **`"AI-powered precision"`**, **`"guaranteed"`**, **`"100% secure"`**, **`"unhackable"`**, **`"HIPAA"`**, **`"DPDP compliant"`**, **`"GDPR compliant"`**.
- No contraceptive/diagnostic claims: never say **`"safe days"`**, **`"birth control"`**, **`"prevents pregnancy"`**, **`"cures cramps"`**, **`"treats PMS"`**, **`"detox"`**, or **`"clean eating"`**.
- No fake social proof: never invent waitlist numbers, user counts, ratings, `"loved by X women"`, or sample testimonials before real documented feedback exists.

---

## 2. Channel-Specific Notes

### LinkedIn Post Draft Guidance
- Frame around **engineering & privacy architecture**: why we built encrypted local storage, unbundled off-by-default consent, lock-screen neutral notifications, and opt-in E2EE sync instead of ad/analytics trackers.
- Honest caveat when discussing E2EE: note plainly that the sync server still observes account email, hashed IP, record timestamps, and ciphertext sizes (no `"100% invisible"` overclaims).

### Instagram Post Draft Guidance
- Use plain, supportive everyday language: calm check-ins, weighted date-range estimates, guided breathing timer, and meal/wellness ideas.
- Include a brief visible footer/caption line when showing calendar or prediction screenshots: *"Estimates only. Not contraception or medical advice."*

### Instagram Story Survey Notice Requirement
If a Story sticker/poll/link asks users anything that collects **personal or health-related data** (for example: external Typeform/Google Form collecting email, cycle experiences, pain levels, or feedback):
1. **Place a short notice BEFORE the first question** (on the Story card right before the form or at the top of the form):
   - **What is collected:** e.g., *"Your survey answers (and optional email if you enter one)."* Do NOT ask for period dates/health logs unless essential.
   - **Why:** *"To improve Flowly design and features."*
   - **Retention & withdrawal/deletion:** *"Stored only until `[SURVEY_RETENTION_DATE]` and deleted upon request. You can skip any question or ask us to delete your response anytime at `[CONTACT_EMAIL]`."*
   - **Audience notice:** State clearly if a survey is intended for adult respondents only (or consult legal review before surveying minors).
2. Anonymous Instagram built-in Poll/Slider stickers do not give Flowly raw phone/email unless users DM you—still avoid asking sensitive personal health questions in public DMs or story replies.
