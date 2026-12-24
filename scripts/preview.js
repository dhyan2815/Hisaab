// npm run preview: the app in a phone-sized browser window with Fast Refresh. No EAS build, no device.
const { spawn } = require('node:child_process');
const { existsSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = process.env.PREVIEW_PORT || '8085';
const URL = `http://localhost:${PORT}/(tabs)`;

// Empty values win over .env: cloud backup and sign-in stay off, so a preview never touches the live API.
const env = { ...process.env, EXPO_PUBLIC_API_URL: '', EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: '' };
const cli = require.resolve('expo/bin/cli');
const server = spawn(process.execPath, [cli, 'start', '--port', PORT], { stdio: 'inherit', env });
server.on('exit', (code) => process.exit(code ?? 0));

const browser = [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => existsSync(p));

async function openWindow() {
  for (;;) {
    try {
      await fetch(`http://localhost:${PORT}/`);
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  console.log(`\nPreview: ${URL}\n`);
  if (!browser) return;
  // Its own profile per browser: keeps the window size and test data, and runs without your browser extensions.
  const profile = path.join(process.env.LOCALAPPDATA || os.tmpdir(), `hisaab-preview-${path.basename(browser, '.exe')}`);
  spawn(browser, [`--app=${URL}`, '--window-size=412,915', `--user-data-dir=${profile}`, '--no-first-run'], {
    detached: true,
    stdio: 'ignore',
  }).unref();
}
openWindow();
