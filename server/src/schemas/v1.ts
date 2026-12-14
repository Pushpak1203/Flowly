import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

export const errorResponseSchema = z
  .object({
    error: z.string(),
    code: z.string().optional(),
    requestId: z.string().optional(),
  })
  .strict();

export const messageResponseSchema = z
  .object({
    message: z.string(),
  })
  .strict();

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .max(254);

export const passwordSchema = z.string().min(12).max(128);

export const base64Strict = z
  .string()
  .min(1)
  .max(131072)
  .regex(/^[A-Za-z0-9+/=]+$/, 'Invalid base64');

export const registerRequestSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    consentVersion: z.string().min(1).max(32).default('dpdp-v1'),
    deviceLabel: z.string().trim().min(1).max(64).default('Mobile device'),
  })
  .strict();

export const verifyEmailRequestSchema = z
  .object({
    token: z.string().min(16).max(256),
  })
  .strict();

export const resendVerificationRequestSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const loginRequestSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(128),
    deviceLabel: z.string().trim().min(1).max(64).default('Mobile device'),
    totpCode: z
      .string()
      .regex(/^\d{6}$/)
      .optional(),
  })
  .strict();

export const authTokensResponseSchema = z
  .object({
    mfaRequired: z.literal(false),
    accessToken: z.string(),
    refreshToken: z.string(),
    expiresInSeconds: z.number().int().positive(),
    user: z
      .object({
        id: z.string().uuid(),
        emailVerified: z.boolean(),
        totpEnabled: z.boolean(),
      })
      .strict(),
    deviceId: z.string().uuid(),
  })
  .strict();

export const loginMfaChallengeResponseSchema = z
  .object({
    mfaRequired: z.literal(true),
  })
  .strict();

export const loginResponseSchema = z.union([
  authTokensResponseSchema,
  loginMfaChallengeResponseSchema,
]);

export const refreshRequestSchema = z
  .object({
    refreshToken: z.string().min(16).max(256),
  })
  .strict();

export const refreshResponseSchema = z
  .object({
    accessToken: z.string(),
    refreshToken: z.string(),
    expiresInSeconds: z.number().int().positive(),
  })
  .strict();

export const changePasswordRequestSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: passwordSchema,
  })
  .strict();

export const passwordResetRequestSchema = z
  .object({
    email: emailSchema,
  })
  .strict();

export const passwordResetConfirmSchema = z
  .object({
    token: z.string().min(16).max(256),
    newPassword: passwordSchema,
  })
  .strict();

export const totpSetupResponseSchema = z
  .object({
    otpauthUri: z.string(),
    secretBase32: z.string(),
  })
  .strict();

export const totpCodeRequestSchema = z
  .object({
    totpCode: z.string().regex(/^\d{6}$/),
  })
  .strict();

export const totpDisableRequestSchema = z
  .object({
    password: z.string().min(1).max(128),
    totpCode: z.string().regex(/^\d{6}$/),
  })
  .strict();

export const deviceItemSchema = z
  .object({
    id: z.string().uuid(),
    label: z.string(),
    lastSeenAt: z.string(),
    revokedAt: z.string().nullable(),
    createdAt: z.string(),
    isCurrent: z.boolean(),
  })
  .strict();

export const devicesListResponseSchema = z
  .object({
    devices: z.array(deviceItemSchema),
  })
  .strict();

export const deviceIdParamSchema = z
  .object({
    deviceId: z.string().uuid(),
  })
  .strict();

export const wrappedKeyEnvelopeSchema = z
  .object({
    keyType: z.enum(['passphrase', 'recovery']),
    wrappedDekB64: base64Strict,
    nonceB64: z
      .string()
      .min(16)
      .max(64)
      .regex(/^[A-Za-z0-9+/=]+$/),
    saltB64: z
      .string()
      .min(16)
      .max(64)
      .regex(/^[A-Za-z0-9+/=]+$/),
    kdfParams: z.record(z.string(), z.unknown()),
    version: z.number().int().min(1).max(100),
  })
  .strict();

export const putKeysRequestSchema = z
  .object({
    keys: z.array(wrappedKeyEnvelopeSchema).min(1).max(2),
  })
  .strict();

export const getKeysResponseSchema = z
  .object({
    keys: z.array(
      wrappedKeyEnvelopeSchema.extend({
        updatedAt: z.string(),
      })
    ),
  })
  .strict();

export const syncPushItemSchema = z
  .object({
    recordId: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9._:-]+$/),
    ciphertextB64: base64Strict,
    nonceB64: z
      .string()
      .min(16)
      .max(64)
      .regex(/^[A-Za-z0-9+/=]+$/),
    schemaVersion: z.number().int().min(1).max(100),
    baseVersion: z.number().int().min(0).max(10000000),
    deleted: z.boolean().default(false),
  })
  .strict();

export const syncPushRequestSchema = z
  .object({
    records: z.array(syncPushItemSchema).min(1).max(50),
  })
  .strict();

export const syncRecordViewSchema = z
  .object({
    recordId: z.string(),
    ciphertextB64: z.string(),
    nonceB64: z.string(),
    schemaVersion: z.number().int(),
    version: z.number().int(),
    serverSeq: z.number().int(),
    updatedAt: z.string(),
    deleted: z.boolean(),
  })
  .strict();

export const syncPushResponseSchema = z
  .object({
    accepted: z.array(
      z
        .object({
          recordId: z.string(),
          version: z.number().int(),
          serverSeq: z.number().int(),
          updatedAt: z.string(),
        })
        .strict()
    ),
    conflicts: z.array(
      z
        .object({
          recordId: z.string(),
          serverRecord: syncRecordViewSchema,
        })
        .strict()
    ),
    latestCursor: z.number().int(),
  })
  .strict();

export const syncPullQuerySchema = z
  .object({
    cursor: z.coerce.number().int().min(-1).default(0),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const syncPullResponseSchema = z
  .object({
    records: z.array(syncRecordViewSchema),
    nextCursor: z.number().int(),
    hasMore: z.boolean(),
  })
  .strict();

export const deleteAccountRequestSchema = z
  .object({
    password: z.string().min(1).max(128),
    confirmation: z.literal('DELETE MY FLOWLY DATA'),
  })
  .strict();

export const exportResponseSchema = z
  .object({
    exportedAt: z.string(),
    privacyNote: z.string(),
    user: z
      .object({
        id: z.string().uuid(),
        email: z.string(),
        emailVerifiedAt: z.string().nullable(),
        totpEnabled: z.boolean(),
        consentVersion: z.string(),
        createdAt: z.string(),
      })
      .strict()
      .nullable(),
    devices: z.array(
      z
        .object({
          id: z.string().uuid(),
          label: z.string(),
          lastSeenAt: z.string(),
          revokedAt: z.string().nullable(),
          createdAt: z.string(),
        })
        .strict()
    ),
    wrappedKeys: z.array(
      wrappedKeyEnvelopeSchema.extend({
        updatedAt: z.string(),
      })
    ),
    records: z.array(syncRecordViewSchema),
  })
  .strict();
