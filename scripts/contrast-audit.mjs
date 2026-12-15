import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

export function parseHex(hex) {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function blendRgba(rgbaStr, bgHex) {
  const m = rgbaStr.match(
    /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i
  );
  if (!m) throw new Error(`Invalid rgba: ${rgbaStr}`);
  const fgR = Number(m[1]);
  const fgG = Number(m[2]);
  const fgB = Number(m[3]);
  const a = m[4] !== undefined ? Number(m[4]) : 1;
  const bg = parseHex(bgHex);
  return {
    r: Math.round(fgR * a + bg.r * (1 - a)),
    g: Math.round(fgG * a + bg.g * (1 - a)),
    b: Math.round(fgB * a + bg.b * (1 - a)),
  };
}

function channelLum(c) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relLuminance(rgb) {
  return (
    0.2126 * channelLum(rgb.r) +
    0.7152 * channelLum(rgb.g) +
    0.0722 * channelLum(rgb.b)
  );
}

export function contrastRatio(fgInput, bgHex) {
  const fg = fgInput.startsWith('#')
    ? parseHex(fgInput)
    : blendRgba(fgInput, bgHex);
  const bg = parseHex(bgHex);
  const l1 = relLuminance(fg);
  const l2 = relLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function loadThemePalette() {
  const tokensPath = path.join(repoRoot, 'src/theme/tokens.ts');
  const src = fs.readFileSync(tokensPath, 'utf8');
  const palette = {};
  const re = /^\s*(\w+):\s*'(#(?:[0-9a-fA-F]{6}))'/gm;
  let m;
  while ((m = re.exec(src)) !== null) {
    palette[m[1]] = m[2];
  }
  return palette;
}

export function extractSourceColors() {
  const srcDir = path.join(repoRoot, 'src');
  const findings = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name === '__tests__') continue;
        walk(full);
      } else if (/\.(ts|tsx)$/.test(entry.name)) {
        const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
        lines.forEach((line, idx) => {
          const hexes = line.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
          const rgbas = line.match(/rgba?\([^)]+\)/g) ?? [];
          for (const c of [...hexes, ...rgbas]) {
            findings.push({
              file: path.relative(repoRoot, full).replace(/\\/g, '/'),
              line: idx + 1,
              color: c,
            });
          }
        });
      }
    }
  }
  walk(srcDir);
  return findings;
}

