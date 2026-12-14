import fs from 'fs';
import path from 'path';

const BANNED_PHRASES: RegExp[] = [
  /\bclinically proven\b/i,
  /\bdoctor[- ]approved\b/i,
  /\bmedically accurate\b/i,
  /\bguaranteed\b/i,
  /\b100%\s*secure\b/i,
  /\b100%\s*private\b/i,
  /\bunhackable\b/i,
  /\bhipaa\b/i,
  /\bsafe days\b/i,
  /\b99%\s*accurate\b/i,
  /\bai[- ]powered precision\b/i,
  /\bclean eating\b/i,
  /\bclean protein\b/i,
  /\bdetox\b/i,
  /\btrusted by \d+/i,
  /\b(?:dpdp|gdpr)\s+compliant\b/i,
];

function collectUserFacingFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      out.push(...collectUserFacingFiles(full));
    } else if (/\.(ts|tsx|json|md|html)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Phase 3 banned claims & dark-pattern text guard', () => {
  it('contains no banned health, accuracy, or security phrases in user-facing files', () => {
    const root = path.resolve(__dirname, '../../..');
    const files = [
      ...collectUserFacingFiles(path.join(root, 'src')),
      ...collectUserFacingFiles(path.join(root, 'legal')),
      path.join(root, 'app.json'),
      path.join(root, 'README.md'),
      path.join(root, 'store-listing/google-play-draft.md'),
    ];

    const violations: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const rx of BANNED_PHRASES) {
        const match = content.match(rx);
        if (match) {
          violations.push(`${path.relative(root, file)}: matched "${match[0]}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  it('keeps lock-screen notification titles and bodies free of cycle/period/medical terms', () => {
    const root = path.resolve(__dirname, '../../..');
    const notifSrc = fs.readFileSync(
      path.join(root, 'src/features/reminders/notifications.ts'),
      'utf8'
    );
    const matches = [...notifSrc.matchAll(/(?:title|body)\s*:\s*['"`]([^'"`]+)['"`]/g)];
    expect(matches.length).toBeGreaterThanOrEqual(6);
    for (const m of matches) {
      expect(m[1]).not.toMatch(/period|cycle|menstrual|cramp|ovulation|symptom|pregnant/i);
    }
  });
});
