import fs from 'node:fs';
import { setField, has, eq, assert, runFiles, download } from '../lib.mjs';
const F = (n) => new URL('../fixtures/' + n, import.meta.url).pathname;
const wavInfo = (p) => { const b = fs.readFileSync(p); return { ch: b.readUInt16LE(22), sr: b.readUInt32LE(24), bytes: b.readUInt32LE(40), tag: b.toString('ascii', 0, 4) }; };
const dl = async (page) => download(page, page.locator('#tool-root .result button.primary, #tool-root .rrow button.primary, #tool-root .results button.primary').first());
const src = wavInfo(F('tone.wav'));
const secs = (i) => i.bytes / (i.sr * i.ch * 2);
const W = (p, ms = 400) => p.waitForTimeout(ms);
export default [
  { id: 'audio-trimmer', name: 'trims to 1s', run: async ({ page }) => {
    console.log('  source', JSON.stringify(src), secs(src).toFixed(2) + 's');
    await setField(page, 'start', 0); await setField(page, 'end', 1); await runFiles(page, F('tone.wav'));
    const d = await dl(page); const i = wavInfo(d.path); eq(i.tag, 'RIFF'); assert(Math.abs(secs(i) - 1) < 0.02, 'duration ' + secs(i));
  } },
  { id: 'audio-trimmer', name: 'bad range', run: async ({ page }) => {
    await setField(page, 'start', 5000); await runFiles(page, F('tone.wav')); has(await page.locator('#tool-root .msg.err:visible').first().innerText(), 'after the end');
  } },
  { id: 'audio-to-wav-converter', name: 'mono 16k', run: async ({ page }) => {
    await setField(page, 'rate', '16000'); await setField(page, 'mono', true); await runFiles(page, F('tone.wav'));
    const i = wavInfo((await dl(page)).path); eq(i.sr, 16000); eq(i.ch, 1); assert(Math.abs(secs(i) - secs(src)) < 0.05, 'same length');
  } },
  { id: 'video-to-audio-extractor', name: 'decodes media', run: async ({ page }) => {
    await runFiles(page, F('tone.wav')); const i = wavInfo((await dl(page)).path); eq(i.tag, 'RIFF'); assert(i.bytes > 1000, 'data');
  } },
  { id: 'video-to-audio-extractor', name: 'real webm video', run: async ({ page }) => {
    await runFiles(page, F('clip.webm')); const i = wavInfo((await dl(page)).path); assert(Math.abs(secs(i) - 2) < 0.2, 'dur ' + secs(i));
  } },
  { id: 'audio-speed-changer', name: '2x halves length', run: async ({ page }) => {
    await setField(page, 'speed', 2); await runFiles(page, F('tone.wav')); const i = wavInfo((await dl(page)).path); assert(Math.abs(secs(i) - secs(src) / 2) < 0.05, 'half ' + secs(i));
  } },
  { id: 'voice-recorder', name: 'records with fake mic', run: async ({ page }) => {
    await page.getByRole('button', { name: 'Record' }).click(); await W(page, 1800); await page.getByRole('button', { name: 'Stop', exact: true }).click(); await W(page, 800);
    assert(await page.locator('#vr-audio').evaluate((a) => !a.hidden && !!a.src), 'playback ready'); assert(await page.getByRole('button', { name: 'Download' }).isEnabled(), 'download enabled');
    assert(!/^00:00$/.test(await page.locator('#vr-time').innerText()), 'time moved');
  } },
  { id: 'screen-recorder', name: 'unsupported/denied is explained', run: async ({ page }) => {
    await page.evaluate(() => { navigator.mediaDevices.getDisplayMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' })); });
    await page.getByRole('button', { name: 'Start recording' }).click(); await W(page); has(await page.locator('#tool-root .msg.err:visible').innerText(), 'cancelled or blocked');
  } },
  { id: 'text-to-speech', name: 'empty text message', run: async ({ page }) => {
    await page.getByRole('button', { name: 'Speak' }).click(); await W(page, 200); const t = await page.locator('#tool-root .msg.err:visible').first().innerText(); assert(/Type or paste|does not support/.test(t), t);
  } },
  { id: 'speech-to-text', name: 'page shows controls or clear message', run: async ({ page }) => {
    assert(await page.locator('#stt-out').count() === 1, 'output box'); await page.getByRole('button', { name: 'Start' }).click(); await W(page, 500);
    const st = await page.locator('#stt-state').innerText(); const e = await page.locator('#tool-root .msg.err:visible').count(); assert(/Listening|Stopped/.test(st) || e > 0, st);
  } }
];
