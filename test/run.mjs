// Usage:
//   node test/run.mjs smoke [cat|id ...]     load every tool page, fail on console/page/network errors
//   node test/run.mjs cases <cat> [id ...]   run functional cases from test/cases/<cat>.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve, launch, openTool, SITE } from './lib.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [mode, ...rest] = process.argv.slice(2);
const index = JSON.parse(fs.readFileSync(path.join(SITE, 'assets/tools-index.json'), 'utf8'));
const catOfId = (() => {
  const m = {};
  for (const f of fs.readdirSync(path.join(SITE, 'assets/js/tools'))) {
    const cat = f.replace('.js', '');
    const src = fs.readFileSync(path.join(SITE, 'assets/js/tools', f), 'utf8');
    for (const x of src.matchAll(/\bid:\s*'([a-z0-9-]+)'/g)) m[x[1]] = cat;
  }
  return m;
})();

const { srv, url } = await serve();
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 }, acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write', 'microphone', 'camera'] });
let failed = 0, passed = 0;
const log = (ok, name, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${msg ? '  ->  ' + msg : ''}`); ok ? passed++ : failed++; };

try {
  if (mode === 'smoke') {
    let ids = index.map((t) => t.i);
    if (rest.length) ids = ids.filter((i) => rest.includes(i) || rest.includes(catOfId[i]));
    for (const id of ids) {
      try {
        const { page, errors } = await openTool(ctx, url, id);
        const err = await page.locator('#tool-root .msg.err:visible').count();
        const kids = await page.locator('#tool-root > *').count();
        if (errors.length) log(false, id, errors.slice(0, 3).join(' | '));
        else if (err) log(false, id, 'tool shows error on load: ' + (await page.locator('#tool-root .msg.err:visible').first().innerText()));
        else if (!kids) log(false, id, 'tool rendered nothing');
        else log(true, id);
        await page.close();
      } catch (e) { log(false, id, e.message.split('\n')[0]); }
    }
  } else if (mode === 'cases') {
    const cat = rest[0];
    const only = rest.slice(1);
    const mod = await import(pathToFileURL(path.join(HERE, 'cases', cat + '.mjs')).href);
    const cases = mod.default.filter((c) => !only.length || only.includes(c.id));
    for (const c of cases) {
      let page, errors = [];
      try {
        ({ page, errors } = await openTool(ctx, url, c.id));
        await c.run({ page });
        if (errors.length) throw new Error('browser errors: ' + errors.slice(0, 3).join(' | '));
        log(true, c.id + (c.name ? ' (' + c.name + ')' : ''));
      } catch (e) { log(false, c.id + (c.name ? ' (' + c.name + ')' : ''), e.message.split('\n').slice(0, 2).join(' ')); }
      if (page) await page.close();
    }
  } else {
    console.log('usage: node test/run.mjs smoke|cases ...');
  }
} finally {
  await browser.close();
  srv.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
