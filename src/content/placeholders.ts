/**
 * Single source of truth for all legal, operational, and public-URL placeholders.
 * Replace these values before producing a public release build.
 * The release placeholder gate (scripts/check-release-placeholders.mjs) fails a
 * release check if any entry here remains an unresolved [BRACKET_PLACEHOLDER].
 */
export const LEGAL_PLACEHOLDERS = {
  COMPANY_LEGAL_NAME: '[COMPANY_LEGAL_NAME]',
  CONTACT_EMAIL: '[CONTACT_EMAIL]',
  GRIEVANCE_OFFICER_NAME_AND_EMAIL: '[GRIEVANCE_OFFICER_NAME_AND_EMAIL]',
  REGISTERED_ADDRESS: '[REGISTERED_ADDRESS]',
  HOSTING_PROVIDER_AND_REGION: '[HOSTING_PROVIDER_AND_REGION]',
  GOVERNING_LAW_AND_COURTS: '[GOVERNING_LAW_AND_COURTS]',
  DELETION_SLA_DAYS: '[DELETION_SLA_DAYS]',
  RETENTION_PERIODS: '[RETENTION_PERIODS]',
  RESPONSE_TIMEFRAME: '[RESPONSE_TIMEFRAME]',
  PUBLIC_PRIVACY_POLICY_URL: '[PUBLIC_PRIVACY_POLICY_URL]',
  PUBLIC_TERMS_URL: '[PUBLIC_TERMS_URL]',
  PUBLIC_DELETE_ACCOUNT_URL: '[PUBLIC_DELETE_ACCOUNT_URL]',
  PUBLIC_GRIEVANCE_URL: '[PUBLIC_GRIEVANCE_URL]',
} as const;

export type LegalPlaceholderKey = keyof typeof LEGAL_PLACEHOLDERS;

export type PlaceholderOverrides = Partial<Record<LegalPlaceholderKey, string>>;

const UNRESOLVED_PATTERN = /^\[[A-Z0-9_]+\]$/;

export function isPlaceholderResolved(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length > 0 && !UNRESOLVED_PATTERN.test(trimmed) && !trimmed.includes('[');
}

export function findUnresolvedPlaceholders(
  overrides?: PlaceholderOverrides
): LegalPlaceholderKey[] {
  const merged: Record<LegalPlaceholderKey, string> = {
    ...LEGAL_PLACEHOLDERS,
    ...(overrides ?? {}),
  };
  return (Object.keys(merged) as LegalPlaceholderKey[]).filter(
    (key) => !isPlaceholderResolved(merged[key])
  );
}

/**
 * Extracts a plain email address from either an email string or a combined
 * "Name <email@domain>" / "Name - email@domain" grievance officer field.
 */
export function extractEmailAddress(value: string): string | null {
  if (!isPlaceholderResolved(value)) return null;
  const match = value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0] : null;
}

export const GRIEVANCE_MAILTO_SUBJECT = 'Flowly Privacy & Data Rights Request';

/**
 * Builds a mailto: URI with a pre-filled subject ONLY (never body parameters,
 * personal data, health data, or device identifiers). Returns null if no
 * valid resolved email is configured yet.
 */
export function buildGrievanceMailtoUri(
  primaryContact: string = LEGAL_PLACEHOLDERS.GRIEVANCE_OFFICER_NAME_AND_EMAIL,
  fallbackContact: string = LEGAL_PLACEHOLDERS.CONTACT_EMAIL
): string | null {
  const email =
    extractEmailAddress(primaryContact) ?? extractEmailAddress(fallbackContact);
  if (!email) return null;
  return `mailto:${email}?subject=${encodeURIComponent(GRIEVANCE_MAILTO_SUBJECT)}`;
}

export function isHttpUrlResolved(url: string): boolean {
  return isPlaceholderResolved(url) && /^https?:\/\/\S+$/i.test(url.trim());
}
