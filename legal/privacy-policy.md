# Flowly Privacy Policy

**Version:** 2026-12-14-v2  
**Effective Date:** December 14, 2026

This Privacy Policy explains what data Flowly collects, why Flowly uses it, where it lives, and how you control or delete it. Flowly is operated by [COMPANY_LEGAL_NAME] ("[COMPANY_LEGAL_NAME]", "we", "us"), located at [REGISTERED_ADDRESS].

## 1. Adults Only (18+) and Age Check

Flowly is intended only for people aged 18 or older. On first launch, Flowly asks a yes/no question to confirm you are 18 or older.

If you confirm you are 18 or older, Flowly stores only a local true/false flag and timestamp on your phone. That flag is never sent to any server.

If you select that you are under 18, Flowly exits setup and stores no personal or health data. Flowly never asks for or collects your date of birth or numeric age.

## 2. Data You Enter and Why We Use It

By default, Flowly works offline on your device with no account. Each input has a direct feature purpose:

- Cycle dates and setup defaults (last period start date, average cycle length 20–45 days, average period length 2–10 days): used on your device to calculate cycle phase, period history, and predicted cycle windows.
- Daily logs (flow level, symptoms, mood check-in, pain rating 1–10, and optional daily notes): used on your device to show cycle patterns, rank relaxation tips, render mood charts, and surface high-pain alerts.
- Nutrition craving swap checkboxes: saved on your device to remember items you ticked.
- Local reminder preferences (period alert toggle, days before period 1–5, daily log toggle/time, self-care toggle): off by default. Used only to schedule local notifications on your phone.
- Consent and 18+ confirmation record (policy version, timestamps, and per-purpose choices): saved on your device so Flowly respects your permissions and prompts again when policies change.
- Optional encrypted sync account data (only if you opt in and sign up): email address (for sign-in, verification, and deletion), a client-derived authentication verifier derived from your login password on your device (never your raw login password), device label (default "Flowly Mobile"), optional 2FA secret, and your encrypted backups.

## 3. What Flowly Does Not Collect

Flowly includes no ad SDKs, no third-party analytics SDKs, no crash-reporting SDKs, and no cross-app trackers.

Flowly collects no phone number, full name, contacts, precise GPS location, advertising ID, remote push notification tokens, or remote font/image telemetry.

Notifications are scheduled locally on your device only. Over-the-air code update services (expo-updates) are not installed.

## 4. Local Encryption and Optional Cloud Sync

Local device storage: All health entries, notes, settings, and consent records saved on your phone are encrypted on your device using XChaCha20-Poly1305 before being stored. The 256-bit encryption key stays in your device Keychain or Android Keystore (via expo-secure-store). Android Auto Backup is disabled (allowBackup=false) so encrypted files are not copied to device backups without their key.

If encrypted local data cannot be decrypted (for example, if a hardware key is missing), Flowly stops on a recovery screen instead of overwriting your file or starting blank.

Optional encrypted cloud sync: Cloud sync is off by default. If you opt in and create a sync account, your device derives an encryption key (KEK) locally from your separate E2EE passphrase using Argon2id + HKDF, wraps a random 256-bit Data Encryption Key (DEK), and uploads only opaque ciphertexts encrypted before leaving your device.

Our sync server never holds your decryption key, passphrase, or recovery key, and cannot read your cycle, mood, symptom, pain, or note entries. If you lose both your E2EE passphrase and recovery key, we cannot recover synced data.

What the server still sees when sync is enabled: your email address, hashed IP address in rate limits/audit events, encrypted record IDs/timestamps/sizes, device labels, sync timing, and login/audit event types. Server request logs never log request bodies, tokens, raw passwords, or ciphertext contents, and mask email addresses.

## 5. Granular Consent and How to Withdraw

Flowly asks for separate, unticked permissions on first launch and re-asks whenever our policy version changes. You can review or withdraw any permission anytime in Settings > Privacy & Consent:

