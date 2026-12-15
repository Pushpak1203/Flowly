# Flowly Privacy Policy (Draft — Requires Legal Counsel Review)

> **Notice:** This is a technical privacy policy draft aligned with India's Digital Personal Data Protection Act (DPDP Act, 2023) and GDPR principles. **It is not legal advice** and must be reviewed by a qualified privacy lawyer before public launch.

**Last updated:** December 14, 2026  
**Data Fiduciary / Controller:** Flowly Wellness (insert legal entity name and registered address)  
**Grievance Officer Contact:** `privacy@flowly.example` (insert statutory Grievance Officer name & address for DPDP Act compliance)

---

## 1. Local-First by Default (No Account Needed)
You can use **Flowly** completely offline without creating an account. When sync is turned off, all cycle dates, symptoms, mood logs, pain levels, and personal notes stay strictly on your phone. Flowly contains **zero analytics, zero advertising SDKs, and zero third-party trackers**.

## 2. Optional End-to-End Encrypted Cloud Sync
If you choose to turn on **Optional Encrypted Sync**:
- Your phone encrypts every cycle, symptom, mood, pain, and note record **before** sending it to our servers using `XChaCha20-Poly1305` with a Data Encryption Key (`DEK`) created on your device.
- Your `DEK` is wrapped by your separate **Encryption Passphrase** and a **Recovery Key** generated on your device. Flowly's servers **never** receive your raw login password, your encryption passphrase, your unencrypted `DEK`, or any plaintext health records.
- **What we cannot do:** Because we cannot decrypt your data, **if you lose both your encryption passphrase and your recovery key, we cannot recover your encrypted data.**

## 3. What Data Flowly Servers Collect & Can Still Learn
Even with end-to-end encryption, operating sync requires processing minimal account and operational metadata:
- **Account data:** Your email address (for login, email verification, and password resets), an authentication verifier hash (`Argon2id`), and optional 2FA configuration.
- **Session & device metadata:** Device labels you provide (e.g., `"Pixel 8"`), device session IDs, and login/sync timestamps.
- **Network & traffic metadata:** Your IP address at request time (stored in security audit logs only as a truncated keyed hash), API request timing, encrypted record counts, and approximate encrypted blob sizes.
- **Purpose limitation:** We use this data **solely** to authenticate you, sync your encrypted records across your devices, prevent abuse/brute-force attacks, and comply with your deletion/export requests. We never sell, rent, or share data with advertisers, data brokers, or third parties.

## 4. Your Rights (India DPDP Act & GDPR)
You may exercise these rights directly inside **Reminders & Settings** or by contacting our Grievance Officer:
- **Withdraw Consent & Stop Sync:** Disable sync or log out of all devices at any time without losing local-only app functionality.
- **Access & Portability:** Export all local data as JSON, or download your encrypted cloud bundle via `/v1/account/export`.
- **Correction:** Edit or delete any cycle or symptom log at any time.
- **Erasure (Hard Deletion):** Use **Delete Account** to permanently erase your user record, devices, wrapped keys, and encrypted cloud blobs from the live database immediately (encrypted database backups expire automatically on the schedule in `/docs/DATA_RETENTION.md`).
- **Grievance Redressal:** Contact `privacy@flowly.example` (DPDP Act target response timeline: within statutory limits; insert exact SLA after legal review).

## 5. Age and Children
- Flowly does not ask for or verify the user's age. Users of any age may use the app; menstrual health data is sensitive.
- Data is stored on-device by default; cloud sync is optional and opt-in.
- If a parent or guardian believes a child's data was synced and wants it deleted, they can request deletion via `privacy@flowly.example` (or `[CONTACT_EMAIL]`) and the in-app deletion option.
- [Lawyer review required: assess child-data obligations under India DPDP Act 2023 Section 9, Play Families policy, and COPPA / GDPR-K where reachable.]
