# Flowly Data Retention & Deletion Policy

---

## 1. Retention Schedule

| Data Category | Storage Location | Retention Period | Deletion Mechanism |
| :--- | :--- | :--- | :--- |
| **Encrypted Health Blobs (`encrypted_records`)** | PostgreSQL (`ap-south-1`) | While sync account is active (soft-deleted sync tombstones purged after **90 days**) | Immediate hard `DELETE` (cascade on user deletion) |
| **Wrapped DEKs (`wrapped_keys`)** | PostgreSQL | While sync account is active | Immediate hard `DELETE` on account deletion |
| **Account Email & Auth Hash (`users`)** | PostgreSQL | While account is active | Immediate hard `DELETE` on `DELETE /v1/account` |
| **Unverified Accounts** | PostgreSQL | **14 days** if email is never verified | Scheduled cleanup job purges unverified accounts |
| **Email Verification & Reset Tokens (`email_tokens`)** | PostgreSQL | **30 min** (verify) / **15 min** (reset); used/expired rows purged after **24 hours** | Scheduled cleanup job |
| **Device Sessions & Refresh Token Families** | PostgreSQL | **30 days** sliding expiry; revoked sessions purged after **30 days** | Immediate revocation + scheduled purge |
| **Security Audit Events (`audit_events`)** | PostgreSQL | **90 days** rolling retention (scrubbed immediately on user hard delete) | Scheduled daily purge + cascade delete |
| **Redis Rate Limits & JWT Denylist** | Redis | TTL-bound (**60s–900s** max) | Automatic Redis `EX` key expiration |
| **Structured Server Logs** | Log aggregator | **30 days** (no request bodies, no plaintext health data, emails masked) | Log group TTL |
| **Encrypted PostgreSQL Backups** | KMS-encrypted snapshots | **30 days** rolling retention | Automated snapshot expiration (see §2) |

---

## 2. Hard Deletion & Backup Aging

When a user triggers `DELETE /v1/account` (authenticated with password + explicit confirmation phrase `"DELETE MY FLOWLY DATA"`):
1. All active JWTs are immediately invalidated in Redis (`revoked_before`), and all live rows in `users`, `devices`, `refresh_token_families`, `email_tokens`, `wrapped_keys`, `encrypted_records`, `webauthn_credentials`, and `audit_events` are **hard-deleted** in PostgreSQL via `ON DELETE CASCADE`.
2. Encrypted daily database snapshots age out automatically after **30 days**. Should a catastrophic backup restore occur within that 30-day window, a post-restore tombstone reconciliation list (storing only a salted SHA-256 hash of deleted `user_id`s for 30 days) can optionally re-purge deleted accounts before reopening traffic.

---

## 3. Tested Encrypted Backup & Restore Procedure

- Backups use RDS KMS encryption at rest (`ap-south-1` CMK) with automated daily snapshots and point-in-time recovery.
- **Quarterly restore drill:** Restore latest snapshot into an isolated staging VPC, run `SELECT count(*) FROM users;` and verify `encrypted_records` ciphertext integrity + RLS policy enforcement (`FORCE ROW LEVEL SECURITY`), then destroy the staging restore instance.
