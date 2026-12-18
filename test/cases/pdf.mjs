import { runFiles, FIX, assert, eq, has, download, setField, pickRadio } from '../lib.mjs';
import path from 'node:path';
import fs from 'node:fs';
import { PDFDocument } from 'pdf-lib';
const f = (n) => path.join(FIX, n);
const dl = async (page, i = 0) => download(page, page.locator('#tool-root .rrow button', { hasText: 'Download' }).nth(i));
const pageCount = async (p) => (await PDFDocument.load(fs.readFileSync(p))).getPageCount();
async function textOf(page, srcPath) {
  const pdfPath = '/tmp/_numbered.pdf'; fs.copyFileSync(srcPath, pdfPath);
  const base = new URL('../', page.url()).href;
  const pg = await page.context().newPage(); await pg.goto(base + 'pdf-to-text/'); await pg.waitForSelector('body[data-ready="1"]');
  await pg.locator('#tool-root input[type=file]').setInputFiles(pdfPath); await pg.locator('#tool-root .actions button.primary').first().click();
  await pg.waitForSelector('#tool-root .results textarea', { timeout: 15000 }); const t = await pg.locator('#tool-root .results textarea').inputValue(); await pg.close(); return t;
}
const err = async (page) => (await page.locator('#tool-root .results .msg.err').first().innerText());
export default [
  { id: 'merge-pdf', name: '3+2=5 pages', run: async ({ page }) => {
    await runFiles(page, [f('three.pdf'), f('two.pdf')]); eq(await pageCount((await dl(page)).path), 5);
  } },
  { id: 'merge-pdf', name: 'needs two', run: async ({ page }) => { await runFiles(page, [f('three.pdf')]); has(await err(page), 'at least two'); } },
  { id: 'merge-pdf', name: 'skips non-pdf files', run: async ({ page }) => { await page.locator('#tool-root input[type=file]').setInputFiles([f('sample.txt')]); await page.waitForTimeout(300); eq(await page.locator('#tool-root .frow').count(), 0); } },
  { id: 'split-pdf', name: 'each page', run: async ({ page }) => {
    await setField(page, 'mode', 'each'); await runFiles(page, f('five.pdf')); eq(await page.locator('#tool-root .rrow').count(), 5);
  } },
  { id: 'split-pdf', name: 'ranges 1-2, 3-', run: async ({ page }) => {
    await runFiles(page, f('five.pdf')); eq(await page.locator('#tool-root .rrow').count(), 2);
    eq(await pageCount((await dl(page, 0)).path), 2); eq(await pageCount((await dl(page, 1)).path), 3);
  } },
  { id: 'split-pdf', name: 'out of range error', run: async ({ page }) => {
    await setField(page, 'ranges', '1-9'); await runFiles(page, f('three.pdf')); has(await err(page), 'only 3 pages');
  } },
  { id: 'rotate-pdf', name: 'rotate 90 page 1', run: async ({ page }) => {
    await setField(page, 'pg', '1'); await runFiles(page, f('three.pdf')); const d = await PDFDocument.load(fs.readFileSync((await dl(page)).path));
    eq(d.getPage(0).getRotation().angle, 90); eq(d.getPage(1).getRotation().angle, 0);
  } },
  { id: 'delete-pdf-pages', name: 'delete 2 of 5', run: async ({ page }) => { await setField(page, 'pg', '2'); await runFiles(page, f('five.pdf')); eq(await pageCount((await dl(page)).path), 4); } },
  { id: 'delete-pdf-pages', name: 'cannot delete all', run: async ({ page }) => { await setField(page, 'pg', '1-3'); await runFiles(page, f('three.pdf')); has(await err(page), 'every page'); } },
  { id: 'extract-pdf-pages', name: 'extract 1,3-4', run: async ({ page }) => { await setField(page, 'pg', '1,3-4'); await runFiles(page, f('five.pdf')); eq(await pageCount((await dl(page)).path), 3); } },
  { id: 'organize-pdf', name: 'reverse order', run: async ({ page }) => {
    await setField(page, 'pg', '3,2,1'); await runFiles(page, f('three.pdf'));
    const p = (await dl(page)).path, d = await PDFDocument.load(fs.readFileSync(p)); eq(d.getPageCount(), 3);
  } },
  { id: 'compress-pdf', name: 'light', run: async ({ page }) => { await runFiles(page, f('five.pdf')); has(await page.locator('#tool-root .rrow .fsize').innerText(), '→'); eq(await pageCount((await dl(page)).path), 5); } },
  { id: 'compress-pdf', name: 'strong', run: async ({ page }) => { await pickRadio(page, 'Strong'); await runFiles(page, f('three.pdf')); eq(await pageCount((await dl(page)).path), 3); } },
  { id: 'images-to-pdf', name: '2 images -> 2 pages', run: async ({ page }) => {
    await runFiles(page, [f('photo.jpg'), f('logo.png')]); const d = await PDFDocument.load(fs.readFileSync((await dl(page)).path)); eq(d.getPageCount(), 2);
    const s = d.getPage(0).getSize(); assert(Math.abs(s.width - 841.89) < 1 && Math.abs(s.height - 595.28) < 1, 'landscape A4 for wide photo: ' + s.width);
  } },
  { id: 'jpg-to-pdf', name: 'one jpg', run: async ({ page }) => { await runFiles(page, f('photo.jpg')); eq(await pageCount((await dl(page)).path), 1); } },
  { id: 'pdf-to-jpg', name: '3 pages', run: async ({ page }) => { await runFiles(page, f('three.pdf')); eq(await page.locator('#tool-root .rrow').count(), 3); const d = await dl(page, 0); assert(d.name.endsWith('.jpg') && d.size > 2000, 'jpg ' + d.size); } },
  { id: 'pdf-to-png', name: 'png', run: async ({ page }) => { await setField(page, 'pg', '2'); await runFiles(page, f('three.pdf')); eq(await page.locator('#tool-root .rrow').count(), 1); const d = await dl(page); assert(d.name.endsWith('.png'), 'name'); } },
  { id: 'pdf-to-text', name: 'text', run: async ({ page }) => { await runFiles(page, f('two.pdf')); const t = await page.locator('#tool-root .results textarea').inputValue(); has(t, 'Beta page 1 of 2'); has(t, 'quick brown fox'); } },
  { id: 'add-page-numbers-to-pdf', name: 'numbers', run: async ({ page }) => {
    await setField(page, 'fmt', 'po'); await runFiles(page, f('three.pdf')); const p = (await dl(page)).path; eq(await pageCount(p), 3);
    const t = await textOf(page, p); has(t, 'Page 1 of 3'); has(t, 'Page 3 of 3');
  } },
  { id: 'add-watermark-to-pdf', name: 'watermark + non-latin error', run: async ({ page }) => {
    await runFiles(page, f('two.pdf')); eq(await pageCount((await dl(page)).path), 2);
    await setField(page, 'text', 'مسودہ'); await page.locator('#tool-root .actions button.primary').first().click(); await page.waitForTimeout(800); has(await err(page), 'cannot draw');
  } },
  { id: 'text-to-pdf', name: 'pages from long text', run: async ({ page }) => {
    await setField(page, 'text', Array.from({ length: 120 }, (_, i) => 'Line number ' + i + ' of the sample text that should paginate across pages').join('\n'));
    await page.locator('#tool-root button.primary').first().click(); await page.waitForTimeout(800);
    const s = await page.locator('#tool-root .result .stat').first().innerText(); assert(!s.startsWith('1\n'), 'multiple pages: ' + s);
    const d = await download(page, page.locator('#tool-root .result button.primary').first()); assert((await pageCount(d.path)) >= 2, 'pdf pages');
  } },
  { id: 'edit-pdf-metadata', name: 'set title', run: async ({ page }) => {
    await setField(page, 'title', 'My Title'); await setField(page, 'author', 'Waheed'); await runFiles(page, f('two.pdf'));
    const d = await PDFDocument.load(fs.readFileSync((await dl(page)).path)); eq(d.getTitle(), 'My Title'); eq(d.getAuthor(), 'Waheed');
  } }
];
