import fs from 'fs';
import path from 'path';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function isBlueOrPurple(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  // Blue-dominant or purple/violet (B noticeably exceeds G, and isn't warm rose/red where R dominates B strongly)
  if (b > r + 10 && b >= g) return true;
  if (b > g + 18 && b >= r - 12) return true;
  return false;
}

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      out.push(...collectFiles(full));
    } else if (/\.(ts|tsx|json)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Zero blue/purple palette audit', () => {
  it('contains no blue or purple/violet hex colors in src/ or app.json', () => {
    const root = path.resolve(__dirname, '../../..');
    const files = [...collectFiles(path.join(root, 'src')), path.join(root, 'app.json')];
    const violations: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      const matches = content.match(/#[0-9a-fA-F]{6}\b/g) ?? [];
      for (const hex of matches) {
        if (isBlueOrPurple(hex)) {
          violations.push(`${path.relative(root, file)}: ${hex}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
