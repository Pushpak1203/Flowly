-- Flowly E2EE Sync Database Schema (PostgreSQL 16+)
-- Zero plaintext health columns. Row-Level Security (RLS) enforced on all user-scoped tables.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users (minimal metadata + Argon2id auth hash + optional TOTP)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  email_verified_at TIMESTAMPTZ NULL,
  totp_secret_enc TEXT NULL,
  totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ NULL,
  consent_version TEXT NOT NULL DEFAULT 'dpdp-v1',
  consent_given_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sync_cursor BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Passkey-ready schema (WebAuthn credentials for future passwordless / 2FA upgrade)
CREATE TABLE IF NOT EXISTS webauthn_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  credential_id BYTEA NOT NULL UNIQUE,
  public_key BYTEA NOT NULL,
  counter BIGINT NOT NULL DEFAULT 0,
  transports TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Per-device sessions
CREATE TABLE IF NOT EXISTS devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_devices_user_id ON devices(user_id);

-- 4. Refresh token families (256-bit opaque tokens stored SHA-256 hashed; reuse revokes whole family)
CREATE TABLE IF NOT EXISTS refresh_token_families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  current_token_hash TEXT NOT NULL,
  previous_token_hash TEXT NULL,
  family_revoked_at TIMESTAMPTZ NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_rtf_user_id ON refresh_token_families(user_id);
CREATE INDEX IF NOT EXISTS idx_rtf_current_hash ON refresh_token_families(current_token_hash);
CREATE INDEX IF NOT EXISTS idx_rtf_prev_hash ON refresh_token_families(previous_token_hash);

-- 5. Single-use hashed tokens for email verification & password reset
CREATE TABLE IF NOT EXISTS email_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'password_reset')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_email_tokens_user_id ON email_tokens(user_id);

-- 6. Client-wrapped DEKs (Passphrase KEK & Recovery Key KEK)
CREATE TABLE IF NOT EXISTS wrapped_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key_type TEXT NOT NULL CHECK (key_type IN ('passphrase', 'recovery')),
  wrapped_dek BYTEA NOT NULL,
  nonce BYTEA NOT NULL,
  salt BYTEA NOT NULL,
  kdf_params JSONB NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, key_type)
);

-- 7. Encrypted health records (opaque ciphertext + nonce + version vector; ZERO plaintext health columns)
CREATE TABLE IF NOT EXISTS encrypted_records (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  record_id TEXT NOT NULL,
  ciphertext BYTEA NOT NULL,
  nonce BYTEA NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  version INTEGER NOT NULL DEFAULT 1,
  server_seq BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ NULL,
  PRIMARY KEY (user_id, record_id)
);
CREATE INDEX IF NOT EXISTS idx_encrypted_records_cursor ON encrypted_records(user_id, server_seq);

-- 8. Non-sensitive security audit events (retention-limited)
CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id UUID NULL,
  event_type TEXT NOT NULL,
  ip_hash TEXT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_events_user_time ON audit_events(user_id, created_at DESC);

-- Row-Level Security (defense in depth against BOLA / IDOR)
ALTER TABLE webauthn_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE webauthn_credentials FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_webauthn_user ON webauthn_credentials;
CREATE POLICY rls_webauthn_user ON webauthn_credentials
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE devices FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_devices_user ON devices;
CREATE POLICY rls_devices_user ON devices
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE refresh_token_families ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_token_families FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_rtf_user ON refresh_token_families;
CREATE POLICY rls_rtf_user ON refresh_token_families
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE wrapped_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE wrapped_keys FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_wrapped_keys_user ON wrapped_keys;
CREATE POLICY rls_wrapped_keys_user ON wrapped_keys
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE encrypted_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE encrypted_records FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rls_encrypted_records_user ON encrypted_records;
CREATE POLICY rls_encrypted_records_user ON encrypted_records
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
