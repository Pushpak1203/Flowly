import crypto from 'node:crypto';

/**
 * Local breached/common >=12-char password blocklist for offline & fast checks.
 */
const LOCAL_BREACHED_PASSWORDS = new Set<string>([
  '123456789012',
  '1234567890123',
  'password1234',
  'password12345',
  'qwertyuiop12',
  'qwerty123456',
  'iloveyou1234',
  'letmein12345',
  'admin1234567',
  'welcome12345',
  'flowly123456',
  'periodtracker',
  'aaaaaaaaaaaa',
  '111111111111',
  '000000000000',
  'changeme1234',
  'trustno12345',
  'correcthorsebatterystaple',
]);

export async function isBreachedPassword(
  password: string,
  hibpEnabled: boolean
): Promise<boolean> {
  const normalized = password.trim().toLowerCase();
  if (LOCAL_BREACHED_PASSWORDS.has(normalized)) {
    return true;
  }

  // Reject single-character repetition (e.g. "zzzzzzzzzzzz")
  if (new Set(normalized).size < 3) {
    return true;
  }

  if (!hibpEnabled) {
    return false;
  }

  // k-anonymity HIBP range query: only the first 5 hex chars of SHA-1 leave the server.
  // URL host is hardcoded constant to prevent any SSRF.
  const sha1 = crypto
    .createHash('sha1')
    .update(password, 'utf8')
    .digest('hex')
    .toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
      headers: { 'Add-Padding': 'true' },
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const text = await res.text();
    for (const line of text.split(/\r?\n/)) {
      const [hashSuffix, countStr] = line.split(':');
      if (hashSuffix === suffix && Number(countStr) > 0) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
