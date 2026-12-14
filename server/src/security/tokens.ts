import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { AppConfig } from '../config';

export interface AccessTokenClaims {
  sub: string;
  did: string; // deviceId
  jti: string;
  iat: number;
  exp: number;
}

const ISSUER = 'flowly-api';
const AUDIENCE = 'flowly-mobile';

function getSigningKey(secret: string): Uint8Array {
  return Buffer.from(secret, 'utf8');
}

export async function signAccessToken(
  userId: string,
  deviceId: string,
  config: AppConfig
): Promise<{ token: string; jti: string; expiresInSeconds: number }> {
  const jti = crypto.randomUUID();
  const expiresInSeconds = Math.min(900, config.ACCESS_TOKEN_TTL_SECONDS);

  const token = await new SignJWT({ did: deviceId })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(`${expiresInSeconds}s`)
    .sign(getSigningKey(config.JWT_SECRET));

  return { token, jti, expiresInSeconds };
}

export async function verifyAccessToken(
  token: string,
  config: AppConfig
): Promise<AccessTokenClaims> {
  const { payload } = await jwtVerify(token, getSigningKey(config.JWT_SECRET), {
    algorithms: ['HS256'],
    issuer: ISSUER,
    audience: AUDIENCE,
  });

  if (
    typeof payload.sub !== 'string' ||
    typeof payload.did !== 'string' ||
    typeof payload.jti !== 'string' ||
    typeof payload.iat !== 'number' ||
    typeof payload.exp !== 'number'
  ) {
    throw new Error('Malformed access token claims');
  }

  return {
    sub: payload.sub,
    did: payload.did,
    jti: payload.jti,
    iat: payload.iat,
    exp: payload.exp,
  };
}
