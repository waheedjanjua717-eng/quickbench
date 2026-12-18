// Static site generator. Usage: node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE = path.join(ROOT, 'site');
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const BUILD = Date.now().toString(36);
const BASE = (cfg.url || '').replace(/\/+$/, '');

/* ---------- load registry + tool files in a sandbox ---------- */
const sandbox = { console };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const run = (file) => vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox, { filename: file });
run(path.join(SITE, 'assets/js/registry.js'));
const TH = sandbox.ToolHub;
const toolFiles = fs.readdirSync(path.join(SITE, 'assets/js/tools')).filter((f) => f.endsWith('.js')).sort();
for (const f of toolFiles) run(path.join(SITE, 'assets/js/tools', f));
const tools = TH.tools;
const cats = TH.CATS.filter((c) => tools.some((t) => t.cat === c.id));

/* ---------- validation ---------- */
const problems = [];
for (const t of tools) {
  const p = (m) => problems.push(`${t.id}: ${m}`);
  if (!/^[a-z0-9-]+$/.test(t.id)) p('id must be kebab-case');
  if (!t.name || t.name.length > 60) p('name missing or too long');
  if (!t.desc || t.desc.length < 50 || t.desc.length > 175) p(`desc length ${t.desc ? t.desc.length : 0} (50-175)`);
  if (!t.about || t.about.length < 120) p('about missing or under 120 chars');
  if (!Array.isArray(t.howto) || t.howto.length < 3) p('howto needs 3+ steps');
  if (!Array.isArray(t.faq) || t.faq.length < 2 || t.faq.some((f) => !f.q || !f.a)) p('faq needs 2+ {q,a}');
  if (!Array.isArray(t.kw) || t.kw.length < 2) p('kw needs 2+ keywords');
  if (typeof t.init !== 'function' && typeof t.run !== 'function' && typeof t.process !== 'function' && typeof t.processAll !== 'function') p('no init/run/process');
}
if (problems.length) {
  console.error('Build failed. Tool definition problems:\n - ' + problems.join('\n - '));
  process.exit(1);
}
const dupNames = new Set(); tools.forEach((t) => { if (dupNames.has(t.name)) problems.push('duplicate name ' + t.name); dupNames.add(t.name); });
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }

/* ---------- helpers ---------- */
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const write = (rel, content) => {
  const f = path.join(SITE, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, content);
};
const ICON = {
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5.2-5 3.8 3.5 2.5-2.2L20 17"/>',
  pdf: '<path d="M7 3h7l5 5v12a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z"/><path d="M14 3v5h5"/><path d="M9 14h6M9 17h4"/>',
  text: '<path d="M5 6h14M12 6v13M9 19h6"/>',
  dev: '<path d="M8.5 8L4 12l4.5 4M15.5 8L20 12l-4.5 4M13.5 5l-3 14"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2"/>',
  units: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>',
  gen: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>',
  media: '<path d="M5 9v6M9 6v12M13 4v16M17 8v8M21 11v2"/>'
};
const svg = (cat, size = 22) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[cat]}</svg>`;
const catOf = (t) => TH.catById[t.cat];
const abs = (p) => (BASE ? BASE + '/' + p : '');
const slugOf = (t) => t.id;

const logoSvg = (size = 30) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0f766e"/><path d="M9 11.5h9.5a3.5 3.5 0 010 7H13" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 11.5v9" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="22.5" cy="22" r="2.6" fill="#f2a65a"/></svg>`;

const adsOn = !!cfg.adsenseClient;
const adUnit = (slotKey) => {
  const slot = cfg.adSlots && cfg.adSlots[slotKey];
  if (!adsOn || !slot) return '';
  return `<div class="ad no-print"><ins class="adsbygoogle" style="display:block" data-ad-client="${esc(cfg.adsenseClient)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>`;
};

