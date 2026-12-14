import crypto from 'node:crypto';
import {
  AuditEventInput,
  AuditEventRecord,
  DeviceRecord,
  EmailTokenRecord,
  EncryptedBlobRecord,
  FlowlyStore,
  RefreshFamilyRecord,
  SyncPushItem,
  SyncPushResult,
  UserRecord,
  WrappedKeyRecord,
} from './repository';

export class InMemoryFlowlyStore implements FlowlyStore {
  private readonly users = new Map<string, UserRecord>();
  private readonly usersByEmail = new Map<string, string>();
  private readonly devices = new Map<string, DeviceRecord>();
  private readonly families = new Map<string, RefreshFamilyRecord>();
  private readonly emailTokens = new Map<string, EmailTokenRecord>();
  private readonly wrappedKeys = new Map<string, WrappedKeyRecord>();
  private readonly records = new Map<string, EncryptedBlobRecord>();
  private readonly audits: AuditEventRecord[] = [];

  async createUser(input: {
    email: string;
    passwordHash: string;
    consentVersion: string;
  }): Promise<UserRecord> {
    const email = input.email.trim().toLowerCase();
    if (this.usersByEmail.has(email)) {
      throw new Error('DUPLICATE_EMAIL');
    }
    const now = new Date();
    const user: UserRecord = {
      id: crypto.randomUUID(),
      email,
      passwordHash: input.passwordHash,
      emailVerifiedAt: null,
      totpSecretEnc: null,
      totpEnabled: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
      consentVersion: input.consentVersion,
      consentGivenAt: now,
      syncCursor: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    this.usersByEmail.set(email, user.id);
    return { ...user };
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const id = this.usersByEmail.get(email.trim().toLowerCase());
    if (!id) return null;
    const u = this.users.get(id);
    return u ? { ...u } : null;
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const u = this.users.get(userId);
    return u ? { ...u } : null;
  }

  async markEmailVerified(userId: string): Promise<void> {
    const u = this.users.get(userId);
    if (u) {
      u.emailVerifiedAt = new Date();
      u.updatedAt = new Date();
    }
  }

  async updatePasswordHash(userId: string, newHash: string): Promise<void> {
    const u = this.users.get(userId);
    if (u) {
      u.passwordHash = newHash;
      u.failedLoginAttempts = 0;
      u.lockedUntil = null;
      u.updatedAt = new Date();
    }
  }

  async recordFailedLogin(
    userId: string,
    attempts: number,
    lockedUntil: Date | null
  ): Promise<void> {
    const u = this.users.get(userId);
    if (u) {
      u.failedLoginAttempts = attempts;
      u.lockedUntil = lockedUntil;
      u.updatedAt = new Date();
    }
  }

  async clearFailedLogins(userId: string): Promise<void> {
    const u = this.users.get(userId);
    if (u) {
      u.failedLoginAttempts = 0;
      u.lockedUntil = null;
    }
  }

  async setTotpSecret(
    userId: string,
    secretEnc: string | null,
    enabled: boolean
  ): Promise<void> {
    const u = this.users.get(userId);
    if (u) {
      u.totpSecretEnc = secretEnc;
      u.totpEnabled = enabled;
      u.updatedAt = new Date();
    }
  }

  async createEmailToken(input: {
    userId: string;
    purpose: 'verify_email' | 'password_reset';
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    this.emailTokens.set(input.tokenHash, {
      id: crypto.randomUUID(),
      userId: input.userId,
      purpose: input.purpose,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      usedAt: null,
    });
  }

  async consumeEmailToken(
    tokenHash: string,
    purpose: 'verify_email' | 'password_reset'
  ): Promise<EmailTokenRecord | null> {
    const rec = this.emailTokens.get(tokenHash);
    if (!rec) return null;
    if (rec.purpose !== purpose) return null;
    if (rec.usedAt !== null) return null;
    if (rec.expiresAt.getTime() <= Date.now()) return null;
    rec.usedAt = new Date();
    return { ...rec };
  }

  async createDeviceAndRefreshFamily(input: {
    userId: string;
    deviceLabel: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<{ device: DeviceRecord; family: RefreshFamilyRecord }> {
    const now = new Date();
    const device: DeviceRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      label: input.deviceLabel,
      lastSeenAt: now,
      revokedAt: null,
      createdAt: now,
    };
    const family: RefreshFamilyRecord = {
      id: crypto.randomUUID(),
      userId: input.userId,
      deviceId: device.id,
      currentTokenHash: input.refreshTokenHash,
      previousTokenHash: null,
      familyRevokedAt: null,
      expiresAt: input.expiresAt,
    };
    this.devices.set(device.id, device);
    this.families.set(family.id, family);
    return { device: { ...device }, family: { ...family } };
  }

  async findDeviceForUser(
    userId: string,
    deviceId: string
  ): Promise<DeviceRecord | null> {
    const d = this.devices.get(deviceId);
    if (!d || d.userId !== userId) return null;
    return { ...d };
  }

  async listDevicesForUser(userId: string): Promise<DeviceRecord[]> {
    return Array.from(this.devices.values())
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((d) => ({ ...d }));
  }

  async touchDevice(userId: string, deviceId: string): Promise<void> {
    const d = this.devices.get(deviceId);
    if (d && d.userId === userId) {
      d.lastSeenAt = new Date();
    }
  }

  async revokeDevice(userId: string, deviceId: string): Promise<boolean> {
    const d = this.devices.get(deviceId);
    if (!d || d.userId !== userId) return false;
    const now = new Date();
    d.revokedAt = now;
    for (const fam of this.families.values()) {
      if (fam.userId === userId && fam.deviceId === deviceId) {
        fam.familyRevokedAt = now;
      }
    }
    return true;
  }

  async revokeAllDevicesAndFamilies(userId: string): Promise<void> {
    const now = new Date();
    for (const d of this.devices.values()) {
      if (d.userId === userId && !d.revokedAt) {
        d.revokedAt = now;
      }
    }
    for (const fam of this.families.values()) {
      if (fam.userId === userId && !fam.familyRevokedAt) {
        fam.familyRevokedAt = now;
      }
    }
  }

  async findRefreshFamilyByTokenHash(tokenHash: string): Promise<{
    family: RefreshFamilyRecord;
    matchedPrevious: boolean;
  } | null> {
    for (const fam of this.families.values()) {
      if (fam.currentTokenHash === tokenHash) {
        return { family: { ...fam }, matchedPrevious: false };
      }
      if (fam.previousTokenHash === tokenHash) {
        return { family: { ...fam }, matchedPrevious: true };
      }
    }
    return null;
  }

  async rotateRefreshToken(
    familyId: string,
    userId: string,
    newTokenHash: string,
    newExpiresAt: Date
  ): Promise<void> {
    const fam = this.families.get(familyId);
    if (!fam || fam.userId !== userId) return;
    fam.previousTokenHash = fam.currentTokenHash;
    fam.currentTokenHash = newTokenHash;
    fam.expiresAt = newExpiresAt;
  }

  async revokeRefreshFamily(familyId: string, userId: string): Promise<void> {
    const fam = this.families.get(familyId);
    if (fam && fam.userId === userId) {
      fam.familyRevokedAt = new Date();
    }
  }

  async upsertWrappedKey(
    input: Omit<WrappedKeyRecord, 'updatedAt'>
  ): Promise<WrappedKeyRecord> {
    const key = `${input.userId}:${input.keyType}`;
    const rec: WrappedKeyRecord = { ...input, updatedAt: new Date() };
    this.wrappedKeys.set(key, rec);
    return { ...rec };
  }

  async getWrappedKeys(userId: string): Promise<WrappedKeyRecord[]> {
    return Array.from(this.wrappedKeys.values())
      .filter((k) => k.userId === userId)
      .map((k) => ({ ...k }));
  }

  async pushEncryptedRecords(
    userId: string,
    items: SyncPushItem[]
  ): Promise<SyncPushResult> {
    const user = this.users.get(userId);
    if (!user) throw new Error('USER_NOT_FOUND');

    const accepted: SyncPushResult['accepted'] = [];
    const conflicts: SyncPushResult['conflicts'] = [];

    for (const item of items) {
      const composite = `${userId}:${item.recordId}`;
      const existing = this.records.get(composite);
      const currentVersion = existing ? existing.version : 0;

      // Deterministic conflict detection: client must build on server's current version
      if (item.baseVersion !== currentVersion && existing) {
        conflicts.push({
          recordId: item.recordId,
          serverRecord: {
            recordId: existing.recordId,
            ciphertextB64: existing.ciphertextB64,
            nonceB64: existing.nonceB64,
            schemaVersion: existing.schemaVersion,
            version: existing.version,
            serverSeq: existing.serverSeq,
            updatedAt: existing.updatedAt.toISOString(),
            deleted: existing.deletedAt !== null,
          },
        });
        continue;
      }

      if (!existing && item.baseVersion !== 0) {
        // Non-existent record with non-zero base version -> treat as version conflict or reject safely
        // Return next version 1 cleanly only if baseVersion === 0; otherwise report empty conflict?
        // Actually if record was never created, accept at version 1 if baseVersion >= 0? No, deterministic:
        // only baseVersion === 0 creates a new record; mismatched baseVersion returns a synthetic version=0 conflict.
        conflicts.push({
          recordId: item.recordId,
          serverRecord: {
            recordId: item.recordId,
            ciphertextB64: '',
            nonceB64: '',
            schemaVersion: item.schemaVersion,
            version: 0,
            serverSeq: user.syncCursor,
            updatedAt: new Date().toISOString(),
            deleted: true,
          },
        });
        continue;
      }

      user.syncCursor += 1;
      const nextVersion = currentVersion + 1;
      const now = new Date();
      const updated: EncryptedBlobRecord = {
        userId,
        recordId: item.recordId,
        ciphertextB64: item.ciphertextB64,
        nonceB64: item.nonceB64,
        schemaVersion: item.schemaVersion,
        version: nextVersion,
        serverSeq: user.syncCursor,
        updatedAt: now,
        deletedAt: item.deleted ? now : null,
      };
      this.records.set(composite, updated);
      accepted.push({
        recordId: updated.recordId,
        version: updated.version,
        serverSeq: updated.serverSeq,
        updatedAt: updated.updatedAt.toISOString(),
      });
    }

    return {
      accepted,
      conflicts,
      latestCursor: user.syncCursor,
    };
  }

  async pullEncryptedRecords(
    userId: string,
    cursor: number,
    limit: number
  ): Promise<{
    records: EncryptedBlobRecord[];
    nextCursor: number;
    hasMore: boolean;
  }> {
    const matching = Array.from(this.records.values())
      .filter((r) => r.userId === userId && r.serverSeq > cursor)
      .sort((a, b) => a.serverSeq - b.serverSeq);

    const slice = matching.slice(0, limit).map((r) => ({ ...r }));
    const nextCursor =
      slice.length > 0 ? slice[slice.length - 1]!.serverSeq : cursor;
    return {
      records: slice,
      nextCursor,
      hasMore: matching.length > limit,
    };
  }

  async exportUserBundle(userId: string) {
    const u = this.users.get(userId);
    const devices = await this.listDevicesForUser(userId);
    const wrappedKeys = await this.getWrappedKeys(userId);
    const records = Array.from(this.records.values())
      .filter((r) => r.userId === userId)
      .sort((a, b) => a.serverSeq - b.serverSeq)
      .map((r) => ({ ...r }));
    return {
      user: u
        ? {
            id: u.id,
            email: u.email,
            emailVerifiedAt: u.emailVerifiedAt
              ? u.emailVerifiedAt.toISOString()
              : null,
            totpEnabled: u.totpEnabled,
            consentVersion: u.consentVersion,
            createdAt: u.createdAt.toISOString(),
          }
        : null,
      devices,
      wrappedKeys,
      records,
    };
  }

  async hardDeleteUser(userId: string): Promise<void> {
    const u = this.users.get(userId);
    if (u) {
      this.usersByEmail.delete(u.email);
      this.users.delete(userId);
    }
    for (const [k, d] of this.devices.entries()) {
      if (d.userId === userId) this.devices.delete(k);
    }
    for (const [k, f] of this.families.entries()) {
      if (f.userId === userId) this.families.delete(k);
    }
    for (const [k, t] of this.emailTokens.entries()) {
      if (t.userId === userId) this.emailTokens.delete(k);
    }
    for (const [k, wk] of this.wrappedKeys.entries()) {
      if (wk.userId === userId) this.wrappedKeys.delete(k);
    }
    for (const [k, r] of this.records.entries()) {
      if (r.userId === userId) this.records.delete(k);
    }
    for (let i = this.audits.length - 1; i >= 0; i--) {
      if (this.audits[i]?.userId === userId) {
        this.audits.splice(i, 1);
      }
    }
  }

  async appendAuditEvent(event: AuditEventInput): Promise<void> {
    this.audits.push({
      ...event,
      id: crypto.randomUUID(),
      createdAt: new Date(),
    });
  }

  async listAuditEvents(userId: string): Promise<AuditEventRecord[]> {
    return this.audits
      .filter((a) => a.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((a) => ({ ...a }));
  }

  async close(): Promise<void> {
    // Nothing to close
  }
}
