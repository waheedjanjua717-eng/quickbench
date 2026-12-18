import { setField, resultText, has, eq, assert } from '../lib.mjs';
const conv = (id, v, from, to, expect) => ({ id, name: `${v} ${from}->${to}`, run: async ({ page }) => {
  await setField(page, 'v', v); await setField(page, 'from', from); await setField(page, 'to', to);
  await page.waitForTimeout(300);
  const big = await page.locator('#tool-root .big-out').first().innerText();
  has(big, expect, 'result');
} });
export default [
  conv('length-converter', 1, 'mi', 'km', '1.609344'),
  conv('length-converter', 12, 'in', 'ft', '1 '),
  conv('weight-converter', 1, 'kg', 'lb', '2.20462'),
  conv('temperature-converter', 100, 'c', 'f', '212'),
  conv('temperature-converter', 0, 'k', 'c', '-273.15'),
  conv('area-converter', 1, 'kanal', 'marla', '20'),
  conv('area-converter', 1, 'ac', 'ha', '0.404685'),
  conv('volume-converter', 1, 'galus', 'l', '3.78541178'),
  conv('speed-converter', 100, 'kmh', 'mph', '62.1371'),
  conv('time-converter', 1, 'd', 's', '86,400'),
  conv('data-storage-converter', 1, 'gib', 'mib', '1,024'),
  conv('energy-converter', 1, 'kwh', 'mj', '3.6'),
  conv('pressure-converter', 1, 'atm', 'pa', '101,325'),
  conv('angle-converter', 180, 'deg', 'rad', '3.14159'),
  conv('fuel-economy-converter', 10, 'kml', 'l100', '10 '),
  { id: 'temperature-converter', name: 'below absolute zero', run: async ({ page }) => {
    await setField(page, 'v', -300); await setField(page, 'from', 'c'); await page.waitForTimeout(300);
    has(await page.locator('#tool-root .msg.err').first().innerText(), 'absolute zero');
  } },
  { id: 'number-base-converter', name: 'ff', run: async ({ page }) => {
    await setField(page, 'base', '16'); await setField(page, 'n', 'ff');
    const t = await resultText(page); has(t, '11111111'); has(t, '255');
    await setField(page, 'n', 'zz'); await page.waitForTimeout(300);
    assert(await page.locator('#tool-root .msg.err').count() > 0, 'invalid digit error');
  } },
  { id: 'number-base-converter', name: 'bigint', run: async ({ page }) => {
    await setField(page, 'n', '123456789012345678901234567890');
    has(await resultText(page), '123456789012345678901234567890');
  } }
];