const navCats = cats;
function header(root, current) {
  const links = navCats.map((c, i) => `<a href="${root}category/${c.slug}/"${current === c.id ? ' aria-current="page"' : ''}${i >= 5 ? ' class="more"' : ''}>${esc(c.short)}</a>`).join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="wrap hdr">
<a class="brand" href="${root || './'}" aria-label="${esc(cfg.name)} home">${logoSvg(30)}<span class="bn">${esc(cfg.name)}</span></a>
<nav class="nav" id="nav" aria-label="Main">${links}<a href="${root}about/" class="more">About</a></nav>
<div class="hdr-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><label class="sr" for="hdr-q">Search tools</label><input id="hdr-q" type="search" placeholder="Search 100+ tools" autocomplete="off"><kbd>/</kbd><div class="suggest" id="hdr-suggest" hidden></div></div>
<button class="icon-btn" id="theme-btn" type="button" aria-label="Toggle dark mode" aria-pressed="false"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 13.5A8.5 8.5 0 1110.5 3a6.8 6.8 0 0010.5 10.5z"/></svg></button>
<button class="icon-btn menu-btn" id="menu-btn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="nav"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
</div></header>`;
}
function footer(root) {
  const feat = tools.filter((t) => t.featured).slice(0, 6);
  return `<footer class="site-footer"><div class="wrap">
<div class="foot-grid">
<div><a class="brand" href="${root || './'}">${logoSvg(26)}<span>${esc(cfg.name)}</span></a><p style="margin-top:10px">${esc(cfg.tagline)}. Every tool runs in your browser, so your files and text stay on your device.</p></div>
<div><h3>Popular</h3><ul>${feat.map((t) => `<li><a href="${root}${slugOf(t)}/">${esc(t.name)}</a></li>`).join('')}</ul></div>
<div><h3>Categories</h3><ul>${cats.map((c) => `<li><a href="${root}category/${c.slug}/">${esc(c.name)}</a></li>`).join('')}</ul></div>
<div><h3>${esc(cfg.name)}</h3><ul><li><a href="${root}about/">About</a></li><li><a href="${root}contact/">Contact</a></li><li><a href="${root}privacy/">Privacy Policy</a></li><li><a href="${root}terms/">Terms of Use</a></li></ul></div>
</div>
<div class="copy"><span>&copy; ${cfg.year} ${esc(cfg.name)}. All rights reserved.</span><span>${tools.length} free tools &middot; No sign-up &middot; No watermarks</span></div>
</div></footer>`;
}
function head({ title, desc, root, path: p, extraHead = '', ogType = 'website' }) {
  const canonical = BASE && p != null ? `<link rel="canonical" href="${BASE}/${p}">` : '';
  const og = `<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="${ogType}"><meta property="og:site_name" content="${esc(cfg.name)}">${BASE && p != null ? `<meta property="og:url" content="${BASE}/${p}">` : ''}<meta name="twitter:card" content="summary">`;
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">${canonical}${og}
<meta name="theme-color" content="#0f766e">
<script>(function(){try{var t=localStorage.getItem('theme');if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){document.documentElement.setAttribute('data-theme','light')}})()</script>
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml"><link rel="manifest" href="${root}manifest.webmanifest">
<link rel="stylesheet" href="${root}assets/css/style.css?v=${BUILD}">
${adsOn ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(cfg.adsenseClient)}" crossorigin="anonymous"></script>` : ''}${extraHead}`;
}
function page({ title, desc, root, path: p, body, current, extraHead, scripts = '', bodyAttr = '', ogType }) {
  return `<!doctype html>
<html lang="en" data-root="${root}" data-theme="light"><head>${head({ title, desc, root, path: p, extraHead, ogType })}</head>
<body${bodyAttr}>${header(root, current)}
<main id="main">${body}</main>
${footer(root)}
${scripts}<script src="${root}assets/js/site.js?v=${BUILD}" defer></script>
</body></html>`;
}
const card = (t, root) => {
  const c = catOf(t);
  const s = (t.name + ' ' + t.kw.join(' ') + ' ' + t.desc + ' ' + c.name).toLowerCase();
  return `<a class="card" href="${root}${slugOf(t)}/" data-id="${t.id}" data-s="${esc(s)}" style="--c:${c.color}"><span class="ico">${svg(t.cat)}</span><span><span class="t">${esc(t.name)}</span><span class="d">${esc(t.desc)}</span></span></a>`;
};
const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

/* ---------- home ---------- */
function buildHome() {
  const featured = tools.filter((t) => t.featured).slice(0, 12);
  const body = `<div class="wrap">
