/* Browser-side toolkit shared by every tool. Exposed as ToolHub.kit (passed to tools as `h`). */
(function () {
  'use strict';
  var TH = window.ToolHub;
  var h = (TH.kit = {});
  var ROOT = document.documentElement.getAttribute('data-root') || '';
  h.root = ROOT;
  h.url = function (p) { return ROOT + p; };

  /* ---------- small utilities ---------- */
  h.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  h.debounce = function (fn, ms) {
    var t;
    return function () {
      var a = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, a); }, ms == null ? 120 : ms);
    };
  };
  h.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  h.bytes = function (n) {
    if (!isFinite(n)) return '-';
    var u = ['B', 'KB', 'MB', 'GB', 'TB'], i = 0;
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    return (i === 0 ? n : n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2)) + ' ' + u[i];
  };
  h.num = function (n, digits) {
    if (!isFinite(n)) return '-';
    var d = digits == null ? 2 : digits;
    return Number(n).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  };
  h.baseName = function (name) { return String(name || 'file').replace(/\.[^.\/\\]+$/, ''); };
  h.extOf = function (name) { var m = /\.([^.\/\\]+)$/.exec(name || ''); return m ? m[1].toLowerCase() : ''; };
  h.uid = function () { return Math.random().toString(36).slice(2, 10); };
  h.storage = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  /* ---------- DOM builder ---------- */
  var PROPS = { value: 1, checked: 1, disabled: 1, selected: 1, readOnly: 1, hidden: 1, indeterminate: 1 };
  function append(parent, kids) {
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k == null || k === false) continue;
      if (Array.isArray(k)) append(parent, k);
      else if (k instanceof Node) parent.appendChild(k);
      else parent.appendChild(document.createTextNode(String(k)));
    }
  }
  h.el = function (tag, attrs) {
    var e = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'class') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
        else if (k === 'on') Object.keys(v).forEach(function (ev) { e.addEventListener(ev, v[ev]); });
        else if (k === 'dataset') Object.assign(e.dataset, v);
        else if (PROPS[k]) e[k] = v;
        else e.setAttribute(k, v === true ? '' : v);
      });
    }
    append(e, Array.prototype.slice.call(arguments, 2));
    return e;
  };
  h.$ = function (sel, root) { return (root || document).querySelector(sel); };
  h.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  h.clear = function (node) { while (node.firstChild) node.removeChild(node.firstChild); return node; };

  /* ---------- toast / clipboard / download ---------- */
  var toastHost;
  h.toast = function (msg, type) {
    if (!toastHost) {
      toastHost = h.el('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
      document.body.appendChild(toastHost);
    }
    var t = h.el('div', { class: 'toast ' + (type || '') , text: msg });
    toastHost.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 2600);
    setTimeout(function () { t.remove(); }, 3000);
  };
  h.copy = function (text) {
    text = String(text == null ? '' : text);
    var done = function () { h.toast('Copied to clipboard'); return true; };
    var fallback = function () {
      var ta = h.el('textarea', { style: { position: 'fixed', opacity: '0', top: '0' } });
      ta.value = text; document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) return done();
      h.toast('Copy failed. Select the text and copy manually.', 'err');
      return false;
    };
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(done, function () { return fallback(); });
    }
    return Promise.resolve(fallback());
  };
  h.download = function (data, filename, mime) {
    var blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = h.el('a', { href: url, download: filename || 'download' });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 4000);
  };

  /* ---------- lazy script / library loaders ---------- */
  var scripts = {};
  h.loadScript = function (src) {
    if (!scripts[src]) {
      scripts[src] = new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = src; s.async = true;
        s.onload = function () { res(); };
        s.onerror = function () { delete scripts[src]; rej(new Error('Could not load ' + src)); };
        document.head.appendChild(s);
      });
    }
    return scripts[src];
  };
  h.pdfLib = function () {
    return h.loadScript(h.url('vendor/pdf-lib.min.js')).then(function () { return window.PDFLib; });
  };
  var pdfjsP;
  h.pdfJs = function () {
    if (!pdfjsP) {
      pdfjsP = import(new URL(h.url('vendor/pdf.min.mjs'), location.href).href).then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = new URL(h.url('vendor/pdf.worker.min.mjs'), location.href).href;
        return lib;
      });
    }
    return pdfjsP;
  };
  h.zip = function () { return h.loadScript(h.url('vendor/jszip.min.js')).then(function () { return window.JSZip; }); };
  h.qrcodeLib = function () { return h.loadScript(h.url('vendor/qrcode.js')).then(function () { return window.qrcode; }); };
  h.barcodeLib = function () { return h.loadScript(h.url('vendor/JsBarcode.all.min.js')).then(function () { return window.JsBarcode; }); };
  h.markedLib = function () { return h.loadScript(h.url('vendor/marked.umd.js')).then(function () { return window.marked; }); };
  h.yamlLib = function () { return h.loadScript(h.url('vendor/js-yaml.min.js')).then(function () { return window.jsyaml; }); };
  h.sqlLib = function () { return h.loadScript(h.url('vendor/sql-formatter.min.js')).then(function () { return window.sqlFormatter; }); };

  /* ---------- file / image helpers ---------- */
  h.readFile = function (file, mode) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(r.result); };
      r.onerror = function () { rej(new Error('Could not read ' + (file && file.name))); };
      if (mode === 'buffer') r.readAsArrayBuffer(file);
      else if (mode === 'dataurl') r.readAsDataURL(file);
      else r.readAsText(file);
    });
  };
  /* src: File | Blob | url string. Resolves an HTMLImageElement (fully decoded). */
  h.loadImage = function (src) {
    return new Promise(function (res, rej) {
      var url = typeof src === 'string' ? src : URL.createObjectURL(src);
      var img = new Image();
      img.decoding = 'async';
      img.onload = function () {
        if (typeof src !== 'string') img._objectUrl = url;
        res(img);
      };
      img.onerror = function () {
        if (typeof src !== 'string') URL.revokeObjectURL(url);
        rej(new Error('This image could not be opened. The file may be damaged or in a format your browser cannot read.'));
      };
      img.src = url;
    });
  };
  h.makeCanvas = function (w, hh) {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh));
    return c;
  };
  h.canvasBlob = function (canvas, type, quality) {
    return new Promise(function (res, rej) {
      canvas.toBlob(function (b) {
        if (b) res(b); else rej(new Error('Your browser could not export this image (it may be too large).'));
      }, type || 'image/png', quality);
    });
  };
  /* Does the file match an accept string such as "image/*,.heic,application/pdf"? */
  h.matchesAccept = function (file, accept) {
    if (!accept) return true;
    var name = (file.name || '').toLowerCase(), type = (file.type || '').toLowerCase();
    return accept.split(',').some(function (t) {
      t = t.trim().toLowerCase();
      if (!t) return false;
      if (t[0] === '.') return name.slice(-t.length) === t;
      if (t.slice(-2) === '/*') return type.indexOf(t.slice(0, -1)) === 0;
      return type === t;
    });
  };

  /* ---------- form fields ---------- */
  /* def: {id,type,label,value,placeholder,rows,min,max,step,options,hint,unit,mono,wide,show} */
  h.field = function (def, onChange) {
    var type = def.type || 'text', input, wrap, getter, setter, extra = null;
    var id = 'f-' + def.id + '-' + h.uid();
    var fire = function () { if (onChange) onChange(def.id); };

    function opts(list) {
      return list.map(function (o) {
        var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o;
        return [String(v), String(l)];
      });
    }

    if (type === 'textarea') {
      input = h.el('textarea', { id: id, rows: def.rows || 8, placeholder: def.placeholder || '', spellcheck: def.spellcheck ? 'true' : 'false', class: def.mono ? 'mono' : '' });
      input.value = def.value == null ? '' : def.value;
      input.addEventListener('input', fire);
      getter = function () { return input.value; };
      setter = function (v) { input.value = v == null ? '' : v; };
    } else if (type === 'select') {
      input = h.el('select', { id: id });
      opts(def.options || []).forEach(function (o) { input.appendChild(h.el('option', { value: o[0], text: o[1] })); });
      if (def.value != null) input.value = String(def.value);
      input.addEventListener('change', fire);
      getter = function () { return input.value; };
      setter = function (v) { input.value = String(v); };
    } else if (type === 'checkbox') {
      input = h.el('input', { id: id, type: 'checkbox' });
      input.checked = !!def.value;
      input.addEventListener('change', fire);
      getter = function () { return input.checked; };
      setter = function (v) { input.checked = !!v; };
    } else if (type === 'radio') {
      var name = 'r-' + id;
      var list = opts(def.options || []);
      var box = h.el('div', { class: 'seg', role: 'radiogroup', 'aria-label': def.label || def.id });
      var inputs = list.map(function (o, i) {
        var rid = id + '-' + i;
        var r = h.el('input', { type: 'radio', name: name, id: rid, value: o[0] });
        r.addEventListener('change', fire);
        box.appendChild(r);
        box.appendChild(h.el('label', { for: rid, text: o[1] }));
        return r;
      });
      var initial = def.value != null ? String(def.value) : list.length ? list[0][0] : '';
      inputs.forEach(function (r) { r.checked = r.value === initial; });
      input = box;
      getter = function () { var c = inputs.filter(function (r) { return r.checked; })[0]; return c ? c.value : ''; };
      setter = function (v) { inputs.forEach(function (r) { r.checked = r.value === String(v); }); };
    } else if (type === 'range') {
      input = h.el('input', { id: id, type: 'range', min: def.min != null ? def.min : 0, max: def.max != null ? def.max : 100, step: def.step || 1 });
      input.value = def.value != null ? def.value : 50;
      var out = h.el('output', { class: 'range-val', for: id });
      var upd = function () { out.textContent = input.value + (def.unit ? ' ' + def.unit : ''); };
      upd();
      input.addEventListener('input', function () { upd(); fire(); });
      extra = out;
      getter = function () { return parseFloat(input.value); };
      setter = function (v) { input.value = v; upd(); };
    } else if (type === 'number') {
      input = h.el('input', { id: id, type: 'number', inputmode: 'decimal', placeholder: def.placeholder || '', min: def.min, max: def.max, step: def.step || 'any' });
      if (def.value != null) input.value = def.value;
      input.addEventListener('input', fire);
      getter = function () { return input.value === '' ? NaN : parseFloat(input.value); };
      setter = function (v) { input.value = v == null || (typeof v === 'number' && isNaN(v)) ? '' : v; };
    } else {
      input = h.el('input', { id: id, type: type, placeholder: def.placeholder || '', autocomplete: 'off', spellcheck: 'false', min: def.min, max: def.max, step: def.step, maxlength: def.maxlength, class: def.mono ? 'mono' : '' });
      if (type === 'color') input.value = def.value || '#0f766e';
      else if (def.value != null) input.value = def.value;
      input.addEventListener('input', fire);
      getter = function () { return input.value; };
      setter = function (v) { input.value = v == null ? '' : v; };
    }

    var isCheck = type === 'checkbox';
    var labelEl = def.label ? h.el('label', { class: 'lbl', for: type === 'radio' ? null : id, text: isCheck ? null : def.label }) : null;
    if (isCheck) {
      wrap = h.el('div', { class: 'field check' + (def.wide ? ' wide' : '') },
        h.el('label', { class: 'checkline', for: id }, input, h.el('span', { text: def.label || '' })),
        def.hint ? h.el('div', { class: 'hint', text: def.hint }) : null);
    } else {
      var control = h.el('div', { class: 'ctl' }, input, extra, def.unit && type !== 'range' ? h.el('span', { class: 'unit', text: def.unit }) : null);
      wrap = h.el('div', { class: 'field t-' + type + (def.wide || type === 'textarea' ? ' wide' : '') },
        labelEl, control, def.hint ? h.el('div', { class: 'hint', text: def.hint }) : null);
    }
    return { id: def.id, wrap: wrap, input: input, get: getter, set: function (v) { setter(v); }, def: def };
  };

  h.form = function (fields, onChange) {
    var map = {}, order = [];
    var el = h.el('div', { class: 'form' });
    var refresh = function () {
      var vals = values();
      order.forEach(function (f) {
        if (typeof f.def.show === 'function') {
          var vis = !!f.def.show(vals);
          f.wrap.hidden = !vis;
        }
      });
    };
    var values = function () {
      var o = {};
      order.forEach(function (f) { o[f.id] = f.get(); });
      return o;
    };
    (fields || []).forEach(function (d) {
      var f = h.field(d, function (id) { refresh(); if (onChange) onChange(id); });
      map[d.id] = f; order.push(f); el.appendChild(f.wrap);
    });
    refresh();
    return {
      el: el, fields: map, values: values, refresh: refresh,
      set: function (o) { Object.keys(o).forEach(function (k) { if (map[k]) map[k].set(o[k]); }); refresh(); }
    };
  };

  /* ---------- results ---------- */
  h.btn = function (label, onClick, cls) {
    return h.el('button', { type: 'button', class: 'btn ' + (cls || ''), on: { click: onClick } }, label);
  };

  /* res: string | {text} | {html} | {stats} | {table} | {error} | {note} | {blob,filename} | {parts:[...]} */
  h.renderResult = function (res, host, def) {
    h.clear(host);
    if (res == null || res === '') { host.classList.add('empty'); return; }
    host.classList.remove('empty');
    var parts = res && res.parts ? res.parts : [res];
    parts.forEach(function (p) { if (p != null && p !== '') host.appendChild(renderPart(p, def || {})); });
    if (!host.firstChild) host.classList.add('empty');
  };
  function renderPart(p, def) {
    if (typeof p === 'string') p = { text: p };
    if (p.error) return h.el('div', { class: 'msg err', role: 'alert', text: p.error });
    if (p.note) return h.el('div', { class: 'msg ' + (p.kind || 'info'), text: p.note });
    var box = h.el('div', { class: 'part' });
    if (p.title) box.appendChild(h.el('h3', { class: 'part-title', text: p.title }));
    if (p.text != null) {
      var ta = h.el('textarea', { class: 'out-text' + (p.mono === false ? '' : ' mono'), readOnly: true, rows: Math.min(18, Math.max(3, String(p.text).split('\n').length + 1)), 'aria-label': 'Result' });
      ta.value = p.text;
      box.appendChild(ta);
      var bar = h.el('div', { class: 'actions' });
      bar.appendChild(h.btn('Copy', function () { h.copy(p.text); }, 'sm'));
      if (def.download !== false && String(p.text).length > 0) {
        bar.appendChild(h.btn('Download', function () {
          h.download(p.text, p.filename || (def.id || 'result') + '.' + (def.ext || 'txt'), p.mime);
        }, 'sm ghost'));
      }
      box.appendChild(bar);
    }
    if (p.html != null) box.appendChild(h.el('div', { class: 'html-out', html: p.html }));
    if (p.stats) {
      var g = h.el('div', { class: 'stats' });
      p.stats.forEach(function (s) {
        g.appendChild(h.el('div', { class: 'stat' }, h.el('div', { class: 'stat-v', text: String(s[1]) }), h.el('div', { class: 'stat-k', text: String(s[0]) })));
      });
      box.appendChild(g);
    }
    if (p.table) {
      var t = h.el('table', { class: 'tbl' });
      if (p.table.head) t.appendChild(h.el('thead', null, h.el('tr', null, p.table.head.map(function (c) { return h.el('th', { text: String(c) }); }))));
      var tb = h.el('tbody');
      p.table.rows.forEach(function (r) { tb.appendChild(h.el('tr', null, r.map(function (c) { return h.el('td', { text: String(c) }); }))); });
      t.appendChild(tb);
      box.appendChild(h.el('div', { class: 'tbl-wrap' }, t));
    }
    if (p.blob) {
      var fn = p.filename || 'result';
      box.appendChild(h.el('div', { class: 'actions' }, h.btn('Download ' + fn, function () { h.download(p.blob, fn); }, 'primary')));
    }
    if (p.el instanceof Node) box.appendChild(p.el);
    return box;
  }

  /* ---------- declarative tool: fields + run() ---------- */
  h.mountSimple = function (def, root) {
    var out = h.el('div', { class: 'result empty', 'aria-live': 'polite' });
    var live = def.live !== undefined ? def.live : !def.button;
    var seq = 0;
    var form;
    var run = function () {
      var my = ++seq;
      var vals = form.values();
      Promise.resolve().then(function () { return def.run(vals, h); }).then(function (res) {
        if (my === seq) h.renderResult(res, out, def);
      }, function (e) {
        if (my === seq) h.renderResult({ error: (e && e.message) || String(e) }, out, def);
      });
    };
    var trigger = live ? h.debounce(run, 100) : null;
    form = h.form(def.fields, trigger);
    var layout = h.el('div', { class: 'simple ' + (def.split ? 'split' : '') });
    var left = h.el('div', { class: 'pane in' }, form.el);
    var actions = h.el('div', { class: 'actions' });
    if (!live) actions.appendChild(h.btn(def.button || 'Run', run, 'primary'));
    if (def.sample) {
      actions.appendChild(h.btn('Try an example', function () { form.set(def.sample); run(); }, 'ghost sm'));
    }
    actions.appendChild(h.btn('Reset', function () {
      var init = {};
      (def.fields || []).forEach(function (f) { init[f.id] = f.value != null ? f.value : (f.type === 'checkbox' ? false : ''); });
      form.set(init); h.renderResult(null, out); if (live) run();
    }, 'ghost sm'));
    left.appendChild(actions);
    layout.appendChild(left);
    layout.appendChild(h.el('div', { class: 'pane res' }, out));
    root.appendChild(layout);
    if (live) run();
    return { form: form, run: run };
  };

  /* ---------- drop zone ---------- */
  h.drop = function (o) {
    var input = h.el('input', { type: 'file', class: 'sr', accept: o.accept || '', multiple: !!o.multiple, tabindex: '-1', 'aria-hidden': 'true' });
    var zone = h.el('div', { class: 'drop', tabindex: '0', role: 'button', 'aria-label': o.label || 'Choose files' },
      h.el('div', { class: 'drop-ico', html: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0l-4 4m4-4l4 4"/><path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3"/></svg>' }),
      h.el('div', { class: 'drop-t', text: o.label || (o.multiple ? 'Choose files or drop them here' : 'Choose a file or drop it here') }),
      h.el('div', { class: 'drop-s', text: o.sub || 'Processed on your device. Nothing is uploaded.' }), input);
    function take(list) {
      var arr = Array.prototype.slice.call(list || []);
      var ok = arr.filter(function (f) { return h.matchesAccept(f, o.accept); });
      if (ok.length < arr.length) h.toast((arr.length - ok.length) + ' file(s) skipped: unsupported type', 'err');
      if (!ok.length) return;
      o.onFiles(o.multiple ? ok : [ok[0]]);
    }
    zone.addEventListener('click', function () { input.click(); });
    zone.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', function () { take(input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('over'); }); });
    zone.addEventListener('drop', function (e) { take(e.dataTransfer && e.dataTransfer.files); });
    if (o.paste !== false) {
      document.addEventListener('paste', function (e) {
        var items = e.clipboardData && e.clipboardData.files;
        if (items && items.length && !/^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName)) take(items);
      });
    }
    zone.addFiles = take;
    return zone;
  };

  /* ---------- file-based tool: files in -> processed files out ---------- */
  /* def.files = {accept, multiple, maxMB, reorder, label, sub}
     def.process(file, opts, h, ctx) -> result | [results]      (one call per file)
     def.processAll(files, opts, h, ctx) -> result | [results]  (one call for all files, e.g. merge)
     result = {blob, name, info?, text?, filename?}  ctx = {index,total,progress(frac)} */
  h.mountFiles = function (def, root) {
    var cfg = def.files || {};
    var files = [];
    var urls = [], fileUrls = [];
    var drop = h.drop({
      accept: cfg.accept, multiple: cfg.multiple !== false, label: cfg.label, sub: cfg.sub,
      onFiles: function (list) {
        var maxMB = cfg.maxMB || 300;
        list.forEach(function (f) {
          if (f.size > maxMB * 1048576) { h.toast(f.name + ' is larger than ' + maxMB + ' MB and was skipped', 'err'); return; }
          if (cfg.multiple === false) files = [f]; else files.push(f);
        });
        paintFiles(); clearResults();
        if (def.autoRun && files.length) run();
      }
    });
    var listEl = h.el('div', { class: 'files' });
    var form = def.fields && def.fields.length ? h.form(def.fields) : null;
    var progress = h.el('div', { class: 'progress', hidden: true }, h.el('div', { class: 'bar' }));
    var status = h.el('div', { class: 'status', 'aria-live': 'polite' });
    var results = h.el('div', { class: 'results' });
    var runBtn = h.btn(def.button || 'Process', function () { run(); }, 'primary');
    var clearBtn = h.btn('Clear all', function () { files = []; paintFiles(); clearResults(); }, 'ghost');
    var actions = h.el('div', { class: 'actions sticky-actions' }, runBtn, clearBtn);

    function revokeAll() { urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; }
    function revokeFiles() { fileUrls.forEach(function (u) { URL.revokeObjectURL(u); }); fileUrls = []; }
    function clearResults() { revokeAll(); h.clear(results); status.textContent = ''; progress.hidden = true; }
    function paintFiles() {
      revokeFiles();
      h.clear(listEl);
      files.forEach(function (f, i) {
        var thumb = h.el('div', { class: 'thumb' });
        if (/^image\//.test(f.type) && /^image\/(png|jpe?g|webp|gif|svg\+xml|bmp|avif)$/.test(f.type)) {
          var u = URL.createObjectURL(f); fileUrls.push(u);
          thumb.appendChild(h.el('img', { src: u, alt: '', loading: 'lazy' }));
        } else thumb.textContent = (h.extOf(f.name) || 'file').slice(0, 4).toUpperCase();
        var row = h.el('div', { class: 'frow' }, thumb,
          h.el('div', { class: 'fmeta' }, h.el('div', { class: 'fname', text: f.name }), h.el('div', { class: 'fsize', text: h.bytes(f.size) })),
          h.el('div', { class: 'fbtns' },
            cfg.reorder && files.length > 1 ? h.btn('↑', function () { if (i > 0) { var t = files[i - 1]; files[i - 1] = files[i]; files[i] = t; paintFiles(); } }, 'icon') : null,
            cfg.reorder && files.length > 1 ? h.btn('↓', function () { if (i < files.length - 1) { var t = files[i + 1]; files[i + 1] = files[i]; files[i] = t; paintFiles(); } }, 'icon') : null,
            h.btn('✕', function () { files.splice(i, 1); paintFiles(); clearResults(); }, 'icon danger')));
        row.querySelectorAll('button').forEach(function (b, k) {
          var lbl = b.textContent === '↑' ? 'Move up' : b.textContent === '↓' ? 'Move down' : 'Remove ' + f.name;
          b.setAttribute('aria-label', lbl); b.title = lbl;
        });
        listEl.appendChild(row);
      });
      var has = files.length > 0;
      actions.hidden = !has;
      if (cfg.multiple === false) drop.hidden = false;
    }
    paintFiles();

    var running = false;
    function normalize(r) {
      if (r == null) return [];
      if (Array.isArray(r)) return r.filter(Boolean);
      return [r];
    }
    async function run() {
      if (running) return;
      if (!files.length) { h.toast('Add a file first', 'err'); return; }
      running = true; runBtn.disabled = true; clearResults();
      progress.hidden = false;
      var bar = progress.firstChild; bar.style.width = '2%';
      var outs = [], errors = [];
      var opts = form ? form.values() : {};
      var total = files.length;
      var setP = function (frac) { bar.style.width = Math.max(2, Math.min(100, frac * 100)) + '%'; };
      try {
        if (def.processAll) {
          status.textContent = 'Working…';
          var r = await def.processAll(files.slice(), opts, h, { total: total, progress: setP, status: function (s) { status.textContent = s; } });
          outs = normalize(r);
        } else {
          for (var i = 0; i < files.length; i++) {
            status.textContent = 'Processing ' + (i + 1) + ' of ' + total + ': ' + files[i].name;
            try {
              var r2 = await def.process(files[i], opts, h, { index: i, total: total, progress: function (fr) { setP((i + fr) / total); }, status: function (s) { status.textContent = s; } });
              normalize(r2).forEach(function (o) { o.source = files[i].name; outs.push(o); });
            } catch (e) { errors.push({ file: files[i].name, msg: (e && e.message) || String(e) }); }
            setP((i + 1) / total);
            await h.sleep(0);
          }
        }
      } catch (e) {
        errors.push({ file: '', msg: (e && e.message) || String(e) });
      }
      running = false; runBtn.disabled = false;
      progress.hidden = true; status.textContent = '';
      paintResults(outs, errors);
    }
    function paintResults(outs, errors) {
      h.clear(results);
      errors.forEach(function (e) { results.appendChild(h.el('div', { class: 'msg err', role: 'alert', text: (e.file ? e.file + ': ' : '') + e.msg })); });
      if (!outs.length && !errors.length) results.appendChild(h.el('div', { class: 'msg info', text: 'Nothing was produced.' }));
      if (!outs.length) return;
      var head = h.el('div', { class: 'res-head' }, h.el('h3', { text: outs.length > 1 ? outs.length + ' results ready' : 'Your result is ready' }));
      var ok = outs.filter(function (o) { return o.blob; });
      if (ok.length > 1) {
        head.appendChild(h.btn('Download all (ZIP)', async function (ev) {
          var b = ev.currentTarget; b.disabled = true;
          try {
            var JSZip = await h.zip(), z = new JSZip(), seen = {};
            ok.forEach(function (o) {
              var n = o.name || 'file', k = n, c = 1;
              while (seen[k]) { c++; k = n.replace(/(\.[^.]*)?$/, '-' + c + '$1'); }
              seen[k] = 1; z.file(k, o.blob);
            });
            var zb = await z.generateAsync({ type: 'blob' });
            h.download(zb, (def.id || 'files') + '.zip');
          } catch (e) { h.toast('Could not build the ZIP file', 'err'); }
          b.disabled = false;
        }, 'primary'));
      }
      results.appendChild(head);
      outs.forEach(function (o) {
        var row = h.el('div', { class: 'rrow' });
        var thumb = h.el('div', { class: 'thumb' });
        if (o.blob && /^image\/(png|jpe?g|webp|gif|svg\+xml|bmp)/.test(o.blob.type)) {
          var u = URL.createObjectURL(o.blob); urls.push(u);
          thumb.appendChild(h.el('img', { src: u, alt: '' }));
        } else thumb.textContent = (h.extOf(o.name || '') || 'out').slice(0, 4).toUpperCase();
        var meta = h.el('div', { class: 'fmeta' }, h.el('div', { class: 'fname', text: o.name || 'result' }),
          h.el('div', { class: 'fsize', text: o.info || (o.blob ? h.bytes(o.blob.size) : '') }));
        row.appendChild(thumb); row.appendChild(meta);
        var b = h.el('div', { class: 'fbtns' });
        if (o.blob) b.appendChild(h.btn('Download', function () { h.download(o.blob, o.name || 'result'); }, 'sm primary'));
        if (o.text != null) b.appendChild(h.btn('Copy', function () { h.copy(o.text); }, 'sm'));
        if (o.text != null) b.appendChild(h.btn('Download .txt', function () { h.download(o.text, o.name || 'result.txt'); }, 'sm ghost'));
        row.appendChild(b);
        results.appendChild(row);
        if (o.text != null) {
          var ta = h.el('textarea', { class: 'out-text mono', readOnly: true, rows: 10 });
          ta.value = o.text; results.appendChild(ta);
        }
      });
      if (def.afterResult) def.afterResult(outs, results, h);
    }

    root.appendChild(drop);
    root.appendChild(listEl);
    if (form) root.appendChild(h.el('div', { class: 'opts' }, form.el));
    root.appendChild(actions);
    root.appendChild(progress);
    root.appendChild(status);
    root.appendChild(results);
    return { get files() { return files; }, run: run, addFiles: drop.addFiles, form: form };
  };

  /* ---------- mount ---------- */
  h.mount = function (def, root) {
    h.clear(root);
    try {
      if (def.init) return def.init(root, h);
      if (def.files) return h.mountFiles(def, root);
      return h.mountSimple(def, root);
    } catch (e) {
      root.appendChild(h.el('div', { class: 'msg err', role: 'alert', text: 'This tool failed to start: ' + ((e && e.message) || e) }));
      if (window.console) console.error(e);
    }
  };
})();
