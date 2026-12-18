/* Developer tools */
(function () {
  'use strict';
  var tool = window.ToolHub.tool;

  function lineCol(text, pos) {
    var before = text.slice(0, pos), line = before.split('\n').length, col = pos - before.lastIndexOf('\n');
    return { line: line, col: col };
  }
  /* Strict JSON scanner used only to locate the error, because modern engines omit the position. */
  function jsonLocate(t) {
    var i = 0, n = t.length;
    function ws() { while (i < n && ' \t\n\r'.indexOf(t[i]) > -1) i++; }
    function bad(msg) { var e = new Error(msg); e.pos = i; throw e; }
    function ch() { return i < n ? "'" + t[i] + "'" : 'end of input'; }
    function val() {
      ws(); var c = t[i];
      if (c === '{') { i++; ws(); if (t[i] === '}') { i++; return; } for (;;) { ws(); if (t[i] !== '"') bad('Expected a property name in double quotes but found ' + ch()); str(); ws(); if (t[i] !== ':') bad("Expected ':' after the property name but found " + ch()); i++; val(); ws(); if (t[i] === ',') { i++; continue; } if (t[i] === '}') { i++; return; } bad("Expected ',' or '}' but found " + ch()); } }
      if (c === '[') { i++; ws(); if (t[i] === ']') { i++; return; } for (;;) { val(); ws(); if (t[i] === ',') { i++; continue; } if (t[i] === ']') { i++; return; } bad("Expected ',' or ']' but found " + ch()); } }
      if (c === '"') return str();
      var m = /^(-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?|true|false|null)/.exec(t.slice(i));
      if (m) { i += m[0].length; return; }
      bad('Unexpected ' + ch() + ' where a value was expected');
    }
    function str() { i++; while (i < n && t[i] !== '"') { if (t[i] === '\n') bad('Unterminated string'); if (t[i] === '\\') i++; i++; } if (i >= n) bad('Unterminated string'); i++; }
    try { val(); ws(); if (i < n) bad('Unexpected ' + ch() + ' after the end of the JSON value'); } catch (e) { return { pos: e.pos, msg: e.message }; }
    return null;
  }
  function jsonError(text, e) {
    var loc = jsonLocate(text);
    if (loc) { var lc = lineCol(text, loc.pos); return 'Invalid JSON at line ' + lc.line + ', column ' + lc.col + ': ' + loc.msg + '.'; }
    return jsonErrorOld(text, e);
  }
  function jsonErrorOld(text, e) {
    var m = /position (\d+)/.exec(e.message);
    if (m) { var lc = lineCol(text, +m[1]); return 'Invalid JSON at line ' + lc.line + ', column ' + lc.col + ': ' + e.message.replace(/ in JSON at position.*$/, '').replace(/\s*\(line.*\)$/, '').replace(/ at position.*$/, ''); }
    var m2 = /line (\d+) column (\d+)/.exec(e.message);
    if (m2) return 'Invalid JSON at line ' + m2[1] + ', column ' + m2[2] + ': ' + e.message;
    return 'Invalid JSON: ' + e.message;
  }
  function sortKeys(v) {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (v && typeof v === 'object') { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = sortKeys(v[k]); }); return o; }
    return v;
  }
  function parseJson(text) { return JSON.parse(text); }
  /* Mask strings/comments so naive minifiers do not touch their contents. Returns {s, restore}. */
  function protect(src, re) {
    var store = [];
    var s = src.replace(re, function (m) { store.push(m); return '\u0000' + (store.length - 1) + '\u0001'; });
    return { s: s, restore: function (t) { return t.replace(/\u0000(\d+)\u0001/g, function (_, i) { return store[+i]; }); } };
  }
  function utf8ToB64(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function b64ToUtf8(b64) {
    var bin = atob(b64), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  function sanitizeHtml(html) {
    var doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
    doc.querySelectorAll('script,style,iframe,object,embed,link,meta,form,base').forEach(function (n) { n.remove(); });
    doc.body.querySelectorAll('*').forEach(function (el) {
      Array.prototype.slice.call(el.attributes).forEach(function (a) {
        var n = a.name.toLowerCase(), v = a.value.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
        if (n.indexOf('on') === 0 || n === 'srcdoc' || ((n === 'href' || n === 'src' || n === 'xlink:href' || n === 'action' || n === 'formaction') && /^(javascript|vbscript|data:text\/html)/.test(v))) el.removeAttribute(a.name);
      });
    });
    return doc.body.innerHTML;
  }

  /* ================= JSON ================= */
  tool({
    id: 'json-formatter', cat: 'dev', featured: true,
    name: 'JSON Formatter and Validator',
    desc: 'Format, beautify, minify and validate JSON. Errors show the exact line and column so you can fix them fast.',
    kw: ['json formatter', 'json validator', 'json beautifier', 'pretty print json', 'minify json', 'json lint'],
    about: 'Paste JSON and choose Format to pretty-print it with the indentation you prefer, Minify to remove all extra whitespace, or just let it validate. If the JSON is invalid, the tool reports the line and column of the problem, which usually points at a missing comma, an unquoted key or a stray trailing comma. Keys can optionally be sorted alphabetically to make two documents easier to compare. Everything is processed in your browser, so API responses and configuration files stay private.',
    howto: ['Paste your JSON into the input box.', 'Choose Format, Minify or the indentation size. Tick sort keys if you want alphabetical order.', 'Copy or download the result. If there is an error, fix the line and column shown.'],
    faq: [{ q: 'Why does my JSON fail to parse?', a: 'The most common causes are trailing commas, single quotes instead of double quotes, unquoted keys, comments and a missing bracket. The error message shows the line and column.' }, { q: 'Is there a size limit?', a: 'No fixed limit. Files of several megabytes work on most devices, though very large documents may take a moment.' }],
    split: true, ext: 'json',
    fields: [{ id: 'in', type: 'textarea', label: 'JSON input', rows: 14, mono: true, wide: true }, { id: 'mode', type: 'radio', label: 'Action', options: [['f', 'Format'], ['m', 'Minify']], value: 'f' }, { id: 'ind', type: 'select', label: 'Indent', options: [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab']], value: '2', show: function (v) { return v.mode === 'f'; } }, { id: 'sort', type: 'checkbox', label: 'Sort keys alphabetically' }],
    sample: { in: '{"name":"Quickbench","tools":[{"id":1,"free":true},{"id":2,"free":true}],"nested":{"a":null,"b":[1,2,3]}}' },
    run: function (v) {
      if (!v.in.trim()) return null;
      var data;
      try { data = parseJson(v.in); } catch (e) { return { error: jsonError(v.in, e) }; }
      if (v.sort) data = sortKeys(data);
      var out = v.mode === 'm' ? JSON.stringify(data) : JSON.stringify(data, null, v.ind === 'tab' ? '\t' : +v.ind);
      var type = Array.isArray(data) ? 'Array (' + data.length + ' items)' : data === null ? 'null' : typeof data === 'object' ? 'Object (' + Object.keys(data).length + ' keys)' : typeof data;
      return { parts: [{ note: 'Valid JSON. Root: ' + type + '. ' + out.length.toLocaleString('en-US') + ' characters.', kind: 'ok' }, { text: out }] };
    }
  });

  /* CSV helpers */
  function parseCsv(text, delim) {
    var rows = [], row = [], field = '', q = false, i = 0, n = text.length;
    while (i < n) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } q = false; i++; continue; }
        field += c; i++; continue;
      }
      if (c === '"' && field === '') { q = true; i++; continue; }
      if (c === delim) { row.push(field); field = ''; i++; continue; }
      if (c === '\r') { i++; continue; }
      if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; continue; }
      field += c; i++;
    }
    if (q) throw new Error('A quoted field is never closed. Check for a missing closing quote.');
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return !(r.length === 1 && r[0] === ''); });
  }
  function csvCell(v, delim) {
    if (v == null) return '';
    if (typeof v === 'object') v = JSON.stringify(v);
    v = String(v);
    return v.indexOf(delim) > -1 || /["\n\r]/.test(v) || /^\s|\s$/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  var DELIMS = [[',', 'Comma ( , )'], [';', 'Semicolon ( ; )'], ['\t', 'Tab'], ['|', 'Pipe ( | )']];
  function guessDelim(text) {
    var first = text.split('\n')[0] || '', best = ',', cnt = -1;
    [',', ';', '\t', '|'].forEach(function (d) { var c = first.split(d).length; if (c > cnt) { cnt = c; best = d; } });
    return best;
  }

  tool({
    id: 'json-to-csv', cat: 'dev',
    name: 'JSON to CSV Converter',
    desc: 'Turn a JSON array of objects into CSV for Excel or Google Sheets, with proper quoting and a choice of delimiter.',
    kw: ['json to csv', 'convert json to excel', 'json array to csv', 'json to spreadsheet'],
    about: 'Paste an array of JSON objects and get a CSV file where each key becomes a column. Keys are collected across all objects so rows with missing fields still line up, nested objects and arrays are written as JSON text inside the cell, and values containing commas, quotes or line breaks are quoted correctly. Pick a semicolon or tab delimiter if your spreadsheet uses regional settings that expect them.',
    howto: ['Paste a JSON array such as [{"a":1},{"a":2}].', 'Choose the delimiter and whether to include the header row.', 'Copy the CSV or download it as a .csv file and open it in your spreadsheet.'],
    faq: [{ q: 'What shape of JSON is supported?', a: 'An array of objects, or a single object (treated as one row). Arrays of plain values become a single column.' }, { q: 'How are nested objects handled?', a: 'They are converted to JSON text in one cell. Flatten them first if you need separate columns.' }],
    split: true, ext: 'csv',
    fields: [{ id: 'in', type: 'textarea', label: 'JSON input', rows: 12, mono: true, wide: true }, { id: 'd', type: 'select', label: 'Delimiter', options: DELIMS, value: ',' }, { id: 'hdr', type: 'checkbox', label: 'Include header row', value: true }],
    sample: { in: '[{"name":"Ali","age":30,"city":"Lahore"},{"name":"Sara","age":25,"note":"likes \\"tea\\", coffee"}]' },
    run: function (v) {
      if (!v.in.trim()) return null;
      var data; try { data = parseJson(v.in); } catch (e) { return { error: jsonError(v.in, e) }; }
      if (!Array.isArray(data)) data = [data];
      if (!data.length) return { error: 'The array is empty.' };
      var scalar = data.every(function (x) { return x === null || typeof x !== 'object'; });
      var keys = [], seen = {};
      if (!scalar) data.forEach(function (o) { if (o && typeof o === 'object' && !Array.isArray(o)) Object.keys(o).forEach(function (k) { if (!seen[k]) { seen[k] = 1; keys.push(k); } }); else throw new Error('Mixed content: every item must be an object.'); });
      var lines = [];
      if (scalar) { if (v.hdr) lines.push('value'); data.forEach(function (x) { lines.push(csvCell(x, v.d)); }); }
      else { if (v.hdr) lines.push(keys.map(function (k) { return csvCell(k, v.d); }).join(v.d)); data.forEach(function (o) { lines.push(keys.map(function (k) { return csvCell(o[k], v.d); }).join(v.d)); }); }
      return { parts: [{ stats: [['Rows', data.length], ['Columns', scalar ? 1 : keys.length]] }, { text: lines.join('\n') }] };
    }
  });
  tool({
    id: 'csv-to-json', cat: 'dev',
    name: 'CSV to JSON Converter',
    desc: 'Convert CSV or spreadsheet data into a JSON array of objects. Handles quoted fields, commas, tabs and semicolons.',
    kw: ['csv to json', 'excel to json', 'convert csv', 'spreadsheet to json'],
    about: 'Paste CSV copied from a spreadsheet or file and get clean JSON. The parser follows the standard rules: fields in double quotes may contain delimiters and line breaks, and a doubled quote stands for one quote character. The delimiter is detected automatically from the first row and can be overridden. Numbers and true/false can be converted to real JSON types, or kept as strings if you need to preserve leading zeros.',
    howto: ['Paste your CSV data with the header row first.', 'Check the detected delimiter and choose whether to convert numbers.', 'Copy the JSON or download it.'],
    faq: [{ q: 'Does the first row have to be a header?', a: 'Untick “first row is header” to get arrays of values instead of objects.' }, { q: 'Will phone numbers with leading zeros be broken?', a: 'Turn off “convert numbers and booleans” and every value stays a string.' }],
    split: true, ext: 'json',
    fields: [{ id: 'in', type: 'textarea', label: 'CSV input', rows: 12, mono: true, wide: true }, { id: 'd', type: 'select', label: 'Delimiter', options: [['auto', 'Auto-detect']].concat(DELIMS), value: 'auto' }, { id: 'hdr', type: 'checkbox', label: 'First row is header', value: true }, { id: 'types', type: 'checkbox', label: 'Convert numbers and booleans', value: true }],
    sample: { in: 'name,age,city\nAli,30,Lahore\nSara,25,"Karachi, PK"' },
    run: function (v) {
      if (!v.in.trim()) return null;
      var d = v.d === 'auto' ? guessDelim(v.in) : v.d, rows;
      try { rows = parseCsv(v.in, d); } catch (e) { return { error: e.message }; }
      if (!rows.length) return null;
      var conv = function (s) { if (!v.types) return s; if (/^-?(0|[1-9]\d*)(\.\d+)?$/.test(s) && s.length < 16) return Number(s); if (s === 'true') return true; if (s === 'false') return false; return s; };
      var out;
      if (v.hdr) { var head = rows[0].map(function (h0, i) { return h0 || 'column' + (i + 1); }); out = rows.slice(1).map(function (r) { var o = {}; head.forEach(function (k, i) { o[k] = i < r.length ? conv(r[i]) : ''; }); return o; }); }
      else out = rows.map(function (r) { return r.map(conv); });
      return { parts: [{ stats: [['Records', out.length], ['Delimiter', d === '\t' ? 'Tab' : d]] }, { text: JSON.stringify(out, null, 2) }] };
    }
  });

  tool({
    id: 'json-to-yaml', cat: 'dev',
    name: 'JSON to YAML Converter',
    desc: 'Convert JSON to readable YAML for Kubernetes, Docker Compose, GitHub Actions and other config files.',
    kw: ['json to yaml', 'convert json yaml', 'yaml generator', 'config converter'],
    about: 'YAML is a superset-friendly, human-readable format used for configuration. This converter parses your JSON, reports any syntax error with a line and column, and writes YAML with the indentation you choose. Long strings, nested lists and special characters are quoted automatically when needed, so the output is safe to paste into a config file.',
    howto: ['Paste valid JSON into the input.', 'Pick the indentation width.', 'Copy the YAML output.'],
    faq: [{ q: 'Is the conversion lossless?', a: 'Yes for standard JSON data types. Converting back with the YAML to JSON tool returns the same structure.' }, { q: 'What about comments?', a: 'JSON has no comments, so the YAML contains none. Add them by hand after converting.' }],
    split: true, ext: 'yaml',
    fields: [{ id: 'in', type: 'textarea', label: 'JSON input', rows: 12, mono: true, wide: true }, { id: 'ind', type: 'select', label: 'Indent', options: [['2', '2 spaces'], ['4', '4 spaces']], value: '2' }],
    sample: { in: '{"version":"3","services":{"web":{"image":"nginx","ports":["80:80"]}}}' },
    run: async function (v, h) {
      if (!v.in.trim()) return null;
      var data; try { data = parseJson(v.in); } catch (e) { return { error: jsonError(v.in, e) }; }
      var y = await h.yamlLib();
      return { text: y.dump(data, { indent: +v.ind, lineWidth: -1, noRefs: true }) };
    }
  });
  tool({
    id: 'yaml-to-json', cat: 'dev',
    name: 'YAML to JSON Converter',
    desc: 'Convert YAML to JSON instantly and catch indentation and syntax errors with a clear message.',
    kw: ['yaml to json', 'yaml parser', 'yaml validator', 'convert yaml'],
    about: 'Paste YAML from a config file and see it as JSON. The parser reports problems such as bad indentation, duplicate keys and tabs used for indentation, with the line and column where it stopped. Use it to validate a Kubernetes manifest or Compose file, or to feed YAML data into a tool that only accepts JSON. Only the first document in a multi-document file is converted.',
    howto: ['Paste YAML into the input.', 'Choose the JSON indentation.', 'Copy or download the JSON.'],
    faq: [{ q: 'Why do I get an indentation error?', a: 'YAML uses spaces, never tabs, and children must be indented consistently under their parent.' }, { q: 'Does it support anchors and aliases?', a: 'Yes. Anchors (&) and aliases (*) are expanded in the JSON output.' }],
    split: true, ext: 'json',
    fields: [{ id: 'in', type: 'textarea', label: 'YAML input', rows: 12, mono: true, wide: true }, { id: 'ind', type: 'select', label: 'Indent', options: [['2', '2 spaces'], ['4', '4 spaces'], ['0', 'Minified']], value: '2' }],
    sample: { in: 'name: Quickbench\ntools:\n  - id: 1\n    free: true\n  - id: 2\n    free: true' },
    run: async function (v, h) {
      if (!v.in.trim()) return null;
      var y = await h.yamlLib(), data;
      try { data = y.load(v.in); } catch (e) { return { error: 'Invalid YAML' + (e.mark ? ' at line ' + (e.mark.line + 1) + ', column ' + (e.mark.column + 1) : '') + ': ' + (e.reason || e.message) }; }
      return { text: JSON.stringify(data, null, +v.ind || 0) };
    }
  });

  /* ================= XML / HTML / CSS / JS ================= */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  tool({
    id: 'xml-formatter', cat: 'dev',
    name: 'XML Formatter and Validator',
    desc: 'Pretty-print or minify XML and find well-formedness errors such as unclosed tags and invalid attributes.',
    kw: ['xml formatter', 'xml beautifier', 'xml validator', 'pretty print xml', 'minify xml'],
    about: 'The tool parses your XML with the browser’s own strict XML parser, so anything that is not well-formed is reported with the parser’s message. Valid documents are re-indented with the number of spaces you choose, or collapsed to a single line. Attributes, comments, CDATA sections and namespaces are kept as written.',
    howto: ['Paste your XML.', 'Choose Format or Minify and the indent size.', 'Copy the output, or read the error message to fix invalid markup.'],
    faq: [{ q: 'What does well-formed mean?', a: 'Every tag is closed and properly nested, there is one root element, attribute values are quoted and special characters are escaped.' }, { q: 'Does it validate against a schema?', a: 'No. It checks well-formedness only, not an XSD or DTD.' }],
    split: true, ext: 'xml',
    fields: [{ id: 'in', type: 'textarea', label: 'XML input', rows: 12, mono: true, wide: true }, { id: 'mode', type: 'radio', label: 'Action', options: [['f', 'Format'], ['m', 'Minify']], value: 'f' }, { id: 'ind', type: 'select', label: 'Indent', options: [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab']], value: '2' }],
    sample: { in: '<?xml version="1.0"?><catalog><book id="1"><title>Dev Tools</title><price>9.99</price></book><!-- note --><book id="2"><title>More</title></book></catalog>' },
    run: function (v) {
      if (!v.in.trim()) return null;
      var doc = new DOMParser().parseFromString(v.in, 'application/xml'), pe = doc.getElementsByTagName('parsererror')[0];
      if (pe) return { error: 'Invalid XML: ' + pe.textContent.replace(/\s+/g, ' ').trim().slice(0, 300) };
      var unit = v.ind === 'tab' ? '\t' : ' '.repeat(+v.ind), min = v.mode === 'm';
      function attrs(el) { return Array.prototype.map.call(el.attributes, function (a) { return ' ' + a.name + '="' + a.value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;') + '"'; }).join(''); }
      function ser(n, d) {
        var pad = min ? '' : unit.repeat(d), nl = min ? '' : '\n';
        if (n.nodeType === 1) {
          var kids = Array.prototype.filter.call(n.childNodes, function (c) { return !(c.nodeType === 3 && !c.nodeValue.trim()); });
          var open = '<' + n.nodeName + attrs(n);
          if (!kids.length) return pad + open + '/>' + nl;
          if (kids.length === 1 && kids[0].nodeType === 3) return pad + open + '>' + esc(kids[0].nodeValue.trim()) + '</' + n.nodeName + '>' + nl;
          return pad + open + '>' + nl + kids.map(function (c) { return ser(c, d + 1); }).join('') + pad + '</' + n.nodeName + '>' + nl;
        }
        if (n.nodeType === 3) return pad + esc(n.nodeValue.trim()) + nl;
        if (n.nodeType === 4) return pad + '<![CDATA[' + n.nodeValue + ']]>' + nl;
        if (n.nodeType === 8) return pad + '<!--' + n.nodeValue + '-->' + nl;
        return '';
      }
      var decl = /^\s*<\?xml[^>]*\?>/.exec(v.in), out = (decl ? decl[0].trim() + (min ? '' : '\n') : '');
      Array.prototype.forEach.call(doc.childNodes, function (c) { if (c.nodeType === 1 || c.nodeType === 8) out += ser(c, 0); });
      return { parts: [{ note: 'Well-formed XML.', kind: 'ok' }, { text: out.replace(/\n$/, '') }] };
    }
  });

  var BLOCK = 'html|head|body|title|meta|link|script|style|div|p|ul|ol|li|section|article|header|footer|nav|main|aside|form|table|thead|tbody|tfoot|tr|td|th|h[1-6]|br|hr|blockquote|pre|fieldset|figure|figcaption|dl|dt|dd|option|select|textarea|iframe|canvas|video|audio|source';
  tool({
    id: 'html-minifier', cat: 'dev',
    name: 'HTML Minifier',
    desc: 'Shrink HTML by removing comments and unneeded whitespace while keeping pre, textarea, script and style content intact.',
    kw: ['html minifier', 'minify html', 'compress html', 'html compressor'],
    about: 'Smaller HTML downloads faster and scores better in page-speed tests. This minifier strips comments and collapses runs of whitespace. It removes the gap between block-level tags but leaves a single space between inline elements, so the rendered text does not run together. Content inside pre, textarea, script and style tags is left exactly as written, and conditional comments are preserved.',
    howto: ['Paste your HTML.', 'Choose whether to remove comments.', 'Copy the minified result and compare the size saved.'],
    faq: [{ q: 'Is it safe for all pages?', a: 'It is conservative, but always test the result. Whitespace-sensitive layouts that rely on spaces between inline elements keep a single space.' }, { q: 'Does it minify inline CSS and JavaScript?', a: 'No. Script and style blocks are kept as they are. Use the CSS minifier or JS minifier for those.' }],
    split: true, ext: 'html',
    fields: [{ id: 'in', type: 'textarea', label: 'HTML input', rows: 12, mono: true, wide: true }, { id: 'com', type: 'checkbox', label: 'Remove comments', value: true }],
    sample: { in: '<!-- header -->\n<div class="box">\n  <h1>  Hello   world </h1>\n  <p>Some <b>bold</b>   and <i>italic</i> text.</p>\n</div>\n' },
    run: function (v) {
      if (!v.in.trim()) return null;
      var p = protect(v.in, /<(pre|textarea|script|style)\b[\s\S]*?<\/\1\s*>/gi), s = p.s;
      if (v.com) s = s.replace(/<!--(?!\[if|<!\[endif)[\s\S]*?-->/g, '');
      s = s.replace(/\s+/g, ' ').replace(new RegExp('\\s*(</?(?:' + BLOCK + ')\\b[^>]*>)\\s*', 'gi'), '$1').trim();
      var out = p.restore(s), saved = v.in.length - out.length;
      return { parts: [{ stats: [['Original', v.in.length + ' chars'], ['Minified', out.length + ' chars'], ['Saved', (saved > 0 ? Math.round(saved / v.in.length * 100) : 0) + '%']] }, { text: out }] };
    }
  });
  tool({
    id: 'css-minifier', cat: 'dev',
    name: 'CSS Minifier',
    desc: 'Compress CSS by removing comments, whitespace and the last semicolon in each rule. Strings and calc() stay safe.',
    kw: ['css minifier', 'minify css', 'compress css', 'css compressor'],
    about: 'The minifier removes comments and collapses whitespace around braces, colons, semicolons and commas, and drops the final semicolon before a closing brace. It keeps quoted strings and url() contents untouched and never removes the spaces around + and - inside calc(), which would break the expression. The result is typically 20 to 40 percent smaller.',
    howto: ['Paste your CSS.', 'Read the size saved.', 'Copy the minified CSS into your stylesheet.'],
    faq: [{ q: 'Will it change how my CSS works?', a: 'No. It only removes characters that do not affect parsing. It does not merge rules or rename anything.' }, { q: 'Does it support media queries and variables?', a: 'Yes. @media, @supports, custom properties and nested rules are handled as plain text.' }],
    split: true, ext: 'css',
    fields: [{ id: 'in', type: 'textarea', label: 'CSS input', rows: 12, mono: true, wide: true }],
    sample: { in: '/* card */\n.card {\n  margin: 0 auto;\n  width: calc(100% - 2rem);\n  background: url("a b.png") no-repeat;\n}\n\n.card:hover { color: #ff0000; }\n' },
    run: function (v) {
      if (!v.in.trim()) return null;
      var p = protect(v.in.replace(/\/\*[\s\S]*?\*\//g, ''), /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)]*\)/g), s = p.s;
      s = s.replace(/\s+/g, ' ').replace(/\s*([{};,>~])\s*/g, '$1').replace(/ :(?= )/g, ':').replace(/:\s+/g, ':').replace(/;}/g, '}').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').trim();
      var out = p.restore(s), saved = v.in.length - out.length;
      return { parts: [{ stats: [['Original', v.in.length + ' chars'], ['Minified', out.length + ' chars'], ['Saved', Math.round(saved / v.in.length * 100) + '%']] }, { text: out }] };
    }
  });
  tool({
    id: 'js-minifier', cat: 'dev',
    name: 'JavaScript Minifier',
    desc: 'Safely remove comments and extra whitespace from JavaScript. Strings, template literals and regex are never altered.',
    kw: ['javascript minifier', 'minify js', 'compress javascript', 'js compressor'],
    about: 'This is a conservative whitespace minifier. It removes line and block comments, trims indentation and blank lines, and collapses repeated spaces, while leaving the contents of strings, template literals and regular expressions exactly as written. It deliberately keeps line breaks so that automatic semicolon insertion still behaves the same. It does not rename variables or rewrite code, so savings are smaller than a full tool like Terser, but the output is very unlikely to break your script.',
    howto: ['Paste your JavaScript.', 'Review the size saved.', 'Copy the result and test it before deploying.'],
    faq: [{ q: 'Why are my savings smaller than with other minifiers?', a: 'Tools like Terser also shorten variable names and restructure code. This one only removes comments and whitespace to stay completely safe.' }, { q: 'Does it support modern syntax?', a: 'Yes. Because it does not parse or rewrite code, ES modules, async functions, classes and JSX-free modern syntax pass through unchanged.' }],
    split: true, ext: 'js',
    fields: [{ id: 'in', type: 'textarea', label: 'JavaScript input', rows: 12, mono: true, wide: true }],
    sample: { in: '// add numbers\nfunction add(a, b) {\n  /* sum */\n  const msg = "a  //  b";\n  return a + b; // done\n}\nconsole.log(add(1, 2), /a  b/.test("a  b"));\n' },
    run: function (v) {
      var s = v.in, n = s.length, i = 0, out = '', prev = '';
      if (!s.trim()) return null;
      var REGEX_PREV = /[(,=:[!&|?{};+\-*%<>~^]/;
      var KW = /(?:^|[^\w$.])(return|typeof|case|do|else|in|of|void|delete|throw|new|yield|await)$/;
      function lastSig() { for (var k = out.length - 1; k >= 0; k--) if (!/\s/.test(out[k])) return k; return -1; }
      while (i < n) {
        var c = s[i], d = s[i + 1];
        if (c === '/' && d === '/') { while (i < n && s[i] !== '\n') i++; continue; }
        if (c === '/' && d === '*') { var e = s.indexOf('*/', i + 2); var seg = e < 0 ? s.slice(i) : s.slice(i, e + 2); i = e < 0 ? n : e + 2; out += seg.indexOf('\n') > -1 ? '\n' : ' '; continue; }
        if (c === '"' || c === "'") { var j = i + 1; while (j < n && s[j] !== c) { if (s[j] === '\\') j++; if (s[j] === '\n') break; j++; } out += s.slice(i, j + 1); i = j + 1; continue; }
        if (c === '`') {
          var depth = 0, j2 = i + 1;
          while (j2 < n) { if (s[j2] === '\\') { j2 += 2; continue; } if (s[j2] === '`' && depth === 0) break; if (s[j2] === '$' && s[j2 + 1] === '{') { depth++; j2 += 2; continue; } if (s[j2] === '}' && depth > 0) depth--; j2++; }
          out += s.slice(i, j2 + 1); i = j2 + 1; continue;
        }
        if (c === '/') {
          var ls = lastSig(), pc = ls < 0 ? '' : out[ls];
          if (ls < 0 || REGEX_PREV.test(pc) || KW.test(out.slice(Math.max(0, ls - 12), ls + 1))) {
            var j3 = i + 1, cls = false;
            while (j3 < n && s[j3] !== '\n') { if (s[j3] === '\\') { j3 += 2; continue; } if (s[j3] === '[') cls = true; else if (s[j3] === ']') cls = false; else if (s[j3] === '/' && !cls) break; j3++; }
            if (s[j3] === '/') { j3++; while (j3 < n && /[a-z]/i.test(s[j3])) j3++; out += s.slice(i, j3); i = j3; continue; }
          }
        }
        if (c === ' ' || c === '\t' || c === '\r') { if (out && !/[ \n]$/.test(out)) out += ' '; i++; continue; }
        if (c === '\n') { out = out.replace(/ +$/, ''); if (out && !/\n$/.test(out)) out += '\n'; i++; continue; }
        out += c; i++;
      }
      out = out.replace(/ *\n */g, '\n').replace(/\n+/g, '\n').trim();
      var saved = v.in.length - out.length;
      return { parts: [{ stats: [['Original', v.in.length + ' chars'], ['Minified', out.length + ' chars'], ['Saved', Math.round(saved / v.in.length * 100) + '%']] }, { text: out }] };
    }
  });

  tool({
    id: 'css-beautifier', cat: 'dev',
    name: 'CSS Beautifier',
    desc: 'Format minified or messy CSS into clean, indented, readable code with one declaration per line.',
    kw: ['css beautifier', 'css formatter', 'unminify css', 'format css', 'pretty css'],
    about: 'Paste minified or inconsistently written CSS and get tidy rules with one property per line, consistent spacing after colons and the indentation you prefer. Nested at-rules such as media queries and keyframes are indented one level deeper. Comments, strings and url() values are preserved.',
    howto: ['Paste the CSS.', 'Pick the indentation.', 'Copy the formatted code.'],
    faq: [{ q: 'Does it reorder properties?', a: 'No. Declarations stay in the order you wrote them.' }, { q: 'Can it undo minification fully?', a: 'It restores structure and readability, but comments removed during minification cannot be recovered.' }],
    split: true, ext: 'css',
    fields: [{ id: 'in', type: 'textarea', label: 'CSS input', rows: 12, mono: true, wide: true }, { id: 'ind', type: 'select', label: 'Indent', options: [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab']], value: '2' }],
    sample: { in: '@media(max-width:600px){.a,.b{color:red;margin:0 auto}}.c:hover{background:url(x.png)}' },
    run: function (v) {
      if (!v.in.trim()) return null;
      var unit = v.ind === 'tab' ? '\t' : ' '.repeat(+v.ind);
      var p = protect(v.in, /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)]*\)/g), s = p.s;
      var out = '', depth = 0, buf = '';
      var pad = function () { return unit.repeat(depth); };
      for (var i = 0; i < s.length; i++) {
        var c = s[i];
        if (c === '{') { out += pad() + buf.trim().replace(/\s*,\s*/g, ', ').replace(/\s+/g, ' ') + ' {\n'; buf = ''; depth++; }
        else if (c === '}') { if (buf.trim()) out += pad() + buf.trim().replace(/\s*:\s*/, ': ') + ';\n'; buf = ''; depth = Math.max(0, depth - 1); out += pad() + '}\n' + (depth === 0 ? '\n' : ''); }
        else if (c === ';') { if (buf.trim()) out += pad() + buf.trim().replace(/\s+/g, ' ').replace(/^([^:]+?)\s*:\s*/, '$1: ') + ';\n'; buf = ''; }
        else buf += c;
      }
      if (buf.trim()) out += pad() + buf.trim() + '\n';
      return { text: p.restore(out).replace(/\n{3,}/g, '\n\n').trim() };
    }
  });
  tool({
    id: 'html-beautifier', cat: 'dev',
    name: 'HTML Beautifier',
    desc: 'Format messy or minified HTML with clean indentation so nested tags are easy to read and edit.',
    kw: ['html beautifier', 'html formatter', 'format html', 'indent html', 'pretty print html'],
    about: 'The beautifier splits HTML into tags and text, then indents each nested level. Void elements such as img, br and meta are not treated as parents, and the contents of pre, textarea, script and style blocks are kept exactly as written so whitespace-sensitive code does not change. It is meant for readability, not for validating the markup.',
    howto: ['Paste your HTML.', 'Choose the indent size.', 'Copy the formatted markup.'],
    faq: [{ q: 'Does it fix broken HTML?', a: 'No. It only re-indents what you give it. Unclosed tags will lead to uneven indentation, which can help you spot them.' }, { q: 'Are inline elements split onto separate lines?', a: 'Inline tags such as b, i, a and span stay on the same line as their surrounding text.' }],
    split: true, ext: 'html',
    fields: [{ id: 'in', type: 'textarea', label: 'HTML input', rows: 12, mono: true, wide: true }, { id: 'ind', type: 'select', label: 'Indent', options: [['2', '2 spaces'], ['4', '4 spaces'], ['tab', 'Tab']], value: '2' }],
    sample: { in: '<div class="a"><ul><li>One</li><li>Two <b>bold</b></li></ul><img src="x.png"><p>Hello</p></div>' },
    run: function (v) {
      if (!v.in.trim()) return null;
      var unit = v.ind === 'tab' ? '\t' : ' '.repeat(+v.ind), VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i, INLINE = /^(a|b|i|u|em|strong|span|small|sub|sup|code|abbr|label|mark|s|q|cite|kbd|time|font)$/i;
      var p = protect(v.in, /<(pre|textarea|script|style)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi);
      var toks = p.s.match(/<[^>]+>|[^<]+/g) || [], out = [], depth = 0, line = '';
      function flush() { if (line.trim()) out.push(unit.repeat(depth) + line.trim()); line = ''; }
      for (var ti = 0; ti < toks.length; ti++) { var t = toks[ti];
        if (t[0] === '<' && t[1] !== '/' && t[1] !== '!' && t.indexOf('\u0000') < 0) {
          var mm = /^<([a-z0-9-]+)/i.exec(t), nx = toks[ti + 1], nn = toks[ti + 2];
          if (mm && !INLINE.test(mm[1]) && !VOID.test(mm[1]) && !/\/>$/.test(t) && nx && nx[0] !== '<' && /\S/.test(nx) && nn && new RegExp('^</' + mm[1] + '\\s*>$', 'i').test(nn)) { flush(); out.push(unit.repeat(depth) + t + nx.replace(/\s+/g, ' ').trim() + nn); ti += 2; continue; }
        }
        if (t[0] !== '<') { var tx = t.replace(/\s+/g, ' '); if (/^\s*$/.test(tx) && !line) continue; line += tx; continue; }
        if (t.indexOf('\u0000') > -1) { flush(); out.push(unit.repeat(depth) + p.restore(t).trim()); continue; }
        var m = /^<\/?([a-z0-9-]+)/i.exec(t), name = m ? m[1] : '', closing = t[1] === '/', selfc = /\/>$/.test(t) || VOID.test(name) || /^<!/.test(t);
        if (INLINE.test(name)) { line += t; continue; }
        if (closing) { flush(); depth = Math.max(0, depth - 1); out.push(unit.repeat(depth) + t); continue; }
        flush(); out.push(unit.repeat(depth) + t); if (!selfc) depth++;
      }
      flush();
      return { text: p.restore(out.join('\n')) };
    }
  });

  /* ================= Encoding ================= */
  tool({
    id: 'base64-encode-decode', cat: 'dev', featured: true,
    name: 'Base64 Encode and Decode',
    desc: 'Encode text to Base64 or decode Base64 back to text with full Unicode support. Supports URL-safe Base64.',
    kw: ['base64 encode', 'base64 decode', 'base64 converter', 'decode base64 string', 'url safe base64'],
    about: 'Base64 represents binary data using 64 printable characters so it can travel through systems that only handle text, such as JSON, URLs, email and data URIs. This tool encodes your text as UTF-8 first, so accented letters, emoji and non-Latin scripts survive a round trip. The URL-safe option swaps + and / for - and _ and removes padding, as used in JWTs. Base64 is an encoding, not encryption: anyone can decode it.',
    howto: ['Choose Encode or Decode.', 'Paste the text or Base64 string.', 'Copy the result. Tick URL-safe if the value is used in a URL or token.'],
    faq: [{ q: 'Is Base64 secure?', a: 'No. It only changes the representation and offers no secrecy. Never use it to protect passwords or secrets.' }, { q: 'Why does decoding fail?', a: 'The input may contain characters outside the Base64 alphabet, have the wrong length, or decode to bytes that are not valid UTF-8 text such as an image.' }],
    split: true,
    fields: [{ id: 'mode', type: 'radio', label: 'Mode', options: [['e', 'Encode'], ['d', 'Decode']], value: 'e' }, { id: 'in', type: 'textarea', label: 'Input', rows: 9, wide: true, mono: true }, { id: 'safe', type: 'checkbox', label: 'URL-safe Base64 (- and _, no padding)' }],
    sample: { in: 'Hello, Quickbench! 你好 😀' },
    run: function (v) {
      if (!v.in) return null;
      try {
        if (v.mode === 'e') { var b = utf8ToB64(v.in); if (v.safe) b = b.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); return { text: b }; }
        var s = v.in.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
        if (/[^A-Za-z0-9+/=]/.test(s)) return { error: 'This is not valid Base64. It contains characters outside A-Z, a-z, 0-9, +, / and =.' };
        while (s.length % 4) s += '=';
        return { text: b64ToUtf8(s) };
      } catch (e) { return { error: 'Could not decode: the data is not valid Base64 text (it may be binary data such as an image).' }; }
    }
  });
  tool({
    id: 'url-encode-decode', cat: 'dev',
    name: 'URL Encoder and Decoder',
    desc: 'Percent-encode text for safe use in URLs and query strings, or decode %20-style sequences back to readable text.',
    kw: ['url encode', 'url decode', 'percent encoding', 'encodeuricomponent', 'query string encoder'],
    about: 'URLs can only contain a limited set of characters. Everything else, such as spaces, accents, emoji and symbols like & and =, must be percent-encoded as %XX byte sequences. Component mode encodes every reserved character and is the right choice for a single query parameter value. Full URL mode leaves the structure (: / ? # &) intact so a whole address can be encoded safely.',
    howto: ['Choose Encode or Decode.', 'For encoding pick Component (a value) or Full URL (a whole address).', 'Paste the text and copy the result.'],
    faq: [{ q: 'What is the difference between component and full URL?', a: 'Component mode encodes characters like / ? & = so they become part of a value. Full URL mode keeps them because they separate parts of the address.' }, { q: 'Why is a space sometimes + and sometimes %20?', a: '+ for a space is used only in form-encoded query strings. %20 works everywhere. Enable the plus option when decoding form data.' }],
    split: true,
    fields: [{ id: 'mode', type: 'radio', label: 'Mode', options: [['e', 'Encode'], ['d', 'Decode']], value: 'e' }, { id: 'scope', type: 'select', label: 'Encode as', options: [['c', 'Component (query value)'], ['u', 'Full URL']], value: 'c', show: function (v) { return v.mode === 'e'; } }, { id: 'plus', type: 'checkbox', label: 'Treat + as a space when decoding', show: function (v) { return v.mode === 'd'; } }, { id: 'in', type: 'textarea', label: 'Input', rows: 8, wide: true, mono: true }],
    sample: { in: 'https://example.com/search?q=café & tea&lang=ur' },
    run: function (v) {
      if (!v.in) return null;
      try {
        if (v.mode === 'e') return { text: v.scope === 'c' ? encodeURIComponent(v.in) : encodeURI(v.in) };
        return { text: decodeURIComponent(v.plus ? v.in.replace(/\+/g, ' ') : v.in) };
      } catch (e) { return { error: 'The text contains an invalid percent sequence, for example a stray % that is not followed by two hex digits.' }; }
    }
  });
  var ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  tool({
    id: 'html-entity-encoder-decoder', cat: 'dev',
    name: 'HTML Entity Encoder and Decoder',
    desc: 'Convert special characters to HTML entities like &amp; and &lt; or decode entities back to plain text.',
    kw: ['html entities', 'html encode', 'html decode', 'escape html', 'unescape html'],
    about: 'Characters such as <, >, & and quotes have special meaning in HTML. Escaping them as entities lets you show code samples and user text safely in a page. The encoder can also convert every non-ASCII character to a numeric entity, which helps when a file’s character encoding is uncertain. The decoder understands named entities (&copy;), decimal (&#169;) and hex (&#xA9;) forms.',
    howto: ['Choose Encode or Decode.', 'Paste your text or HTML.', 'Copy the result. Tick the non-ASCII option to encode accented letters and emoji too.'],
    faq: [{ q: 'Which characters are always escaped?', a: 'Ampersand, less-than, greater-than, double quote and single quote.' }, { q: 'Does encoding prevent XSS?', a: 'Escaping text for output in HTML body or attribute values is a key defence, but context matters. Use a vetted template library for real applications.' }],
    split: true,
    fields: [{ id: 'mode', type: 'radio', label: 'Mode', options: [['e', 'Encode'], ['d', 'Decode']], value: 'e' }, { id: 'all', type: 'checkbox', label: 'Also encode non-ASCII characters', show: function (v) { return v.mode === 'e'; } }, { id: 'in', type: 'textarea', label: 'Input', rows: 8, wide: true, mono: true }],
    sample: { in: '<a href="x">Tom & Jerry’s café © 2026</a>' },
    run: function (v) {
      if (!v.in) return null;
      if (v.mode === 'e') {
        var o = v.in.replace(/[&<>"']/g, function (c) { return ENT[c]; });
        if (v.all) o = Array.from(o).map(function (ch) { var cp = ch.codePointAt(0); return cp > 126 ? '&#' + cp + ';' : ch; }).join('');
        return { text: o };
      }
      var ta = document.createElement('textarea'); ta.innerHTML = v.in; return { text: ta.value };
    }
  });

  /* ================= Hash ================= */
  function md5(bytes) {
    function rl(x, c) { return (x << c) | (x >>> (32 - c)); }
    var K = [], S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
    for (var i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
    var len = bytes.length, total = (((len + 8) >>> 6) + 1) << 6, buf = new Uint8Array(total);
    buf.set(bytes); buf[len] = 0x80;
    var dv = new DataView(buf.buffer); dv.setUint32(total - 8, (len * 8) >>> 0, true); dv.setUint32(total - 4, Math.floor(len / 536870912), true);
    var a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
    for (var off = 0; off < total; off += 64) {
      var M = []; for (var j = 0; j < 16; j++) M[j] = dv.getUint32(off + j * 4, true);
      var A = a0, B = b0, C = c0, D = d0;
      for (var k = 0; k < 64; k++) {
        var F, g;
        if (k < 16) { F = (B & C) | (~B & D); g = k; } else if (k < 32) { F = (D & B) | (~D & C); g = (5 * k + 1) % 16; } else if (k < 48) { F = B ^ C ^ D; g = (3 * k + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * k) % 16; }
        F = (F + A + K[k] + M[g]) | 0; A = D; D = C; C = B; B = (B + rl(F, S[k])) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    var o = new Uint8Array(16), ov = new DataView(o.buffer); ov.setUint32(0, a0, true); ov.setUint32(4, b0, true); ov.setUint32(8, c0, true); ov.setUint32(12, d0, true);
    return o;
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join(''); }
  tool({
    id: 'hash-generator', cat: 'dev',
    name: 'Hash Generator (MD5, SHA-1, SHA-256, SHA-512)',
    desc: 'Generate MD5, SHA-1, SHA-256, SHA-384 and SHA-512 hashes of text or a file, with optional HMAC, entirely in your browser.',
    kw: ['md5 generator', 'sha256 hash', 'sha1 online', 'file checksum', 'hmac generator', 'hash calculator'],
    about: 'A hash turns any input into a short fixed-length fingerprint. Identical input always gives the same hash and a tiny change gives a completely different one, which makes hashes useful for verifying downloads and detecting changes. MD5 and SHA-1 are broken for security purposes and are included only for checksums and legacy systems; use SHA-256 or stronger. Text is hashed as UTF-8. Files are read locally and never uploaded. HMAC mode signs the text with a secret key using the chosen SHA algorithm.',
    howto: ['Type text, or choose a file to checksum.', 'Optionally enter a secret key to compute an HMAC.', 'Copy any of the hashes shown below.'],
    faq: [{ q: 'Can a hash be reversed?', a: 'No. Hashing is one-way. Weak or common inputs can be guessed by trying many candidates, which is why passwords need slow, salted hashes rather than plain SHA or MD5.' }, { q: 'Why is MD5 not secure?', a: 'Researchers can create two different inputs with the same MD5 value, so it must not be used for signatures or integrity against attackers. It is still fine for spotting accidental corruption.' }],
    init: function (root, h) {
      var ta = h.field({ id: 'text', type: 'textarea', label: 'Text to hash', rows: 5, mono: true }, h.debounce(go, 150));
      var key = h.field({ id: 'key', type: 'text', label: 'HMAC secret key (optional, SHA only)', mono: true }, h.debounce(go, 150));
      var upper = h.field({ id: 'up', type: 'checkbox', label: 'Uppercase hex' }, go);
      var fileBytes = null, fileName = '';
      var drop = h.drop({ multiple: false, label: 'Or choose a file to checksum', sub: 'The file stays on your device.', onFiles: async function (fs) { try { fileBytes = new Uint8Array(await h.readFile(fs[0], 'buffer')); fileName = fs[0].name; fl.textContent = 'File: ' + fileName + ' (' + h.bytes(fs[0].size) + ')'; go(); } catch (e) { h.toast('Could not read that file', 'err'); } } });
      var fl = h.el('div', { class: 'hint' }), clearF = h.btn('Use text instead', function () { fileBytes = null; fl.textContent = ''; go(); }, 'ghost sm');
      var out = h.el('div', { class: 'result' }), seq = 0;
      async function go() {
        var my = ++seq, src = fileBytes || new TextEncoder().encode(ta.get()), k = key.get();
        if (!src.length && !fileBytes && !ta.get()) { h.renderResult(null, out); return; }
        var rows = [], fmt = function (s) { return upper.get() ? s.toUpperCase() : s; };
        try {
          if (!k) rows.push(['MD5', fmt(hex(md5(src)))]);
          for (var a of [['SHA-1', 'SHA-1'], ['SHA-256', 'SHA-256'], ['SHA-384', 'SHA-384'], ['SHA-512', 'SHA-512']]) {
            if (!crypto.subtle) throw new Error('Your browser only allows SHA hashing on secure (https) pages.');
            var digest;
            if (k) { var ck = await crypto.subtle.importKey('raw', new TextEncoder().encode(k), { name: 'HMAC', hash: a[1] }, false, ['sign']); digest = await crypto.subtle.sign('HMAC', ck, src); }
            else digest = await crypto.subtle.digest(a[1], src);
            rows.push([(k ? 'HMAC-' : '') + a[0], fmt(hex(digest))]);
          }
        } catch (e) { if (my === seq) h.renderResult({ error: e.message }, out); return; }
        if (my !== seq) return;
        h.clear(out); out.classList.remove('empty');
        rows.forEach(function (r) {
          var t = h.el('input', { type: 'text', class: 'mono', readOnly: true, 'aria-label': r[0] }); t.value = r[1];
          out.appendChild(h.el('div', { class: 'field', style: { marginBottom: '10px' } }, h.el('div', { class: 'lbl', text: r[0] }), h.el('div', { class: 'ctl' }, t, h.btn('Copy', function () { h.copy(r[1]); }, 'sm'))));
        });
      }
      root.appendChild(ta.wrap); root.appendChild(h.el('div', { class: 'form', style: { marginTop: '12px' } }, key.wrap, upper.wrap));
      root.appendChild(h.el('div', { style: { marginTop: '14px' } }, drop, fl, clearF)); root.appendChild(h.el('div', { style: { marginTop: '16px' } }, out));
    }
  });

  /* ================= UUID ================= */
  tool({
    id: 'uuid-generator', cat: 'dev',
    name: 'UUID Generator',
    desc: 'Generate random UUID v4 or time-ordered UUID v7 identifiers in bulk, with uppercase, braces and no-dash options.',
    kw: ['uuid generator', 'guid generator', 'uuid v4', 'uuid v7', 'random id generator'],
    about: 'A UUID is a 128-bit identifier that is practically unique without a central authority. Version 4 is completely random, drawn from your browser’s cryptographically secure generator. Version 7 puts a millisecond timestamp in the first 48 bits so that new IDs sort in creation order, which keeps database indexes efficient. Generate up to 500 at once and copy them as a list.',
    howto: ['Choose version 4 or version 7.', 'Set how many UUIDs you need and the format.', 'Copy the list or press Generate for a fresh set.'],
    faq: [{ q: 'Can two UUIDs collide?', a: 'The chance is vanishingly small. For v4 you would need to generate billions per second for decades to have a meaningful probability of a duplicate.' }, { q: 'Is a GUID the same as a UUID?', a: 'Yes. GUID is Microsoft’s name for the same 128-bit format.' }],
    button: 'Generate',
    fields: [{ id: 'ver', type: 'radio', label: 'Version', options: [['4', 'v4 (random)'], ['7', 'v7 (time-ordered)']], value: '4' }, { id: 'n', type: 'number', label: 'How many', value: 5, min: 1, max: 500, step: 1 }, { id: 'up', type: 'checkbox', label: 'Uppercase' }, { id: 'nd', type: 'checkbox', label: 'Remove dashes' }, { id: 'br', type: 'checkbox', label: 'Wrap in braces { }' }],
    run: function (v) {
      var n = Math.round(v.n);
      if (!(n >= 1 && n <= 500)) return { error: 'Choose a number from 1 to 500.' };
      var out = [];
      for (var i = 0; i < n; i++) {
        var b = crypto.getRandomValues(new Uint8Array(16));
        if (v.ver === '7') { var t = Date.now() + i; b[0] = Math.floor(t / 1099511627776) & 255; b[1] = Math.floor(t / 4294967296) & 255; b[2] = (t >>> 24) & 255; b[3] = (t >>> 16) & 255; b[4] = (t >>> 8) & 255; b[5] = t & 255; b[6] = (b[6] & 15) | 0x70; }
        else b[6] = (b[6] & 15) | 0x40;
        b[8] = (b[8] & 63) | 0x80;
        var s = hex(b), u = s.slice(0, 8) + '-' + s.slice(8, 12) + '-' + s.slice(12, 16) + '-' + s.slice(16, 20) + '-' + s.slice(20);
        if (v.nd) u = u.replace(/-/g, ''); if (v.up) u = u.toUpperCase(); if (v.br) u = '{' + u + '}';
        out.push(u);
      }
      return { text: out.join('\n') };
    }
  });

  /* ================= Regex tester ================= */
  tool({
    id: 'regex-tester', cat: 'dev', featured: true,
    name: 'Regex Tester',
    desc: 'Test JavaScript regular expressions live with highlighted matches, capture groups, flags and a replace preview.',
    kw: ['regex tester', 'regular expression tester', 'regex online', 'regex match', 'regex replace'],
    about: 'Type a pattern and a test string and every match is highlighted immediately, with a table of the capture groups, named groups and positions. Toggle the flags g, i, m, s, u and y, and try a replacement string using $1, $<name> and $& to preview a search and replace. Matching runs in a background worker with a time limit, so a pattern that backtracks catastrophically cannot freeze the page. This tester uses the JavaScript regex engine.',
    howto: ['Enter the pattern without slashes, for example (\\d+)-(\\d+).', 'Select the flags you need and paste the test text.', 'Check the highlights and the match table, then try a replacement.'],
    faq: [{ q: 'Which regex flavour is this?', a: 'JavaScript (ECMAScript). Lookbehind and named groups work in current browsers. PCRE-only features such as possessive quantifiers are not supported.' }, { q: 'Why does it say the pattern timed out?', a: 'The pattern took longer than two seconds, which usually means catastrophic backtracking from nested quantifiers like (a+)+. Simplify the pattern.' }],
    init: function (root, h) {
      var pat = h.field({ id: 'pat', type: 'text', label: 'Pattern', mono: true, value: '(\\w+)@(\\w+)\\.com' }, h.debounce(go, 150));
      var flags = h.field({ id: 'flags', type: 'text', label: 'Flags', mono: true, value: 'g', hint: 'Allowed: g i m s u y' }, h.debounce(go, 150));
      var txt = h.field({ id: 'txt', type: 'textarea', label: 'Test string', rows: 7, mono: true, value: 'Contact: sara@example.com, ali@test.com' }, h.debounce(go, 150));
      var rep = h.field({ id: 'rep', type: 'text', label: 'Replacement (optional)', mono: true, placeholder: '$2: $1' }, h.debounce(go, 150));
      var out = h.el('div', { class: 'result' }), seq = 0, worker = null, curTimer = null;
      var WSRC = 'onmessage=function(e){var d=e.data;try{var re=new RegExp(d.p,d.f),m,res=[],g=re.global||re.sticky;if(g){var it=d.t.matchAll(new RegExp(d.p,d.f.indexOf("g")<0?d.f+"g":d.f));for(m of it){res.push({i:m.index,s:m[0],g:Array.prototype.slice.call(m,1),n:m.groups||null});if(res.length>=2000)break}}else{m=re.exec(d.t);if(m)res.push({i:m.index,s:m[0],g:Array.prototype.slice.call(m,1),n:m.groups||null})}var rp=d.r!==""?d.t.replace(new RegExp(d.p,d.f),d.r):null;postMessage({ok:1,m:res,r:rp})}catch(x){postMessage({ok:0,e:x.message})}}';
      var blobUrl = URL.createObjectURL(new Blob([WSRC], { type: 'text/javascript' }));
      function go() {
        var my = ++seq, p = pat.get(), f = flags.get().replace(/\s/g, ''), t = txt.get();
        if (!p) { h.renderResult(null, out); return; }
        if (/[^gimsuyd]/.test(f) || /(.).*\1/.test(f)) { h.renderResult({ error: 'Flags can only contain g, i, m, s, u, y (d) and each only once.' }, out); return; }
        try { new RegExp(p, f); } catch (e) { h.renderResult({ error: e.message }, out); return; }
        if (worker) worker.terminate();
        clearTimeout(curTimer);
        var w = worker = new Worker(blobUrl);
        var timer = curTimer = setTimeout(function () { w.terminate(); if (my === seq) h.renderResult({ error: 'The pattern took longer than 2 seconds. It probably has catastrophic backtracking, for example nested quantifiers like (a+)+. Simplify it.' }, out); }, 2000);
        w.onmessage = function (e) {
          clearTimeout(timer); if (my !== seq) return; var d = e.data;
          if (!d.ok) { h.renderResult({ error: d.e }, out); return; }
          var html = '', last = 0, ms = d.m.filter(function (x) { return x.s !== '' || true; });
          ms.forEach(function (m) { if (m.i < last) return; html += h.esc(t.slice(last, m.i)) + '<mark>' + (m.s === '' ? '<span style="opacity:.5">∅</span>' : h.esc(m.s)) + '</mark>'; last = m.i + m.s.length; });
          html += h.esc(t.slice(last));
          var rows = ms.slice(0, 200).map(function (m, i) { return [i + 1, m.i, m.s === '' ? '(empty)' : m.s, m.g.map(function (g, k) { return '$' + (k + 1) + '=' + (g === undefined ? 'undefined' : g); }).join('  ') + (m.n ? '  ' + Object.keys(m.n).map(function (k) { return k + '=' + m.n[k]; }).join('  ') : '')]; });
          var parts = [{ stats: [['Matches', ms.length >= 2000 ? '2000+' : ms.length]] }, { html: '<pre style="white-space:pre-wrap;margin:0"><style>.html-out mark{background:color-mix(in srgb,var(--accent) 35%,transparent);color:inherit;border-radius:3px;padding:0 1px}</style>' + html + '</pre>' }];
          if (rows.length) parts.push({ title: 'Matches', table: { head: ['#', 'Index', 'Match', 'Groups'], rows: rows } });
          if (d.r !== null) parts.push({ title: 'Replace result', text: d.r });
          h.renderResult({ parts: parts }, out, { download: false });
        };
        w.postMessage({ p: p, f: f, t: t, r: rep.get() });
      }
      root.appendChild(h.el('div', { class: 'form' }, pat.wrap, flags.wrap)); root.appendChild(h.el('div', { style: { marginTop: '12px' } }, txt.wrap, rep.wrap));
      root.appendChild(h.el('div', { style: { marginTop: '16px' } }, out)); go();
    }
  });

  /* ================= JWT ================= */
  tool({
    id: 'jwt-decoder', cat: 'dev',
    name: 'JWT Decoder',
    desc: 'Decode a JSON Web Token to read its header, payload and expiry time. Decoding only, signatures are not verified.',
    kw: ['jwt decoder', 'decode jwt', 'jwt parser', 'json web token', 'jwt expiry'],
    about: 'A JWT has three Base64URL parts separated by dots: header, payload and signature. This tool decodes the first two and shows them as formatted JSON, converts registered time claims (exp, iat, nbf) to readable dates and tells you whether the token has expired. It does not verify the signature, because that requires the secret or public key, so never treat the decoded content as trusted. The token is decoded locally and is not sent anywhere.',
    howto: ['Paste the full token (three parts separated by dots).', 'Read the decoded header and payload.', 'Check the expiry status shown above them.'],
    faq: [{ q: 'Is it safe to paste a real token?', a: 'Decoding happens in your browser and nothing is uploaded. Still, treat live tokens as passwords and prefer test tokens when possible.' }, { q: 'Does decoding prove the token is valid?', a: 'No. Anyone can create a token with any payload. Only signature verification on your server proves authenticity.' }],
    split: true,
    fields: [{ id: 'in', type: 'textarea', label: 'JWT', rows: 8, mono: true, wide: true }],
    sample: { in: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyLCJleHAiOjE1MTYyNDI2MjJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c' },
    run: function (v) {
      var t = v.in.trim().replace(/^Bearer\s+/i, '').replace(/\s+/g, '');
      if (!t) return null;
      var p = t.split('.');
      if (p.length !== 3) return { error: 'A JWT has exactly three parts separated by dots. This has ' + p.length + '.' };
      function dec(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return JSON.parse(b64ToUtf8(s)); }
      var head, pay;
      try { head = dec(p[0]); } catch (e) { return { error: 'The header is not valid Base64URL JSON.' }; }
      try { pay = dec(p[1]); } catch (e) { return { error: 'The payload is not valid Base64URL JSON.' }; }
      var parts = [], now = Date.now() / 1000, rows = [];
      ['iat', 'nbf', 'exp'].forEach(function (k) { if (typeof pay[k] === 'number') rows.push([k, pay[k], new Date(pay[k] * 1000).toUTCString()]); });
      if (typeof pay.exp === 'number') parts.push({ note: pay.exp < now ? 'This token expired on ' + new Date(pay.exp * 1000).toUTCString() + '.' : 'This token is not expired. It expires on ' + new Date(pay.exp * 1000).toUTCString() + '.', kind: pay.exp < now ? 'err' : 'ok' });
      parts.push({ title: 'Header', text: JSON.stringify(head, null, 2), download: false }, { title: 'Payload', text: JSON.stringify(pay, null, 2) });
      if (rows.length) parts.push({ title: 'Time claims', table: { head: ['Claim', 'Value', 'Date (UTC)'], rows: rows } });
      parts.push({ note: 'Signature not verified. Algorithm: ' + (head.alg || 'unknown') + '.', kind: 'info' });
      return { parts: parts };
    }
  });

  /* ================= Timestamp ================= */
  tool({
    id: 'unix-timestamp-converter', cat: 'dev',
    name: 'Unix Timestamp Converter',
    desc: 'Convert Unix epoch timestamps to readable dates and back, in seconds or milliseconds, UTC or local time.',
    kw: ['unix timestamp', 'epoch converter', 'timestamp to date', 'date to timestamp', 'epoch time'],
    about: 'A Unix timestamp counts the seconds since 1 January 1970 UTC. Paste a number to see the date in UTC, in your local time zone and in ISO 8601 format; the tool guesses whether the value is in seconds or milliseconds from its size. The second section works in reverse: choose a date and time and get the timestamp. The current time is one click away.',
    howto: ['Paste a timestamp, or press Now.', 'Read the UTC, local and ISO dates.', 'To go the other way, pick a date and time in the second box.'],
    faq: [{ q: 'How do I know if it is seconds or milliseconds?', a: 'Ten-digit values (around 1.7 billion) are seconds, thirteen-digit values are milliseconds. The tool auto-detects, and you can override it.' }, { q: 'What is the year 2038 problem?', a: 'Systems that store the timestamp in a signed 32-bit integer overflow on 19 January 2038. Modern 64-bit systems are not affected.' }],
    init: function (root, h) {
      var ts = h.field({ id: 'ts', type: 'text', label: 'Unix timestamp', mono: true, value: String(Math.floor(Date.now() / 1000)) }, upd);
      var unit = h.field({ id: 'unit', type: 'select', label: 'Unit', options: [['auto', 'Auto-detect'], ['s', 'Seconds'], ['ms', 'Milliseconds']], value: 'auto' }, upd);
      var dt = h.field({ id: 'dt', type: 'datetime-local', label: 'Date and time (your local time)', step: 1 }, upd2);
      var utcIn = h.field({ id: 'u', type: 'checkbox', label: 'Interpret the date above as UTC' }, upd2);
      var out1 = h.el('div', { class: 'result' }), out2 = h.el('div', { class: 'result' });
      function upd() {
        var raw = ts.get().trim(); if (!raw) { h.renderResult(null, out1); return; }
        if (!/^-?\d+(\.\d+)?$/.test(raw)) { h.renderResult({ error: 'Enter digits only, for example 1700000000.' }, out1); return; }
        var n = parseFloat(raw), u = unit.get(); if (u === 'auto') u = Math.abs(n) >= 1e11 ? 'ms' : 's';
        var d = new Date(u === 'ms' ? n : n * 1000);
        if (isNaN(d)) { h.renderResult({ error: 'That value is outside the supported date range.' }, out1); return; }
        h.renderResult({ stats: [['Detected unit', u === 'ms' ? 'Milliseconds' : 'Seconds'], ['UTC', d.toUTCString()], ['Local', d.toString().replace(/ GMT.*$/, '')], ['ISO 8601', d.toISOString()], ['Relative', rel(d)]] }, out1);
      }
      function rel(d) { var s = Math.round((d - Date.now()) / 1000), a = Math.abs(s), u = a < 60 ? [a, 'second'] : a < 3600 ? [Math.floor(a / 60), 'minute'] : a < 86400 ? [Math.floor(a / 3600), 'hour'] : a < 2592000 ? [Math.floor(a / 86400), 'day'] : a < 31536000 ? [Math.floor(a / 2592000), 'month'] : [Math.floor(a / 31536000), 'year']; return u[0] + ' ' + u[1] + (u[0] === 1 ? '' : 's') + (s < 0 ? ' ago' : ' from now'); }
      function upd2() {
        var s = dt.get(); if (!s) { h.renderResult(null, out2); return; }
        var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(s); if (!m) { h.renderResult({ error: 'Pick a valid date and time.' }, out2); return; }
        var d = utcIn.get() ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))) : new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
        h.renderResult({ stats: [['Seconds', Math.floor(d / 1000)], ['Milliseconds', d.getTime()], ['ISO 8601', d.toISOString()]] }, out2);
      }
      root.appendChild(h.el('h3', { text: 'Timestamp to date' })); root.appendChild(h.el('div', { class: 'form' }, ts.wrap, unit.wrap));
      root.appendChild(h.el('div', { class: 'actions' }, h.btn('Now', function () { ts.set(String(Math.floor(Date.now() / 1000))); unit.set('s'); upd(); }, 'sm')));
      root.appendChild(h.el('div', { style: { marginTop: '12px' } }, out1));
      root.appendChild(h.el('h3', { text: 'Date to timestamp', style: { marginTop: '24px' } })); root.appendChild(h.el('div', { class: 'form' }, dt.wrap, utcIn.wrap));
      root.appendChild(h.el('div', { style: { marginTop: '12px' } }, out2)); upd();
    }
  });

  /* ================= Markdown ================= */
  var MD_SAMPLE = '# Release notes\n\nA **bold** claim, some *emphasis* and `inline code`.\n\n- Item one\n- Item two\n\n| Tool | Free |\n|------|------|\n| JSON | yes |\n\n> Quote\n\n[Link](https://example.com)';
  tool({
    id: 'markdown-to-html', cat: 'dev',
    name: 'Markdown to HTML Converter',
    desc: 'Convert Markdown to clean HTML code with GitHub-flavoured tables, task lists and fenced code blocks.',
    kw: ['markdown to html', 'convert markdown', 'md to html', 'markdown converter'],
    about: 'Paste Markdown and get the HTML source, ready to drop into a CMS, email template or static page. It supports headings, emphasis, lists, links, images, block quotes, fenced code, tables and task lists following the GitHub-flavoured spec. Scripts, iframes and event handlers are removed from the output so pasted content cannot run code.',
    howto: ['Paste your Markdown.', 'Choose whether single line breaks become <br>.', 'Copy the generated HTML.'],
    faq: [{ q: 'Is the HTML sanitised?', a: 'Yes. script, style, iframe and form tags, inline event handlers and javascript: links are removed from the output.' }, { q: 'Which Markdown flavour is used?', a: 'CommonMark with GitHub-flavoured extensions such as tables and strikethrough.' }],
    split: true, ext: 'html',
    fields: [{ id: 'in', type: 'textarea', label: 'Markdown', rows: 14, mono: true, wide: true }, { id: 'br', type: 'checkbox', label: 'Convert single line breaks to <br>' }],
    sample: { in: MD_SAMPLE },
    run: async function (v, h) {
      if (!v.in.trim()) return null;
      var m = await h.markedLib();
      return { text: sanitizeHtml(m.parse(v.in, { gfm: true, breaks: !!v.br })) };
    }
  });
  tool({
    id: 'markdown-previewer', cat: 'dev',
    name: 'Markdown Previewer',
    desc: 'Write Markdown and see the rendered result next to it in real time. Copy the HTML or the Markdown when done.',
    kw: ['markdown preview', 'markdown editor', 'live markdown', 'readme preview'],
    about: 'A two-pane editor for READMEs, notes and documentation. Type Markdown on one side and watch the formatted result update on the other, including tables, task lists, code blocks and block quotes. Your draft is kept in this browser while you work so a refresh does not lose it, and nothing is sent to a server. The preview is sanitised, so scripts and event handlers are stripped.',
    howto: ['Type or paste Markdown on the left.', 'Check the live preview on the right.', 'Use the buttons to copy the Markdown or the generated HTML.'],
    faq: [{ q: 'Is my text saved?', a: 'The draft is stored only in your own browser’s local storage so it survives a refresh. Clear your browser data to remove it.' }, { q: 'Does it match GitHub’s rendering?', a: 'It follows the GitHub-flavoured Markdown spec closely, but GitHub-specific features such as @mentions and emoji shortcodes are not rendered.' }],
    init: function (root, h) {
      var ta = h.el('textarea', { class: 'mono', rows: 18, 'aria-label': 'Markdown input', spellcheck: 'false' });
      ta.value = h.storage.get('md-draft', MD_SAMPLE);
      var prev = h.el('div', { class: 'html-out', style: { minHeight: '200px', padding: '4px 10px', border: '1px solid var(--line)', borderRadius: '8px', background: 'var(--surface-2)', overflow: 'auto', maxHeight: '520px' } });
      var htmlCache = '';
      async function go() {
        var m = await h.markedLib();
        htmlCache = sanitizeHtml(m.parse(ta.value, { gfm: true }));
        prev.innerHTML = htmlCache; h.storage.set('md-draft', ta.value);
      }
      ta.addEventListener('input', h.debounce(go, 150));
      root.appendChild(h.el('div', { class: 'cols' }, h.el('div', null, h.el('div', { class: 'lbl', text: 'Markdown' }), ta), h.el('div', null, h.el('div', { class: 'lbl', text: 'Preview' }), prev)));
      root.appendChild(h.el('div', { class: 'actions' }, h.btn('Copy Markdown', function () { h.copy(ta.value); }, 'primary'), h.btn('Copy HTML', function () { h.copy(htmlCache); }), h.btn('Reset sample', function () { ta.value = MD_SAMPLE; go(); }, 'ghost')));
      go();
    }
  });

  tool({
    id: 'sql-formatter', cat: 'dev',
    name: 'SQL Formatter',
    desc: 'Beautify SQL queries with consistent indentation and keyword case for MySQL, PostgreSQL, SQLite, SQL Server and more.',
    kw: ['sql formatter', 'sql beautifier', 'format sql query', 'pretty print sql', 'sql indent'],
    about: 'Long one-line queries are hard to review. The formatter breaks SELECT, FROM, JOIN, WHERE and GROUP BY clauses onto separate lines, indents subqueries and aligns conditions. Choose your database dialect so dialect-specific syntax such as PostgreSQL casts or T-SQL brackets is understood, and select whether keywords are upper case, lower case or left as typed. A minify option collapses a query back to one line.',
    howto: ['Paste your SQL query.', 'Select the dialect and keyword case.', 'Copy the formatted SQL.'],
    faq: [{ q: 'Does it run or validate the query?', a: 'No. It only formats text and cannot check that tables or columns exist.' }, { q: 'Which dialect should I pick?', a: 'Choose the database you use. If unsure, Standard SQL works for most simple queries.' }],
    split: true, ext: 'sql',
    fields: [{ id: 'in', type: 'textarea', label: 'SQL', rows: 12, mono: true, wide: true }, { id: 'lang', type: 'select', label: 'Dialect', options: [['sql', 'Standard SQL'], ['mysql', 'MySQL'], ['postgresql', 'PostgreSQL'], ['sqlite', 'SQLite'], ['transactsql', 'SQL Server (T-SQL)'], ['mariadb', 'MariaDB'], ['plsql', 'Oracle PL/SQL'], ['bigquery', 'BigQuery']], value: 'sql' }, { id: 'kc', type: 'select', label: 'Keywords', options: [['upper', 'UPPER CASE'], ['lower', 'lower case'], ['preserve', 'Keep as typed']], value: 'upper' }, { id: 'mode', type: 'radio', label: 'Action', options: [['f', 'Format'], ['m', 'Minify']], value: 'f' }],
    sample: { in: "select u.id,u.name,count(o.id) as orders from users u left join orders o on o.user_id=u.id where u.active=1 and o.created_at>'2026-01-01' group by u.id,u.name having count(o.id)>2 order by orders desc limit 10" },
    run: async function (v, h) {
      if (!v.in.trim()) return null;
      if (v.mode === 'm') {
        var p = protect(v.in.replace(/--[^\n]*/g, ''), /'(?:''|[^'])*'|"(?:""|[^"])*"/g);
        return { text: p.restore(p.s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\s+/g, ' ').replace(/\s*([(),])\s*/g, '$1').trim()) };
      }
      var f = await h.sqlLib();
      try { return { text: f.format(v.in, { language: v.lang, keywordCase: v.kc, tabWidth: 2 }) }; } catch (e) { return { error: 'Could not format this SQL: ' + e.message.split('\n')[0] }; }
    }
  });

  /* ================= Diff ================= */
  function lcsDiff(a, b) {
    var n = a.length, m = b.length, w = m + 1, dp = new Uint32Array((n + 1) * w);
    for (var i = n - 1; i >= 0; i--) for (var j = m - 1; j >= 0; j--) dp[i * w + j] = a[i] === b[j] ? dp[(i + 1) * w + j + 1] + 1 : Math.max(dp[(i + 1) * w + j], dp[i * w + j + 1]);
    var ops = [], x = 0, y = 0;
    while (x < n && y < m) { if (a[x] === b[y]) { ops.push(['=', a[x]]); x++; y++; } else if (dp[(x + 1) * w + y] >= dp[x * w + y + 1]) { ops.push(['-', a[x]]); x++; } else { ops.push(['+', b[y]]); y++; } }
    while (x < n) ops.push(['-', a[x++]]); while (y < m) ops.push(['+', b[y++]]);
    return ops;
  }
  tool({
    id: 'diff-checker', cat: 'dev',
    name: 'Diff Checker',
    desc: 'Compare two texts or code snippets and see added, removed and changed lines with word-level highlighting.',
    kw: ['diff checker', 'compare text', 'text difference', 'compare two files', 'find differences'],
    about: 'Paste the original on the left and the changed version on the right to see exactly what differs. Removed lines are shown in red, added lines in green and lines that were edited are paired up with the changed words highlighted. Options let you ignore case and surrounding whitespace so that formatting-only changes do not hide the real edits. Comparison uses a longest-common-subsequence algorithm, the same idea as the diff command.',
    howto: ['Paste the original text on the left and the new text on the right.', 'Tick ignore case or whitespace if needed.', 'Read the highlighted differences and the summary counts.'],
    faq: [{ q: 'How large can the texts be?', a: 'Up to about 4,000 lines each. Larger inputs are refused to keep the page responsive.' }, { q: 'Is anything uploaded?', a: 'No. The comparison runs in your browser.' }],
    init: function (root, h) {
      var A = h.field({ id: 'a', type: 'textarea', label: 'Original', rows: 10, mono: true, value: 'The quick brown fox\njumps over the lazy dog\nline three\nlast line' }, h.debounce(go, 200));
      var B = h.field({ id: 'b', type: 'textarea', label: 'Changed', rows: 10, mono: true, value: 'The quick red fox\njumps over the lazy dog\nan inserted line\nline three\nlast line' }, h.debounce(go, 200));
      var ic = h.field({ id: 'ic', type: 'checkbox', label: 'Ignore case' }, go), iw = h.field({ id: 'iw', type: 'checkbox', label: 'Ignore leading/trailing whitespace' }, go);
      var out = h.el('div', { class: 'result' });
      function wordDiff(x, y) {
        var tx = x.split(/(\s+)/), ty = y.split(/(\s+)/), ops = lcsDiff(tx, ty), l = '', r = '';
        ops.forEach(function (o) { var s = h.esc(o[1]); if (o[0] === '=') { l += s; r += s; } else if (o[0] === '-') l += '<mark class="dl">' + s + '</mark>'; else r += '<mark class="dr">' + s + '</mark>'; });
        return [l, r];
      }
      function go() {
        var a = A.get().split('\n'), b = B.get().split('\n');
        if (!A.get() && !B.get()) { h.renderResult(null, out); return; }
        if (a.length > 4000 || b.length > 4000) { h.renderResult({ error: 'Each side can have up to 4,000 lines.' }, out); return; }
        var norm = function (s) { if (iw.get()) s = s.trim(); if (ic.get()) s = s.toLowerCase(); return s; };
        var na = a.map(norm), nb = b.map(norm), ops = lcsDiff(na, nb), ia = 0, ib = 0, rows = [], add = 0, del = 0, k = 0;
        ops = ops.map(function (o) { return o; });
        while (k < ops.length) {
          if (ops[k][0] === '=') { rows.push(['=', a[ia], b[ib]]); ia++; ib++; k++; continue; }
          var dels = [], adds = [];
          while (k < ops.length && ops[k][0] !== '=') { if (ops[k][0] === '-') dels.push(a[ia++]); else adds.push(b[ib++]); k++; }
          var m = Math.max(dels.length, adds.length);
          for (var q = 0; q < m; q++) { rows.push(['c', q < dels.length ? dels[q] : null, q < adds.length ? adds[q] : null]); }
          del += dels.length; add += adds.length;
        }
        var html = '<style>.dtbl{width:100%;border-collapse:collapse;font:.85rem var(--mono)}.dtbl td{padding:2px 8px;vertical-align:top;white-space:pre-wrap;word-break:break-word;width:50%;border-bottom:1px solid var(--line)}.dtbl .rm{background:var(--err-soft)}.dtbl .ad{background:var(--ok-soft)}.dtbl mark.dl{background:color-mix(in srgb,var(--err) 35%,transparent);color:inherit}.dtbl mark.dr{background:color-mix(in srgb,var(--ok) 35%,transparent);color:inherit}</style><div class="tbl-wrap"><table class="dtbl">';
        rows.forEach(function (r) {
          if (r[0] === '=') html += '<tr><td>' + h.esc(r[1]) + '</td><td>' + h.esc(r[2]) + '</td></tr>';
          else if (r[1] !== null && r[2] !== null) { var w = wordDiff(r[1], r[2]); html += '<tr><td class="rm">' + w[0] + '</td><td class="ad">' + w[1] + '</td></tr>'; }
          else if (r[1] !== null) html += '<tr><td class="rm">' + h.esc(r[1]) + '</td><td></td></tr>';
          else html += '<tr><td></td><td class="ad">' + h.esc(r[2]) + '</td></tr>';
        });
        html += '</table></div>';
        h.renderResult({ parts: [add + del === 0 ? { note: 'The two texts are identical.', kind: 'ok' } : { stats: [['Lines added', add], ['Lines removed', del]] }, { html: html }] }, out, { download: false });
      }
      root.appendChild(h.el('div', { class: 'cols' }, A.wrap, B.wrap)); root.appendChild(h.el('div', { class: 'form', style: { marginTop: '8px' } }, ic.wrap, iw.wrap)); root.appendChild(h.el('div', { style: { marginTop: '14px' } }, out)); go();
    }
  });

  /* ================= Colors ================= */
  function parseColor(s) {
    s = s.trim().toLowerCase(); var m;
    if ((m = /^#?([0-9a-f]{3,8})$/.exec(s)) && [3, 4, 6, 8].indexOf(m[1].length) > -1) {
      var x = m[1]; if (x.length <= 4) x = x.split('').map(function (c) { return c + c; }).join('');
      return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16), a: x.length === 8 ? parseInt(x.slice(6, 8), 16) / 255 : 1 };
    }
    if ((m = /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)(?:[\s,\/]+(\d*\.?\d+%?))?\s*\)$/.exec(s))) {
      var al = m[4] == null ? 1 : (/%$/.test(m[4]) ? parseFloat(m[4]) / 100 : parseFloat(m[4]));
      if (+m[1] > 255 || +m[2] > 255 || +m[3] > 255) return null;
      return { r: Math.round(+m[1]), g: Math.round(+m[2]), b: Math.round(+m[3]), a: al };
    }
    if ((m = /^hsla?\(\s*(-?\d+(?:\.\d+)?)(?:deg)?[\s,]+(\d+(?:\.\d+)?)%[\s,]+(\d+(?:\.\d+)?)%(?:[\s,\/]+(\d*\.?\d+%?))?\s*\)$/.exec(s))) {
      var h0 = ((+m[1] % 360) + 360) % 360 / 360, s0 = +m[2] / 100, l0 = +m[3] / 100, rgb = hsl2rgb(h0, s0, l0);
      return { r: rgb[0], g: rgb[1], b: rgb[2], a: m[4] == null ? 1 : (/%$/.test(m[4]) ? parseFloat(m[4]) / 100 : parseFloat(m[4])) };
    }
    return null;
  }
  function hsl2rgb(h, s, l) {
    var f = function (n) { var k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255; var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  }
  tool({
    id: 'color-converter', cat: 'dev',
    name: 'Color Converter (HEX, RGB, HSL)',
    desc: 'Convert colors between HEX, RGB, HSL, HSV and CMYK, with a visual picker and alpha transparency support.',
    kw: ['hex to rgb', 'rgb to hex', 'hsl converter', 'color converter', 'color picker', 'rgb to cmyk'],
    about: 'Type a color in any common CSS notation, such as #0f766e, rgb(15, 118, 110) or hsl(175 77% 26%), or choose one with the picker, and the other formats appear at once ready to copy. HSL is handy for building lighter and darker shades by changing a single number, while CMYK values are an on-screen approximation for print work and will differ from a printer’s color-managed output. 8-digit hex and rgba/hsla with transparency are supported.',
    howto: ['Enter a color value or use the picker.', 'Read the equivalent HEX, RGB, HSL, HSV and CMYK values.', 'Click Copy next to the format you need.'],
    faq: [{ q: 'How do I convert HEX to RGB by hand?', a: 'Split the six digits into pairs and convert each from hexadecimal. #0f766e is 0f = 15, 76 = 118, 6e = 110, so rgb(15, 118, 110).' }, { q: 'Are the CMYK numbers print-accurate?', a: 'No. They are a mathematical conversion from RGB. Real print results depend on the ink, paper and color profile.' }],
    init: function (root, h) {
      var txt = h.field({ id: 'c', type: 'text', label: 'Color (HEX, rgb() or hsl())', value: '#0f766e', mono: true }, fromText);
      var pick = h.field({ id: 'p', type: 'color', label: 'Pick a color', value: '#0f766e' }, function () { txt.set(pick.get()); fromText(); });
      var out = h.el('div', { class: 'result' }), sw = h.el('div', { class: 'swatch', 'aria-hidden': 'true' });
      function fromText() {
        var c = parseColor(txt.get());
        if (!c) { sw.style.background = 'transparent'; h.renderResult(txt.get().trim() ? { error: 'Could not read that color. Try #1a2b3c, rgb(26, 43, 60) or hsl(210 40% 17%).' } : null, out); return; }
        var hex = '#' + [c.r, c.g, c.b].map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
        pick.set(hex); sw.style.background = 'rgba(' + c.r + ',' + c.g + ',' + c.b + ',' + c.a + ')';
        var hs = rgb2hsl(c.r, c.g, c.b), r1 = c.r / 255, g1 = c.g / 255, b1 = c.b / 255, mx = Math.max(r1, g1, b1), mn = Math.min(r1, g1, b1), k = 1 - mx;
        var cmyk = k === 1 ? [0, 0, 0, 100] : [(1 - r1 - k) / (1 - k), (1 - g1 - k) / (1 - k), (1 - b1 - k) / (1 - k), k].map(function (x) { return Math.round(x * 100); });
        var hasA = c.a < 1, aa = Math.round(c.a * 255).toString(16).padStart(2, '0');
        var rows = [['HEX', hex + (hasA ? aa : '')], ['RGB', hasA ? 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + +c.a.toFixed(3) + ')' : 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')'], ['HSL', hasA ? 'hsla(' + hs[0] + ', ' + hs[1] + '%, ' + hs[2] + '%, ' + +c.a.toFixed(3) + ')' : 'hsl(' + hs[0] + ', ' + hs[1] + '%, ' + hs[2] + '%)'], ['HSV', 'hsv(' + hs[0] + ', ' + Math.round(mx === 0 ? 0 : (mx - mn) / mx * 100) + '%, ' + Math.round(mx * 100) + '%)'], ['CMYK', 'cmyk(' + cmyk.join('%, ') + '%)']];
        h.clear(out); out.classList.remove('empty');
        rows.forEach(function (r) { var t = h.el('input', { type: 'text', class: 'mono', readOnly: true, 'aria-label': r[0] }); t.value = r[1]; out.appendChild(h.el('div', { class: 'field', style: { marginBottom: '10px' } }, h.el('div', { class: 'lbl', text: r[0] }), h.el('div', { class: 'ctl' }, t, h.btn('Copy', function () { h.copy(r[1]); }, 'sm')))); });
      }
      root.appendChild(sw); root.appendChild(h.el('div', { class: 'form', style: { marginTop: '14px' } }, txt.wrap, pick.wrap)); root.appendChild(h.el('div', { style: { marginTop: '16px' } }, out)); fromText();
    }
  });

  /* ================= CSS generators ================= */
  tool({
    id: 'css-gradient-generator', cat: 'dev',
    name: 'CSS Gradient Generator',
    desc: 'Design linear, radial and conic CSS gradients with a live preview and copy the ready-to-use CSS code.',
    kw: ['css gradient generator', 'linear gradient', 'gradient background', 'radial gradient css'],
    about: 'Pick a gradient type, set the angle and choose two to four colors with their positions. The preview updates as you change anything, and the CSS below is ready to paste into a stylesheet, including a plain background-color fallback for very old browsers. Linear gradients use an angle in degrees, radial gradients can be a circle or an ellipse, and conic gradients sweep around a center point.',
    howto: ['Choose the gradient type and angle.', 'Set the colors and where each one starts.', 'Copy the CSS and paste it into your stylesheet.'],
    faq: [{ q: 'How do I make a hard edge instead of a blend?', a: 'Give two neighbouring colors the same position, for example red 50% and blue 50%.' }, { q: 'Do gradients work in all browsers?', a: 'Linear and radial gradients work everywhere current. Conic gradients work in all modern browsers released since 2020.' }],
    init: function (root, h) {
      var type = h.field({ id: 'type', type: 'select', label: 'Type', options: [['linear', 'Linear'], ['radial', 'Radial'], ['conic', 'Conic']], value: 'linear' }, go);
      var ang = h.field({ id: 'ang', type: 'range', label: 'Angle', min: 0, max: 360, value: 135, unit: '°' }, go);
      var cs = [['#0f766e', 0], ['#f2a65a', 100], ['#c2410c', 100], ['#35598F', 100]].map(function (c, i) { return { c: h.field({ id: 'c' + i, type: 'color', label: 'Color ' + (i + 1), value: c[0] }, go), p: h.field({ id: 'p' + i, type: 'number', label: 'Position ' + (i + 1), unit: '%', min: 0, max: 100, value: i === 0 ? 0 : i === 1 ? 100 : '' }, go) }; });
      var n = h.field({ id: 'n', type: 'select', label: 'Number of colors', options: [['2', '2'], ['3', '3'], ['4', '4']], value: '2' }, go);
      var prev = h.el('div', { class: 'swatch', style: { height: '170px' } }), code = h.el('textarea', { class: 'mono', rows: 3, readOnly: true, 'aria-label': 'CSS code' });
      function go() {
        var cnt = +n.get(), stops = [];
        for (var i = 0; i < cnt; i++) { var p = cs[i].p.get(); stops.push(cs[i].c.get() + (isFinite(p) ? ' ' + p + '%' : '')); }
        var t = type.get(), g = t === 'linear' ? 'linear-gradient(' + ang.get() + 'deg, ' + stops.join(', ') + ')' : t === 'radial' ? 'radial-gradient(circle, ' + stops.join(', ') + ')' : 'conic-gradient(from ' + ang.get() + 'deg, ' + stops.join(', ') + ')';
        prev.style.background = g; code.value = 'background: ' + cs[0].c.get() + ';\nbackground: ' + g + ';';
        ang.wrap.hidden = t === 'radial'; cs.forEach(function (c, i) { c.c.wrap.hidden = c.p.wrap.hidden = i >= cnt; });
      }
      root.appendChild(prev); root.appendChild(h.el('div', { class: 'form', style: { marginTop: '14px' } }, type.wrap, ang.wrap, n.wrap));
      root.appendChild(h.el('div', { class: 'form', style: { marginTop: '8px' } }, cs.map(function (c) { return [c.c.wrap, c.p.wrap]; })));
      root.appendChild(h.el('div', { style: { marginTop: '14px' } }, code)); root.appendChild(h.el('div', { class: 'actions' }, h.btn('Copy CSS', function () { h.copy(code.value); }, 'primary'))); go();
    }
  });
  tool({
    id: 'box-shadow-generator', cat: 'dev',
    name: 'CSS Box Shadow Generator',
    desc: 'Build layered CSS box shadows visually with offset, blur, spread, color and opacity, and copy the code.',
    kw: ['box shadow generator', 'css shadow', 'box-shadow css', 'drop shadow css'],
    about: 'Drag the sliders for horizontal and vertical offset, blur radius, spread and opacity and see the shadow update on a sample card. Inset shadows are supported. Good UI shadows are usually soft and subtle: a low opacity, a generous blur and a small vertical offset feel natural, while hard, dark shadows look dated. Copy the finished rule into your stylesheet.',
    howto: ['Adjust offsets, blur, spread and opacity.', 'Pick the shadow color and inset if you want an inner shadow.', 'Copy the CSS.'],
    faq: [{ q: 'What is the difference between blur and spread?', a: 'Blur softens the edge of the shadow. Spread makes the whole shadow larger or smaller before blurring.' }, { q: 'Can I stack several shadows?', a: 'Yes. Separate multiple shadows with commas. Copy this one and add another after a comma.' }],
    init: function (root, h) {
      var F = [['x', 'Horizontal offset', -60, 60, 0], ['y', 'Vertical offset', -60, 60, 12], ['b', 'Blur radius', 0, 100, 30], ['s', 'Spread', -50, 50, -4], ['o', 'Opacity', 0, 100, 25]].map(function (d) { return h.field({ id: d[0], type: 'range', label: d[1], min: d[2], max: d[3], value: d[4], unit: d[0] === 'o' ? '%' : 'px' }, go); });
      var col = h.field({ id: 'col', type: 'color', label: 'Shadow color', value: '#000000' }, go), ins = h.field({ id: 'ins', type: 'checkbox', label: 'Inset' }, go);
      var box = h.el('div', { style: { width: '200px', height: '120px', background: 'var(--surface)', borderRadius: '14px', border: '1px solid var(--line)' } }), stage = h.el('div', { style: { display: 'grid', placeItems: 'center', padding: '50px 10px', background: 'var(--surface-2)', borderRadius: '10px' } }, box), code = h.el('textarea', { class: 'mono', rows: 2, readOnly: true, 'aria-label': 'CSS code' });
      function go() {
        var c = parseColor(col.get()) || { r: 0, g: 0, b: 0 }, v = F.map(function (f) { return f.get(); });
        var val = (ins.get() ? 'inset ' : '') + v[0] + 'px ' + v[1] + 'px ' + v[2] + 'px ' + v[3] + 'px rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + +(v[4] / 100).toFixed(2) + ')';
        box.style.boxShadow = val; code.value = 'box-shadow: ' + val + ';';
      }
      root.appendChild(stage); root.appendChild(h.el('div', { class: 'form', style: { marginTop: '14px' } }, F.map(function (f) { return f.wrap; }), col.wrap, ins.wrap)); root.appendChild(h.el('div', { style: { marginTop: '14px' } }, code)); root.appendChild(h.el('div', { class: 'actions' }, h.btn('Copy CSS', function () { h.copy(code.value); }, 'primary'))); go();
    }
  });

  /* ================= chmod ================= */
  tool({
    id: 'chmod-calculator', cat: 'dev',
    name: 'Chmod Calculator',
    desc: 'Calculate Linux and Unix file permissions: tick read, write and execute boxes to get the octal and symbolic chmod value.',
    kw: ['chmod calculator', 'linux permissions', 'file permissions', 'chmod 755', 'octal permissions'],
    about: 'Unix permissions are three groups of three bits: owner, group and others, each with read (4), write (2) and execute (1). Add the numbers within a group to get one octal digit, so rwx is 7, r-x is 5 and r-- is 4. Tick the boxes to see the three-digit number, the symbolic form like rwxr-xr-x and a ready chmod command. You can also type an octal value to see which boxes it sets.',
    howto: ['Tick the permissions for owner, group and others, or type an octal number.', 'Read the octal, symbolic and command forms.', 'Copy the command and run it in your terminal.'],
    faq: [{ q: 'What does chmod 755 mean?', a: 'The owner can read, write and execute (7); the group and everyone else can read and execute (5). It is typical for directories and scripts.' }, { q: 'What is chmod 644?', a: 'The owner can read and write, everyone else can only read. It is the usual setting for ordinary files.' }],
    init: function (root, h) {
      var names = ['Owner', 'Group', 'Others'], bits = [['r', 4, 'Read'], ['w', 2, 'Write'], ['x', 1, 'Execute']], boxes = [];
      var tbl = h.el('table', { class: 'tbl' }, h.el('thead', null, h.el('tr', null, h.el('th', { text: '' }), bits.map(function (b) { return h.el('th', { text: b[2] }); }))));
      var tb = h.el('tbody');
      names.forEach(function (nm, i) { var row = h.el('tr', null, h.el('th', { text: nm })); boxes[i] = bits.map(function (b) { var cb = h.el('input', { type: 'checkbox', 'aria-label': nm + ' ' + b[2], style: { width: '22px', height: '22px', accentColor: 'var(--brand)' } }); cb.addEventListener('change', fromBoxes); row.appendChild(h.el('td', null, cb)); return cb; }); tb.appendChild(row); });
      tbl.appendChild(tb);
      var oct = h.field({ id: 'oct', type: 'text', label: 'Octal value', value: '755', mono: true, maxlength: 4 }, fromOct), path = h.field({ id: 'path', type: 'text', label: 'File name (for the command)', value: 'script.sh' }, fromBoxes), rec = h.field({ id: 'rec', type: 'checkbox', label: 'Recursive (-R)' }, fromBoxes);
      var out = h.el('div', { class: 'result' });
      function fromBoxes() { var d = boxes.map(function (r) { return r.reduce(function (a, cb, k) { return a + (cb.checked ? bits[k][1] : 0); }, 0); }); oct.set(d.join('')); show(d); }
      function fromOct() { var s = oct.get().trim(); if (!/^[0-7]{3,4}$/.test(s)) { h.renderResult({ error: 'Enter three octal digits (0-7), for example 755.' }, out); return; } var d = s.slice(-3).split('').map(Number); d.forEach(function (n, i) { bits.forEach(function (b, k) { boxes[i][k].checked = (n & b[1]) > 0; }); }); show(d); }
      function show(d) { var sym = d.map(function (n) { return bits.map(function (b) { return n & b[1] ? b[0] : '-'; }).join(''); }).join(''); var cmd = 'chmod ' + (rec.get() ? '-R ' : '') + d.join('') + ' ' + (path.get().trim() || 'file'); h.renderResult({ parts: [{ stats: [['Octal', d.join('')], ['Symbolic', sym]] }, { title: 'Command', text: cmd, download: false }] }, out, { download: false }); }
      root.appendChild(tbl); root.appendChild(h.el('div', { class: 'form', style: { marginTop: '14px' } }, oct.wrap, path.wrap, rec.wrap)); root.appendChild(h.el('div', { style: { marginTop: '14px' } }, out)); fromOct();
    }
  });

  /* ================= SEO generators ================= */
  tool({
    id: 'meta-tag-generator', cat: 'dev',
    name: 'Meta Tag Generator',
    desc: 'Generate SEO meta tags, Open Graph and Twitter Card markup for your page, with live length checks for title and description.',
    kw: ['meta tag generator', 'seo meta tags', 'open graph generator', 'twitter card generator', 'og tags'],
    about: 'Search engines show your title tag and meta description in results, and social networks use Open Graph and Twitter Card tags to build link previews. Fill in the fields to produce a complete head snippet. Counters warn when the title goes beyond about 60 characters or the description beyond about 160, the points where results are usually truncated. Output is escaped so quotes in your text cannot break the markup.',
    howto: ['Enter the page title, description and canonical URL.', 'Add an image URL and site name for social previews.', 'Copy the generated tags into the <head> of your page.'],
    faq: [{ q: 'Does the meta keywords tag matter?', a: 'No. Google ignores it, so it is not generated.' }, { q: 'What size should the social image be?', a: 'About 1200 x 630 pixels at a 1.91:1 ratio works well on Facebook, LinkedIn and X.' }],
    split: true, ext: 'html',
    fields: [{ id: 'title', type: 'text', label: 'Page title', value: '', placeholder: 'Free Online Image Compressor' }, { id: 'desc', type: 'textarea', label: 'Meta description', rows: 3 }, { id: 'url', type: 'url', label: 'Canonical URL', placeholder: 'https://example.com/page/' }, { id: 'img', type: 'url', label: 'Social image URL', placeholder: 'https://example.com/og.jpg' }, { id: 'site', type: 'text', label: 'Site name' }, { id: 'tw', type: 'text', label: 'Twitter/X handle (optional)', placeholder: '@yourname' }, { id: 'robots', type: 'select', label: 'Robots', options: [['index, follow', 'Index, follow'], ['noindex, follow', 'Noindex, follow'], ['noindex, nofollow', 'Noindex, nofollow']], value: 'index, follow' }, { id: 'lang', type: 'text', label: 'Language code', value: 'en' }],
    sample: { title: 'Free Online Image Compressor | Quickbench', desc: 'Compress JPG, PNG and WebP images in your browser. No upload, no limits.', url: 'https://example.com/image-compressor/', img: 'https://example.com/og.jpg', site: 'Quickbench', tw: '@quickbench' },
    run: function (v, h) {
      if (!v.title.trim() && !v.desc.trim()) return null;
      var e = function (s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }, L = [];
      if (v.url && !/^https?:\/\/\S+$/i.test(v.url.trim())) return { error: 'The canonical URL must start with http:// or https://' };
      if (v.img && !/^https?:\/\/\S+$/i.test(v.img.trim())) return { error: 'The image URL must start with http:// or https://' };
      L.push('<meta charset="utf-8">', '<meta name="viewport" content="width=device-width, initial-scale=1">');
      if (v.title) L.push('<title>' + e(v.title).replace(/&quot;/g, '"') + '</title>');
      if (v.desc) L.push('<meta name="description" content="' + e(v.desc) + '">');
      L.push('<meta name="robots" content="' + v.robots + '">');
      if (v.url) L.push('<link rel="canonical" href="' + e(v.url.trim()) + '">');
      L.push('', '<!-- Open Graph -->', '<meta property="og:type" content="website">');
      if (v.title) L.push('<meta property="og:title" content="' + e(v.title) + '">');
      if (v.desc) L.push('<meta property="og:description" content="' + e(v.desc) + '">');
      if (v.url) L.push('<meta property="og:url" content="' + e(v.url.trim()) + '">');
      if (v.img) L.push('<meta property="og:image" content="' + e(v.img.trim()) + '">');
      if (v.site) L.push('<meta property="og:site_name" content="' + e(v.site) + '">');
      L.push('', '<!-- Twitter Card -->', '<meta name="twitter:card" content="' + (v.img ? 'summary_large_image' : 'summary') + '">');
      if (v.tw) L.push('<meta name="twitter:site" content="' + e(v.tw.startsWith('@') ? v.tw : '@' + v.tw) + '">');
      if (v.title) L.push('<meta name="twitter:title" content="' + e(v.title) + '">');
      if (v.desc) L.push('<meta name="twitter:description" content="' + e(v.desc) + '">');
      if (v.img) L.push('<meta name="twitter:image" content="' + e(v.img.trim()) + '">');
      var tl = v.title.length, dl = v.desc.length, notes = [];
      if (tl > 60) notes.push('Title is ' + tl + ' characters; results usually cut it off after about 60.');
      if (dl > 160) notes.push('Description is ' + dl + ' characters; results usually cut it off after about 160.');
      if (v.title && !v.desc) notes.push('Add a meta description to control the snippet in search results.');
      var parts = [{ stats: [['Title length', tl + ' / 60'], ['Description length', dl + ' / 160']] }];
      notes.forEach(function (n) { parts.push({ note: n, kind: 'info' }); });
      parts.push({ text: L.join('\n') });
      return { parts: parts };
    }
  });
  tool({
    id: 'robots-txt-generator', cat: 'dev',
    name: 'Robots.txt Generator',
    desc: 'Create a robots.txt file to control which crawlers may visit your site, with disallow rules and a sitemap line.',
    kw: ['robots.txt generator', 'create robots.txt', 'block crawlers', 'robots txt sitemap'],
    about: 'The robots.txt file tells well-behaved crawlers which parts of a site they may fetch. Choose a default rule for all bots, list any paths to block, optionally block specific bots such as AI training crawlers, and add your sitemap address. Remember that robots.txt is a request, not a security measure: it does not hide pages from people, and blocked URLs can still appear in search results if other sites link to them. Use a noindex tag to keep a page out of search.',
    howto: ['Choose whether to allow all crawlers.', 'Add paths to disallow, one per line, and optional blocked bots.', 'Copy the file and upload it to the root of your site as robots.txt.'],
    faq: [{ q: 'Where does the file go?', a: 'It must be at the root of the domain, for example https://example.com/robots.txt.' }, { q: 'Will this remove a page from Google?', a: 'Not reliably. Blocking crawling does not remove a URL from the index. Use a noindex meta tag and let the page be crawled.' }],
    split: true, ext: 'txt',
    fields: [{ id: 'def', type: 'radio', label: 'All crawlers', options: [['allow', 'Allow everything'], ['block', 'Block everything']], value: 'allow' }, { id: 'dis', type: 'textarea', label: 'Paths to disallow (one per line)', rows: 4, placeholder: '/admin/\n/private/', show: function (v) { return v.def === 'allow'; } }, { id: 'bots', type: 'textarea', label: 'Extra bots to block (one per line)', rows: 3, placeholder: 'GPTBot\nCCBot' }, { id: 'map', type: 'url', label: 'Sitemap URL', placeholder: 'https://example.com/sitemap.xml' }, { id: 'delay', type: 'number', label: 'Crawl-delay seconds (optional, ignored by Google)', min: 0, max: 120 }],
    sample: { dis: '/admin/\n/cart/', bots: 'GPTBot\nCCBot', map: 'https://example.com/sitemap.xml' },
    run: function (v) {
      if (v.map && !/^https?:\/\/\S+$/i.test(v.map.trim())) return { error: 'The sitemap URL must start with http:// or https://' };
      var L = ['User-agent: *'];
      if (v.def === 'block') L.push('Disallow: /');
      else { var ds = v.dis.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); if (!ds.length) L.push('Allow: /'); ds.forEach(function (d) { if (d[0] !== '/' && d[0] !== '*') d = '/' + d; L.push('Disallow: ' + d); }); }
      if (isFinite(v.delay) && v.delay > 0) L.push('Crawl-delay: ' + Math.round(v.delay));
      v.bots.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (b) { L.push('', 'User-agent: ' + b, 'Disallow: /'); });
      if (v.map) L.push('', 'Sitemap: ' + v.map.trim());
      return { text: L.join('\n') + '\n', filename: 'robots.txt' };
    }
  });
  tool({
    id: 'utm-link-builder', cat: 'dev',
    name: 'UTM Link Builder',
    desc: 'Add UTM campaign parameters to any URL so Google Analytics shows exactly which link, ad or post drove each visit.',
    kw: ['utm builder', 'utm generator', 'campaign url builder', 'utm parameters', 'google analytics link'],
    about: 'UTM parameters are tags added to a link so analytics tools can attribute traffic to a source, medium and campaign. Enter your landing page and the tags, and the tool appends them correctly, keeping any query string and #fragment already in the URL and encoding special characters. Use lowercase names consistently, for example newsletter rather than Newsletter, because analytics reports treat different capitalisation as different values.',
    howto: ['Enter the full page URL.', 'Fill in source, medium and campaign (term and content are optional).', 'Copy the tagged link and use it in your ad, email or post.'],
    faq: [{ q: 'Which fields are required?', a: 'Source, medium and campaign. Term (paid keywords) and content (to tell similar links apart) are optional.' }, { q: 'Should I use UTM tags on internal links?', a: 'No. They overwrite the original traffic source and make reports unreliable. Use them on links from outside your site.' }],
    fields: [{ id: 'url', type: 'url', label: 'Website URL', placeholder: 'https://example.com/landing', wide: true }, { id: 'src', type: 'text', label: 'Campaign source *', placeholder: 'newsletter' }, { id: 'med', type: 'text', label: 'Campaign medium *', placeholder: 'email' }, { id: 'cmp', type: 'text', label: 'Campaign name *', placeholder: 'spring_sale' }, { id: 'term', type: 'text', label: 'Campaign term' }, { id: 'cont', type: 'text', label: 'Campaign content' }, { id: 'lc', type: 'checkbox', label: 'Convert values to lowercase', value: true }],
    sample: { url: 'https://example.com/landing', src: 'newsletter', med: 'email', cmp: 'spring_sale' },
    run: function (v) {
      if (!v.url.trim()) return null;
      var u; try { u = new URL(v.url.trim()); } catch (e) { return { error: 'Enter a full URL including https://, for example https://example.com/page' }; }
      if (!/^https?:$/.test(u.protocol)) return { error: 'Only http and https links are supported.' };
      var miss = [['src', 'source'], ['med', 'medium'], ['cmp', 'campaign name']].filter(function (f) { return !v[f[0]].trim(); }).map(function (f) { return f[1]; });
      if (miss.length) return { error: 'Please fill in: ' + miss.join(', ') + '.' };
      [['utm_source', 'src'], ['utm_medium', 'med'], ['utm_campaign', 'cmp'], ['utm_term', 'term'], ['utm_content', 'cont']].forEach(function (p) { var val = v[p[1]].trim(); if (!val) { u.searchParams.delete(p[0]); return; } u.searchParams.set(p[0], v.lc ? val.toLowerCase() : val); });
      return { text: u.toString(), download: false };
    }
  });

  /* ================= HTTP status codes ================= */
  var HTTP = [[100, 'Continue', 'The server received the request headers and the client should send the body.'], [101, 'Switching Protocols', 'The server agrees to switch protocol, for example to WebSocket.'], [102, 'Processing', 'WebDAV: the server is still working on the request.'], [103, 'Early Hints', 'Lets the browser start preloading resources before the final response.'], [200, 'OK', 'The request succeeded.'], [201, 'Created', 'The request succeeded and a new resource was created.'], [202, 'Accepted', 'The request was accepted but processing is not finished.'], [203, 'Non-Authoritative Information', 'Success, but the content was modified by a proxy.'], [204, 'No Content', 'Success with no body to return.'], [205, 'Reset Content', 'Success; the client should reset the document view.'], [206, 'Partial Content', 'Only part of the resource is returned, in response to a Range header.'], [207, 'Multi-Status', 'WebDAV: several status codes for several operations.'], [301, 'Moved Permanently', 'The resource has a new permanent URL; search engines transfer ranking to it.'], [302, 'Found', 'Temporary redirect to another URL.'], [303, 'See Other', 'Fetch the result at another URL using GET.'], [304, 'Not Modified', 'The cached copy is still valid.'], [307, 'Temporary Redirect', 'Temporary redirect that keeps the original HTTP method.'], [308, 'Permanent Redirect', 'Permanent redirect that keeps the original HTTP method.'], [400, 'Bad Request', 'The server cannot process the request because it is malformed.'], [401, 'Unauthorized', 'Authentication is required or has failed.'], [402, 'Payment Required', 'Reserved for future use; sometimes used for paywalls and API quotas.'], [403, 'Forbidden', 'The server understood the request but refuses to authorise it.'], [404, 'Not Found', 'The resource does not exist at this URL.'], [405, 'Method Not Allowed', 'The HTTP method is not supported for this resource.'], [406, 'Not Acceptable', 'The server cannot produce a response matching the Accept headers.'], [408, 'Request Timeout', 'The server timed out waiting for the request.'], [409, 'Conflict', 'The request conflicts with the current state of the resource.'], [410, 'Gone', 'The resource was permanently removed.'], [411, 'Length Required', 'A Content-Length header is required.'], [412, 'Precondition Failed', 'A condition in the request headers was not met.'], [413, 'Content Too Large', 'The request body is larger than the server allows.'], [414, 'URI Too Long', 'The URL is longer than the server will process.'], [415, 'Unsupported Media Type', 'The request body format is not supported.'], [416, 'Range Not Satisfiable', 'The requested byte range cannot be served.'], [418, 'I’m a teapot', 'An April Fools’ joke from RFC 2324 that some servers still return.'], [422, 'Unprocessable Content', 'The request is well-formed but contains semantic errors.'], [423, 'Locked', 'WebDAV: the resource is locked.'], [425, 'Too Early', 'The server will not process a request that might be replayed.'], [426, 'Upgrade Required', 'The client must switch to a different protocol.'], [428, 'Precondition Required', 'The server requires the request to be conditional.'], [429, 'Too Many Requests', 'The client has sent too many requests (rate limiting).'], [431, 'Request Header Fields Too Large', 'The headers are too large.'], [451, 'Unavailable For Legal Reasons', 'Access is denied for legal reasons.'], [500, 'Internal Server Error', 'A generic server-side error occurred.'], [501, 'Not Implemented', 'The server does not support the requested functionality.'], [502, 'Bad Gateway', 'A gateway or proxy received an invalid response from upstream.'], [503, 'Service Unavailable', 'The server is overloaded or down for maintenance.'], [504, 'Gateway Timeout', 'A gateway or proxy timed out waiting for upstream.'], [505, 'HTTP Version Not Supported', 'The HTTP version is not supported.'], [507, 'Insufficient Storage', 'WebDAV: the server cannot store the data.'], [508, 'Loop Detected', 'WebDAV: an infinite loop was detected.'], [511, 'Network Authentication Required', 'The client must authenticate to gain network access, as on captive portals.']];
  tool({
    id: 'http-status-codes', cat: 'dev',
    name: 'HTTP Status Codes Reference',
    desc: 'Searchable list of HTTP status codes from 100 to 511 with plain-English meanings and when each one is used.',
    kw: ['http status codes', 'http error codes', '404 meaning', '301 vs 302', 'http response codes'],
    about: 'HTTP responses start with a three-digit code: 1xx informational, 2xx success, 3xx redirection, 4xx client error and 5xx server error. Search by number or by a word from the description to find a code quickly. For SEO, 301 passes ranking to the new URL, 302 and 307 are temporary, 404 means not found and 410 tells crawlers the page is gone for good, while 503 with a Retry-After header signals planned downtime.',
    howto: ['Type a code such as 404 or a word like redirect into the search box.', 'Filter by class if you want only errors or only redirects.', 'Read the meaning and typical use.'],
    faq: [{ q: 'What is the difference between 401 and 403?', a: '401 means you are not authenticated, so logging in might help. 403 means you are known but not allowed.' }, { q: 'Which redirect should I use for a site move?', a: 'Use 301 (or 308) for permanent moves so search engines transfer ranking to the new address.' }],
    init: function (root, h) {
      var q = h.field({ id: 'q', type: 'text', label: 'Search', placeholder: 'e.g. 404, redirect, timeout' }, go), cls = h.field({ id: 'cls', type: 'select', label: 'Class', options: [['', 'All'], ['1', '1xx Informational'], ['2', '2xx Success'], ['3', '3xx Redirection'], ['4', '4xx Client error'], ['5', '5xx Server error']], value: '' }, go), out = h.el('div', { class: 'result' });
      function go() { var s = q.get().trim().toLowerCase(), c = cls.get(); var rows = HTTP.filter(function (r) { return (!c || String(r[0])[0] === c) && (!s || String(r[0]).indexOf(s) === 0 || r[1].toLowerCase().indexOf(s) > -1 || r[2].toLowerCase().indexOf(s) > -1); }); h.renderResult(rows.length ? { table: { head: ['Code', 'Name', 'Meaning'], rows: rows.map(function (r) { return [r[0], r[1], r[2]]; }) } } : { note: 'No status code matches that search.', kind: 'info' }, out); out.querySelectorAll('td').forEach(function (td) { td.style.whiteSpace = 'normal'; }); }
      root.appendChild(h.el('div', { class: 'form' }, q.wrap, cls.wrap)); root.appendChild(h.el('div', { style: { marginTop: '14px' } }, out)); go();
    }
  });

  /* ================= Cron ================= */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DOWS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function cronParse(expr) {
    var macros = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
    expr = expr.trim().replace(/\s+/g, ' '); if (macros[expr.toLowerCase()]) expr = macros[expr.toLowerCase()];
    var f = expr.split(' '); if (f.length !== 5) throw new Error('A cron expression has 5 fields: minute hour day-of-month month day-of-week. You entered ' + f.length + '.');
    var defs = [[0, 59, 'minute'], [0, 23, 'hour'], [1, 31, 'day-of-month'], [1, 12, 'month'], [0, 7, 'day-of-week']], names = [null, null, null, ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']];
    return f.map(function (fld, i) {
      var lo = defs[i][0], hi = defs[i][1], set = {}, nm = names[i];
      function val(s) { if (nm) { var ix = nm.indexOf(s.toLowerCase()); if (ix > -1) return i === 3 ? ix + 1 : ix; } if (!/^\d+$/.test(s)) throw new Error('“' + s + '” is not valid in the ' + defs[i][2] + ' field.'); var n = +s; if (n < lo || n > hi) throw new Error(defs[i][2] + ' must be between ' + lo + ' and ' + hi + ' (got ' + n + ').'); return n; }
      fld.split(',').forEach(function (part) {
        var m = /^(\*|[^/]+?)(?:\/(\d+))?$/.exec(part); if (!m) throw new Error('Cannot read “' + part + '” in the ' + defs[i][2] + ' field.');
        var step = m[2] ? +m[2] : 1; if (step < 1) throw new Error('A step must be 1 or more.');
        var a, b; if (m[1] === '*') { a = lo; b = i === 4 ? 6 : hi; } else if (m[1].indexOf('-') > -1) { var r = m[1].split('-'); a = val(r[0]); b = val(r[1]); if (a > b) throw new Error('Range start is after range end in “' + part + '”.'); } else { a = val(m[1]); b = m[2] ? (i === 4 ? 6 : hi) : a; }
        for (var x = a; x <= b; x += step) set[i === 4 && x === 7 ? 0 : x] = 1;
      });
      return { raw: fld, set: set, star: fld === '*' || /^\*\/1$/.test(fld) };
    });
  }
  function cronDescribe(f) {
    var raw = f.map(function (x) { return x.raw; }), keys = function (x) { return Object.keys(x.set).map(Number).sort(function (a, b) { return a - b; }); };
    var pad = function (n) { return String(n).padStart(2, '0'); }, list = function (a, fn) { return a.length < 2 ? fn(a[0]) : a.slice(0, -1).map(fn).join(', ') + ' and ' + fn(a[a.length - 1]); };
    var mi = keys(f[0]), ho = keys(f[1]), t;
    var stepOf = function (r, unit) { var m = /^\*\/(\d+)$/.exec(r); return m ? 'every ' + (m[1] === '1' ? unit : m[1] + ' ' + unit + 's') : null; };
    if (mi.length === 1 && ho.length === 1) t = 'At ' + pad(ho[0]) + ':' + pad(mi[0]);
    else if (f[0].star && f[1].star) t = 'Every minute';
    else {
      var mp = stepOf(raw[0], 'minute') || (f[0].star ? 'every minute' : mi.length === 1 ? 'at minute ' + mi[0] : 'at minutes ' + list(mi, String));
      var hp = f[1].star ? '' : stepOf(raw[1], 'hour') ? ', ' + stepOf(raw[1], 'hour') : ho.length === 1 && mi.length > 1 ? ', during hour ' + pad(ho[0]) + ':00' : ho.length > 1 && /^\d+-\d+$/.test(raw[1]) ? ', between ' + pad(ho[0]) + ':00 and ' + pad(ho[ho.length - 1]) + ':59' : ', at hours ' + list(ho, function (n) { return pad(n) + ':00'; });
      if (f[1].star && mi.length === 1 && !f[0].star && !stepOf(raw[0], 'minute')) t = 'At minute ' + mi[0] + ' past every hour'; else t = mp.charAt(0).toUpperCase() + mp.slice(1) + hp;
    }
    var dom = keys(f[2]), mo = keys(f[3]), dw = keys(f[4]);
    if (!f[2].star) t += ', on day ' + list(dom, String) + ' of the month';
    if (!f[4].star) t += (f[2].star ? ', on ' : ' and on ') + list(dw, function (n) { return DOWS[n]; });
    if (!f[3].star) t += ', in ' + list(mo, function (n) { return MONTHS[n - 1]; });
    return t;
  }
  function cronNext(f, count) {
    var out = [], d = new Date(); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1); var guard = 0;
    while (out.length < count && guard++ < 2000000) {
      if (!f[3].set[d.getMonth() + 1]) { d = new Date(d.getFullYear(), d.getMonth() + 1, 1, 0, 0); continue; }
      var domOk = !!f[2].set[d.getDate()], dowOk = !!f[4].set[d.getDay()], dayOk = (!f[2].star && !f[4].star) ? (domOk || dowOk) : (domOk && dowOk);
      if (!dayOk) { d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0); continue; }
      if (!f[1].set[d.getHours()]) { d = new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + 1, 0); continue; }
      if (!f[0].set[d.getMinutes()]) { d = new Date(d.getTime() + 60000); continue; }
      out.push(new Date(d)); d = new Date(d.getTime() + 60000);
    }
    return out;
  }
  tool({
    id: 'cron-expression-explainer', cat: 'dev',
    name: 'Cron Expression Explainer',
    desc: 'Translate a cron schedule into plain English and see the next five times it will run in your time zone.',
    kw: ['cron expression', 'cron explainer', 'crontab guru', 'cron schedule', 'cron generator'],
    about: 'A standard cron expression has five fields: minute, hour, day of month, month and day of week. Each field accepts a number, a list (1,15), a range (1-5), a step (*/10) or a name such as MON or JAN. This tool validates the expression, writes out what it means in English and lists the next five run times in your local time zone. When both day-of-month and day-of-week are restricted, cron runs when either one matches, and the tool follows that rule. Macros like @daily and @hourly are supported.',
    howto: ['Type or paste a cron expression such as 30 9 * * 1-5.', 'Read the plain-English description.', 'Check the next run times to confirm the schedule is what you intended.'],
    faq: [{ q: 'What does */5 mean?', a: 'Every fifth value in that field, so */5 in the minute field means every five minutes.' }, { q: 'Does this support the six-field format with seconds?', a: 'No. It handles the classic five-field format used by Linux cron. Quartz and some cloud schedulers add a seconds field and use different rules.' }],
    fields: [{ id: 'e', type: 'text', label: 'Cron expression', value: '*/15 9-17 * * 1-5', mono: true, wide: true, placeholder: 'minute hour day month weekday' }],
    sample: { e: '30 9 * * 1-5' },
    run: function (v) {
      if (!v.e.trim()) return null;
      var f; try { f = cronParse(v.e); } catch (e) { return { error: e.message }; }
      var runs = cronNext(f, 5);
      return { parts: [{ stats: [['Meaning', cronDescribe(f)]] }, runs.length ? { title: 'Next runs (your local time)', table: { head: ['#', 'Date and time'], rows: runs.map(function (d, i) { return [i + 1, d.toLocaleString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })]; }) } } : { note: 'This schedule never runs, for example because the day does not exist in that month.', kind: 'info' }] };
    }
  });
})();
