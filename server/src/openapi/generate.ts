import fs from 'node:fs';
import path from 'node:path';
import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from '@asteasolutions/zod-to-openapi';
import {
  authTokensResponseSchema,
  changePasswordRequestSchema,
  deleteAccountRequestSchema,
  deviceIdParamSchema,
  devicesListResponseSchema,
  errorResponseSchema,
  exportResponseSchema,
  getKeysResponseSchema,
  loginRequestSchema,
  loginResponseSchema,
  messageResponseSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  putKeysRequestSchema,
  refreshRequestSchema,
  refreshResponseSchema,
  registerRequestSchema,
  resendVerificationRequestSchema,
  syncPullQuerySchema,
  syncPullResponseSchema,
  syncPushRequestSchema,
  syncPushResponseSchema,
  totpCodeRequestSchema,
  totpDisableRequestSchema,
  totpSetupResponseSchema,
  verifyEmailRequestSchema,
} from '../schemas/v1';

export function buildOpenApiDocument() {
  const registry = new OpenAPIRegistry();

  registry.registerComponent('securitySchemes', 'bearerAuth', {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
  });

  const jsonContent = (schema: any) => ({
    'application/json': { schema },
  });

  registry.registerPath({
    method: 'get',
    path: '/v1/health',
    summary: 'Health check',
    responses: {
      200: { description: 'OK', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/register',
    summary: 'Register a new account (uniform response prevents enumeration)',
    request: { body: { content: jsonContent(registerRequestSchema) } },
    responses: {
      202: { description: 'Accepted', content: jsonContent(messageResponseSchema) },
      400: { description: 'Validation / breached password error', content: jsonContent(errorResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/verify-email',
    summary: 'Verify email with single-use token',
    request: { body: { content: jsonContent(verifyEmailRequestSchema) } },
    responses: {
      200: { description: 'Verified', content: jsonContent(messageResponseSchema) },
      400: { description: 'Invalid or expired token', content: jsonContent(errorResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/resend-verification',
    summary: 'Resend email verification token (uniform timing)',
    request: { body: { content: jsonContent(resendVerificationRequestSchema) } },
    responses: {
      202: { description: 'Accepted', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/login',
    summary: 'Authenticate device and issue short-lived JWT + 256-bit refresh token',
    request: { body: { content: jsonContent(loginRequestSchema) } },
    responses: {
      200: { description: 'Authenticated or MFA challenge', content: jsonContent(loginResponseSchema) },
      401: { description: 'Invalid credentials', content: jsonContent(errorResponseSchema) },
      429: { description: 'Rate limited', content: jsonContent(errorResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/refresh',
    summary: 'Rotate refresh token (reuse revokes entire token family)',
    request: { body: { content: jsonContent(refreshRequestSchema) } },
    responses: {
      200: { description: 'Rotated tokens', content: jsonContent(refreshResponseSchema) },
      401: { description: 'Invalid or reused token', content: jsonContent(errorResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/logout',
    summary: 'Revoke current device session and denylist JWT',
    security: [{ bearerAuth: [] }],
    responses: {
      200: { description: 'Logged out', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/logout-all',
    summary: 'Revoke all devices and sessions for authenticated user',
    security: [{ bearerAuth: [] }],
    responses: {
      200: { description: 'All sessions revoked', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/password/change',
    summary: 'Change login password and revoke other sessions',
    security: [{ bearerAuth: [] }],
    request: { body: { content: jsonContent(changePasswordRequestSchema) } },
    responses: {
      200: { description: 'Password updated', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/password/reset-request',
    summary: 'Request single-use password reset token (uniform response)',
    request: { body: { content: jsonContent(passwordResetRequestSchema) } },
    responses: {
      202: { description: 'Accepted', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/password/reset-confirm',
    summary: 'Confirm password reset and invalidate all sessions',
    request: { body: { content: jsonContent(passwordResetConfirmSchema) } },
    responses: {
      200: { description: 'Password reset', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/2fa/setup',
    summary: 'Generate TOTP 2FA secret',
    security: [{ bearerAuth: [] }],
    responses: {
      200: { description: 'TOTP URI', content: jsonContent(totpSetupResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/2fa/verify',
    summary: 'Verify and enable TOTP 2FA',
    security: [{ bearerAuth: [] }],
    request: { body: { content: jsonContent(totpCodeRequestSchema) } },
    responses: {
      200: { description: '2FA enabled', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/auth/2fa/disable',
    summary: 'Disable TOTP 2FA',
    security: [{ bearerAuth: [] }],
    request: { body: { content: jsonContent(totpDisableRequestSchema) } },
    responses: {
      200: { description: '2FA disabled', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/v1/devices',
    summary: 'List user devices',
    security: [{ bearerAuth: [] }],
    responses: {
      200: { description: 'Device list', content: jsonContent(devicesListResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/v1/devices/{deviceId}',
    summary: 'Revoke a device session',
    security: [{ bearerAuth: [] }],
    request: { params: deviceIdParamSchema },
    responses: {
      200: { description: 'Revoked', content: jsonContent(messageResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'put',
    path: '/v1/keys',
    summary: 'Store client-wrapped DEKs',
    security: [{ bearerAuth: [] }],
    request: { body: { content: jsonContent(putKeysRequestSchema) } },
    responses: {
      200: { description: 'Keys stored', content: jsonContent(getKeysResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/v1/keys',
    summary: 'Fetch client-wrapped DEKs',
    security: [{ bearerAuth: [] }],
    responses: {
      200: { description: 'Wrapped keys', content: jsonContent(getKeysResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'post',
    path: '/v1/sync/push',
    summary: 'Push encrypted blobs with optimistic version vector conflict checks',
    security: [{ bearerAuth: [] }],
    request: { body: { content: jsonContent(syncPushRequestSchema) } },
    responses: {
      200: { description: 'Push result', content: jsonContent(syncPushResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/v1/sync/pull',
    summary: 'Incremental cursor-based pull of encrypted blobs',
    security: [{ bearerAuth: [] }],
    request: { query: syncPullQuerySchema },
    responses: {
      200: { description: 'Encrypted records', content: jsonContent(syncPullResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'get',
    path: '/v1/account/export',
    summary: 'Export encrypted user bundle',
    security: [{ bearerAuth: [] }],
    responses: {
      200: { description: 'Export JSON', content: jsonContent(exportResponseSchema) },
    },
  });

  registry.registerPath({
    method: 'delete',
    path: '/v1/account',
    summary: 'Hard delete account and all encrypted blobs/sessions',
    security: [{ bearerAuth: [] }],
    request: { body: { content: jsonContent(deleteAccountRequestSchema) } },
    responses: {
      200: { description: 'Account deleted', content: jsonContent(messageResponseSchema) },
    },
  });

  // Reference authTokensResponseSchema to ensure registration
  void authTokensResponseSchema;

  const generator = new OpenApiGeneratorV31(registry.definitions);
  return generator.generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Flowly E2EE Sync API',
      version: '1.0.0',
      description:
        'Zero-knowledge encrypted sync API for Flowly. Server never receives plaintext menstrual, mood, or symptom data.',
    },
    servers: [{ url: 'https://api.flowly.example' }],
  });
}

if (require.main === module) {
  const doc = buildOpenApiDocument();
  const outPath = path.resolve(__dirname, '../../openapi.json');
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2), 'utf8');
  process.stdout.write(`Generated OpenAPI spec at ${outPath}\n`);
}