<section class="hero">
<h1>Free online tools that <em>respect your files</em></h1>
<p class="lead">${tools.length} fast, simple tools for images, PDFs, text, code and everyday math. Everything runs inside your browser, so nothing is uploaded, there are no limits, no watermarks and no sign-up.</p>
<div class="hero-search"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><label class="sr" for="home-q">Search all tools</label><input id="home-q" type="search" placeholder="What do you want to do? e.g. compress image, merge PDF" autocomplete="off"></div>
<div class="chips">${cats.map((c) => `<a class="chip" style="--c:${c.color}" href="category/${c.slug}/"><span class="dot"></span>${esc(c.name)}</a>`).join('')}</div>
<ul class="trust"><li><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Files never leave your device</li><li><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>No daily limits</li><li><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>No watermark, no account</li><li><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Works on phones</li></ul>
</section>
<section class="section" id="recent-sec" hidden><div class="section-head"><h2>Recently used</h2></div><div class="grid"></div></section>
<section class="section" id="featured-sec"><div class="section-head"><h2>Popular tools</h2></div><div class="grid">${featured.map((t) => card(t, '')).join('')}</div></section>
${adUnit('home')}
<div id="tools">${cats.map((c) => {
    const list = tools.filter((t) => t.cat === c.id);
    return `<section class="section" data-sec id="${c.id}"><div class="section-head"><h2>${esc(c.name)}</h2><a href="category/${c.slug}/">See all ${list.length}</a></div><div class="grid">${list.map((t) => card(t, '')).join('')}</div></section>`;
  }).join('')}</div>
<div id="no-results" class="no-results" hidden>No tool matches your search. Try a simpler word like “pdf”, “image” or “json”.</div>
</div>`;
  const ld = jsonLd({ '@context': 'https://schema.org', '@type': 'WebSite', name: cfg.name, ...(BASE ? { url: BASE + '/' } : {}), description: cfg.tagline });
  write('index.html', page({ title: `${cfg.name}: ${cfg.tagline}`, desc: `${tools.length} free online tools: image compressor, PDF merge and split, JSON formatter, calculators, converters and more. Private, no sign-up, no limits.`, root: '', path: '', body, extraHead: ld }));
}

/* ---------- categories ---------- */
function buildCategories() {
  for (const c of cats) {
    const list = tools.filter((t) => t.cat === c.id);
    const body = `<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="../../">Home</a><span aria-hidden="true">›</span>${esc(c.name)}</nav>
<div class="cat-banner"><h1>${esc(c.name)}</h1><p>${esc(c.blurb)}</p></div>
${adUnit('top')}
<section class="section"><div class="grid">${list.map((t) => card(t, '../../')).join('')}</div></section>
<section class="section prose"><h2>About ${esc(c.name.toLowerCase())}</h2><p>${esc(categoryAbout(c, list))}</p></section>
</div>`;
    const bc = jsonLd({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', ...(BASE ? { item: BASE + '/' } : {}) }, { '@type': 'ListItem', position: 2, name: c.name }] });
    write(`category/${c.slug}/index.html`, page({ title: `${c.name}: ${list.length} free online tools | ${cfg.name}`, desc: `${c.blurb} ${list.length} free tools, no sign-up.`, root: '../../', path: `category/${c.slug}/`, body, current: c.id, extraHead: bc }));
  }
}
function categoryAbout(c, list) {
  const names = list.slice(0, 5).map((t) => t.name).join(', ');
  return `${c.name} on ${cfg.name} include ${names} and ${Math.max(0, list.length - 5)} more. Each one opens instantly, works on desktop and mobile, and processes your data locally in the browser. There are no usage caps, no watermarks and no account to create.`;
}

/* ---------- tool pages ---------- */
function buildTools() {
  for (const t of tools) {
    const c = catOf(t);
    const same = tools.filter((x) => x.cat === t.cat && x.id !== t.id);
    const explicit = (t.related || []).map((id) => TH.byId[id]).filter(Boolean);
    const rel = [...explicit, ...same.filter((x) => !explicit.includes(x))].slice(0, 6);
    const body = `<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a><span aria-hidden="true">›</span><a href="../category/${c.slug}/">${esc(c.name)}</a><span aria-hidden="true">›</span>${esc(t.name)}</nav>
