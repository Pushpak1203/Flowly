import { LEGAL_PLACEHOLDERS } from './placeholders';

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalDocument {
  title: string;
  version: string;
  effectiveDate: string;
  intro: string;
  sections: LegalSection[];
}

export const POLICY_VERSION = '2026-12-15-v3';
export const POLICY_EFFECTIVE_DATE = 'December 15, 2026';
export const POLICY_WHAT_CHANGED =
  'Removed the age confirmation requirement and updated our Age and Children privacy policy disclosures (effective December 15, 2026).';

export const MEDICAL_BANNER_TEXT =
  'Estimates only. Not a medical device, contraception, or diagnosis. See a doctor for severe pain or irregular cycles.';

export const PRIVACY_POLICY_DOC: LegalDocument = {
  title: 'Flowly Privacy Policy',
  version: POLICY_VERSION,
  effectiveDate: POLICY_EFFECTIVE_DATE,
  intro:
    `This Privacy Policy explains what data Flowly collects, why Flowly uses it, where it lives, and how you control or delete it. Flowly is operated by ${LEGAL_PLACEHOLDERS.COMPANY_LEGAL_NAME} ("${LEGAL_PLACEHOLDERS.COMPANY_LEGAL_NAME}", "we", "us"), located at ${LEGAL_PLACEHOLDERS.REGISTERED_ADDRESS}.`,
  sections: [
    {
      id: 'age-and-children',
      heading: '1. Age and Children',
      paragraphs: [
        "Flowly does not ask for or verify the user's age.",
        'Users of any age may use the app; menstrual health data is sensitive.',
        'Data is stored on-device by default; cloud sync is optional and opt-in.',
        `If a parent or guardian believes a child's data was synced and wants it deleted, they can request deletion via ${LEGAL_PLACEHOLDERS.CONTACT_EMAIL} and the in-app deletion option.`,
      ],
    },
    {
      id: 'what-we-collect',
      heading: '2. Data You Enter and Why We Use It',
      paragraphs: [
        'By default, Flowly works offline on your device with no account. Each input has a direct feature purpose:',
      ],
      bullets: [
        'Cycle dates and setup defaults (last period start date, average cycle length 20–45 days, average period length 2–10 days): used on your device to calculate cycle phase, period history, and predicted cycle windows.',
        'Daily logs (flow level, symptoms, mood check-in, pain rating 1–10, and optional daily notes): used on your device to show cycle patterns, rank relaxation tips, render mood charts, and surface high-pain alerts.',
        'Nutrition craving swap checkboxes: saved on your device to remember items you ticked.',
        'Local reminder preferences (period alert toggle, days before period 1–5, daily log toggle/time, self-care toggle): off by default. Used only to schedule local notifications on your phone.',
        'Consent record (policy version, timestamps, and per-purpose choices): saved on your device so Flowly respects your permissions and prompts again when policies change.',
        'Optional encrypted sync account data (only if you opt in and sign up): email address (for sign-in, verification, and deletion), a client-derived authentication verifier derived from your login password on your device (never your raw login password), device label (default "Flowly Mobile"), optional 2FA secret, and your encrypted backups.',
      ],
    },
    {
      id: 'what-we-do-not-collect',
      heading: '3. What Flowly Does Not Collect',
      paragraphs: [
        'Flowly includes no ad SDKs, no third-party analytics SDKs, no crash-reporting SDKs, and no cross-app trackers.',
        'Flowly collects no phone number, full name, contacts, precise GPS location, advertising ID, remote push notification tokens, or remote font/image telemetry.',
        'Notifications are scheduled locally on your device only. Over-the-air code update services (expo-updates) are not installed.',
      ],
    },
    {
      id: 'encryption-storage',
      heading: '4. Local Encryption and Optional Cloud Sync',
      paragraphs: [
        'Local device storage: All health entries, notes, settings, and consent records saved on your phone are encrypted on your device using XChaCha20-Poly1305 before being stored. The 256-bit encryption key stays in your device Keychain or Android Keystore (via expo-secure-store). Android Auto Backup is disabled (allowBackup=false) so encrypted files are not copied to device backups without their key.',
        'If encrypted local data cannot be decrypted (for example, if a hardware key is missing), Flowly stops on a recovery screen instead of overwriting your file or starting blank.',
        'Optional encrypted cloud sync: Cloud sync is off by default. If you opt in and create a sync account, your device derives an encryption key (KEK) locally from your separate E2EE passphrase using Argon2id + HKDF, wraps a random 256-bit Data Encryption Key (DEK), and uploads only opaque ciphertexts encrypted before leaving your device.',
        'Our sync server never holds your decryption key, passphrase, or recovery key, and cannot read your cycle, mood, symptom, pain, or note entries. If you lose both your E2EE passphrase and recovery key, we cannot recover synced data.',
        'What the server still sees when sync is enabled: your email address, hashed IP address in rate limits/audit events, encrypted record IDs/timestamps/sizes, device labels, sync timing, and login/audit event types. Server request logs never log request bodies, tokens, raw passwords, or ciphertext contents, and mask email addresses.',
      ],
    },
    {
      id: 'consent-withdrawal',
      heading: '5. Granular Consent and How to Withdraw',
      paragraphs: [
        'Flowly asks for separate, unticked permissions on first launch and re-asks whenever our policy version changes. You can review or withdraw any permission anytime in Settings > Privacy & Consent:',
      ],
      bullets: [
        'Local cycle data processing (required to use tracking features): Withdrawing immediately stops tracking, predictions, insights, and reminders on your device, and returns you to the consent screen. Your encrypted file remains locked on your phone unless you choose "Delete all my local data now".',
        'Local reminders & notifications (optional): Withdrawing cancels all scheduled local notifications on your device immediately.',
        'Optional encrypted cloud sync (optional): Withdrawing signs your device out immediately and stops uploads. You are prompted to choose "Delete my cloud data now" (calls DELETE /v1/account) or "Sign out only". If you decline deletion, previously synced encrypted records stay on the server until you delete your account.',
      ],
    },
    {
      id: 'processors-and-transfers',
      heading: '6. Service Providers, Device Permissions, and Third Parties',
      paragraphs: [
        'When cloud sync is off, Flowly makes zero automatic network calls.',
        `When you opt into cloud sync, encrypted backups and account records are processed on infrastructure operated by ${LEGAL_PLACEHOLDERS.HOSTING_PROVIDER_AND_REGION}.`,
        'Android permissions used by Flowly (unused storage and microphone recording permissions are blocked/disabled):',
      ],
      bullets: [
        'Notifications (POST_NOTIFICATIONS on Android 13+): Off by default; requested only if you turn on local reminders.',
        'Audio playback & controls (MODIFY_AUDIO_SETTINGS, FOREGROUND_SERVICE, FOREGROUND_SERVICE_MEDIA_PLAYBACK): Used solely to play the bundled offline relaxation soundscape (microphone recording RECORD_AUDIO is disabled).',
        'Vibration (VIBRATE): Standard tactile feedback and local reminder channel vibration.',
        'Internet (INTERNET): Used only when you opt into Optional Encrypted Sync (zero background telemetry or ads).',
        'Password breach check (if HIBP_ENABLED=true on the server; disabled false by default): During registration or password change, the server hashes the client-derived auth verifier with SHA-1 and sends only the first 5 hex characters (k-anonymity prefix) to the Have I Been Pwned range API. Your full hash and email are never sent.',
        'Operational security alert webhook (if ALERT_WEBHOOK_URL is configured; unset by default): Non-sensitive alerts (brute-force lockouts, refresh-token reuse, unusual sync volume) send alert type, user ID, and hashed IP metadata without health data or emails.',
      ],
    },
    {
      id: 'retention',
      heading: '7. Retention Periods',
      paragraphs: [
        'Local data stays on your device until you erase it inside the app or uninstall the app.',
        `If you opt into cloud sync, your encrypted records and account metadata remain until you delete your account or after ${LEGAL_PLACEHOLDERS.RETENTION_PERIODS}. Non-sensitive security audit logs and deleted-backup aging follow ${LEGAL_PLACEHOLDERS.RETENTION_PERIODS}, with full removal completed within ${LEGAL_PLACEHOLDERS.DELETION_SLA_DAYS}.`,
      ],
    },
    {
      id: 'rights-and-erasure',
      heading: '8. Your Rights (Access, Correction, Erasure, Grievance)',
      paragraphs: [
        'Depending on applicable privacy law (including India’s Digital Personal Data Protection Act, 2023), you have the right to:',
      ],
      bullets: [
        'Access and export: Export a readable JSON backup of your local data anytime from Settings > Export JSON backup, or export encrypted server data via /v1/account/export when logged into sync.',
        'Correction: Edit or clear cycle dates, daily logs, notes, and preferences directly in the app.',
        'Erasure: Erase all local data in Settings (or Privacy & Consent) anytime, delete your sync account and server records in-app via DELETE /v1/account, or submit a deletion request without reinstalling via our public deletion page.',
        'Withdraw consent and nominate/redress grievances: Withdraw consent anytime in Settings > Privacy & Consent or contact our Grievance Officer below.',
      ],
    },
    {
      id: 'breach-and-changes',
      heading: '9. Data Breaches and Policy Changes',
      paragraphs: [
        `If a personal data breach affects cloud account records, ${LEGAL_PLACEHOLDERS.COMPANY_LEGAL_NAME} will investigate promptly and notify affected users and required regulators in line with applicable law.`,
        'Whenever we materially update this Privacy Policy, we increment our policy version (`' +
          POLICY_VERSION +
          '`) and ask you to review what changed and re-consent before continuing.',
      ],
    },
    {
      id: 'contact',
      heading: '10. Contact and Grievance Officer',
      paragraphs: [
        `General privacy inquiries: ${LEGAL_PLACEHOLDERS.CONTACT_EMAIL}`,
        `Grievance Officer (India DPDP Act): ${LEGAL_PLACEHOLDERS.GRIEVANCE_OFFICER_NAME_AND_EMAIL}`,
        `Mailing address: ${LEGAL_PLACEHOLDERS.COMPANY_LEGAL_NAME}, ${LEGAL_PLACEHOLDERS.REGISTERED_ADDRESS}`,
      ],
    },
  ],
};

