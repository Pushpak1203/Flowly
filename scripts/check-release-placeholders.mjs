#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function extractPlaceholdersFromSource(srcText) {
  const blockMatch = srcText.match(
    /export const LEGAL_PLACEHOLDERS\s*=\s*\{([\s\S]*?)\}\s*as const;/
  );
  if (!blockMatch) {
    throw new Error('Could not locate LEGAL_PLACEHOLDERS in src/content/placeholders.ts');
  }
  const entries = {};
  const lineRx = /^\s*([A-Z0-9_]+)\s*:\s*['"`]([^'"`]*)['"`]\s*,?/gm;
  let m;
  while ((m = lineRx.exec(blockMatch[1])) !== null) {
    entries[m[1]] = m[2];
  }
  return entries;
}

function isResolved(val) {
  const trimmed = String(val ?? '').trim();
  return trimmed.length > 0 && !/^\[[A-Z0-9_]+\]$/.test(trimmed) && !trimmed.includes('[');
}

const args = process.argv.slice(2);
const enforceFlag = args.includes('--enforce');
const isReleaseEnv =
  enforceFlag ||
  process.env.FLOWLY_RELEASE_CHECK === '1' ||
  process.env.EAS_BUILD_PROFILE === 'production' ||
  process.env.EAS_BUILD_PROFILE === 'preview';

if (!isReleaseEnv) {
  console.log('SKIP: release placeholder gate skipped in development (pass --enforce or set FLOWLY_RELEASE_CHECK=1 to enforce).');
  process.exit(0);
}

let overrides = {};
const overrideIdx = args.indexOf('--overrides');
if (overrideIdx !== -1 && args[overrideIdx + 1]) {
  overrides = JSON.parse(fs.readFileSync(path.resolve(args[overrideIdx + 1]), 'utf8'));
} else if (process.env.FLOWLY_PLACEHOLDER_OVERRIDES_JSON) {
  overrides = JSON.parse(process.env.FLOWLY_PLACEHOLDER_OVERRIDES_JSON);
}

const placeholdersPath = path.join(ROOT, 'src', 'content', 'placeholders.ts');
const parsed = extractPlaceholdersFromSource(fs.readFileSync(placeholdersPath, 'utf8'));
const merged = { ...parsed, ...overrides };

const unresolved = Object.keys(merged).filter((k) => !isResolved(merged[k]));
if (unresolved.length > 0) {
  console.error(
    `FAIL: Release build blocked — unresolved placeholders in src/content/placeholders.ts:\n` +
      unresolved.map((k) => `  - ${k}: ${merged[k]}`).join('\n')
  );
  process.exit(1);
}

console.log(`PASS: All ${Object.keys(merged).length} legal/release placeholders are resolved.`);
process.exit(0);