- Local cycle data processing (required to use tracking features): Withdrawing immediately stops tracking, predictions, insights, and reminders on your device, and returns you to the consent screen. Your encrypted file remains locked on your phone unless you choose "Delete all my local data now".
- Local reminders & notifications (optional): Withdrawing cancels all scheduled local notifications on your device immediately.
- Optional encrypted cloud sync (optional): Withdrawing signs your device out immediately and stops uploads. You are prompted to choose "Delete my cloud data now" (calls DELETE /v1/account) or "Sign out only". If you decline deletion, previously synced encrypted records stay on the server until you delete your account.

## 6. Service Providers, Device Permissions, and Third Parties

When cloud sync is off, Flowly makes zero automatic network calls.

When you opt into cloud sync, encrypted backups and account records are processed on infrastructure operated by [HOSTING_PROVIDER_AND_REGION].

Android permissions used by Flowly (unused storage and microphone recording permissions are blocked/disabled):

- Notifications (POST_NOTIFICATIONS on Android 13+): Off by default; requested only if you turn on local reminders.
- Audio playback & controls (MODIFY_AUDIO_SETTINGS, FOREGROUND_SERVICE, FOREGROUND_SERVICE_MEDIA_PLAYBACK): Used solely to play the bundled offline relaxation soundscape (microphone recording RECORD_AUDIO is disabled).
- Vibration (VIBRATE): Standard tactile feedback and local reminder channel vibration.
- Internet (INTERNET): Used only when you opt into Optional Encrypted Sync (zero background telemetry or ads).
- Password breach check (if HIBP_ENABLED=true on the server; disabled false by default): During registration or password change, the server hashes the client-derived auth verifier with SHA-1 and sends only the first 5 hex characters (k-anonymity prefix) to the Have I Been Pwned range API. Your full hash and email are never sent.
- Operational security alert webhook (if ALERT_WEBHOOK_URL is configured; unset by default): Non-sensitive alerts (brute-force lockouts, refresh-token reuse, unusual sync volume) send alert type, user ID, and hashed IP metadata without health data or emails.

## 7. Retention Periods

Local data stays on your device until you erase it inside the app or uninstall the app.

If you opt into cloud sync, your encrypted records and account metadata remain until you delete your account or after [RETENTION_PERIODS]. Non-sensitive security audit logs and deleted-backup aging follow [RETENTION_PERIODS], with full removal completed within [DELETION_SLA_DAYS].

## 8. Your Rights (Access, Correction, Erasure, Grievance)

Depending on applicable privacy law (including India’s Digital Personal Data Protection Act, 2023), you have the right to:

- Access and export: Export a readable JSON backup of your local data anytime from Settings > Export JSON backup, or export encrypted server data via /v1/account/export when logged into sync.
- Correction: Edit or clear cycle dates, daily logs, notes, and preferences directly in the app.
- Erasure: Erase all local data in Settings (or Privacy & Consent) anytime, delete your sync account and server records in-app via DELETE /v1/account, or submit a deletion request without reinstalling via our public deletion page.
- Withdraw consent and nominate/redress grievances: Withdraw consent anytime in Settings > Privacy & Consent or contact our Grievance Officer below.

## 9. Data Breaches and Policy Changes

If a personal data breach affects cloud account records, [COMPANY_LEGAL_NAME] will investigate promptly and notify affected users and required regulators in line with applicable law.

Whenever we materially update this Privacy Policy, we increment our policy version (`2026-12-14-v2`) and ask you to review what changed and re-consent before continuing.

## 10. Contact and Grievance Officer

General privacy inquiries: [CONTACT_EMAIL]

Grievance Officer (India DPDP Act): [GRIEVANCE_OFFICER_NAME_AND_EMAIL]

Mailing address: [COMPANY_LEGAL_NAME], [REGISTERED_ADDRESS]

---

## Placeholders Required Before Release

- `[COMPANY_LEGAL_NAME]`
- `[CONTACT_EMAIL]`
- `[GRIEVANCE_OFFICER_NAME_AND_EMAIL]`
- `[REGISTERED_ADDRESS]`
- `[HOSTING_PROVIDER_AND_REGION]`
- `[GOVERNING_LAW_AND_COURTS]`
- `[DELETION_SLA_DAYS]`
- `[RETENTION_PERIODS]`
