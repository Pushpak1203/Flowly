import { and, asc, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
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

export class PostgresFlowlyStore implements FlowlyStore {
  private readonly pool: Pool;
  private readonly db: NodePgDatabase<typeof schema>;

  constructor(databaseUrl: string) {
    this.pool = new Pool({
      connectionString: databaseUrl,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });
    this.db = drizzle(this.pool, { schema });
  }

  /**
   * Executes a query inside a transaction with Postgres RLS session variable
   * `app.current_user_id` bound to the authenticated userId.
   */
  private async withRls<T>(
    userId: string,
    fn: (tx: Parameters<Parameters<NodePgDatabase<typeof schema>['transaction']>[0]>[0]) => Promise<T>
  ): Promise<T> {
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`SELECT set_config('app.current_user_id', ${userId}, true)`
      );
      return fn(tx);
    });
  }

  async createUser(input: {
    email: string;
    passwordHash: string;
    consentVersion: string;
  }): Promise<UserRecord> {
    const email = input.email.trim().toLowerCase();
    const [row] = await this.db
      .insert(schema.users)
      .values({
        email,
        passwordHash: input.passwordHash,
        consentVersion: input.consentVersion,
      })
      .returning();
    if (!row) throw new Error('Failed to create user');
    return row;
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const [row] = await this.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email.trim().toLowerCase()))
      .limit(1);
    return row ?? null;
  }

  async findUserById(userId: string): Promise<UserRecord | null> {
    const [row] = await this.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    return row ?? null;
  }

  async markEmailVerified(userId: string): Promise<void> {
    await this.db
      .update(schema.users)
      .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
      .where(eq(schema.users.id, userId));
  }

  async updatePasswordHash(userId: string, newHash: string): Promise<void> {
    await this.db
      .update(schema.users)
      .set({
        passwordHash: newHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, userId));
  }

  async recordFailedLogin(
    userId: string,
    attempts: number,
    lockedUntil: Date | null
  ): Promise<void> {
    await this.db
      .update(schema.users)
      .set({
        failedLoginAttempts: attempts,
        lockedUntil,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, userId));
  }

  async clearFailedLogins(userId: string): Promise<void> {
    await this.db
      .update(schema.users)
      .set({ failedLoginAttempts: 0, lockedUntil: null })
      .where(eq(schema.users.id, userId));
  }

  async setTotpSecret(
    userId: string,
    secretEnc: string | null,
    enabled: boolean
  ): Promise<void> {
    await this.db
      .update(schema.users)
      .set({
        totpSecretEnc: secretEnc,
        totpEnabled: enabled,
        updatedAt: new Date(),
      })
      .where(eq(schema.users.id, userId));
  }

  async createEmailToken(input: {
    userId: string;
    purpose: 'verify_email' | 'password_reset';
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await this.db.insert(schema.emailTokens).values({
      userId: input.userId,
      purpose: input.purpose,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
    });
  }

  async consumeEmailToken(
    tokenHash: string,
    purpose: 'verify_email' | 'password_reset'
  ): Promise<EmailTokenRecord | null> {
    const now = new Date();
    const [row] = await this.db
      .update(schema.emailTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(schema.emailTokens.tokenHash, tokenHash),
          eq(schema.emailTokens.purpose, purpose),
          isNull(schema.emailTokens.usedAt),
          gt(schema.emailTokens.expiresAt, now)
        )
      )
      .returning();
    if (!row) return null;
    return {
      ...row,
      purpose: row.purpose as 'verify_email' | 'password_reset',
    };
  }

  async createDeviceAndRefreshFamily(input: {
    userId: string;
    deviceLabel: string;
    refreshTokenHash: string;
    expiresAt: Date;
  }): Promise<{ device: DeviceRecord; family: RefreshFamilyRecord }> {
    return this.withRls(input.userId, async (tx) => {
      const [device] = await tx
        .insert(schema.devices)
        .values({
          userId: input.userId,
          label: input.deviceLabel,
        })
        .returning();
      if (!device) throw new Error('Failed to create device');

      const [family] = await tx
        .insert(schema.refreshTokenFamilies)
        .values({
          userId: input.userId,
          deviceId: device.id,
          currentTokenHash: input.refreshTokenHash,
          expiresAt: input.expiresAt,
        })
        .returning();
      if (!family) throw new Error('Failed to create refresh family');

      return { device, family };
    });
  }

  async findDeviceForUser(
    userId: string,
    deviceId: string
  ): Promise<DeviceRecord | null> {
    return this.withRls(userId, async (tx) => {
      const [row] = await tx
        .select()
        .from(schema.devices)
        .where(
          and(eq(schema.devices.id, deviceId), eq(schema.devices.userId, userId))
        )
        .limit(1);
      return row ?? null;
    });
  }

  async listDevicesForUser(userId: string): Promise<DeviceRecord[]> {
    return this.withRls(userId, async (tx) => {
      return tx
        .select()
        .from(schema.devices)
        .where(eq(schema.devices.userId, userId))
        .orderBy(desc(schema.devices.createdAt));
    });
  }

  async touchDevice(userId: string, deviceId: string): Promise<void> {
    await this.withRls(userId, async (tx) => {
      await tx
        .update(schema.devices)
        .set({ lastSeenAt: new Date() })
        .where(
          and(eq(schema.devices.id, deviceId), eq(schema.devices.userId, userId))
        );
    });
  }

  async revokeDevice(userId: string, deviceId: string): Promise<boolean> {
    return this.withRls(userId, async (tx) => {
      const now = new Date();
      const updated = await tx
        .update(schema.devices)
        .set({ revokedAt: now })
        .where(
          and(eq(schema.devices.id, deviceId), eq(schema.devices.userId, userId))
        )
        .returning();
      if (updated.length === 0) return false;

      await tx
        .update(schema.refreshTokenFamilies)
        .set({ familyRevokedAt: now, updatedAt: now })
        .where(
          and(
            eq(schema.refreshTokenFamilies.userId, userId),
            eq(schema.refreshTokenFamilies.deviceId, deviceId)
          )
        );
      return true;
    });
  }

  async revokeAllDevicesAndFamilies(userId: string): Promise<void> {
    await this.withRls(userId, async (tx) => {
      const now = new Date();
      await tx
        .update(schema.devices)
        .set({ revokedAt: now })
        .where(and(eq(schema.devices.userId, userId), isNull(schema.devices.revokedAt)));
      await tx
        .update(schema.refreshTokenFamilies)
        .set({ familyRevokedAt: now, updatedAt: now })
        .where(
          and(
            eq(schema.refreshTokenFamilies.userId, userId),
            isNull(schema.refreshTokenFamilies.familyRevokedAt)
          )
        );
    });
  }

  async findRefreshFamilyByTokenHash(tokenHash: string): Promise<{
    family: RefreshFamilyRecord;
    matchedPrevious: boolean;
  } | null> {
    const [curr] = await this.db
      .select()
      .from(schema.refreshTokenFamilies)
      .where(eq(schema.refreshTokenFamilies.currentTokenHash, tokenHash))
      .limit(1);
    if (curr) return { family: curr, matchedPrevious: false };

    const [prev] = await this.db
      .select()
      .from(schema.refreshTokenFamilies)
      .where(eq(schema.refreshTokenFamilies.previousTokenHash, tokenHash))
      .limit(1);
    if (prev) return { family: prev, matchedPrevious: true };

    return null;
  }

  async rotateRefreshToken(
    familyId: string,
    userId: string,
    newTokenHash: string,
    newExpiresAt: Date
  ): Promise<void> {
    await this.withRls(userId, async (tx) => {
      const [fam] = await tx
        .select()
        .from(schema.refreshTokenFamilies)
        .where(
          and(
            eq(schema.refreshTokenFamilies.id, familyId),
            eq(schema.refreshTokenFamilies.userId, userId)
          )
        )
        .limit(1);
      if (!fam) return;

      await tx
        .update(schema.refreshTokenFamilies)
        .set({
          previousTokenHash: fam.currentTokenHash,
          currentTokenHash: newTokenHash,
          expiresAt: newExpiresAt,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.refreshTokenFamilies.id, familyId),
            eq(schema.refreshTokenFamilies.userId, userId)
          )
        );
    });
  }

  async revokeRefreshFamily(familyId: string, userId: string): Promise<void> {
    await this.withRls(userId, async (tx) => {
      await tx
        .update(schema.refreshTokenFamilies)
        .set({ familyRevokedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(schema.refreshTokenFamilies.id, familyId),
            eq(schema.refreshTokenFamilies.userId, userId)
          )
        );
    });
  }

  async upsertWrappedKey(
    input: Omit<WrappedKeyRecord, 'updatedAt'>
  ): Promise<WrappedKeyRecord> {
    return this.withRls(input.userId, async (tx) => {
      const now = new Date();
      const [row] = await tx
        .insert(schema.wrappedKeys)
        .values({
          userId: input.userId,
          keyType: input.keyType,
          wrappedDek: Buffer.from(input.wrappedDekB64, 'base64'),
          nonce: Buffer.from(input.nonceB64, 'base64'),
          salt: Buffer.from(input.saltB64, 'base64'),
          kdfParams: input.kdfParams,
          version: input.version,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [schema.wrappedKeys.userId, schema.wrappedKeys.keyType],
          set: {
            wrappedDek: Buffer.from(input.wrappedDekB64, 'base64'),
            nonce: Buffer.from(input.nonceB64, 'base64'),
            salt: Buffer.from(input.saltB64, 'base64'),
            kdfParams: input.kdfParams,
            version: input.version,
            updatedAt: now,
          },
        })
        .returning();
      if (!row) throw new Error('Failed to store wrapped key');
      return {
        userId: row.userId,
        keyType: row.keyType as 'passphrase' | 'recovery',
        wrappedDekB64: row.wrappedDek.toString('base64'),
        nonceB64: row.nonce.toString('base64'),
        saltB64: row.salt.toString('base64'),
        kdfParams: row.kdfParams as Record<string, unknown>,
        version: row.version,
        updatedAt: row.updatedAt,
      };
    });
  }

  async getWrappedKeys(userId: string): Promise<WrappedKeyRecord[]> {
    return this.withRls(userId, async (tx) => {
      const rows = await tx
        .select()
        .from(schema.wrappedKeys)
        .where(eq(schema.wrappedKeys.userId, userId));
      return rows.map((row) => ({
        userId: row.userId,
        keyType: row.keyType as 'passphrase' | 'recovery',
        wrappedDekB64: row.wrappedDek.toString('base64'),
        nonceB64: row.nonce.toString('base64'),
        saltB64: row.salt.toString('base64'),
        kdfParams: row.kdfParams as Record<string, unknown>,
        version: row.version,
        updatedAt: row.updatedAt,
      }));
    });
  }

  async pushEncryptedRecords(
    userId: string,
    items: SyncPushItem[]
  ): Promise<SyncPushResult> {
    return this.withRls(userId, async (tx) => {
      const [userRow] = await tx
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .for('update');
      if (!userRow) throw new Error('USER_NOT_FOUND');

      let cursor = userRow.syncCursor;
      const accepted: SyncPushResult['accepted'] = [];
      const conflicts: SyncPushResult['conflicts'] = [];

      for (const item of items) {
        const [existing] = await tx
          .select()
          .from(schema.encryptedRecords)
          .where(
            and(
              eq(schema.encryptedRecords.userId, userId),
              eq(schema.encryptedRecords.recordId, item.recordId)
            )
          )
          .limit(1);

        const currentVersion = existing ? existing.version : 0;

        if (item.baseVersion !== currentVersion && existing) {
          conflicts.push({
            recordId: item.recordId,
            serverRecord: {
              recordId: existing.recordId,
              ciphertextB64: existing.ciphertext.toString('base64'),
              nonceB64: existing.nonce.toString('base64'),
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
          conflicts.push({
            recordId: item.recordId,
            serverRecord: {
              recordId: item.recordId,
              ciphertextB64: '',
              nonceB64: '',
              schemaVersion: item.schemaVersion,
              version: 0,
              serverSeq: cursor,
              updatedAt: new Date().toISOString(),
              deleted: true,
            },
          });
          continue;
        }

        cursor += 1;
        const nextVersion = currentVersion + 1;
        const now = new Date();
        const ctBuf = Buffer.from(item.ciphertextB64, 'base64');
        const nonceBuf = Buffer.from(item.nonceB64, 'base64');

        await tx
          .insert(schema.encryptedRecords)
          .values({
            userId,
            recordId: item.recordId,
            ciphertext: ctBuf,
            nonce: nonceBuf,
            schemaVersion: item.schemaVersion,
            version: nextVersion,
            serverSeq: cursor,
            updatedAt: now,
            deletedAt: item.deleted ? now : null,
          })
          .onConflictDoUpdate({
            target: [schema.encryptedRecords.userId, schema.encryptedRecords.recordId],
            set: {
              ciphertext: ctBuf,
              nonce: nonceBuf,
              schemaVersion: item.schemaVersion,
              version: nextVersion,
              serverSeq: cursor,
              updatedAt: now,
              deletedAt: item.deleted ? now : null,
            },
          });

        accepted.push({
          recordId: item.recordId,
          version: nextVersion,
          serverSeq: cursor,
          updatedAt: now.toISOString(),
        });
      }

      await tx
        .update(schema.users)
        .set({ syncCursor: cursor, updatedAt: new Date() })
        .where(eq(schema.users.id, userId));

      return { accepted, conflicts, latestCursor: cursor };
    });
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
    return this.withRls(userId, async (tx) => {
      const rows = await tx
        .select()
        .from(schema.encryptedRecords)
        .where(
          and(
            eq(schema.encryptedRecords.userId, userId),
            gt(schema.encryptedRecords.serverSeq, cursor)
          )
        )
        .orderBy(asc(schema.encryptedRecords.serverSeq))
        .limit(limit + 1);

      const hasMore = rows.length > limit;
      const sliced = rows.slice(0, limit).map((r) => ({
        userId: r.userId,
        recordId: r.recordId,
        ciphertextB64: r.ciphertext.toString('base64'),
        nonceB64: r.nonce.toString('base64'),
        schemaVersion: r.schemaVersion,
        version: r.version,
        serverSeq: r.serverSeq,
        updatedAt: r.updatedAt,
        deletedAt: r.deletedAt,
      }));
      const nextCursor =
        sliced.length > 0 ? sliced[sliced.length - 1]!.serverSeq : cursor;
      return { records: sliced, nextCursor, hasMore };
    });
  }

  async exportUserBundle(userId: string) {
    const userRow = await this.findUserById(userId);
    const devices = await this.listDevicesForUser(userId);
    const wrappedKeys = await this.getWrappedKeys(userId);
    const { records } = await this.pullEncryptedRecords(userId, -1, 10000);
    return {
      user: userRow
        ? {
            id: userRow.id,
            email: userRow.email,
            emailVerifiedAt: userRow.emailVerifiedAt
              ? userRow.emailVerifiedAt.toISOString()
              : null,
            totpEnabled: userRow.totpEnabled,
            consentVersion: userRow.consentVersion,
            createdAt: userRow.createdAt.toISOString(),
          }
        : null,
      devices,
      wrappedKeys,
      records,
    };
  }

  async hardDeleteUser(userId: string): Promise<void> {
    await this.db.delete(schema.users).where(eq(schema.users.id, userId));
  }

  async appendAuditEvent(event: AuditEventInput): Promise<void> {
    await this.db.insert(schema.auditEvents).values({
      userId: event.userId,
      deviceId: event.deviceId ?? null,
      eventType: event.eventType,
      ipHash: event.ipHash ?? null,
      metadata: event.metadata ?? {},
    });
  }

  async listAuditEvents(userId: string): Promise<AuditEventRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.auditEvents)
      .where(eq(schema.auditEvents.userId, userId))
      .orderBy(desc(schema.auditEvents.createdAt))
      .limit(100);
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      deviceId: r.deviceId,
      eventType: r.eventType,
      ipHash: r.ipHash,
      metadata: r.metadata as Record<string, string | number | boolean>,
      createdAt: r.createdAt,
    }));
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
