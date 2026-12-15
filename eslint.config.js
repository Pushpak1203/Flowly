// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const flowlyRnA11y = require('./scripts/eslint-rn-a11y.cjs');

module.exports = defineConfig([
  expoConfig,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      'flowly-rn-a11y': flowlyRnA11y,
    },
    rules: {
      'flowly-rn-a11y/no-disabled-font-scaling': 'error',
      'flowly-rn-a11y/interactive-needs-role-and-label': 'error',
    },
  },
  {
    ignores: ['dist/*'],
  },
]);
