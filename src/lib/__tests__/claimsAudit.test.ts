import fs from 'fs';
import path from 'path';

const BANNED_PHRASES: RegExp[] = [
  /\bclinically proven\b/i,
  /\bdoctor[- ]approved\b/i,
  /\bmedically accurate\b/i,
  /\bprofessionally reviewed\b/i,
  /\bclinically reviewed\b/i,
  /\breviewed by (?:a )?(?:doctor|clinician|physician)\b/i,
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

const BANNED_AGE_PHRASES: RegExp[] = [
  /\b18 or older\b/i,
  /\bmust be at least\b/i,
  /\bnot intended for children\b/i,
  /\bparental consent\b/i,
  /\bdo not knowingly collect\b/i,
  /\bage verified\b/i,
  /\bonly for users 18\+/i,
  /\bnot directed at children\b/i,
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

describe('Phase 3 banned claims, age-removal & dark-pattern text guard', () => {
  it('contains no banned health, accuracy, review, or security phrases in user-facing files', () => {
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

  it('contains no prohibited age-restriction or parental-consent phrases across any document or app source', () => {
    const root = path.resolve(__dirname, '../../..');
    const allDocsAndSrc = [
      ...collectUserFacingFiles(path.join(root, 'src')),
      ...collectUserFacingFiles(path.join(root, 'legal')),
      ...collectUserFacingFiles(path.join(root, 'docs')),
      ...collectUserFacingFiles(path.join(root, 'store-listing')),
      path.join(root, 'app.json'),
      path.join(root, 'README.md'),
      path.join(root, 'CLAIMS_REGISTER.md'),
      path.join(root, 'COMPLIANCE_REPORT.md'),
      path.join(root, 'THIRD_PARTY_REGISTER.md'),
    ];

    const violations: string[] = [];
    for (const file of allDocsAndSrc) {
      const content = fs.readFileSync(file, 'utf8');
      for (const rx of BANNED_AGE_PHRASES) {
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

  it('keeps fertile window estimate hidden behind an OFF-by-default Settings toggle and uses verified Tele-MANAS numbers', () => {
    const root = path.resolve(__dirname, '../../..');
    const storageSrc = fs.readFileSync(path.join(root, 'src/lib/storage.ts'), 'utf8');
    const settingsSrc = fs.readFileSync(path.join(root, 'src/app/settings.tsx'), 'utf8');
    const consentSrc = fs.readFileSync(path.join(root, 'src/app/consent.tsx'), 'utf8');
    const moodSrc = fs.readFileSync(path.join(root, 'src/app/(tabs)/mood.tsx'), 'utf8');

    expect(storageSrc).toContain('showFertileWindow: false');
    expect(settingsSrc).toContain('Show estimated fertile window (not for contraception)');
    expect(consentSrc).toContain(
      'If you lose both your passphrase and your recovery key, your cloud data cannot be recovered by us.'
    );
    expect(moodSrc).toContain('14416');
    expect(moodSrc).toContain('1-800-891-4416');
    expect(moodSrc).toContain('112');
    expect(moodSrc).not.toContain('1-800-91-4416');
  });

  it('keeps legal/site static HTML pages tracker-free, footer-linked, and free of unsupported deletion promises', () => {
    const root = path.resolve(__dirname, '../../..');
    const siteDir = path.join(root, 'legal/site');
    const htmlFiles = fs
      .readdirSync(siteDir)
      .filter((f) => f.endsWith('.html'))
      .map((f) => path.join(siteDir, f));

    expect(htmlFiles.map((f) => path.basename(f))).toContain('delete-account.html');
    expect(htmlFiles.map((f) => path.basename(f))).toContain('index.html');

    for (const file of htmlFiles) {
      const html = fs.readFileSync(file, 'utf8');
      expect(html).not.toMatch(/<script\b/i);
      expect(html).not.toMatch(/https?:\/\//i);
      expect(html).not.toMatch(/document\.cookie/i);
      expect(html).toContain('delete-account.html');
      expect(html).toContain('index.html#rights-grievance');
    }

    const delHtml = fs.readFileSync(path.join(siteDir, 'delete-account.html'), 'utf8');
    expect(delHtml).toContain('[DELETION_SLA_DAYS]');
    expect(delHtml).toContain('[CONTACT_EMAIL]');
    expect(delHtml).toContain('[GRIEVANCE_OFFICER_NAME_AND_EMAIL]');
    expect(delHtml).not.toMatch(/\binstant(?:ly)?\b/i);
    expect(delHtml).not.toMatch(/\bguaranteed\b/i);
    expect(delHtml).not.toMatch(/immediate(?:ly)?\s+(?:erased|removed|deleted)\s+from\s+(?:all\s+)?(?:backups|logs)/i);
  });
});