export function runContrastAudit() {
  const p = loadThemePalette();

  // Check every real foreground/background, icon/bg, SVG/bg, border/bg, and state pairing used in Flowly
  const checks = [
    // Core Surfaces & Primary Text (4.5:1 normal text)
    { pair: 'onSurface on background', fg: p.onSurface, bg: p.background, min: 4.5, loc: 'src/theme/tokens.ts:63', kind: 'text' },
    { pair: 'onSurface on surfaceContainerLowest (cards)', fg: p.onSurface, bg: p.surfaceContainerLowest, min: 4.5, loc: 'src/theme/tokens.ts:63', kind: 'text' },
    { pair: 'onSurfaceVariant on background', fg: p.onSurfaceVariant, bg: p.background, min: 4.5, loc: 'src/theme/tokens.ts:64', kind: 'text' },
    { pair: 'onSurfaceVariant on surfaceContainerLow', fg: p.onSurfaceVariant, bg: p.surfaceContainerLow, min: 4.5, loc: 'src/theme/tokens.ts:64', kind: 'text' },
    { pair: 'mutedText on surfaceContainerLowest', fg: p.mutedText, bg: p.surfaceContainerLowest, min: 4.5, loc: 'src/theme/tokens.ts:65', kind: 'text' },
    { pair: 'mutedText on surfaceContainerLow', fg: p.mutedText, bg: p.surfaceContainerLow, min: 4.5, loc: 'src/theme/tokens.ts:65', kind: 'text' },
    { pair: 'inverseOnSurface on inverseSurface (Toast)', fg: p.inverseOnSurface, bg: p.inverseSurface, min: 4.5, loc: 'src/components/ToastBanner.tsx:37', kind: 'text' },

    // Primary / Pressed / Fixed / Error Buttons & Badges (4.5:1 text)
    { pair: 'onPrimary on primary (CTA default)', fg: p.onPrimary, bg: p.primary, min: 4.5, loc: 'src/theme/tokens.ts:19', kind: 'text' },
    { pair: 'onPrimary on onPrimaryFixedVariant (CTA pressed)', fg: p.onPrimary, bg: p.onPrimaryFixedVariant, min: 4.5, loc: 'src/app/onboarding.tsx:559', kind: 'text-pressed' },
    { pair: 'primary on surfaceContainerLowest (links/labels)', fg: p.primary, bg: p.surfaceContainerLowest, min: 4.5, loc: 'src/app/consent.tsx:524', kind: 'text' },
    { pair: 'primary on background (eyebrow text)', fg: p.primary, bg: p.background, min: 4.5, loc: 'src/app/(tabs)/mood.tsx:355', kind: 'text' },
    { pair: 'primary on primaryFixed (selected tab / privacy link)', fg: p.primary, bg: p.primaryFixed, min: 4.5, loc: 'src/app/(tabs)/_layout.tsx:100', kind: 'text-selected' },
    { pair: 'onPrimaryFixedVariant on primaryFixed', fg: p.onPrimaryFixedVariant, bg: p.primaryFixed, min: 4.5, loc: 'src/app/consent.tsx:490', kind: 'text-selected' },
    { pair: 'onPrimaryContainer on primaryContainer (Calendar Period)', fg: p.onPrimaryContainer, bg: p.primaryContainer, min: 4.5, loc: 'src/app/(tabs)/calendar.tsx:515', kind: 'text-selected' },
    { pair: 'onPrimaryFixed on primaryFixed (Active chip)', fg: p.onPrimaryFixed, bg: p.primaryFixed, min: 4.5, loc: 'src/theme/tokens.ts:25', kind: 'text' },
    { pair: 'onError on error (Delete CTA)', fg: p.onError, bg: p.error, min: 4.5, loc: 'src/theme/tokens.ts:69', kind: 'text-error' },
    { pair: 'error on errorContainer (Danger button)', fg: p.error, bg: p.errorContainer, min: 4.5, loc: 'src/app/privacy.tsx:932', kind: 'text-error' },
    { pair: 'onErrorContainer on errorContainer', fg: p.onErrorContainer, bg: p.errorContainer, min: 4.5, loc: 'src/theme/tokens.ts:71', kind: 'text-error' },

    // Secondary / Tertiary / Gold Phase Tints (4.5:1 text)
    { pair: 'secondary on surfaceContainerLow (meal slot)', fg: p.secondary, bg: p.surfaceContainerLow, min: 4.5, loc: 'src/app/(tabs)/nutrition.tsx:227', kind: 'text' },
    { pair: 'secondary on surfaceContainerLowest (eyebrow)', fg: p.secondary, bg: p.surfaceContainerLowest, min: 4.5, loc: 'src/app/(tabs)/nutrition.tsx:193', kind: 'text' },
    { pair: 'onSecondaryFixedVariant on secondaryFixed', fg: p.onSecondaryFixedVariant, bg: p.secondaryFixed, min: 4.5, loc: 'src/app/(tabs)/index.tsx:64', kind: 'text-selected' },
    { pair: 'onSecondaryFixed on secondaryFixed', fg: p.onSecondaryFixed, bg: p.secondaryFixed, min: 4.5, loc: 'src/app/onboarding.tsx:581', kind: 'text-selected' },
    { pair: 'tertiary on surfaceContainerLowest', fg: p.tertiary, bg: p.surfaceContainerLowest, min: 4.5, loc: 'src/app/consent.tsx:528', kind: 'text' },
    { pair: 'onTertiaryContainer on tertiaryContainer (Grounding CTA)', fg: p.onTertiaryContainer, bg: p.tertiaryContainer, min: 4.5, loc: 'src/app/(tabs)/mood.tsx:244', kind: 'text' },
    { pair: 'onTertiaryFixedVariant on tertiaryFixed', fg: p.onTertiaryFixedVariant, bg: p.tertiaryFixed, min: 4.5, loc: 'src/app/privacy.tsx:306', kind: 'text' },
    { pair: 'goldDeep on goldFixed (Ovulation badge)', fg: p.goldDeep, bg: p.goldFixed, min: 4.5, loc: 'src/theme/tokens.ts:47', kind: 'text' },
    { pair: 'goldDeep on surfaceContainerLowest', fg: p.goldDeep, bg: p.surfaceContainerLowest, min: 4.5, loc: 'src/components/CycleRing.tsx:103', kind: 'text' },

    // UI Components, Icons, Borders, Focus Rings & SVG Graphics (3.0:1 minimum)
    { pair: 'CycleRing menstrual (roseRing) on surfaceContainerLowest', fg: p.roseRing, bg: p.surfaceContainerLowest, min: 3.0, loc: 'src/components/CycleRing.tsx:44', kind: 'ui-svg' },
    { pair: 'CycleRing follicular (sageRing) on surfaceContainerLowest', fg: p.sageRing, bg: p.surfaceContainerLowest, min: 3.0, loc: 'src/components/CycleRing.tsx:45', kind: 'ui-svg' },
    { pair: 'CycleRing ovulation (goldRing) on surfaceContainerLowest', fg: p.goldRing, bg: p.surfaceContainerLowest, min: 3.0, loc: 'src/components/CycleRing.tsx:46', kind: 'ui-svg' },
    { pair: 'CycleRing luteal (coralRing) on surfaceContainerLowest', fg: p.coralRing, bg: p.surfaceContainerLowest, min: 3.0, loc: 'src/components/CycleRing.tsx:47', kind: 'ui-svg' },
    { pair: 'CycleRing menstrual (roseRing) on ring track (surfaceContainer)', fg: p.roseRing, bg: p.surfaceContainer, min: 3.0, loc: 'src/components/CycleRing.tsx:96', kind: 'ui-svg' },
    { pair: 'CycleRing follicular (sageRing) on ring track (surfaceContainer)', fg: p.sageRing, bg: p.surfaceContainer, min: 3.0, loc: 'src/components/CycleRing.tsx:96', kind: 'ui-svg' },
    { pair: 'CycleRing ovulation (goldRing) on ring track (surfaceContainer)', fg: p.goldRing, bg: p.surfaceContainer, min: 3.0, loc: 'src/components/CycleRing.tsx:96', kind: 'ui-svg' },
    { pair: 'CycleRing luteal (coralRing) on ring track (surfaceContainer)', fg: p.coralRing, bg: p.surfaceContainer, min: 3.0, loc: 'src/components/CycleRing.tsx:96', kind: 'ui-svg' },
    { pair: 'Home progressFill (coralRing) on track (surfaceContainerHigh)', fg: p.coralRing, bg: p.surfaceContainerHigh, min: 3.0, loc: 'src/app/(tabs)/index.tsx:169', kind: 'ui' },
    { pair: 'Calendar predicted dashed border (primary) on surfaceContainerLowest', fg: p.primary, bg: p.surfaceContainerLowest, min: 3.0, loc: 'src/app/(tabs)/calendar.tsx:258', kind: 'ui-border' },
    { pair: 'Focus indicator ring (focusRing) on surfaceContainerLowest', fg: p.focusRing, bg: p.surfaceContainerLowest, min: 3.0, loc: 'src/theme/tokens.ts:53', kind: 'ui-focus' },
    { pair: 'Focus indicator ring (focusRing) on background', fg: p.focusRing, bg: p.background, min: 3.0, loc: 'src/theme/tokens.ts:53', kind: 'ui-focus' },
    { pair: 'TextInput border (outline) on surfaceContainerLow', fg: p.outline, bg: p.surfaceContainerLow, min: 3.0, loc: 'src/app/settings.tsx:985', kind: 'ui-border' },
    { pair: 'Switch off-track (outline) vs card (surfaceContainerLowest)', fg: p.outline, bg: p.surfaceContainerLowest, min: 3.0, loc: 'src/components/RoseSwitch.tsx:37', kind: 'ui' },
    { pair: 'Interactive border (outline) on surfaceContainerLowest', fg: p.outline, bg: p.surfaceContainerLowest, min: 3.0, loc: 'src/theme/tokens.ts:74', kind: 'ui-border' },
    { pair: 'Primary icon (primary) on primaryFixed background', fg: p.primary, bg: p.primaryFixed, min: 3.0, loc: 'src/components/TopBar.tsx:86', kind: 'ui-icon' },
    { pair: 'Gold icon (goldDeep) on goldFixed background', fg: p.goldDeep, bg: p.goldFixed, min: 3.0, loc: 'src/app/settings.tsx:530', kind: 'ui-icon' },
  ];

  const results = checks.map((c) => {
    const ratio = contrastRatio(c.fg, c.bg);
    return {
      ...c,
      ratio: Number(ratio.toFixed(2)),
      pass: ratio >= c.min,
    };
  });

  const hardCoded = extractSourceColors().filter(
    (x) => !x.file.includes('theme/tokens.ts')
  );

  return {
    palette: p,
    results,
    failures: results.filter((r) => !r.pass),
    hardCodedCount: hardCoded.length,
    hardCoded,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  const report = runContrastAudit();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report));
  } else {
    console.log('| Pair | Location | Kind / Min | Ratio | Status |');
    console.log('| :--- | :--- | :--- | ---: | :---: |');
    for (const r of report.results) {
      console.log(
        `| ${r.pair} | \`${r.loc}\` | ${r.kind} (${r.min}:1) | ${r.ratio}:1 | ${r.pass ? 'PASS' : 'FAIL'} |`
      );
    }
    console.log(`\nFailures: ${report.failures.length} / ${report.results.length}`);
    console.log(`Hard-coded colors outside tokens.ts: ${report.hardCodedCount}`);
    if (report.hardCodedCount > 0) {
      for (const h of report.hardCoded) {
        console.log(`  - ${h.file}:${h.line} -> ${h.color}`);
      }
    }
  }
  if (process.argv.includes('--strict') && (report.failures.length > 0 || report.hardCodedCount > 0)) {
    process.exit(1);
  }
}
