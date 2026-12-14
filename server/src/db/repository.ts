export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  totpSecretEnc: string | null;
  totpEnabled: boolean;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  consentVersion: string;
  consentGivenAt: Date;
  syncCursor: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeviceRecord {
  id: string;
  userId: string;
  label: string;
  lastSeenAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface RefreshFamilyRecord {
  id: string;
  userId: string;
  deviceId: string;
  currentTokenHash: string;
  previousTokenHash: string | null;
  familyRevokedAt: Date | null;
  expiresAt: Date;
}

export interface EmailTokenRecord {
  id: string;
  userId: string;
  purpose: 'verify_email' | 'password_reset';
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface WrappedKeyRecord {
  userId: string;
  keyType: 'passphrase' | 'recovery';
  wrappedDekB64: string;
  nonceB64: string;
  saltB64: string;
  kdfParams: Record<string, unknown>;
  version: number;
  updatedAt: Date;
}

export interface EncryptedBlobRecord {
  userId: string;
  recordId: string;
  ciphertextB64: string;
  nonceB64: string;
  schemaVersion: number;
  version: number;
  serverSeq: number;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface SyncPushItem {
  recordId: string;
  ciphertextB64: string;
  nonceB64: string;
  schemaVersion: number;
  baseVersion: number;
  deleted: boolean;
}

export interface SyncPushResult {
  accepted: {
    recordId: string;
    version: number;
    serverSeq: number;
    updatedAt: string;
  }[];
  conflicts: {
    recordId: string;
    serverRecord: {
      recordId: string;
      ciphertextB64: string;
      nonceB64: string;
      schemaVersion: number;
      version: number;
      serverSeq: number;
      updatedAt: string;
      deleted: boolean;
    };
  }[];
  latestCursor: number;
}

export interface AuditEventInput {
  userId: string | null;
  deviceId?: string | null;
  eventType: string;
  ipHash?: string | null;
  metadata?: Record<string, string | number | boolean>;
}

export interface AuditEventRecord extends AuditEventInput {
  id: string;
  createdAt: Date;
}

export interface FlowlyStore {
  createUser(input: {
    email: string;
    passwordHash: string;
    consentVersion: string;
  }): Promise<UserRecord>;
  findUserByEmail(email: string): Promise<UserRecord | null>;
  findUserById(userId: string): Promise<UserRecord | null>;
  markEmailVerified(userId: string): Promise<void>;
  updatePasswordHash(userId: string, newHash: string): Promise<void>;
  recordFailedLogin(
    userId: string,
    attempts: number,
    lockedUntil: Date | null
  ): Promise<void>;
  clearFailedLogins(userId: string): Promise<void>;
  setTotpSecret(
    userId: string,
    secretEnc: string | null,
    enabled: boolean
  ): Promise<void>;

  createEmailToken(input: {
    userId: string;
    purpose: 'verify_email' | 'password_reset';
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void>;
  consumeEmailToken(
    tokenHash: string,
    purpose: 'verify_email' | 'password_reset'
  ): Promise<EmailTokenRecord | null>;

  createDeviceAndRefreshFamily(input: {
    userId: string;
    deviceLabel: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<{ device: DeviceRecord; family: RefreshFamilyRecord }>;
  findDeviceForUser(
    userId: string,
    deviceId: string
  ): Promise<DeviceRecord | null>;
  listDevicesForUser(userId: string): Promise<DeviceRecord[]>;
  touchDevice(userId: string, deviceId: string): Promise<void>;
  revokeDevice(userId: string, deviceId: string): Promise<boolean>;
  revokeAllDevicesAndFamilies(userId: string): Promise<void>;

  findRefreshFamilyByTokenHash(
    tokenHash: string
  ): Promise<{
    family: RefreshFamilyRecord;
    matchedPrevious: boolean;
  } | null>;
  rotateRefreshToken(
    familyId: string,
    userId: string,
    newTokenHash: string,
    newExpiresAt: Date
  ): Promise<void>;
  revokeRefreshFamily(familyId: string, userId: string): Promise<void>;

  upsertWrappedKey(input: Omit<WrappedKeyRecord, 'updatedAt'>): Promise<WrappedKeyRecord>;
  getWrappedKeys(userId: string): Promise<WrappedKeyRecord[]>;

  pushEncryptedRecords(
    userId: string,
    items: SyncPushItem[]
  ): Promise<SyncPushResult>;
  pullEncryptedRecords(
    userId: string,
    cursor: number,
    limit: number
  ): Promise<{
    records: EncryptedBlobRecord[];
    nextCursor: number;
    hasMore: boolean;
  }>;
  exportUserBundle(userId: string): Promise<{
    user: {
      id: string;
      email: string;
      emailVerifiedAt: string | null;
      totpEnabled: boolean;
      consentVersion: string;
      createdAt: string;
    } | null;
    devices: DeviceRecord[];
    wrappedKeys: WrappedKeyRecord[];
    records: EncryptedBlobRecord[];
  }>;
  hardDeleteUser(userId: string): Promise<void>;

  appendAuditEvent(event: AuditEventInput): Promise<void>;
  listAuditEvents(userId: string): Promise<AuditEventRecord[]>;
  close(): Promise<void>;
}
