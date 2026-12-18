/* Site chrome: theme, menu, search, recently used, tool mounting. Loaded on every page. */
(function () {
  'use strict';
  var root = document.documentElement;
  var ROOT = root.getAttribute('data-root') || '';

  /* theme */
  var themeBtn = document.getElementById('theme-btn');
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    if (themeBtn) themeBtn.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
  }
  if (themeBtn) {
    applyTheme(root.getAttribute('data-theme') || 'light');
    themeBtn.addEventListener('click', function () {
      var t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      applyTheme(t);
      try { localStorage.setItem('theme', t); } catch (e) { /* ignore */ }
    });
  }

  /* mobile menu */
  var menuBtn = document.getElementById('menu-btn'), nav = document.getElementById('nav');
  if (menuBtn && nav) {
    menuBtn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* search over tools-index.json */
  var index = null, indexP = null;
  function loadIndex() {
    if (!indexP) {
      indexP = fetch(ROOT + 'assets/tools-index.json').then(function (r) { return r.json(); }).then(function (d) { index = d; return d; }).catch(function () { index = []; return index; });
    }
    return indexP;
  }
  function score(t, q, words) {
    var name = t.n.toLowerCase(), hay = (t.n + ' ' + t.k + ' ' + t.d).toLowerCase();
    var s = 0;
    if (name === q) s += 100;
    else if (name.indexOf(q) === 0) s += 60;
    else if (name.indexOf(q) > -1) s += 40;
    var all = words.every(function (w) { return hay.indexOf(w) > -1; });
    if (!all && s === 0) return 0;
    words.forEach(function (w) { if (name.indexOf(w) > -1) s += 8; else if (hay.indexOf(w) > -1) s += 3; });
    return s + (t.f ? 2 : 0);
  }
  function search(q) {
    q = q.trim().toLowerCase();
    if (!q) return [];
    var words = q.split(/\s+/);
    return index.map(function (t) { return { t: t, s: score(t, q, words) }; })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s; });
  }
  function wireSearch(input, box) {
    var active = -1;
    function items() { return Array.prototype.slice.call(box.querySelectorAll('a')); }
    function paint(list, q) {
      box.innerHTML = '';
      if (!q) { box.hidden = true; return; }
      if (!list.length) {
        var n = document.createElement('div'); n.className = 'none'; n.textContent = 'No tool found for “' + q + '”.'; box.appendChild(n);
      }
      list.slice(0, 8).forEach(function (x) {
        var a = document.createElement('a');
        a.href = ROOT + x.t.i + '/';
        var s = document.createElement('span'); s.textContent = x.t.n;
        var sm = document.createElement('small'); sm.textContent = x.t.c;
        a.appendChild(s); a.appendChild(sm); box.appendChild(a);
      });
      box.hidden = false; active = -1;
    }
    input.addEventListener('input', function () {
      loadIndex().then(function () { paint(search(input.value), input.value.trim()); });
    });
    input.addEventListener('focus', function () { loadIndex(); });
    input.addEventListener('keydown', function (e) {
      var it = items();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!it.length) return;
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + it.length) % it.length;
        it.forEach(function (a, i) { a.classList.toggle('on', i === active); });
      } else if (e.key === 'Enter') {
        var target = it[active] || it[0];
        if (target) { e.preventDefault(); location.href = target.href; }
      } else if (e.key === 'Escape') { box.hidden = true; input.blur(); }
    });
    document.addEventListener('click', function (e) { if (!box.contains(e.target) && e.target !== input) box.hidden = true; });
  }
  var hs = document.getElementById('hdr-q'), hb = document.getElementById('hdr-suggest');
  if (hs && hb) wireSearch(hs, hb);
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName) && !(e.target && e.target.isContentEditable)) {
      var q = document.getElementById('home-q') || hs;
      if (q) { e.preventDefault(); q.focus(); }
    }
  });

  /* home page: live filter + recently used */
  var homeQ = document.getElementById('home-q');
  if (homeQ) {
    var cards = Array.prototype.slice.call(document.querySelectorAll('[data-s]'));
    var sections = Array.prototype.slice.call(document.querySelectorAll('[data-sec]'));
    var none = document.getElementById('no-results');
    var apply = function () {
      var q = homeQ.value.trim().toLowerCase(), words = q.split(/\s+/).filter(Boolean), shown = 0;
      cards.forEach(function (c) {
        var ok = !words.length || words.every(function (w) { return c.getAttribute('data-s').indexOf(w) > -1; });
        c.hidden = !ok; if (ok) shown++;
      });
      sections.forEach(function (s) {
        var any = Array.prototype.some.call(s.querySelectorAll('[data-s]'), function (c) { return !c.hidden; });
        s.hidden = !any;
      });
      var fe = document.getElementById('featured-sec');
      if (fe) fe.hidden = !!words.length;
      var rc = document.getElementById('recent-sec');
      if (rc && words.length) rc.hidden = true; else if (rc && rc.getAttribute('data-has')) rc.hidden = false;
      if (none) none.hidden = shown > 0;
    };
    homeQ.addEventListener('input', apply);
    var rec = [];
    try { rec = JSON.parse(localStorage.getItem('recent') || '[]'); } catch (e) { rec = []; }
    var recSec = document.getElementById('recent-sec');
    if (recSec && rec.length) {
      loadIndex().then(function (idx) {
        var map = {}; idx.forEach(function (t) { map[t.i] = t; });
        var grid = recSec.querySelector('.grid'), n = 0;
        rec.forEach(function (id) {
          var t = map[id]; if (!t || n >= 6) return; n++;
          var src = document.querySelector('a.card[data-id="' + id + '"]');
          if (src) { var c = src.cloneNode(true); c.removeAttribute('data-s'); grid.appendChild(c); }
        });
        if (n) { recSec.hidden = false; recSec.setAttribute('data-has', '1'); }
      });
    }
  }

  /* tool page: mount */
  var id = document.body.getAttribute('data-tool');
  if (id) {
    var host = document.getElementById('tool-root');
    var def = window.ToolHub && window.ToolHub.byId[id];
    if (def && host) {
      var rec2 = [];
      try { rec2 = JSON.parse(localStorage.getItem('recent') || '[]'); } catch (e) { rec2 = []; }
      rec2 = [id].concat(rec2.filter(function (x) { return x !== id; })).slice(0, 12);
      try { localStorage.setItem('recent', JSON.stringify(rec2)); } catch (e) { /* ignore */ }
      window.ToolHub.kit.mount(def, host);
      document.body.setAttribute('data-ready', '1');
    } else if (host) {
      host.innerHTML = '<div class="msg err">This tool could not be loaded. Please refresh the page.</div>';
    }
  }
})();
