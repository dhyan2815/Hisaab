import * as SecureStore from 'expo-secure-store';
import type { KeyStore } from './identity';

/** Device keystore-backed storage for the identity (small JSON, well under the 2 KB limit). */
export const secureStore: KeyStore = {
  get: (k) => SecureStore.getItemAsync(k),
  set: (k, v) => SecureStore.setItemAsync(k, v),
  del: (k) => SecureStore.deleteItemAsync(k),
};
