// All date tests assume a non-IST device; IST math must not depend on the host TZ.
process.env.TZ = 'UTC';

module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/tests'],
  setupFiles: ['<rootDir>/tests/setup.ts'],
  // server/ is NodeNext ESM: relative imports end in .js but the sources are .ts.
  moduleNameMapper: { '^(\.{1,2}/.*)\.js$': '$1' },
  testPathIgnorePatterns: ['/node_modules/', '/tests/setup.ts', '/tests/db/testDb.ts', '/tests/export/fixtures.ts'],
  // jest-expo's default list + ESM-only packages we use (uuid).
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|uuid)',
  ],
};
