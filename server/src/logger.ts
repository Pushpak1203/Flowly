import pino from 'pino';

export function maskEmail(email: string): string {
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return '***';
  }
  const local = parts[0];
  const domain = parts[1];
  const visible = local.length <= 2 ? local[0] ?? '*' : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function getPinoOptions(nodeEnv: 'development' | 'test' | 'production') {
  return {
    level: nodeEnv === 'test' ? 'silent' : 'info',
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'password',
        'newPassword',
        'currentPassword',
        'refreshToken',
        'accessToken',
        'token',
        'totpCode',
        'totpSecret',
        'secret',
        'ciphertext',
        'ciphertextB64',
        'wrappedDek',
        'wrappedDekB64',
        '*.password',
        '*.refreshToken',
        '*.accessToken',
        '*.ciphertextB64',
        '*.wrappedDekB64',
      ],
      censor: '[REDACTED]',
    },
  };
}

export function createLogger(nodeEnv: 'development' | 'test' | 'production') {
  return pino(getPinoOptions(nodeEnv));
}
