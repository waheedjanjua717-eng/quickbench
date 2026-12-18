# Tool developer guide (read fully before writing tools)

Site = static, 100% client-side. Files: `site/assets/js/registry.js` (ToolHub.tool), `site/assets/js/kit.js` (helpers `h`),
`site/assets/css/style.css`. Build: `node build.mjs` (validates metadata, generates pages). Examples to copy: `site/assets/js/tools/text.js` (simple pattern),
`site/assets/js/tools/image.js` (files pattern). Read `kit.js` too.

## Rules
- You own ONLY your category file(s) `site/assets/js/tools/<cat>.js` and `test/cases/<cat>.mjs`. Do not edit kit.js/css/build.mjs; if you need a kit change, put a local helper in your file or tell the lead in your final report.
- File = one IIFE, ES5-style (`var`, function) or modern JS is fine, but top level may ONLY call `window.ToolHub.tool({...})` (build runs it in a sandbox without `document`). All DOM work happens inside run/process/init callbacks.
- Free, no network at runtime except the vendored libs in `site/vendor/` (loaders: h.pdfLib(), h.pdfJs(), h.zip(), h.qrcodeLib(), h.barcodeLib(), h.markedLib(), h.yamlLib(), h.sqlLib()). No CDNs, no external APIs.
- Every tool MUST have: `id` (kebab), `cat`, `name` (<=60), `desc` (50-175 chars, specific), `kw` (>=2 search phrases), `about` (>=120 chars, unique prose, no filler), `howto` (>=3 steps), `faq` (>=2 {q,a}, specific to the tool). Optional: `featured:true` (only for the most popular ~2 per category), `related:[ids]`, `title`.
- Quality bar: correct results, edge cases handled (empty input, invalid input => friendly `{error:'...'}` never a thrown uncaught error), works on mobile, no console errors, no AI-looking filler copy. Never claim a feature the tool lacks (be honest about limits in `faq`).
- Do not use alert/prompt/confirm. Use h.toast.

## Patterns
1. Simple: `fields:[{id,type,label,value,options,placeholder,min,max,step,unit,hint,rows,mono,wide,show:fn(values)}]` types: text textarea number select checkbox radio range color date time datetime-local month password email url.
   `run(values, h)` returns: string | {text,filename,mime} | {html} (you must h.esc user data) | {stats:[[label,value]]} | {table:{head,rows}} | {error} | {note,kind:'info|ok|err'} | {blob,filename} | {parts:[...]} | null. May be async. Number fields give NaN when empty. Options: `live` (default true unless `button` given), `button:'Convert'`, `split:true` (inputs left/results right), `sample:{field:value}` ("Try an example"), `ext:'json'` (download ext).
2. Files: `files:{accept,multiple,maxMB,reorder,label}`, `fields` = options, `button`. `process(file,opts,h,ctx)` per file or `processAll(files,opts,h,ctx)` once; return `{blob,name,info}` or `{text,name}` or arrays. ctx.progress(0..1), ctx.status(str). Errors thrown are shown per file.
3. Custom: `init(root,h)` builds UI with h.el, h.field, h.form, h.drop, h.btn, h.renderResult. Wrap async code in try/catch and show errors with `.msg.err`. CSS classes available: .row .cols .stage .stats .stat .actions .btn(.primary/.ghost/.sm) .msg(.err/.info/.ok) .big-out .sw-grid .sw .tbl .mono .hint .field .lbl. Cleanup timers/streams not needed (page-per-tool).

## Testing (mandatory, iterate until green)
- `node build.mjs` (fails with a list of metadata problems)
- `node test/run.mjs smoke <cat>` page loads with zero console/network errors
- `node test/run.mjs cases <cat> [ids]` functional cases in `test/cases/<cat>.mjs`: `export default [{id,name,run:async({page})=>{...}}]`; helpers in test/lib.mjs (setField, pickRadio, resultText, resultStats, runFiles, download, click, field, assert/eq/has). Fixtures in test/fixtures (photo.jpg, photo.webp, photo-small.png, logo.png, shape.svg, three.pdf, two.pdf, five.pdf, tone.wav, sample.txt, data.csv, data.json). Write at least one real functional case per tool verifying actual output values (not just "no error"). Other agents run builds concurrently: if build fails because of another category's file, just retry in a few seconds.
- Final report: list of tool ids built, test results, known limitations. Keep it short.
