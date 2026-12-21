// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*', 'ios/*', 'android/*', 'build/*'] },
  {
    // Test files use require() deliberately: jest.mock factories are hoisted
    // above imports, and isolateModules tests need a fresh module instance.
    files: ['**/__tests__/**/*.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  { files: ['jest.setup.js'], languageOptions: { globals: { jest: 'readonly', require: 'readonly' } } },
]);
