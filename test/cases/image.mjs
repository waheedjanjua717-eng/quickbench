import { runFiles, FIX, assert, eq, has, setField, download } from '../lib.mjs';
import path from 'node:path';
import fs from 'node:fs';
const P = (n) => path.join(FIX, n);
const dims = (file) => {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 1, 4) === 'PNG') return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] === 0xff && b[1] === 0xd8) { let i = 2; while (i < b.length) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; i += 2 + b.readUInt16BE(i + 2); } }
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') { const t = b.toString('ascii', 12, 16); if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]; if (t === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; } }
  throw new Error('unknown image format');
};
const dl = (page) => download(page, page.locator('#tool-root .rrow button', { hasText: 'Download' }).first());
const outDims = async (page) => dims((await dl(page)).path);
export default [
  { id: 'image-compressor', name: 'compress jpg', run: async ({ page }) => {
    await runFiles(page, P('photo.jpg'));
    const info = await page.locator('#tool-root .rrow .fsize').first().innerText();
    assert(/→/.test(info), 'shows before/after: ' + info);
    const d = await dl(page); assert(d.size > 1000 && d.size < 998185, 'smaller output ' + d.size);
  } },
  { id: 'image-resizer', name: 'width 400 keeps ratio', run: async ({ page }) => {
    await setField(page, 'width', 400); await runFiles(page, P('photo.jpg')); const [w, h] = await outDims(page); eq(w, 400); eq(h, 300);
  } },
  { id: 'image-resizer', name: 'exact both when ratio off', run: async ({ page }) => {
    await setField(page, 'keep', false); await setField(page, 'width', 200); await setField(page, 'height', 100); await runFiles(page, P('logo.png')); const [w, h] = await outDims(page); eq(w, 200); eq(h, 100);
  } },
  { id: 'image-resizer', name: '50 percent', run: async ({ page }) => {
    await page.locator('#tool-root .seg label', { hasText: 'Percent' }).click(); await setField(page, 'pct', 50); await runFiles(page, P('photo-small.png')); const [w, h] = await outDims(page); eq(w, 400); eq(h, 300);
  } },
  { id: 'rotate-flip-image', name: '90 swaps dims', run: async ({ page }) => {
    await runFiles(page, P('logo.png')); const [w, h] = await outDims(page); eq(w, 300); eq(h, 400);
  } },
  { id: 'rotate-flip-image', name: '180 keeps dims', run: async ({ page }) => {
    await setField(page, 'rot', '180'); await runFiles(page, P('logo.png')); const [w, h] = await outDims(page); eq(w, 400); eq(h, 300);
  } },
  { id: 'add-border-to-image', name: 'adds 2x thickness', run: async ({ page }) => {
    await setField(page, 'thick', 10); await runFiles(page, P('logo.png')); const [w, h] = await outDims(page); eq(w, 420); eq(h, 320);
  } },
  { id: 'add-border-to-image', name: 'zero is rejected', run: async ({ page }) => {
    await setField(page, 'thick', 0); await runFiles(page, P('logo.png')); has(await page.locator('#tool-root .msg.err:visible, #tool-root .rrow .err').first().innerText(), 'above zero');
  } },
  { id: 'svg-to-png', name: 'exact width', run: async ({ page }) => {
    await setField(page, 'width', 300); await runFiles(page, P('shape.svg')); const [w] = await outDims(page); eq(w, 300);
  } },
  { id: 'remove-exif-data', name: 'cleans jpg', run: async ({ page }) => {
    await runFiles(page, P('photo.jpg')); const [w, h] = await outDims(page); eq(w, 1600); eq(h, 1200);
    assert(/metadata|Removed/i.test(await page.locator('#tool-root .rrow .fsize').first().innerText()), 'info');
  } },
  { id: 'add-watermark-to-image', name: 'keeps size', run: async ({ page }) => {
    await runFiles(page, P('photo-small.png')); const [w, h] = await outDims(page); eq(w, 800); eq(h, 600);
  } },
  { id: 'favicon-generator', name: 'produces files', run: async ({ page }) => {
    await runFiles(page, P('logo.png')); await page.waitForTimeout(500);
    assert(await page.locator('#tool-root .rrow').count() >= 1 || await page.locator('#tool-root .results').innerText().then((t) => /favicon|apple-touch/i.test(t)), 'favicon results');
    has(await page.locator('#tool-root').innerText(), 'apple-touch-icon');
  } },
  { id: 'image-info-viewer', name: 'shows dimensions', run: async ({ page }) => {
    await page.locator('#tool-root input[type=file]').setInputFiles(P('photo.jpg')); await page.waitForTimeout(1500); has(await page.locator('#tool-root').innerText(), '1600');
  } }
];
