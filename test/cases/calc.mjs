import { setField, resultText, resultStats, pickRadio, has, eq, assert } from '../lib.mjs';
const stat = async (page, k) => (await resultStats(page))[k];
export default [
  { id: 'bmi-calculator', name: '70kg 170cm', run: async ({ page }) => {
    const s = await resultStats(page); eq(s['Your BMI'], '24.2', 'bmi'); eq(s['Category'], 'Normal weight');
    await setField(page, 'kg', 95); eq(await stat(page, 'Category'), 'Obese');
  } },
  { id: 'bmi-calculator', name: 'imperial', run: async ({ page }) => {
    await pickRadio(page, 'Imperial'); await setField(page, 'ft', 5); await setField(page, 'inch', 7); await setField(page, 'lb', 154);
    eq(await stat(page, 'Your BMI'), '24.1');
  } },
  { id: 'age-calculator', name: 'known age', run: async ({ page }) => {
    await setField(page, 'dob', '2000-01-15'); await setField(page, 'on', '2024-03-20');
    const s = await resultStats(page); eq(s['Age'], '24 years, 2 months, 5 days', 'age'); eq(s['Total days'], '8,831', 'days');
  } },
  { id: 'percentage-calculator', name: 'three modes', run: async ({ page }) => {
    const t = await resultText(page); has(t, '36'); has(t, '15%'); has(t, '25%');
  } },
  { id: 'percentage-change-calculator', name: 'change', run: async ({ page }) => {
    eq(await stat(page, 'Increase'), '25%');
    await pickRadio(page, 'Apply'); await setField(page, 'base', 200); await setField(page, 'p', -50);
    eq(await stat(page, 'New value'), '100');
  } },
  { id: 'discount-calculator', name: 'compound discounts', run: async ({ page }) => {
    await setField(page, 'price', 100); await setField(page, 'd1', 20); await setField(page, 'd2', 10);
    eq(await stat(page, 'You pay'), '72.00'); eq(await stat(page, 'Total discount'), '28%');
  } },
  { id: 'loan-emi-calculator', name: 'EMI 100000 12% 12m', run: async ({ page }) => {
    const s = await resultStats(page); eq(s['Monthly EMI'], '8,884.88'); eq(s['Total interest'], '6,618.55');
  } },
  { id: 'loan-emi-calculator', name: 'zero rate + invalid', run: async ({ page }) => {
    await setField(page, 'rate', 0); eq(await stat(page, 'Monthly EMI'), '8,333.33');
    await setField(page, 'P', -5); await page.waitForTimeout(300); assert(await page.locator('#tool-root .msg.err').count() > 0, 'error shown');
  } },
  { id: 'compound-interest-calculator', name: '10000 8% 10y monthly', run: async ({ page }) => {
    await setField(page, 'n', '1'); eq(await stat(page, 'Final balance'), '21,589.25');
  } },
  { id: 'simple-interest-calculator', name: 'SI', run: async ({ page }) => {
    const s = await resultStats(page); eq(s['Interest'], '11,250.00'); eq(s['Total amount'], '61,250.00');
  } },
  { id: 'tip-calculator', name: 'tip split', run: async ({ page }) => {
    await setField(page, 'bill', 100); await setField(page, 'tip', 20); await setField(page, 'n', 4);
    const s = await resultStats(page); eq(s['Tip'], '20.00'); eq(s['Each person pays'], '30.00');
  } },
  { id: 'gpa-calculator', name: 'weighted', run: async ({ page }) => {
    const r = page.locator('#tool-root select'); eq(await r.count(), 3);
    const t = await page.locator('#tool-root .result').innerText(); has(t, 'Semester GPA');
    await page.locator('#tool-root input[type=number]').nth(0).fill('3'); // credits row1
  } },
  { id: 'date-difference-calculator', name: 'diff', run: async ({ page }) => {
    await setField(page, 'a', '2024-01-01'); await setField(page, 'b', '2024-03-01');
    const s = await resultStats(page); eq(s['Total days'], '60'); eq(s['Calendar gap'], '0 y, 2 m, 0 d');
    await setField(page, 'inc', true); eq(await stat(page, 'Total days'), '61');
  } },
  { id: 'add-subtract-days-calculator', name: 'month clamp', run: async ({ page }) => {
    await setField(page, 'd', '2024-01-31'); await setField(page, 'u', 'm'); await setField(page, 'n', 1);
    eq(await stat(page, 'ISO format'), '2024-02-29');
    await setField(page, 'u', 'd'); await setField(page, 'n', 30); eq(await stat(page, 'ISO format'), '2024-03-01');
  } },
  { id: 'bmr-calorie-calculator', name: 'mifflin', run: async ({ page }) => {
    const s = await resultStats(page); eq(s['BMR'], '1709 kcal'); eq(s['Maintain weight'], '2350 kcal');
  } },
  { id: 'sip-calculator', name: 'sip', run: async ({ page }) => {
    await setField(page, 'rate', 0); eq(await stat(page, 'Future value'), '600,000.00');
    await setField(page, 'rate', 12); await setField(page, 'm', 1000); await setField(page, 'yrs', 1); eq(await stat(page, 'Future value'), '12,809.33');
  } },
  { id: 'gst-vat-calculator', name: 'add/remove', run: async ({ page }) => {
    eq(await stat(page, 'Gross (with tax)'), '1,180.00');
    await pickRadio(page, 'Includes'); await setField(page, 'amt', 118); eq(await stat(page, 'Net (before tax)'), '100.00');
  } },
  { id: 'average-calculator', name: 'stats', run: async ({ page }) => {
    const s = await resultStats(page); eq(s['Mean'], '14.6'); eq(s['Median'], '15'); eq(s['Mode'], '15'); eq(s['Range'], '13');
    await setField(page, 'nums', '1 2 x 3'); has(await resultText(page), 'Ignored');
  } },
  { id: 'profit-margin-calculator', name: 'margin vs markup', run: async ({ page }) => {
    const s = await resultStats(page); eq(s['Margin'], '20%'); eq(s['Markup'], '25%');
    await pickRadio(page, 'target'); await setField(page, 'cost', 70); await setField(page, 'mg', 30); eq(await stat(page, 'Selling price'), '100.00');
  } },
  { id: 'time-duration-calculator', name: 'add and gap', run: async ({ page }) => {
    eq(await stat(page, 'Result'), '4h 35m 0s');
    await pickRadio(page, 'Time between'); await setField(page, 't1', '22:00'); await setField(page, 't2', '06:00'); eq(await stat(page, 'Result'), '8h 0m 0s');
  } },
  { id: 'pregnancy-due-date-calculator', name: 'due date', run: async ({ page }) => {
    await setField(page, 'lmp', '2025-01-01'); has(await stat(page, 'Estimated due date'), 'October 8, 2025');
  } },
  { id: 'fraction-calculator', name: 'ops', run: async ({ page }) => {
    eq(await stat(page, 'Simplified'), '5/6');
    await setField(page, 'a', '1 1/2'); await setField(page, 'op', '*'); await setField(page, 'b', '2/3'); eq(await stat(page, 'Simplified'), '1');
    await setField(page, 'op', '/'); await setField(page, 'b', '0'); await page.waitForTimeout(300);
    has(await page.locator('#tool-root .msg.err').first().innerText(), 'zero');
  } },
  { id: 'salary-hourly-converter', name: 'hourly->yearly', run: async ({ page }) => {
    const t = await resultText(page); has(t, '52,000.00');
  } },
  { id: 'marks-percentage-calculator', name: 'marks', run: async ({ page }) => {
    const s = await resultStats(page); eq(s['Total'], '281 / 350'); eq(s['Grade'], 'A');
  } },
  { id: 'scientific-calculator', name: 'parser', run: async ({ page }) => {
    const calc = async (e) => { await page.fill('#tool-root input[type=text]', e); await page.keyboard.press('Enter'); await page.waitForTimeout(100); return page.locator('#tool-root .big-out').innerText(); };
    eq(await calc('2+3*4'), '14'); eq(await calc('2^3^2'), '512'); eq(await calc('sin(30)'), '0.5'); eq(await calc('(1+2)*(3+4)'), '21');
    eq(await calc('5!'), '120'); eq(await calc('-2^2'), '-4'); eq(await calc('sqrt(16)+log(100)'), '6');
    await calc('1/0'); has(await page.locator('#tool-root .msg.err').innerText(), 'zero');
    await calc('alert(1)'); has(await page.locator('#tool-root .msg.err').innerText(), 'Unknown');
  } }
];
