import { setField, resultStats, resultText, has, eq, assert } from '../lib.mjs';
const out = async (page) => { await page.waitForTimeout(350); return (await page.locator('#tool-root .results textarea, #tool-root .result textarea').first().inputValue()); };
const big = async (page) => { await page.waitForTimeout(350); return (await page.locator('#tool-root .big-out').first().innerText()); };
const err = async (page) => { await page.waitForTimeout(350); return (await page.locator('#tool-root .msg.err:visible').first().innerText()); };
export default [
  { id: 'word-counter', name: 'counts', run: async ({ page }) => {
    await setField(page, 'text', 'Hello brave new world. Second sentence here!');
    const s = await resultStats(page); eq(s['Words'], '7', 'words'); eq(s['Sentences'], '2', 'sentences');
  } },
  { id: 'remove-duplicate-lines', name: 'dedupe', run: async ({ page }) => {
    await setField(page, 'text', 'a\nb\na\nB\n\nb'); await setField(page, 'ci', true);
    const t = await out(page); has(t, 'a\nb'); eq((await resultStats(page))['Unique lines'], '2', 'unique');
  } },
  { id: 'character-counter', name: 'limits', run: async ({ page }) => {
    await setField(page, 'text', 'a😀 b'); const s = await resultStats(page); eq(s['Characters'], '4'); eq(s['Without spaces'], '3');
  } },
  { id: 'case-converter', name: 'camel/title/snake', run: async ({ page }) => {
    await setField(page, 'text', 'hello, big WORLD of the web');
    await setField(page, 'mode', 'camel'); eq(await out(page), 'helloBigWorldOfTheWeb');
    await setField(page, 'mode', 'snake'); eq(await out(page), 'hello_big_world_of_the_web');
    await setField(page, 'mode', 'title'); eq(await out(page), 'Hello, Big World of the Web');
    await setField(page, 'mode', 'sentence'); eq(await out(page), 'Hello, big world of the web');
  } },
  { id: 'sort-lines', name: 'natural + unique', run: async ({ page }) => {
    await setField(page, 'text', 'file10\nfile2\nApple\napple\nbanana'); await setField(page, 'uniq', true);
    eq(await out(page), 'Apple\nbanana\nfile2\nfile10');
    await setField(page, 'mode', 'za'); eq(await out(page), 'file10\nfile2\nbanana\nApple');
  } },
  { id: 'find-and-replace', name: 'plain, whole word, regex, invalid', run: async ({ page }) => {
    await setField(page, 'text', 'cat concat cat'); await setField(page, 'find', 'cat'); await setField(page, 'rep', 'dog');
    eq((await resultStats(page))['Replacements'], '3');
    await setField(page, 'ww', true); eq((await resultStats(page))['Replacements'], '2'); has(await out(page), 'dog concat dog');
    await setField(page, 'ww', false); await setField(page, 'rx', true); await setField(page, 'find', '(c)at'); await setField(page, 'rep', '$1-x');
    has(await out(page), 'c-x conc-x c-x');
    await setField(page, 'find', '('); has(await err(page), 'not valid');
  } },
  { id: 'remove-extra-spaces', name: 'collapse + join', run: async ({ page }) => {
    await setField(page, 'text', '  a   b  \n\n  c  '); await setField(page, 'blank', true); eq(await out(page), 'a b\nc');
    await setField(page, 'join', true); eq(await out(page), 'a b c');
  } },
  { id: 'lorem-ipsum-generator', name: 'paragraphs & words', run: async ({ page }) => {
    await setField(page, 'n', 2); await page.locator('#tool-root button.primary').first().click(); await page.waitForTimeout(300);
    const t = await out(page); eq(t.split('\n\n').length, 2); assert(t.startsWith('Lorem ipsum dolor sit amet'), 'start');
    await setField(page, 'unit', 'w'); await setField(page, 'n', 10); await page.locator('#tool-root button.primary').first().click(); await page.waitForTimeout(300);
    eq((await out(page)).trim().split(/\s+/).length, 10);
  } },
  { id: 'reverse-text', name: 'modes', run: async ({ page }) => {
    await setField(page, 'text', 'one two\nthree'); eq(await out(page), 'eerht\nowt eno');
    await setField(page, 'mode', 'words'); eq(await out(page), 'two one\nthree');
    await setField(page, 'mode', 'lines'); eq(await out(page), 'three\none two');
  } },
  { id: 'slug-generator', name: 'slug', run: async ({ page }) => {
    await setField(page, 'text', 'Café & Crème: The 10 Best Tips!'); eq(await out(page), 'cafe-and-creme-the-10-best-tips');
    await setField(page, 'stop', true); eq(await out(page), 'cafe-creme-10-best-tips');
    await setField(page, 'sep', '_'); eq(await out(page), 'cafe_creme_10_best_tips');
  } },
  { id: 'text-to-binary', name: 'encode/decode', run: async ({ page }) => {
    await setField(page, 'text', 'Hi'); eq(await out(page), '01001000 01101001');
    await setField(page, 'fmt', 'hex'); eq(await out(page), '48 69');
    await setField(page, 'dir', 'dec'); await setField(page, 'text', '48 69'); eq(await out(page), 'Hi');
    await setField(page, 'fmt', 'bin'); await setField(page, 'text', '0100100001101001'); eq(await out(page), 'Hi');
    await setField(page, 'text', '012'); has(await err(page), '8');
  } },
  { id: 'morse-code-translator', name: 'both ways', run: async ({ page }) => {
    await setField(page, 'text', 'SOS 12'); eq(await page.locator('#morse-out').inputValue(), '... --- ... / .---- ..---');
    await setField(page, 'dir', 'dec'); await setField(page, 'text', '... --- ... / .----'); eq(await page.locator('#morse-out').inputValue(), 'SOS 1');
  } },
  { id: 'roman-numeral-converter', name: 'both ways + invalid', run: async ({ page }) => {
    await setField(page, 'val', '1994'); eq(await big(page), 'MCMXCIV');
    await setField(page, 'dir', 'dec'); await setField(page, 'val', 'mcmxciv'); eq(await big(page), '1994');
    await setField(page, 'val', 'IIII'); has(await err(page), 'not a valid'); await setField(page, 'val', 'VX'); has(await err(page), 'not a valid');
  } },
  { id: 'text-repeater', name: 'repeat', run: async ({ page }) => {
    await setField(page, 'text', 'ab'); await setField(page, 'n', 3); await setField(page, 'sep', 'co'); eq(await out(page), 'ab, ab, ab');
    await setField(page, 'num', true); await setField(page, 'sep', 'sp'); eq(await out(page), '1. ab 2. ab 3. ab');
  } },
  { id: 'add-line-numbers', name: 'pad + blank', run: async ({ page }) => {
    await setField(page, 'text', 'a\n\nb'); eq(await out(page), '1. a\n\n2. b');
    await setField(page, 'start', 9); await setField(page, 'pad', true); eq(await out(page), '09. a\n\n10. b');
  } },
  { id: 'random-list-picker', name: 'shuffle & pick', run: async ({ page }) => {
    await setField(page, 'text', 'a\nb\nc\nd'); await page.locator('#tool-root button.primary').first().click(); await page.waitForTimeout(300);
    eq((await out(page)).split('\n').sort().join(''), 'abcd');
    await setField(page, 'mode', 'pick'); await setField(page, 'n', 2); await page.locator('#tool-root button.primary').first().click(); await page.waitForTimeout(300);
    eq((await out(page)).split('\n').length, 2);
    await setField(page, 'n', 9); await page.locator('#tool-root button.primary').first().click(); await page.waitForTimeout(300); has(await err(page), '9 winners');
  } },
  { id: 'keyword-density-checker', name: 'top term', run: async ({ page }) => {
    await setField(page, 'text', 'free tools free files free images and tools');
    await page.waitForTimeout(350); const rows = await page.locator('#tool-root .tbl tbody tr').allInnerTexts(); has(rows[0], 'free'); has(rows[0], '3'); has(rows[0], '37.5%');
  } },
  { id: 'email-and-url-extractor', name: 'emails dedupe, urls, phones', run: async ({ page }) => {
    await setField(page, 'text', 'a@x.com, A@x.com b@y.org. See https://ex.com/p?q=1, www.ex.net! Call +92 300 1234567 or 12');
    eq(await out(page), 'a@x.com\nb@y.org');
    await setField(page, 'what', 'url'); eq(await out(page), 'https://ex.com/p?q=1\nwww.ex.net');
    await setField(page, 'what', 'phone'); eq(await out(page), '+92 300 1234567');
  } },
  { id: 'readability-score-checker', name: 'easy text scores high', run: async ({ page }) => {
    await setField(page, 'text', 'The cat sat on the mat. The dog ran to the log.');
    const s = await resultStats(page); assert(parseFloat(s['Reading ease']) > 90, 'ease ' + s['Reading ease']); eq(s['Sentences'], '2'); eq(s['Words'], '12');
  } },
  { id: 'number-to-words-converter', name: 'intl, indian, decimals, negative', run: async ({ page }) => {
    await setField(page, 'num', '1250000'); eq(await out(page), 'one million two hundred fifty thousand');
    await setField(page, 'sys', 'indian'); eq(await out(page), 'twelve lakh fifty thousand');
    await setField(page, 'num', '250000000'); eq(await out(page), 'twenty-five crore');
    await setField(page, 'sys', 'intl'); await setField(page, 'num', '-12.05'); eq(await out(page), 'minus twelve point zero five');
    await setField(page, 'num', '0'); eq(await out(page), 'zero'); await setField(page, 'num', 'abc'); has(await err(page), 'valid number');
  } },
  { id: 'fancy-text-generator', name: 'bold + copy rows', run: async ({ page }) => {
    await setField(page, 'text', 'Ab1'); const t = await page.locator('#tool-root .fancy-out').allInnerTexts();
    eq(t[0], '𝐀𝐛𝟏'); assert(t.length >= 12, 'styles ' + t.length);
  } },
  { id: 'palindrome-checker', name: 'loose and strict', run: async ({ page }) => {
    await setField(page, 'text', 'A man, a plan, a canal: Panama'); has(await page.locator('#tool-root .msg.ok').innerText(), 'Yes');
    await setField(page, 'loose', false); has(await page.locator('#tool-root .msg.err').innerText(), 'No');
  } },
  { id: 'clean-pasted-text', name: 'fixes', run: async ({ page }) => {
    await setField(page, 'text', '\u201Chi\u201D \u2013 it\u2019s\u2026\u200B ok'); eq(await out(page), '"hi" - it\'s... ok');
    eq((await resultStats(page))['Characters fixed'], '6');
  } }
];
