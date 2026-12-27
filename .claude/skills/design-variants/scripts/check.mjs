#!/usr/bin/env node
// Look at a built page the way the user will: every toggle combination, every variant, in headless Chrome.
//   node check.mjs <page.html or URL> <shots-dir> [--eval test.js]
// Saves one screenshot per combination and prints page errors, text that is cut off, and anything sticking out of a phone.
// --eval runs a script in the page afterwards: an async function body. Throw when something is wrong, return a value to
// print it, and call `await shot("name")` to save a picture of a deeper state (open sheet, sub-page) and scan it too.
// Exit code 1 when something is wrong. Chrome is found in the usual places, or set CHROME_PATH.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [page, shots, flag, evalFile] = process.argv.slice(2);
if (!page || !shots) { console.error('usage: check.mjs <page.html> <shots-dir> [--eval test.js]'); process.exit(2); }
mkdirSync(shots, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'variants-'));
const chrome = spawn(findChrome(), ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const problems = [];
try {
  const ws = new WebSocket(await browserUrl());
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0;
  const waiting = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); return m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); }
    if (m.method === 'Runtime.bindingCalled') return void look(m.params.payload).then(() => run('window.shotDone()'));
    if (m.method === 'Runtime.exceptionThrown') problems.push(`page error: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') problems.push(`console.error: ${m.params.args.map((a) => a.value ?? a.description).join(' ')}`);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const cdp = (m, p) => send(m, p, sessionId);
  const run = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression: `(async()=>{${expression}})()`, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  /** Scan the page as it is now, and save a picture. */
  const look = async (name) => {
    await run('await document.fonts.ready; await new Promise(r=>setTimeout(r,450))');
    for (const p of await run(`return (${scan})()`)) problems.push(`${name}: ${p}`);
    const { data } = await cdp('Page.captureScreenshot', { captureBeyondViewport: true });
    writeFileSync(join(shots, `${name}.png`), Buffer.from(data, 'base64'));
  };
  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1320, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp('Page.navigate', { url: /^https?:/.test(page) ? page : pathToFileURL(resolve(page)).href });
  for (let i = 0; i < 100 && !(await run(`return document.readyState==='complete' && !!document.querySelector('.phone')`)); i++) await new Promise((r) => setTimeout(r, 100));
  await run('await document.fonts.ready');

  const { toggles, views } = await run(`return {toggles:Mock.toggles.map(t=>({key:t.key,values:t.options.map(o=>o[0])})),views:['all',...Mock.variants.filter(v=>v.baseline).map(v=>v.id)]}`);
  const combos = toggles.reduce((all, t) => all.flatMap((c) => t.values.map((v) => ({ ...c, [t.key]: v }))), [{}]);
  const press = (kind, v) => run(`document.querySelector('[data-sh="${kind}"][data-v="${v}"]').click()`);
  for (const view of views) {
    await press('view', view);
    for (const combo of combos) {
      for (const [k, v] of Object.entries(combo)) await press(`t:${k}`, v);
      await look([view, ...Object.values(combo)].join('-'));
    }
  }
  if (flag === '--eval') {
    await cdp('Runtime.addBinding', { name: 'shotRequest' });
    await run(`window.shot = (name) => new Promise((ok) => { window.shotDone = ok; shotRequest(name); })`);
    try { console.log('eval:', JSON.stringify(await run(readFileSync(evalFile, 'utf8')))); }
    catch (e) { problems.push(`eval failed: ${e.message}`); }
  }
  await send('Browser.close').catch(() => {});
} finally {
  chrome.kill();
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* Chrome may still hold it */ }
}
const unique = [...new Set(problems)];
console.log(unique.length ? unique.join('\n') : 'no problems found');
console.log(`screenshots: ${resolve(shots)}`);
process.exit(unique.length ? 1 : 0);

/** Runs in the page. Things that scroll sideways on purpose, or are marked data-clip, are left alone. */
function scan() {
  const out = [];
  for (const phone of document.querySelectorAll('.phone')) {
    const box = phone.getBoundingClientRect();
    for (const el of phone.querySelectorAll('*')) {
      if (el.closest('[data-clip],svg')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const label = `${phone.dataset.variant} <${el.tagName.toLowerCase()} class="${el.className}"> "${el.textContent.trim().slice(0, 40)}"`;
      let p = el.parentElement, scrolls = false;
      while (p && p !== phone) { if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 1) scrolls = true; p = p.parentElement; }
      if (!scrolls && (r.right > box.right + 1 || r.left < box.left - 1)) out.push(`outside the phone: ${label}`);
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
      if (hasText && getComputedStyle(el).overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 1) out.push(`text cut off: ${label}`);
    }
  }
  return out;
}

function browserUrl() {
  return new Promise((ok, no) => {
    let err = '';
    chrome.stderr.on('data', (d) => { err += d; const m = err.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
    chrome.on('error', no);
    chrome.on('exit', () => no(new Error(`Chrome stopped: ${err.slice(-400)}`)));
    setTimeout(() => no(new Error('Chrome did not start within 20 s')), 20000).unref();
  });
}

function findChrome() {
  const ls = (d) => { try { return readdirSync(d).map((n) => join(d, n)); } catch { return []; } };
  const pw = [process.env.PLAYWRIGHT_BROWSERS_PATH, join(homedir(), '.cache/ms-playwright'), '/opt/pw-browsers'].filter(Boolean)
    .flatMap(ls).flatMap((d) => [join(d, 'chrome-linux/chrome'), join(d, 'chrome-linux64/chrome')]);
  const found = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', ...pw,
  ].find((p) => p && existsSync(p));
  if (!found) { console.error('No Chrome or Chromium found. Set CHROME_PATH.'); process.exit(2); }
  return found;
}