<div class="tool-head"><h1>${esc(t.name)}</h1><p class="lead">${esc(t.desc)}</p><span class="badge"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6l8-3z"/><path d="M8.5 12l2.5 2.5L15.5 10"/></svg>Free &middot; Private &middot; Runs in your browser</span></div>
${adUnit('top')}
<section class="workbench" id="tool-root" aria-label="${esc(t.name)}"><noscript><div class="noscript">This tool needs JavaScript. Please enable it in your browser settings.</div></noscript><div class="boot">Loading tool…</div></section>
${adUnit('mid')}
<section class="prose"><h2>How to use ${esc(t.name)}</h2><ol>${t.howto.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
<h2>About this tool</h2><p>${esc(t.about)}</p></section>
<section class="faq prose"><h2>Frequently asked questions</h2>${t.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>
<section class="related"><h2>More ${esc(c.short.toLowerCase())} tools</h2><div class="grid">${rel.map((x) => card(x, '../')).join('')}</div></section>
</div>`;
    const ld = jsonLd({
      '@context': 'https://schema.org', '@graph': [
        { '@type': 'WebApplication', name: t.name, description: t.desc, applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any', ...(BASE ? { url: `${BASE}/${t.id}/` } : {}), offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
        { '@type': 'FAQPage', mainEntity: t.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
        { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', ...(BASE ? { item: BASE + '/' } : {}) }, { '@type': 'ListItem', position: 2, name: c.name, ...(BASE ? { item: `${BASE}/category/${c.slug}/` } : {}) }, { '@type': 'ListItem', position: 3, name: t.name }] }
      ]
    });
    const scripts = `<script src="../assets/js/registry.js?v=${BUILD}"></script><script src="../assets/js/tools/${t.cat}.js?v=${BUILD}"></script><script src="../assets/js/kit.js?v=${BUILD}"></script>`;
    const title = t.title || `${t.name}: Free Online Tool | ${cfg.name}`;
    write(`${slugOf(t)}/index.html`, page({ title, desc: t.desc, root: '../', path: `${slugOf(t)}/`, body, current: t.cat, extraHead: ld, scripts, bodyAttr: ` data-tool="${t.id}"` }));
  }
}

/* ---------- static pages ---------- */
function buildStatic() {
  const mk = (slug, title, desc, inner) => {
    const body = `<div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a><span aria-hidden="true">›</span>${esc(title)}</nav><article class="prose" style="padding-bottom:20px"><h1>${esc(title)}</h1>${inner}</article></div>`;
    write(`${slug}/index.html`, page({ title: `${title} | ${cfg.name}`, desc, root: '../', path: `${slug}/`, body }));
  };
  const email = esc(cfg.contactEmail);
  mk('about', `About ${cfg.name}`, `${cfg.name} offers ${tools.length} free browser-based tools for images, PDFs, text, code and calculations, built to be private and fast.`, `
<p>${esc(cfg.name)} is a collection of ${tools.length} free utilities for everyday jobs: shrinking a photo before you email it, merging two PDFs, cleaning up a block of text, formatting JSON, or working out a loan payment.</p>
<h2>Why it exists</h2>
<p>Most online tool sites ask you to upload your file to a server, cap you at a few tasks per hour, stamp a watermark on the result or push you toward a subscription. We wanted the opposite: tools that open instantly, do the job, and get out of the way.</p>
<h2>How it works</h2>
<p>Every tool runs in your own browser using JavaScript. When you compress an image or merge a PDF, the work happens on your device. The file is never sent to our servers, which makes the tools fast, works on slow connections once the page has loaded, and keeps private documents private.</p>
<h2>What it costs</h2>
<p>Nothing. There is no premium plan, no account and no usage limit. The site is supported by a small number of advertisements.</p>
<h2>Feedback</h2>
<p>Found a bug, or want a tool we do not have yet? Tell us through the <a href="../contact/">contact page</a>. Reports about a specific file or browser are especially useful.</p>`);
  mk('privacy', 'Privacy Policy', `How ${cfg.name} handles your data: files stay on your device, what cookies and local storage are used, and how advertising works.`, `
<p><em>Last updated: December ${cfg.year}</em></p>
<h2>Your files and text stay on your device</h2>
<p>The tools on ${esc(cfg.name)} process files and text inside your browser. Images, PDFs, documents and any text you type or paste are not uploaded to our servers and we cannot see them. Closing the page discards that data.</p>
<h2>Information we store in your browser</h2>
<p>We use your browser&rsquo;s local storage to remember your light or dark theme choice and a short list of recently used tools. Some tools (for example the online notepad) save what you write on your own device. You can clear this at any time in your browser settings. We do not use this storage to identify you.</p>
<h2>Analytics</h2>
<p>We may use privacy-respecting, aggregate traffic statistics provided by our hosting platform to understand which pages are used. These do not include the contents of your files or text.</p>
<h2>Advertising</h2>
<p>This site may show advertisements served by Google AdSense. Google and its partners may use cookies or similar technologies to serve ads based on your visits to this and other websites. You can manage personalised advertising at <a href="https://adssettings.google.com" rel="noopener">Google Ads Settings</a> or opt out of third-party vendor cookies at <a href="https://www.aboutads.info" rel="noopener">aboutads.info</a>. Visitors in the European Economic Area, the United Kingdom and Switzerland will be asked for consent through a consent banner before personalised ads are shown. Read more in <a href="https://policies.google.com/technologies/ads" rel="noopener">Google&rsquo;s advertising policy</a>.</p>
<h2>Third-party requests</h2>
<p>A few tools use your device&rsquo;s own features, such as the clipboard, microphone, camera or screen capture. These only run after your browser asks for permission, and recordings stay on your device. A small number of tools may fetch public data (for example exchange rates) from the internet; those requests contain no personal information.</p>
<h2>Children</h2>
<p>The site is a general-purpose utility and is not directed at children under 13. We do not knowingly collect personal information from anyone.</p>
<h2>Your rights</h2>
<p>Because we do not collect personal data through the tools, there is generally nothing for us to export or delete. If you believe we hold information about you, or you have a privacy question, email <a href="mailto:${email}">${email}</a>.</p>
<h2>Changes</h2>
<p>If this policy changes, the date above will be updated.</p>`);
  mk('terms', 'Terms of Use', `Terms for using ${cfg.name}: free tools provided as-is, your responsibility for your files, acceptable use.`, `
<p><em>Last updated: December ${cfg.year}</em></p>
<p>By using ${esc(cfg.name)} you agree to these terms.</p>
<h2>Use of the tools</h2>
<p>The tools are provided free of charge for personal and commercial use. Please do not use them to break the law, to infringe other people&rsquo;s rights, or to attempt to disrupt the site.</p>
<h2>No warranty</h2>
<p>The tools are provided &ldquo;as is&rdquo; without warranties of any kind. We work hard to make results accurate, but we cannot guarantee them. Calculators and converters are for general information and are not financial, medical or legal advice. Always keep a copy of your original files and check important results before relying on them.</p>
<h2>Limitation of liability</h2>
<p>To the fullest extent permitted by law, ${esc(cfg.name)} is not liable for any loss or damage arising from use of the site or its tools, including loss of data.</p>
<h2>Your content</h2>
<p>You keep all rights to your files and text. Because processing happens on your device, we never receive or store them.</p>
<h2>Third-party libraries</h2>
<p>Some tools use open-source libraries such as pdf-lib, PDF.js, JSZip, marked, js-yaml, sql-formatter, JsBarcode and qrcode-generator under their respective licences.</p>
<h2>Changes</h2>
<p>We may update these terms and the tools at any time. Continued use means you accept the updated terms.</p>`);
  mk('contact', 'Contact', `Contact ${cfg.name}: report a bug, suggest a new tool or ask a question.`, `
<p>We read every message. Email us at <a href="mailto:${email}">${email}</a>.</p>
<h2>Helpful details for bug reports</h2>
<ul><li>The name of the tool and the page address</li><li>Your browser and device (for example Chrome on Android)</li><li>What you expected to happen and what happened instead</li><li>If it involves a file, its type and approximate size (please do not send private files)</li></ul>
<h2>Suggest a tool</h2>
<p>Tell us the job you are trying to get done and the tool you wish existed. Requests that many people share are built first.</p>`);
}

/* ---------- misc files ---------- */
function buildMisc() {
  write('assets/tools-index.json', JSON.stringify(tools.map((t) => ({ i: t.id, n: t.name, c: catOf(t).short, k: t.kw.join(' '), d: t.desc, f: t.featured ? 1 : 0 }))));
  write('favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#0f766e"/><path d="M9 11.5h9.5a3.5 3.5 0 010 7H13" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 11.5v9" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="22.5" cy="22" r="2.6" fill="#f2a65a"/></svg>`);
  write('manifest.webmanifest', JSON.stringify({ name: cfg.name, short_name: cfg.name, description: cfg.tagline, start_url: './', display: 'standalone', background_color: '#f6f4ee', theme_color: '#0f766e', icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] }, null, 1));
  write('404.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found | ${esc(cfg.name)}</title><meta name="robots" content="noindex"><base href="/"><script>(function(){try{var t=localStorage.getItem('theme');if(!t){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.setAttribute('data-theme',t)}catch(e){}})()</script><link rel="stylesheet" href="assets/css/style.css?v=${BUILD}"></head><body><main class="wrap" style="padding:80px 0;text-align:center"><h1>That page could not be found</h1><p style="color:var(--muted)">The link may be old or mistyped. Try searching for the tool you need.</p><p><a class="btn primary" href="./">Go to all tools</a></p></main></body></html>`);
  if (BASE) {
    const urls = ['', ...cats.map((c) => `category/${c.slug}/`), ...tools.map((t) => `${slugOf(t)}/`), 'about/', 'contact/', 'privacy/', 'terms/'];
    const d = new Date().toISOString().slice(0, 10);
    write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${BASE}/${u}</loc><lastmod>${d}</lastmod></url>`).join('\n')}\n</urlset>\n`);
    write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${BASE}/sitemap.xml\n`);
  } else {
    write('robots.txt', `User-agent: *\nAllow: /\n`);
    if (fs.existsSync(path.join(SITE, 'sitemap.xml'))) fs.unlinkSync(path.join(SITE, 'sitemap.xml'));
  }
  if (adsOn) write('ads.txt', `google.com, ${cfg.adsenseClient.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
  else if (fs.existsSync(path.join(SITE, 'ads.txt'))) fs.unlinkSync(path.join(SITE, 'ads.txt'));
}

/* ---------- run ---------- */
for (const d of fs.readdirSync(SITE, { withFileTypes: true })) {
  if (d.isDirectory() && d.name !== 'assets' && d.name !== 'vendor') fs.rmSync(path.join(SITE, d.name), { recursive: true, force: true });
}
buildHome(); buildCategories(); buildTools(); buildStatic(); buildMisc();
console.log(`Built ${tools.length} tools in ${cats.length} categories (${toolFiles.join(', ')}). Site URL: ${BASE || '(not set: canonical/sitemap skipped)'}. Ads: ${adsOn ? 'on' : 'off'}.`);
