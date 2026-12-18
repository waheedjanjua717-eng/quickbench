import { setField, resultStats, has, eq, assert } from '../lib.mjs';
const W = (p, ms = 350) => p.waitForTimeout(ms);
const ta = async (page) => { await W(page); return page.locator('#tool-root .results textarea, #tool-root .result textarea').first().inputValue(); };
const err = async (page) => { await W(page); return page.locator('#tool-root .msg.err:visible').first().innerText(); };
const go = async (page) => { await page.locator('#tool-root button.primary').first().click(); await W(page); };
export default [
  { id: 'password-generator', name: 'length, types, errors', run: async ({ page }) => {
    await setField(page, 'len', 24); await setField(page, 'n', 4); await go(page);
    const l = (await ta(page)).split('\n'); eq(l.length, 4); l.forEach((x) => eq(x.length, 24));
    await setField(page, 'up', false); await setField(page, 'sy', false); await setField(page, 'di', false); await go(page);
    assert(/^[a-z]+$/.test((await ta(page)).split('\n')[0]), 'lowercase only');
    await setField(page, 'lo', false); await go(page); has(await err(page), 'at least one');
  } },
  { id: 'password-strength-checker', name: 'weak vs strong', run: async ({ page }) => {
    await setField(page, 'pw', 'password123'); eq((await resultStats(page))['Rating'], 'Very weak');
    await setField(page, 'pw', 'k7#Qv!2mZp9$Lw4x'); const r = (await resultStats(page))['Rating']; assert(/[Ss]trong/.test(r), r);
  } },
  { id: 'qr-code-generator', name: 'draws and downloads', run: async ({ page }) => {
    await W(page, 800); const w = await page.locator('#qr-canvas').evaluate((c) => c.width); assert(w > 100, 'canvas ' + w);
    const [d] = await Promise.all([page.waitForEvent('download'), page.locator('#tool-root button.primary').click()]); assert(d.suggestedFilename().endsWith('.png'), 'png');
    await setField(page, 'type', 'wifi'); await setField(page, 'ssid', 'Home'); await setField(page, 'pass', 'secret123'); await W(page, 600);
    assert(await page.locator('#qr-canvas').evaluate((c) => c.width) > 100, 'wifi');
  } },
  { id: 'barcode-generator', name: 'valid + invalid', run: async ({ page }) => {
    await W(page, 800); assert(await page.locator('#bc-canvas').evaluate((c) => c.width) > 50, 'code128');
    await setField(page, 'fmt', 'EAN13'); await setField(page, 'val', '5901234123457'); await W(page, 500); assert(await page.locator('#bc-canvas').evaluate((c) => c.width) > 50, 'ean');
    await setField(page, 'val', 'abc'); has(await err(page), 'not valid');
  } },
  { id: 'random-number-generator', name: 'range, unique, error', run: async ({ page }) => {
    await setField(page, 'min', 1); await setField(page, 'max', 10); await setField(page, 'n', 10); await setField(page, 'uniq', true); await setField(page, 'sort', true); await go(page);
    eq((await ta(page)).split('\n').join(','), '1,2,3,4,5,6,7,8,9,10');
    await setField(page, 'n', 11); await go(page); has(await err(page), 'only holds 10');
  } },
  { id: 'dice-roller', name: 'sum in range', run: async ({ page }) => {
    await setField(page, 'n', 3); await setField(page, 'm', 2); await go(page);
    const t = +(await page.locator('#tool-root .big-out').innerText()); assert(t >= 5 && t <= 20, 'total ' + t);
    const rolls = (await ta(page)).split(', ').map(Number); eq(rolls.length, 3); eq(rolls.reduce((a, b) => a + b, 0) + 2, t);
  } },
  { id: 'coin-flip', name: 'split adds up', run: async ({ page }) => {
    await setField(page, 'n', 200); await go(page); const s = await resultStats(page); eq(+s['Heads'] + +s['Tails'], 200);
    assert(+s['Heads'] > 60 && +s['Heads'] < 140, 'fair-ish ' + s['Heads']);
  } },
  { id: 'countdown-timer', name: 'counts down', run: async ({ page }) => {
    await setField(page, 'm', 0); await setField(page, 's', 5); await page.locator('#tool-root button.primary').click(); await W(page, 2300);
    const t = await page.locator('#cd-display').innerText(); assert(/00:00:0[1-3]/.test(t), t);
    await page.locator('#tool-root button.primary').click(); await page.getByRole('button', { name: 'Reset' }).click(); eq(await page.locator('#cd-display').innerText(), '00:00:05');
  } },
  { id: 'stopwatch', name: 'runs, laps, resets', run: async ({ page }) => {
    await page.locator('#tool-root button.primary').click(); await W(page, 700); await page.getByRole('button', { name: 'Lap', exact: true }).click(); await page.locator('#tool-root button.primary').click();
    const t = await page.locator('#sw-display').innerText(); assert(!t.startsWith('00:00.0') , t); eq(await page.locator('#tool-root tbody tr').count(), 1);
    await page.getByRole('button', { name: 'Reset' }).click(); eq(await page.locator('#sw-display').innerText(), '00:00.00');
  } },
  { id: 'pomodoro-timer', name: 'default + mode switch', run: async ({ page }) => {
    eq(await page.locator('#pomo-display').innerText(), '25:00'); await page.getByRole('button', { name: 'Short break' }).first().click(); eq(await page.locator('#pomo-display').innerText(), '05:00');
    await setField(page, 's', 7); await W(page); eq(await page.locator('#pomo-display').innerText(), '07:00');
  } },
  { id: 'online-notepad', name: 'autosave across reload', run: async ({ page }) => {
    await page.locator('#np-text').fill('hello note'); await W(page, 800); await page.reload(); await page.waitForSelector('#np-text'); eq(await page.locator('#np-text').inputValue(), 'hello note');
  } },
  { id: 'color-palette-generator', name: 'five swatches', run: async ({ page }) => {
    eq(await page.locator('#pal-grid .sw').count(), 5); await setField(page, 'rule', 'mono'); const t = await page.locator('#pal-grid .sw b').allInnerTexts(); t.forEach((x) => assert(/^#[0-9A-F]{6}$/.test(x), x));
    await setField(page, 'base', '#ff0000'); await setField(page, 'rule', 'complementary'); has((await page.locator('#pal-grid .sw b').allInnerTexts()).join(' '), '#00FFFF');
  } },
  { id: 'typing-speed-test', name: 'perfect typing', run: async ({ page }) => {
    await setField(page, 'dur', '30');
    const target = await page.locator('#tt-text').evaluate((e) => e.textContent); await page.locator('#tt-input').click(); await page.keyboard.type(target.slice(0, 60), { delay: 5 });
    await W(page, 31500); const tx = await page.locator('#tt-result .stats').innerText(); has(tx, '100%'); has(tx, 'Mistakes'); assert(/\n0\nMistakes/.test(tx) || /0\s*Mistakes/.test(tx.replace(/\n/g,' ')), tx);
  } },
  { id: 'time-zone-converter', name: 'Karachi to UTC & London DST', run: async ({ page }) => {
    await setField(page, 'src', 'Asia/Karachi'); await setField(page, 'when', '2026-07-01T12:00'); await W(page);
    const rows = await page.locator('#tz-body tr').allInnerTexts(); const find = (z) => rows.find((r) => r.startsWith(z));
    has(find('UTC'), '2026-07-01 07:00'); has(find('Europe/London'), '08:00'); has(find('Europe/London'), 'UTC+01:00');
    await setField(page, 'when', '2026-01-01T12:00'); await W(page); has((await page.locator('#tz-body tr').allInnerTexts()).find((r) => r.startsWith('Europe/London')), '07:00');
  } },
  { id: 'world-clock', name: 'rows + add/remove', run: async ({ page }) => {
    const n = await page.locator('.clock-row').count(); assert(n >= 4, 'rows'); has(await page.locator('.clock-row .clock-time').first().innerText(), ':');
    await setField(page, 'add', 'Africa/Cairo'); eq(await page.locator('.clock-row').count(), n + 1);
    await page.locator('.clock-row button').first().click(); eq(await page.locator('.clock-row').count(), n);
  } },
  { id: 'device-info', name: 'rows', run: async ({ page }) => { assert(await page.locator('#di-body tr').count() >= 12, 'rows'); has(await page.locator('#di-body').innerText(), 'Screen size'); } }
];
