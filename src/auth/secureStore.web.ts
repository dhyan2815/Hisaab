import type { KeyStore } from './identity';

// Web is a development preview only (npm run preview). Metro picks this file for web alone, so Android
// and iOS keep using the real keystore in secureStore.ts.

// SQLite on web needs a cross-origin isolated page, but Expo's dev server answers "/" before
// metro.config.js can add those headers. "/(tabs)" is the same Home screen, served with them.
if (!globalThis.crossOriginIsolated && globalThis.location?.pathname === '/') location.replace('/(tabs)');

/** expo-secure-store has no web build. localStorage is not secure: never ship a web app with this. */
export const secureStore: KeyStore = {
  get: async (k) => localStorage.getItem(k),
  set: async (k, v) => localStorage.setItem(k, v),
  del: async (k) => localStorage.removeItem(k),
};
