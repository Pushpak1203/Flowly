# Flowly Security Incident Response Plan

> **Note:** Operational playbook aligned with India's CERT-In directions (6-hour reporting window for specified cyber incidents), the India DPDP Act (Data Protection Board + affected Data Principals notification), and GDPR Article 33/34 (72-hour supervisory authority notification). Confirm statutory timelines with legal counsel.

---

## 1. Severity Classification

| Severity | Examples | Initial Triage SLA |
| :--- | :--- | :--- |
| **SEV-1 (Critical)** | Suspected DB compromise, active credential stuffing wave bypassing rate limits, unauthorized access to production secrets/AWS keys, ransomware. | Immediate (< 15 min) |
| **SEV-2 (High)** | Repeated `TOKEN_REUSE_DETECTED` alerts across multiple users, unexpected spike in `/v1/sync/push` failures or 500s, CI secret scan hit. | < 1 hour |
| **SEV-3 (Medium)** | Single-account brute-force lockout alert, non-exploited high-severity dependency CVE. | < 24 hours |

---

## 2. Containment & Investigation Steps

1. **Preserve Evidence, Do Not Guess:** Snapshot affected container logs (`stdout` Pino JSON — never contains plaintext health data or request bodies) and database `audit_events`.
2. **Contain Access Immediately:**
   - If `JWT_SECRET` or `SERVER_PEPPER_KEY` is suspected compromised: rotate keys in AWS Secrets Manager immediately, forcing all active short-lived (`<= 15 min`) JWTs invalid on next verification, and clear/invalidate refresh families.
   - If a specific user's refresh token reuse is detected: Flowly automatically revokes the entire `refresh_token_family` and device session and emits a `TOKEN_REUSE_DETECTED` alert.
   - If a dependency vulnerability is active: block affected routes at WAF/ALB and deploy patched container.
3. **Evaluate E2EE Blast Radius:**
   - Verify whether any plaintext health data could have been exposed. Because all cycle/symptom/mood/note records are encrypted client-side with `XChaCha20-Poly1305` and `DEK`s never leave devices unencrypted, a read-only PostgreSQL dump **does not** expose plaintext health logs—only email addresses, Argon2id auth hashes, device labels, wrapped DEKs, and opaque ciphertexts.
   - Nonetheless, treat exposure of emails, metadata, or wrapped DEKs as a reportable personal-data breach and force credential rotation.

---

## 3. Notification Checklist

1. **CERT-In (India):** Report applicable cyber security incidents within **6 hours** of noticing/being notified (confirm exact applicability with counsel).
2. **Data Protection Board of India (DPDP Act):** Notify the Board and each affected user in plain language describing what happened (explicitly noting that health records remained E2EE ciphertext if applicable), likely impact, and mitigation steps (e.g., rotating login password).
3. **GDPR (if EU users exist):** Notify the relevant EU supervisory authority within **72 hours** where feasible; notify users without undue delay if high risk exists.
4. **Post-Incident Review:** Document root cause, patch verification test added to `server/tests/`, and update `/docs/THREAT_MODEL.md`.
