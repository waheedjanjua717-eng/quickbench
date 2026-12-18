import { setField, field, resultText, resultStats, pickRadio, has, eq, assert, click } from '../lib.mjs';
const set = setField;
const txt = (page) => resultText(page);
const errText = async (page) => { await page.waitForTimeout(350); return page.locator('#tool-root .msg.err:visible').first().innerText(); };
export default [
  { id: 'json-formatter', name: 'format/minify/error', run: async ({ page }) => {
    await set(page, 'in', '{"b":1,"a":[1,2]}'); has(await txt(page), '"b": 1');
    await set(page, 'sort', true); const t = await txt(page); assert(t.indexOf('"a"') < t.indexOf('"b"'), 'sorted');
    await pickRadio(page, 'Minify'); has(await txt(page), '{"a":[1,2],"b":1}');
    await set(page, 'in', '{"a":1,\n"b":}'); has(await errText(page), 'line 2');
  } },
  { id: 'json-to-csv', name: 'quotes + union keys', run: async ({ page }) => {
    await set(page, 'in', '[{"a":1,"b":"x,y"},{"a":2,"c":"q\\"r"}]'); const t = await txt(page);
    has(t, 'a,b,c'); has(t, '1,"x,y",'); has(t, '2,,"q""r"');
  } },
  { id: 'csv-to-json', name: 'quoted fields', run: async ({ page }) => {
    await set(page, 'in', 'name,age\n"Smith, J",30\nAna,x'); const t = await txt(page);
    has(t, '"name": "Smith, J"'); has(t, '"age": 30'); has(t, '"age": "x"');
  } },
  { id: 'json-to-yaml', name: 'convert', run: async ({ page }) => { await set(page, 'in', '{"a":{"b":[1,2]}}'); has(await txt(page), 'a:\n  b:\n    - 1\n    - 2'); } },
  { id: 'yaml-to-json', name: 'convert + error', run: async ({ page }) => {
    await set(page, 'in', 'a:\n  - 1\n  - two'); const t = await txt(page); has(t, '"a"'); has(t, '"two"');
    await set(page, 'in', 'a: [1, 2\nb: 3'); has(await errText(page), 'Invalid YAML');
  } },
  { id: 'xml-formatter', name: 'format + invalid', run: async ({ page }) => {
    await set(page, 'in', '<r><a x="1">t</a><b/></r>'); const t = await txt(page); has(t, '<r>\n  <a x="1">t</a>\n  <b/>\n</r>');
    await set(page, 'in', '<r><a></r>'); has(await errText(page), 'Invalid XML');
  } },
  { id: 'html-minifier', name: 'minify', run: async ({ page }) => {
    await set(page, 'in', '<!-- c -->\n<div>\n  <p>a   <b>b</b> <i>c</i></p>\n  <pre>  keep  </pre>\n</div>'); const t = await txt(page);
    has(t, '<div><p>a <b>b</b> <i>c</i></p><pre>  keep  </pre></div>'); assert(!t.includes('<!--'), 'comment removed');
  } },
  { id: 'css-minifier', name: 'minify', run: async ({ page }) => {
    await set(page, 'in', '/* x */ a  {  color : red ; margin: 0 auto; }\n.b{width:calc(100% - 2px);content:"a  b"}'); const t = await txt(page);
    has(t, 'a{color:red;margin:0 auto}'); has(t, 'calc(100% - 2px)'); has(t, '"a  b"');
  } },
  { id: 'js-minifier', name: 'safe minify', run: async ({ page }) => {
    await set(page, 'in', 'var a = "x  //  y"; // c\nvar r = /a  b\\/c/g;\n\n/* blk */\nvar t = `a  ${1 +  2}`;\nvar d = 4 / 2 / 1;'); const t = await txt(page);
    has(t, '"x  //  y"'); has(t, '/a  b\\/c/g'); has(t, '`a  ${1 +  2}`'); has(t, '4 / 2 / 1'); assert(!t.includes('// c') && !t.includes('blk'), 'comments removed');
  } },
  { id: 'css-beautifier', name: 'beautify', run: async ({ page }) => {
    await set(page, 'in', '.a,.b{color:red;margin:0}'); has(await txt(page), '.a, .b {\n  color: red;\n  margin: 0;\n}');
  } },
  { id: 'html-beautifier', name: 'beautify', run: async ({ page }) => {
    await set(page, 'in', '<div><ul><li>One</li></ul></div>'); has(await txt(page), '<div>\n  <ul>\n    <li>One</li>\n  </ul>\n</div>');
  } },
  { id: 'base64-encode-decode', name: 'unicode roundtrip', run: async ({ page }) => {
    await set(page, 'in', 'héllo 😀'); const enc = (await txt(page)).split('\n')[0].trim(); eq(enc, 'aMOpbGxvIPCfmIA=');
    await pickRadio(page, 'Decode'); await set(page, 'in', enc); has(await txt(page), 'héllo 😀');
    await set(page, 'in', '!!!'); has(await errText(page), 'not valid Base64');
  } },
  { id: 'url-encode-decode', name: 'encode/decode', run: async ({ page }) => {
    await set(page, 'in', 'a b&c=é'); has(await txt(page), 'a%20b%26c%3D%C3%A9');
    await pickRadio(page, 'Decode'); await set(page, 'in', 'a%20b%26'); has(await txt(page), 'a b&');
    await set(page, 'in', '100%'); has(await errText(page), 'invalid percent');
  } },
  { id: 'html-entity-encoder-decoder', name: 'entities', run: async ({ page }) => {
    await set(page, 'in', '<a href="x">&</a>'); has(await txt(page), '&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
    await pickRadio(page, 'Decode'); await set(page, 'in', '&copy; &#65; &lt;'); has(await txt(page), '© A <');
  } },
  { id: 'hash-generator', name: 'known hashes', run: async ({ page }) => {
    await page.locator('#tool-root textarea').first().fill('hello'); await page.waitForTimeout(600);
    const vals = await page.locator('#tool-root .result input').evaluateAll((e) => e.map((x) => x.value));
    eq(vals[0], '5d41402abc4b2a76b9719d911017c592', 'md5'); eq(vals[1], 'aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d', 'sha1');
    eq(vals[2], '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824', 'sha256');
    await page.locator('#tool-root textarea').first().fill(''); await page.waitForTimeout(300);
    await page.locator('#tool-root textarea').first().fill('The quick brown fox jumps over the lazy dog'); await page.waitForTimeout(500);
    eq((await page.locator('#tool-root .result input').first().inputValue()), '9e107d9d372bb6826bd81d3542a419d6', 'md5 fox');
  } },
  { id: 'hash-generator', name: 'hmac', run: async ({ page }) => {
    await page.locator('#tool-root textarea').first().fill('The quick brown fox jumps over the lazy dog');
    await page.locator('#tool-root input[type=text]:not([readonly])').first().fill('key'); await page.waitForTimeout(700);
    const vals = await page.locator('#tool-root .result input').evaluateAll((e) => e.map((x) => x.value));
    eq(vals[1], 'f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8', 'hmac sha256');
  } },
  { id: 'uuid-generator', name: 'v4 and v7', run: async ({ page }) => {
    await set(page, 'n', 20); await click(page, 'Generate'); await page.waitForTimeout(300);
    const t = (await page.locator('#tool-root textarea').first().inputValue()).split('\n');
    eq(t.length, 20); assert(t.every((u) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(u)), 'v4 format'); eq(new Set(t).size, 20, 'unique');
    await pickRadio(page, 'v7'); await click(page, 'Generate'); await page.waitForTimeout(300);
    const t7 = (await page.locator('#tool-root textarea').first().inputValue()).split('\n'); assert(t7.every((u) => /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(u)), 'v7 format');
    assert(t7.join() === t7.slice().sort().join(), 'v7 sortable');
    const ts = parseInt(t7[0].replace(/-/g, '').slice(0, 12), 16); assert(Math.abs(ts - Date.now()) < 60000, 'v7 timestamp is now');
  } },
  { id: 'regex-tester', name: 'matches + groups + replace + timeout', run: async ({ page }) => {
    await page.waitForTimeout(600); const t = await page.locator('#tool-root .result').innerText(); has(t, '2'); has(t, 'sara@example.com'); has(t, '$1=sara');
    const rep = page.locator('#tool-root input[id^="f-rep-"]'); await rep.fill('$2:$1'); await page.waitForTimeout(600);
    has(await page.locator('#tool-root .result textarea').first().inputValue(), 'example:sara');
    await page.locator('#tool-root input[id^="f-pat-"]').fill('(a+)+$'); await page.locator('#tool-root textarea[id^="f-txt-"]').fill('a'.repeat(40) + 'b'); await page.waitForTimeout(3000);
    has(await page.locator('#tool-root .msg.err').innerText(), 'longer than 2 seconds');
    await page.locator('#tool-root input[id^="f-pat-"]').fill('('); await page.waitForTimeout(500); has(await page.locator('#tool-root .msg.err').innerText(), 'Invalid');
  } },
  { id: 'jwt-decoder', name: 'decode', run: async ({ page }) => {
    await page.locator('#tool-root button', { hasText: 'Try an example' }).click(); await page.waitForTimeout(400);
    const t = await txt(page); has(t, '"name": "John Doe"'); has(t, 'HS256'); has(t, 'expired');
    await set(page, 'in', 'abc.def'); has(await errText(page), 'three parts');
  } },
  { id: 'unix-timestamp-converter', name: 'both ways', run: async ({ page }) => {
    await page.locator('#tool-root input[id^="f-ts-"]').fill('1700000000'); await page.waitForTimeout(300);
    has(await page.locator('#tool-root .result').first().innerText(), '2023-11-14T22:13:20.000Z');
    await page.locator('#tool-root input[id^="f-ts-"]').fill('1700000000000'); await page.waitForTimeout(300); has(await page.locator('#tool-root .result').first().innerText(), 'Milliseconds');
    await page.locator('#tool-root input[id^="f-u-"]').check(); await page.locator('#tool-root input[id^="f-dt-"]').fill('2023-11-14T22:13:20'); await page.waitForTimeout(300);
    has(await page.locator('#tool-root .result').nth(1).innerText(), '1700000000');
  } },
  { id: 'markdown-to-html', name: 'convert + sanitize', run: async ({ page }) => {
    await set(page, 'in', '# Hi\n\n**b** <script>alert(1)</script> <img src=x onerror=alert(1)> [l](javascript:alert(1))\n\n- [ ] t'); const t = await txt(page);
    has(t, '<h1'); has(t, '<strong>b</strong>'); assert(!/<script|onerror|javascript:/i.test(t), 'sanitized: ' + t);
  } },
  { id: 'markdown-previewer', name: 'live preview', run: async ({ page }) => {
    await page.locator('#tool-root textarea').fill('# Title\n\n| a | b |\n|---|---|\n| 1 | 2 |'); await page.waitForTimeout(500);
    eq(await page.locator('#tool-root .html-out h1').innerText(), 'Title'); eq(await page.locator('#tool-root .html-out table').count(), 1);
    await page.reload(); await page.waitForSelector('body[data-ready="1"]'); await page.waitForTimeout(500); eq(await page.locator('#tool-root .html-out h1').innerText(), 'Title', 'draft persisted');
  } },
  { id: 'sql-formatter', name: 'format', run: async ({ page }) => {
    await set(page, 'in', 'select a,b from t where x=1 and y=2'); const t = await txt(page); has(t, 'SELECT\n  a,\n  b\nFROM\n  t\nWHERE\n  x = 1\n  AND y = 2');
    await pickRadio(page, 'Minify'); has(await txt(page), 'select a,b from t where x=1 and y=2');
  } },
  { id: 'diff-checker', name: 'diff', run: async ({ page }) => {
    await page.waitForTimeout(500); const t = await page.locator('#tool-root .result').innerText(); has(t, 'Lines added'); eq(await page.locator('#tool-root .dtbl mark.dr').first().innerText(), 'red');
    await page.locator('#tool-root textarea').nth(1).fill(await page.locator('#tool-root textarea').first().inputValue()); await page.waitForTimeout(500);
    has(await page.locator('#tool-root .result').innerText(), 'identical');
  } },
  { id: 'color-converter', name: 'conversions', run: async ({ page }) => {
    const c = page.locator('#tool-root input[id^="f-c-"]'); await c.fill('#ff8000'); await page.waitForTimeout(300);
    let v = await page.locator('#tool-root .result input').evaluateAll((e) => e.map((x) => x.value)); eq(v[1], 'rgb(255, 128, 0)'); eq(v[2], 'hsl(30, 100%, 50%)'); eq(v[4], 'cmyk(0%, 50%, 100%, 0%)');
    await c.fill('rgb(15, 118, 110)'); await page.waitForTimeout(300); v = await page.locator('#tool-root .result input').evaluateAll((e) => e.map((x) => x.value)); eq(v[0], '#0f766e');
    await c.fill('hsl(210 50% 50%)'); await page.waitForTimeout(300); v = await page.locator('#tool-root .result input').evaluateAll((e) => e.map((x) => x.value)); eq(v[0], '#4080bf');
    await c.fill('nope'); await page.waitForTimeout(300); has(await page.locator('#tool-root .msg.err').innerText(), 'Could not read');
  } },
  { id: 'css-gradient-generator', name: 'css output', run: async ({ page }) => { has(await page.locator('#tool-root textarea').inputValue(), 'linear-gradient(135deg, #0f766e 0%, #f2a65a 100%)'); } },
  { id: 'box-shadow-generator', name: 'css output', run: async ({ page }) => { has(await page.locator('#tool-root textarea').inputValue(), 'box-shadow: 0px 12px 30px -4px rgba(0, 0, 0, 0.25);'); } },
  { id: 'chmod-calculator', name: '755 and 644', run: async ({ page }) => {
    has(await page.locator('#tool-root .result').innerText(), 'rwxr-xr-x');
    const o = page.locator('#tool-root input[id^="f-oct-"]'); await o.fill('644'); await page.waitForTimeout(300); has(await page.locator('#tool-root .result').innerText(), 'rw-r--r--'); has(await page.locator('#tool-root .result textarea').inputValue(), 'chmod 644 script.sh');
    await page.locator('#tool-root tbody tr').nth(0).locator('input').nth(2).check(); await page.waitForTimeout(200); eq(await o.inputValue(), '744');
  } },
  { id: 'meta-tag-generator', name: 'tags + escaping', run: async ({ page }) => {
    await set(page, 'title', 'A "quoted" title'); await set(page, 'desc', 'Desc <b>'); await set(page, 'img', 'https://x.com/i.jpg'); const t = await txt(page);
    has(t, 'content="A &quot;quoted&quot; title"'); has(t, 'summary_large_image'); has(t, 'content="Desc &lt;b>"');
    await set(page, 'url', 'javascript:alert(1)'); has(await errText(page), 'http');
  } },
  { id: 'robots-txt-generator', name: 'rules', run: async ({ page }) => {
    await page.locator('#tool-root button', { hasText: 'Try an example' }).click(); const t = await txt(page);
    has(t, 'User-agent: *\nDisallow: /admin/\nDisallow: /cart/'); has(t, 'User-agent: GPTBot\nDisallow: /'); has(t, 'Sitemap: https://example.com/sitemap.xml');
  } },
  { id: 'utm-link-builder', name: 'url build', run: async ({ page }) => {
    await set(page, 'url', 'https://example.com/p?x=1#top'); await set(page, 'src', 'News Letter'); await set(page, 'med', 'email'); await set(page, 'cmp', 'Spring');
    eq((await page.locator('#tool-root .result textarea').inputValue()), 'https://example.com/p?x=1&utm_source=news+letter&utm_medium=email&utm_campaign=spring#top');
    await set(page, 'cmp', ''); has(await errText(page), 'campaign name');
  } },
  { id: 'http-status-codes', name: 'search', run: async ({ page }) => {
    await page.locator('#tool-root input[id^="f-q-"]').fill('404'); await page.waitForTimeout(300); has(await page.locator('#tool-root .result').innerText(), 'Not Found');
    await page.locator('#tool-root input[id^="f-q-"]').fill('zzzz'); await page.waitForTimeout(300); has(await page.locator('#tool-root .result').innerText(), 'No status code');
  } },
  { id: 'cron-expression-explainer', name: 'descriptions', run: async ({ page }) => {
    const cases = [['30 9 * * 1-5', 'At 09:30, on Monday and Tuesday and Wednesday and Thursday and Friday'], ['*/5 * * * *', 'Every 5 minutes'], ['0 0 1 1 *', 'At 00:00, on day 1 of the month, in January'], ['@daily', 'At 00:00'], ['* * * * *', 'Every minute']];
    for (const [e, d] of cases) { await set(page, 'e', e); has(await txt(page), d.split(',')[0], e); }
    await set(page, 'e', '61 * * * *'); has(await errText(page), 'between 0 and 59');
    await set(page, 'e', '0 0 31 2 *'); has(await txt(page), 'never runs');
    await set(page, 'e', '0 12 * * *'); await page.waitForTimeout(400); const rows = await page.locator('#tool-root .tbl tbody tr').count(); eq(rows, 5, 'five runs');
  } }
];
