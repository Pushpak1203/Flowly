const path = require('path');

module.exports = {
  testEnvironment: 'node',
  testMatch: [
    '**/src/**/__tests__/**/*.test.ts?(x)',
    '**/client-crypto/**/__tests__/**/*.test.ts?(x)',
    '**/client-sdk/**/__tests__/**/*.test.ts?(x)',
  ],
  transformIgnorePatterns: [
    'node_modules[/\\\\](?!(@noble[/\\\\](ciphers|hashes)))',
  ],
  transform: {
    '^.+\\.[jt]sx?$': [
      require.resolve('babel-jest'),
      {
        presets: [require.resolve('expo/internal/babel-preset')],
      },
    ],
  },
  moduleNameMapper: {
    '^@/(.*)$': path.join(__dirname, 'src/$1'),
  },
};
