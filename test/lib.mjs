// Shared test helpers. See DEV-GUIDE.md "Testing".
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SITE = path.join(HERE, '..', 'site');
export const FIX = path.join(HERE, 'fixtures');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.xml': 'application/xml' };

export function serve(port = 0) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = path.join(SITE, p);
      if (!f.startsWith(SITE)) { res.writeHead(403); return res.end(); }
      if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      if (!fs.existsSync(f)) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(port, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}

export async function launch() {
  const candidates = [
    '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome',
    '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell'
  ];
  const exe = candidates.find((c) => fs.existsSync(c));
  return chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
}

/* Open a tool page; collects errors. Returns {page, errors}. */
export async function openTool(ctx, base, id, opts = {}) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`http ${r.status()}: ${r.url()}`); });
  await page.goto(base + id + '/', { waitUntil: 'load' });
  await page.waitForSelector('body[data-ready="1"]', { timeout: 8000 });
  return { page, errors };
}

/* ---- DOM helpers for tool UIs ---- */
export const field = (page, id) => page.locator(`#tool-root [id^="f-${id}-"]`).first();
export async function setField(page, id, value) {
  const el = field(page, id);
  const tag = await el.evaluate((e) => e.tagName + ':' + (e.type || ''));
  if (tag === 'SELECT:select-one') await el.selectOption(String(value));
  else if (tag === 'INPUT:checkbox') await el.setChecked(!!value);
  else if (tag === 'INPUT:range') await el.evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, String(value));
  else await el.fill(String(value));
}
/* radio group: click label with text */
export async function pickRadio(page, label) { await page.locator('#tool-root .seg label', { hasText: label }).first().click(); }
export async function resultText(page) {
  await page.waitForTimeout(350);
  return page.locator('#tool-root .result').first().evaluate((r) => {
    const parts = [];
    r.querySelectorAll('textarea').forEach((t) => parts.push(t.value));
    parts.push(r.innerText);
    return parts.join('\n');
  });
}
export async function resultStats(page) {
  await page.waitForTimeout(350);
  return page.locator('#tool-root .result .stat').evaluateAll((els) => Object.fromEntries(els.map((e) => [e.querySelector('.stat-k').textContent, e.querySelector('.stat-v').textContent])));
}
export async function hasError(page) { return (await page.locator('#tool-root .msg.err').count()) > 0; }
export async function click(page, text) { await page.locator('#tool-root button', { hasText: text }).first().click(); }
export const fileInput = (page) => page.locator('#tool-root input[type=file]').first();
export async function runFiles(page, files, btnText) {
  await fileInput(page).setInputFiles(files);
  await page.locator('#tool-root .actions button.primary').first().click();
  await page.waitForSelector('#tool-root .results .rrow, #tool-root .results .msg.err', { timeout: 30000 });
}
/* click a download button and return {name, size, path} */
export async function download(page, clickLocator) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), clickLocator.click()]);
  const p = await dl.path();
  return { name: dl.suggestedFilename(), size: fs.statSync(p).size, path: p };
}

export function assert(cond, msg) { if (!cond) throw new Error('Assertion failed: ' + msg); }
export function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || 'eq'}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); }
export function has(s, sub, msg) { if (!String(s).includes(sub)) throw new Error(`${msg || 'has'}: expected to contain ${JSON.stringify(sub)} in ${JSON.stringify(String(s).slice(0, 300))}`); }
