# Flowly Backend Deployment & Operations Guide

---

## 1. Data Residency & Recommended Hosting Region
- **Recommended Region:** **AWS Asia Pacific (Mumbai) — `ap-south-1`**.
- **Rationale:** Keeping PostgreSQL, Redis, KMS keys, and encrypted backups inside `ap-south-1` ensures Indian users' minimal account metadata and E2EE blobs remain within Indian jurisdiction, supporting India DPDP Act readiness and low latency for Indian mobile networks. (If serving EU users separately, consider regional sharding or verify cross-border transfer notices with legal counsel.)

---

## 2. Infrastructure Architecture

1. **Edge / TLS Termination:** AWS Application Load Balancer (ALB) or CloudFront + ACM certificate enforcing **TLS 1.2+ only** (`ELBSecurityPolicy-TLS13-1-2-2021-06`). Reject plaintext HTTP (`301`/drop).
2. **Compute:** ECS Fargate or hardened Docker host running `server/Dockerfile` as non-root `node` user with `read_only: true` root filesystem, `/tmp` tmpfs, and `no-new-privileges:true`.
3. **Database (PostgreSQL 16 RDS):**
   - Encryption at rest via AWS KMS (`ap-south-1` CMK).
   - TLS in transit enforced (`rds.force_ssl = 1`, connection string `?sslmode=verify-full`).
   - Run `0001_init.sql` as migration owner, then configure the API runtime connection (`DATABASE_URL`) as least-privilege role `flowly_app`:
     ```sql
     CREATE ROLE flowly_app WITH LOGIN PASSWORD '<from-secrets-manager>' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
     GRANT USAGE ON SCHEMA public TO flowly_app;
     GRANT SELECT, INSERT, UPDATE, DELETE ON users, webauthn_credentials, devices, refresh_token_families, email_tokens, wrapped_keys, encrypted_records, audit_events TO flowly_app;
     ```
     *Note:* Because `flowly_app` is NOT the table owner and does NOT have `BYPASSRLS`, PostgreSQL **enforces Row-Level Security (`FORCE ROW LEVEL SECURITY`)** on every query!
4. **Redis 7 (ElastiCache):**
   - Encryption in transit (`rediss://`) and at rest enabled, `AUTH` password from Secrets Manager.
5. **Secrets Management:**
   - Load `JWT_SECRET`, `SERVER_PEPPER_KEY`, `TOTP_ENCRYPTION_KEY`, `DATABASE_URL`, and `REDIS_URL` from AWS Secrets Manager / SSM Parameter Store at container launch. Never store `.env` files in the repo or image.

---

## 3. Environment Separation
- **Development (`docker compose up`):** Local Postgres 16 + Redis 7 + Fastify container (`127.0.0.1:3000`). Uses `.env` copied from `.env.example` with fresh random secrets.
- **Staging:** Isolated `ap-south-1` VPC, separate KMS key, synthetic test accounts only.
- **Production:** `NODE_ENV=production`, `HIBP_ENABLED=true`, `ARGON2_MEMORY_KIB=65536`, `ARGON2_TIME_COST=3`, `ALERT_WEBHOOK_URL` wired to PagerDuty/Slack security channel.

---

## 4. Verification Before Going Live
```bash
cd server
npm run typecheck
npm run test:coverage
npm run openapi
npm audit --audit-level=high
```
