// npm run preview: the app in a small browser window with Fast Refresh. No EAS build, no device.
const { spawn } = require('node:child_process');
const { existsSync, readFileSync } = require('node:fs');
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

// Your Edge profile named "Work" that has Lightshot (for snipping the preview), if there is one.
function workProfile() {
  const data = path.join(process.env.LOCALAPPDATA || '', 'Microsoft/Edge/User Data');
  const state = path.join(data, 'Local State');
  if (!browser?.endsWith('msedge.exe') || !existsSync(state)) return;
  const profiles = JSON.parse(readFileSync(state, 'utf8')).profile.info_cache;
  return Object.keys(profiles).find(
    (dir) =>
      profiles[dir].name === 'Work' &&
      existsSync(path.join(data, dir, 'Extensions/akmjjcjfappiapjkmofklfopmmgbciom')),
  );
}

// Starts the resizer and waits until it has noted the windows already open.
function watchForWindow() {
  const script = path.join(__dirname, 'preview-window.ps1');
  const ps = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((ready) => ps.stdout.once('data', ready).once('end', ready));
}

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
  // Otherwise its own profile per browser: keeps the window size and test data, without your extensions.
  const own = path.join(process.env.LOCALAPPDATA || os.tmpdir(), `hisaab-preview-${path.basename(browser, '.exe')}`);
  const work = workProfile();
  const profile = work ? `--profile-directory=${work}` : `--user-data-dir=${own}`;
  // With Lightshot it is a normal window: Lightshot needs the toolbar and opens its editor in a new tab.
  const open = work ? ['--new-window', URL] : [`--app=${URL}`];
  const args = [...open, '--window-size=412,915', profile, '--no-first-run'];
  if (work) await watchForWindow();
  spawn(browser, args, {
    detached: true,
    stdio: 'ignore',
  }).unref();
}
openWindow();
