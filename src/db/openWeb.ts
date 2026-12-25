import { openDatabaseAsync } from 'expo-sqlite';

// Web is a development preview only (npm run preview). DbProvider requires this file inside a web-only
// branch, so it is never part of the Android or iOS bundle.

const page = globalThis as typeof globalThis & { hisaabDbLock?: Promise<void> };

/**
 * The browser lets only one window, tab or frame hold the SQLite files; a second one crashed in
 * createSyncAccessHandle. Each page now takes a lock first, which the browser frees when that page closes.
 */
function waitForOtherWindows(): Promise<void> {
  return new Promise((resolve, reject) => {
    // Plain English and plain DOM: only a developer sees it, and no theme or language is loaded yet.
    const note = document.createElement('div');
    note.setAttribute('role', 'status');
    note.textContent = 'Hisaab is already open in another window or tab. Close that one and this one continues by itself.';
    note.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:32px;text-align:center;font:16px/1.5 system-ui;background:#0B0D12;color:#fff';
    // A reload frees the old page's lock within moments; don't flash the note for that.
    const timer = setTimeout(() => document.body.append(note), 500);
    navigator.locks.request('hisaab-db', () => {
      clearTimeout(timer);
      note.remove();
      resolve();
      return new Promise(() => {}); // held until this page goes away
    }).catch(reject);
  });
}

export async function openWeb(): Promise<void> {
  // Hide the browser's scrollbars, as on a phone. Here because app/+html.tsx is not used with web output "single".
  document.head.append(Object.assign(document.createElement('style'), { textContent: '* { scrollbar-width: none }' }));
  // Kept on the page, not in the module: Fast Refresh runs this file again while the page still holds the lock.
  await (page.hisaabDbLock ??= waitForOtherWindows());
  await openDatabaseAsync('hisaab.db');
}