export const TERMS_OF_SERVICE_DOC: LegalDocument = {
  title: 'Flowly Terms of Service',
  version: POLICY_VERSION,
  effectiveDate: POLICY_EFFECTIVE_DATE,
  intro:
    `These Terms govern your use of the Flowly mobile application provided by ${LEGAL_PLACEHOLDERS.COMPANY_LEGAL_NAME} ("${LEGAL_PLACEHOLDERS.COMPANY_LEGAL_NAME}", "we", "us"). By using Flowly, you agree to these Terms.`,
  sections: [
    {
      id: 'scope',
      heading: '1. Scope and Account Use',
      paragraphs: [
        'Flowly does not ask for or verify your age. Menstrual health data is sensitive, and local tracking works on your phone without creating an account.',
        'If you choose to opt into optional encrypted cloud sync, please review our Privacy Policy and keep your login credentials, encryption passphrase, and Recovery Key safe.',
      ],
    },
    {
      id: 'wellness-not-medical',
      heading: '2. Personal Wellness Tool — Not Medical Advice',
      paragraphs: [
        'Flowly provides cycle tracking, weighted statistical predictions, general relaxation audio/breathing timers, mood check-ins, and general nutrition suggestions.',
        'Flowly is NOT a medical device. Predictions and cycle windows are statistical estimates only. Do NOT use Flowly to prevent pregnancy, plan conception, diagnose a condition, or replace professional medical care.',
        'Always read our Medical Disclaimer and consult a qualified doctor if you experience severe pain, very irregular cycles, missed periods, or any health concern.',
      ],
    },
    {
      id: 'acceptable-use',
      heading: '3. Acceptable Use',
      paragraphs: [
        'You agree not to misuse Flowly, probe or overload the optional sync API, attempt unauthorized access to other users’ accounts, automate bulk requests, or reverse-engineer server safeguards.',
      ],
    },
    {
      id: 'sync-accounts',
      heading: '4. Optional Encrypted Sync Accounts',
      paragraphs: [
        'You do not need an account to use Flowly locally on your device. If you choose to create an optional sync account, you are responsible for keeping your login password, separate E2EE passphrase, and one-time Recovery Key safe.',
        `Because your health data is encrypted before leaving your device and we never hold your passphrase, recovery key, or Data Encryption Key, ${LEGAL_PLACEHOLDERS.COMPANY_LEGAL_NAME} cannot reset your E2EE passphrase or decrypt your backed-up cycle data if you lose both your passphrase and Recovery Key.`,
      ],
    },
    {
      id: 'warranties-liability',
      heading: '5. No Warranties & Limitation of Liability',
      paragraphs: [
        'Flowly is provided "AS IS" and "AS AVAILABLE" without warranties of any kind, whether express or implied, including fitness for a particular purpose, uninterrupted operation, or prediction accuracy.',
        `To the fullest extent permitted by applicable law, ${LEGAL_PLACEHOLDERS.COMPANY_LEGAL_NAME} is not liable for indirect, incidental, or consequential damages, or for health or fertility decisions made based on Flowly estimates or content.`,
      ],
    },
    {
      id: 'termination-changes',
      heading: '6. Termination, Deletion, and Changes',
      paragraphs: [
        'You may stop using Flowly or delete your local data and optional cloud sync account at any time. We may suspend sync accounts that violate Acceptable Use or trigger abuse protections.',
        'We may update these Terms from time to time. When changes affect how your data or rights are handled, Flowly updates its policy version and asks you to review before continuing.',
      ],
    },
    {
      id: 'governing-law',
      heading: '7. Governing Law and Disputes',
      paragraphs: [
        `These Terms are governed by ${LEGAL_PLACEHOLDERS.GOVERNING_LAW_AND_COURTS}. [NEEDS LEGAL REVIEW before release].`,
        `Questions about these Terms: ${LEGAL_PLACEHOLDERS.CONTACT_EMAIL}`,
      ],
    },
  ],
};

