import { execFileSync } from 'node:child_process';
import path from 'node:path';

describe('WCAG 2.2 AA contrast audit regression test', () => {
  it('passes all foreground/background, UI/SVG, border, and focus contrast checks with zero hard-coded colors', () => {
    const scriptPath = path.resolve(__dirname, '../../../scripts/contrast-audit.mjs');
    const raw = execFileSync(process.execPath, [scriptPath, '--json', '--strict'], {
      encoding: 'utf8',
    });
    const report = JSON.parse(raw);

    expect(report.results.length).toBeGreaterThan(35);
    expect(report.failures).toEqual([]);
    expect(report.hardCodedCount).toBe(0);
  });
});