export const MEDICAL_DISCLAIMER_DOC: LegalDocument = {
  title: 'Flowly Medical Disclaimer',
  version: POLICY_VERSION,
  effectiveDate: POLICY_EFFECTIVE_DATE,
  intro:
    'Please read this disclaimer carefully before relying on any cycle window, phase label, relief practice, mood insight, or nutrition suggestion inside Flowly.',
  sections: [
    {
      id: 'estimates-only',
      heading: '1. Statistical Estimates Only',
      paragraphs: [
        'Cycle predictions, fertile-day indicators, ovulation estimates, and prediction windows are calculated mathematically from past period dates you log or default estimates you enter.',
        'Menstrual cycles vary naturally due to stress, illness, sleep, travel, medication, hormones, and life changes. Flowly cannot guarantee when your period or ovulation will occur.',
      ],
    },
    {
      id: 'not-contraception',
      heading: '2. Not a Medical Device & Not for Contraception or Fertility',
      paragraphs: [
        'Flowly is a personal wellness and cycle awareness companion. It is NOT a medical device and has not been evaluated or approved by any medical regulator.',
        'Do NOT rely on Flowly’s fertile window, ovulation estimate, or cycle phase to avoid pregnancy (contraception) or to diagnose fertility/infertility.',
      ],
    },
    {
      id: 'wellness-content',
      heading: '3. Not Diagnosis or Medical Treatment',
      paragraphs: [
        'Breathing timers, relaxation audio, grounding exercises, mood check-ins, and cycle-synced food ideas are general wellness resources only. They do not diagnose, treat, cure, or prevent any medical or mental health condition.',
      ],
    },
    {
      id: 'when-to-see-doctor',
      heading: '4. When to Consult a Doctor',
      paragraphs: [
        'Please consult a qualified healthcare professional promptly if you experience:',
      ],
      bullets: [
        'Severe menstrual pain (for example, ratings 8–10) or pain that disrupts daily life or repeats across multiple cycles.',
        'Persistently irregular cycles, cycles consistently shorter than 21 days or longer than 35–45 days, or unexpectedly missed periods.',
        'Very heavy bleeding, bleeding between periods, fever, dizziness, or emotional distress you find hard to manage.',
      ],
    },
  ],
};
