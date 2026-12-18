/* Generators, timers and everyday utilities. */
(function () {
  'use strict';
  var tool = window.ToolHub.tool;

  function beep(times) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext, c = new AC(), t = c.currentTime + 0.02;
      for (var i = 0; i < (times || 3); i++) {
        var o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; o.connect(g); g.connect(c.destination);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
        o.start(t); o.stop(t + 0.32); t += 0.45;
      }
    } catch (e) { /* sound is optional */ }
  }
  function rnd(max) { var lim = Math.floor(4294967296 / max) * max, x = new Uint32Array(1); do { crypto.getRandomValues(x); } while (x[0] >= lim); return x[0] % max; }
  function pad(n) { return String(n).padStart(2, '0'); }
  function hms(ms) { var s = Math.max(0, Math.round(ms / 1000)), hh = Math.floor(s / 3600); return (hh ? pad(hh) + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); }

  tool({
    id: 'password-generator', cat: 'gen', featured: true,
    name: 'Password Generator',
    desc: 'Create strong random passwords or memorable passphrases with the length and character types you choose. Never sent anywhere.',
    kw: ['password generator', 'strong password', 'random password', 'passphrase generator'],
    about: 'Generate passwords using your browser built-in cryptographic random generator, the same source used by security software. Choose length from 6 to 128, pick which character types to include and exclude look-alike characters such as O and 0. The passwords are created on your device and are never stored or transmitted.',
    howto: ['Set the length and the character types.', 'Press Generate for a new batch.', 'Copy one and store it in a password manager.'],
    faq: [
      { q: 'Is a generated password safe to use?', a: 'Yes. It comes from crypto.getRandomValues, which is designed for security use. Nothing is sent to a server, so nobody else sees it.' },
      { q: 'How long should a password be?', a: 'Use at least 14 characters with mixed types, or a passphrase of five or more random words. Longer is stronger than more symbols.' }
    ],
    fields: [
      { id: 'len', type: 'range', label: 'Length', min: 6, max: 128, value: 16 },
      { id: 'up', type: 'checkbox', label: 'Uppercase A-Z', value: true },
      { id: 'lo', type: 'checkbox', label: 'Lowercase a-z', value: true },
      { id: 'di', type: 'checkbox', label: 'Digits 0-9', value: true },
      { id: 'sy', type: 'checkbox', label: 'Symbols !@#$%', value: true },
      { id: 'amb', type: 'checkbox', label: 'Avoid look-alike characters (O 0 l 1 I)' },
      { id: 'n', type: 'number', label: 'How many passwords', value: 3, min: 1, max: 20 }
    ],
    button: 'Generate',
    run: function (v, h) {
      var amb = v.amb ? /[O0l1I|]/g : null, sets = [];
      var add = function (on, s) { if (on) sets.push(amb ? s.replace(amb, '') : s); };
      add(v.up, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'); add(v.lo, 'abcdefghijklmnopqrstuvwxyz'); add(v.di, '0123456789'); add(v.sy, '!@#$%^&*()-_=+[]{};:,.?/');
      if (!sets.length) return { error: 'Select at least one character type.' };
      var len = Math.min(128, Math.max(6, Math.floor(v.len) || 16)); if (len < sets.length) len = sets.length;
      var all = sets.join(''), n = Math.min(20, Math.max(1, Math.floor(v.n) || 1)), out = [];
      for (var k = 0; k < n; k++) {
        var p = sets.map(function (s) { return s[rnd(s.length)]; });
        while (p.length < len) p.push(all[rnd(all.length)]);
        for (var i = p.length - 1; i > 0; i--) { var j = rnd(i + 1), t = p[i]; p[i] = p[j]; p[j] = t; }
        out.push(p.join(''));
      }
      var bits = Math.floor(len * Math.log(all.length) / Math.LN2), label = bits >= 100 ? 'Very strong' : bits >= 70 ? 'Strong' : bits >= 50 ? 'Fair' : 'Weak';
      return { parts: [{ stats: [['Strength', label], ['Entropy', '~' + bits + ' bits'], ['Length', len]] }, { text: out.join('\n') }] };
    }
  });

  tool({
    id: 'password-strength-checker', cat: 'gen',
    name: 'Password Strength Checker',
    desc: 'Test how strong a password is, see an estimated crack time and get tips. Runs locally, so your password is never sent.',
    kw: ['password strength', 'password checker', 'how strong is my password', 'password entropy'],
    about: 'Type a password to get an instant estimate of its strength based on length, the mix of character types and common weak patterns such as 123456 or password. The estimate is calculated locally in your browser and the text you type is not stored or sent anywhere.',
    howto: ['Type or paste the password.', 'Read the rating and estimated crack time.', 'Follow the tips to make it stronger.'],
    faq: [
      { q: 'Is it safe to type a real password here?', a: 'Nothing is uploaded and nothing is saved, but as a good habit test a similar password rather than one you use today.' },
      { q: 'How is the crack time estimated?', a: 'It assumes an attacker making ten billion guesses per second against random characters. Real attacks on common passwords are far faster, which is why weak patterns lower the score.' }
    ],
    fields: [{ id: 'pw', type: 'text', label: 'Password', placeholder: 'Type a password to test' }],
    run: function (v, h) {
      var p = v.pw; if (!p) return null;
      var pool = 0; if (/[a-z]/.test(p)) pool += 26; if (/[A-Z]/.test(p)) pool += 26; if (/\d/.test(p)) pool += 10; if (/[^A-Za-z0-9]/.test(p)) pool += 32;
      var bits = p.length * Math.log(pool || 1) / Math.LN2, tips = [];
      var common = /^(123456|password|qwerty|abc123|111111|iloveyou|admin|letmein|welcome|12345678|123456789|pakistan)/i;
      if (common.test(p)) { bits = Math.min(bits, 20); tips.push('This starts with a very common password. Attackers try these first.'); }
      if (/(.)\1{2,}/.test(p)) { bits -= 8; tips.push('Avoid repeating the same character.'); }
      if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|qwer|asdf)/i.test(p)) { bits -= 8; tips.push('Avoid keyboard or number sequences.'); }
      if (p.length < 12) tips.push('Use 12 or more characters.');
      if (!/[A-Z]/.test(p) || !/[a-z]/.test(p)) tips.push('Mix upper and lower case letters.');
      if (!/\d/.test(p)) tips.push('Add a few digits.'); if (!/[^A-Za-z0-9]/.test(p)) tips.push('Add a symbol or two.');
      bits = Math.max(0, bits);
      var secs = Math.pow(2, bits) / 2 / 1e10, t;
      if (secs < 1) t = 'less than a second'; else if (secs < 60) t = Math.round(secs) + ' seconds'; else if (secs < 3600) t = Math.round(secs / 60) + ' minutes'; else if (secs < 86400) t = Math.round(secs / 3600) + ' hours'; else if (secs < 31536000) t = Math.round(secs / 86400) + ' days'; else if (secs < 31536000 * 1e6) t = h.num(secs / 31536000, 0) + ' years'; else t = 'millions of years or more';
      var label = bits < 28 ? 'Very weak' : bits < 40 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Strong' : 'Very strong';
      return { parts: [{ stats: [['Rating', label], ['Entropy', '~' + Math.round(bits) + ' bits'], ['Length', p.length], ['Estimated crack time', t]] }, tips.length ? { html: '<ul>' + tips.map(function (x) { return '<li>' + h.esc(x) + '</li>'; }).join('') + '</ul>' } : { note: 'No obvious weaknesses found.', kind: 'ok' }] };
    }
  });

  tool({
    id: 'qr-code-generator', cat: 'gen', featured: true,
    name: 'QR Code Generator',
    desc: 'Make a QR code for a link, text, Wi-Fi login, phone number or email. Download as PNG or SVG with no watermark or expiry.',
    kw: ['qr code generator', 'qr code maker', 'wifi qr code', 'url to qr', 'free qr code'],
    about: 'Create a QR code that never expires and carries no watermark, because it is drawn on your device and contains your data directly rather than a tracking redirect. Choose link, plain text, Wi-Fi, email or phone, set the colours and error correction, and download a sharp PNG or a scalable SVG for printing.',
    howto: ['Choose what the code should contain and fill in the details.', 'Adjust size, colours and error correction if you like.', 'Download the PNG or SVG.'],
    faq: [
      { q: 'Will the QR code stop working after some time?', a: 'No. The data is stored inside the code itself, not on a server, so it works as long as the printed or saved image is readable.' },
      { q: 'Which error correction level should I use?', a: 'Medium suits most uses. Choose High if you place a logo over the code or expect the print to get scratched, but note it makes the code denser.' }
    ],
    init: function (root, h) {
      var type = h.field({ id: 'type', type: 'select', label: 'Content type', value: 'url', options: [['url', 'Website link'], ['text', 'Plain text'], ['wifi', 'Wi-Fi network'], ['email', 'Email'], ['tel', 'Phone number']] }, function () { sync(); draw(); });
      var f = {
        url: h.field({ id: 'url', type: 'text', label: 'Link', value: 'https://example.com' }, draw), text: h.field({ id: 'text', type: 'textarea', label: 'Text', rows: 4 }, draw),
        ssid: h.field({ id: 'ssid', type: 'text', label: 'Network name (SSID)' }, draw), pass: h.field({ id: 'pass', type: 'text', label: 'Password' }, draw),
        sec: h.field({ id: 'sec', type: 'select', label: 'Security', value: 'WPA', options: [['WPA', 'WPA/WPA2/WPA3'], ['WEP', 'WEP'], ['nopass', 'None']] }, draw),
        to: h.field({ id: 'to', type: 'email', label: 'Email address' }, draw), subj: h.field({ id: 'subj', type: 'text', label: 'Subject (optional)' }, draw),
        tel: h.field({ id: 'tel', type: 'text', label: 'Phone number', placeholder: '+923001234567' }, draw)
      };
      var groups = { url: ['url'], text: ['text'], wifi: ['ssid', 'pass', 'sec'], email: ['to', 'subj'], tel: ['tel'] };
      var size = h.field({ id: 'size', type: 'range', label: 'Image size', min: 200, max: 1200, step: 50, value: 512, unit: 'px' }, draw);
      var ec = h.field({ id: 'ec', type: 'select', label: 'Error correction', value: 'M', options: [['L', 'Low'], ['M', 'Medium'], ['Q', 'Quartile'], ['H', 'High']] }, draw);
      var fg = h.field({ id: 'fg', type: 'color', label: 'Code colour', value: '#0f172a' }, draw), bg = h.field({ id: 'bg', type: 'color', label: 'Background', value: '#ffffff' }, draw);
      var canvas = h.el('canvas', { 'aria-label': 'QR code preview', id: 'qr-canvas' }), stage = h.el('div', { class: 'stage' }, canvas), msg = h.el('div', { class: 'msg err', role: 'alert' }); msg.hidden = true;
      var svgBtn = h.btn('Download SVG', function () { if (last) h.download(last.svg, 'qr-code.svg', 'image/svg+xml'); }, 'ghost'), last = null;
      var pngBtn = h.btn('Download PNG', function () { canvas.toBlob(function (b) { if (b) h.download(b, 'qr-code.png', 'image/png'); }); }, 'primary');
      function sync() { Object.keys(groups).forEach(function (k) { groups[k].forEach(function (id) { f[id].wrap.hidden = k !== type.get(); }); }); }
      function payload() {
        var t = type.get(), esc = function (s) { return s.replace(/([\\;,:"])/g, '\\$1'); };
        if (t === 'url') { var u = f.url.get().trim(); return u && !/^[a-z][a-z0-9+.-]*:/i.test(u) ? 'https://' + u : u; }
        if (t === 'text') return f.text.get();
        if (t === 'wifi') return f.ssid.get() ? 'WIFI:T:' + f.sec.get() + ';S:' + esc(f.ssid.get()) + ';P:' + (f.sec.get() === 'nopass' ? '' : esc(f.pass.get())) + ';;' : '';
        if (t === 'email') return f.to.get() ? 'mailto:' + f.to.get().trim() + (f.subj.get() ? '?subject=' + encodeURIComponent(f.subj.get()) : '') : '';
        return f.tel.get().trim() ? 'tel:' + f.tel.get().replace(/[^\d+]/g, '') : '';
      }
      function draw() {
        var data = payload(); msg.hidden = true; last = null;
        if (!data) { canvas.width = canvas.height = 10; canvas.getContext('2d').clearRect(0, 0, 10, 10); return; }
        h.qrcodeLib().then(function (qrcode) {
          var q = qrcode(0, ec.get()); q.addData(data, 'Byte'); try { q.make(); } catch (e) { msg.hidden = false; msg.textContent = 'This is too much data for a QR code. Shorten it or lower the error correction.'; return; }
          var n = q.getModuleCount(), quiet = 4, tot = n + quiet * 2, px = Math.max(1, Math.floor(size.get() / tot)), S = px * tot;
          canvas.width = canvas.height = S; var x = canvas.getContext('2d'); x.fillStyle = bg.get(); x.fillRect(0, 0, S, S); x.fillStyle = fg.get();
          var path = '';
          for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) { x.fillRect((c + quiet) * px, (r + quiet) * px, px, px); path += 'M' + (c + quiet) + ',' + (r + quiet) + 'h1v1h-1z'; }
          last = { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + tot + ' ' + tot + '" width="' + S + '" height="' + S + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="' + bg.get() + '"/><path d="' + path + '" fill="' + fg.get() + '"/></svg>' };
        }).catch(function (e) { msg.hidden = false; msg.textContent = 'Could not load the QR library: ' + e.message; });
      }
      root.appendChild(h.el('div', { class: 'cols' },
        h.el('div', { class: 'form' }, type.wrap, f.url.wrap, f.text.wrap, f.ssid.wrap, f.pass.wrap, f.sec.wrap, f.to.wrap, f.subj.wrap, f.tel.wrap, ec.wrap, size.wrap, fg.wrap, bg.wrap),
        h.el('div', { class: 'results' }, msg, stage, h.el('div', { class: 'actions' }, pngBtn, svgBtn))));
      sync(); draw();
    }
  });

  tool({
    id: 'barcode-generator', cat: 'gen',
    name: 'Barcode Generator',
    desc: 'Generate Code 128, Code 39, EAN-13, EAN-8 and UPC-A barcodes and download them as clean PNG images.',
    kw: ['barcode generator', 'ean 13 barcode', 'code 128', 'upc barcode', 'make barcode'],
    about: 'Make a barcode for products, inventory labels or shelves. Pick the format, enter the number or text and get a sharp image to download. Check digits for EAN and UPC formats are calculated automatically if you enter one digit fewer than the full length, and wrong input is explained rather than producing a broken barcode.',
    howto: ['Choose the barcode format.', 'Enter the value to encode.', 'Download the PNG.'],
    faq: [
      { q: 'Which format should I choose?', a: 'Code 128 accepts any text and is the usual choice for labels. Use EAN-13 or UPC-A only when you have an officially issued product number for retail sale.' },
      { q: 'Do I need to type the check digit?', a: 'No. Enter 12 digits for EAN-13 or 11 for UPC-A and the last digit is added for you.' }
    ],
    init: function (root, h) {
      var fmt = h.field({ id: 'fmt', type: 'select', label: 'Format', value: 'CODE128', options: [['CODE128', 'Code 128 (any text)'], ['CODE39', 'Code 39'], ['EAN13', 'EAN-13'], ['EAN8', 'EAN-8'], ['UPC', 'UPC-A']] }, draw);
      var val = h.field({ id: 'val', type: 'text', label: 'Value', value: '123456789012' }, draw);
      var showText = h.field({ id: 'txt', type: 'checkbox', label: 'Show the number below', value: true }, draw);
      var scale = h.field({ id: 'scale', type: 'range', label: 'Bar width', min: 1, max: 6, value: 3 }, draw);
      var canvas = h.el('canvas', { id: 'bc-canvas', 'aria-label': 'Barcode preview' }), msg = h.el('div', { class: 'msg err', role: 'alert' }); msg.hidden = true;
      var png = h.btn('Download PNG', function () { canvas.toBlob(function (b) { if (b) h.download(b, 'barcode.png', 'image/png'); }); }, 'primary');
      function draw() {
        msg.hidden = true; var v = val.get().trim(); if (!v) { canvas.width = 1; return; }
        h.barcodeLib().then(function (JsBarcode) {
          try { JsBarcode(canvas, v, { format: fmt.get(), displayValue: !!showText.get(), width: +scale.get(), height: 100, margin: 14, background: '#ffffff', lineColor: '#000000', fontSize: 18 }); }
          catch (e) { var n = { EAN13: '12 or 13 digits', EAN8: '7 or 8 digits', UPC: '11 or 12 digits', CODE39: 'capital letters, digits and - . $ / + % space' }[fmt.get()]; msg.hidden = false; msg.textContent = 'That value is not valid for this format' + (n ? '. Use ' + n + '.' : '.'); canvas.width = 1; }
        }).catch(function (e) { msg.hidden = false; msg.textContent = 'Could not load the barcode library: ' + e.message; });
      }
      root.appendChild(h.el('div', { class: 'cols' }, h.el('div', { class: 'form' }, fmt.wrap, val.wrap, scale.wrap, showText.wrap), h.el('div', { class: 'results' }, msg, h.el('div', { class: 'stage' }, canvas), h.el('div', { class: 'actions' }, png))));
      draw();
    }
  });

  tool({
    id: 'random-number-generator', cat: 'gen',
    name: 'Random Number Generator',
    desc: 'Pick random numbers between any two values. Choose how many, allow or forbid repeats and include decimals.',
    kw: ['random number generator', 'random number', 'lottery numbers', 'pick a number'],
    about: 'Generate one or many random numbers within a range you set. You can require all numbers to be unique, sort them and, if needed, use decimal places. Integers are drawn with a cryptographic source and rejection sampling, so every value in the range is equally likely.',
    howto: ['Set the minimum and maximum.', 'Choose how many numbers and whether repeats are allowed.', 'Press Generate.'],
    faq: [
      { q: 'Can I draw lottery numbers?', a: 'Yes. Set the range, choose the count and turn on unique numbers. It is random, but it does not improve your odds.' },
      { q: 'Why do I get an error for unique numbers?', a: 'You cannot draw more unique numbers than the range contains, for example 10 unique numbers between 1 and 5.' }
    ],
    fields: [
      { id: 'min', type: 'number', label: 'Minimum', value: 1 }, { id: 'max', type: 'number', label: 'Maximum', value: 100 },
      { id: 'n', type: 'number', label: 'How many', value: 5, min: 1, max: 1000 }, { id: 'dec', type: 'number', label: 'Decimal places', value: 0, min: 0, max: 8 },
      { id: 'uniq', type: 'checkbox', label: 'No repeated numbers' }, { id: 'sort', type: 'checkbox', label: 'Sort the results' }
    ],
    button: 'Generate',
    run: function (v) {
      var lo = v.min, hi = v.max, n = Math.floor(v.n), d = Math.max(0, Math.min(8, Math.floor(v.dec) || 0));
      if (isNaN(lo) || isNaN(hi) || isNaN(n)) return { error: 'Enter the minimum, maximum and how many numbers.' };
      if (lo > hi) { var t = lo; lo = hi; hi = t; } n = Math.min(1000, Math.max(1, n));
      var f = Math.pow(10, d), a = Math.ceil(lo * f), b = Math.floor(hi * f), span = b - a + 1;
      if (span < 1) return { error: 'There is no value between the minimum and maximum with this many decimals.' };
      if (v.uniq && n > span) return { error: 'You asked for ' + n + ' unique numbers but the range only holds ' + span + '.' };
      if (span > 4294967296) return { error: 'The range is too wide for this many decimals. Reduce the decimal places.' };
      var out = [], seen = {};
      while (out.length < n) { var x = a + rnd(span); if (v.uniq) { if (seen[x]) continue; seen[x] = 1; } out.push(x); }
      if (v.sort) out.sort(function (p, q) { return p - q; });
      return out.map(function (x) { return (x / f).toFixed(d); }).join('\n');
    }
  });

  tool({
    id: 'dice-roller', cat: 'gen',
    name: 'Dice Roller',
    desc: 'Roll one or many dice from d4 to d100, add a modifier and see each roll plus the total. Good for board and tabletop games.',
    kw: ['dice roller', 'roll a dice', 'online dice', 'd20 roller', 'dnd dice'],
    about: 'Roll up to 50 dice at once with 4, 6, 8, 10, 12, 20 or 100 sides, add or subtract a modifier and see the individual results and the total. Every roll uses a cryptographic random source, so there are no streaks or patterns.',
    howto: ['Choose how many dice and how many sides.', 'Add a modifier if your game needs one.', 'Press Roll.'],
    faq: [
      { q: 'Are the rolls fair?', a: 'Yes. Each die is drawn independently with rejection sampling, so every face is equally likely.' },
      { q: 'What does the modifier do?', a: 'It is added to the total after all dice are rolled, as in 2d6+3. Use a negative number to subtract.' }
    ],
    fields: [
      { id: 'n', type: 'number', label: 'Number of dice', value: 2, min: 1, max: 50 },
      { id: 's', type: 'select', label: 'Sides', value: '6', options: [['4', 'd4'], ['6', 'd6'], ['8', 'd8'], ['10', 'd10'], ['12', 'd12'], ['20', 'd20'], ['100', 'd100']] },
      { id: 'm', type: 'number', label: 'Modifier', value: 0 }
    ],
    button: 'Roll',
    run: function (v) {
      var n = Math.min(50, Math.max(1, Math.floor(v.n) || 1)), s = +v.s, m = isNaN(v.m) ? 0 : Math.floor(v.m), r = [], sum = 0;
      for (var i = 0; i < n; i++) { var x = 1 + rnd(s); r.push(x); sum += x; }
      return { parts: [{ html: '<div class="big-out">' + (sum + m) + '</div>' }, { stats: [['Dice', n + 'd' + s + (m ? (m > 0 ? '+' : '') + m : '')], ['Sum of dice', sum]] }, { text: r.join(', ') }] };
    }
  });

  tool({
    id: 'coin-flip', cat: 'gen',
    name: 'Coin Flip',
    desc: 'Flip a virtual coin for heads or tails, or flip many at once to see the split. Fair cryptographic randomness.',
    kw: ['coin flip', 'heads or tails', 'flip a coin', 'toss a coin'],
    about: 'Settle a decision with a fair coin. Flip once for a quick answer, or flip up to 1,000 times to see how heads and tails balance out over many tosses. The result comes from a cryptographic random number, not a pattern.',
    howto: ['Choose how many flips.', 'Press Flip.', 'Read the result.'],
    faq: [
      { q: 'Is it really 50/50?', a: 'Yes. Each flip is an independent random bit, so heads and tails each have a probability of one half.' },
      { q: 'Why is a long run not exactly half and half?', a: 'Random results drift. With 100 flips a split like 56 to 44 is perfectly normal.' }
    ],
    fields: [{ id: 'n', type: 'number', label: 'Number of flips', value: 1, min: 1, max: 1000 }],
    button: 'Flip',
    run: function (v) {
      var n = Math.min(1000, Math.max(1, Math.floor(v.n) || 1)), hd = 0; for (var i = 0; i < n; i++) if (rnd(2)) hd++;
      if (n === 1) return { html: '<div class="big-out">' + (hd ? 'Heads' : 'Tails') + '</div>' };
      return { stats: [['Heads', hd], ['Tails', n - hd], ['Flips', n]] };
    }
  });

  tool({
    id: 'countdown-timer', cat: 'gen',
    name: 'Countdown Timer',
    desc: 'Count down from any time or to a date and time, with a sound alert at zero. Keeps correct time even in a background tab.',
    kw: ['countdown timer', 'online timer', 'timer with alarm', 'countdown to date'],
    about: 'Set a timer in hours, minutes and seconds, or count down to a future date and time. A beep sounds at zero and the page title shows the time left, so you can see it from another tab. The timer is based on the clock rather than a tick counter, so it stays accurate when the browser slows a background tab.',
    howto: ['Choose a duration or a target date.', 'Press Start.', 'Wait for the alert, or pause and reset any time.'],
    faq: [
      { q: 'Will the sound play if I switch tabs?', a: 'Usually yes, but some phones silence background tabs to save battery. Keep the screen on for important timers.' },
      { q: 'Does it keep running if I close the page?', a: 'No. The timer lives on the page, so closing or reloading it stops the count.' }
    ],
    init: function (root, h) {
      var mode = h.field({ id: 'mode', type: 'select', label: 'Count down', value: 'dur', options: [['dur', 'From a duration'], ['date', 'To a date and time']] }, function () { sync(); });
      var hh = h.field({ id: 'h', type: 'number', label: 'Hours', value: 0, min: 0, max: 99 }), mm = h.field({ id: 'm', type: 'number', label: 'Minutes', value: 5, min: 0, max: 59 }), ss = h.field({ id: 's', type: 'number', label: 'Seconds', value: 0, min: 0, max: 59 });
      var dt = h.field({ id: 'dt', type: 'datetime-local', label: 'Target date and time' });
      var disp = h.el('div', { class: 'big-out', id: 'cd-display', 'aria-live': 'off' }, '00:05:00'), state = h.el('div', { class: 'hint', id: 'cd-state' }, 'Ready');
      var end = 0, left = 0, timer = null, running = false, title = document.title;
      function sync() { var d = mode.get() === 'dur'; hh.wrap.hidden = mm.wrap.hidden = ss.wrap.hidden = !d; dt.wrap.hidden = d; }
      function show(ms) { var s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400); disp.textContent = (d ? d + 'd ' : '') + pad(Math.floor(s / 3600) % 24) + ':' + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60); }
      function tick() { var ms = end - Date.now(); if (ms <= 0) { stop(); show(0); state.textContent = 'Time is up!'; document.title = 'Time is up! ' + title; beep(4); return; } show(ms); document.title = disp.textContent + ' | ' + title; }
      function stop() { clearInterval(timer); running = false; startBtn.textContent = 'Start'; }
      var startBtn = h.btn('Start', function () {
        if (running) { left = end - Date.now(); stop(); state.textContent = 'Paused'; return; }
        if (!left) {
          if (mode.get() === 'dur') left = ((+hh.get() || 0) * 3600 + (+mm.get() || 0) * 60 + (+ss.get() || 0)) * 1000;
          else { var t = new Date(dt.get()).getTime(); if (isNaN(t)) { state.textContent = 'Choose a target date and time first.'; return; } left = t - Date.now(); }
          if (left <= 0) { left = 0; state.textContent = 'Pick a time in the future.'; return; }
        }
        end = Date.now() + left; left = 0; running = true; startBtn.textContent = 'Pause'; state.textContent = 'Running'; document.title = title; tick(); timer = setInterval(tick, 250);
      }, 'primary');
      var resetBtn = h.btn('Reset', function () { stop(); left = 0; document.title = title; state.textContent = 'Ready'; if (mode.get() === 'dur') show(((+hh.get() || 0) * 3600 + (+mm.get() || 0) * 60 + (+ss.get() || 0)) * 1000); else disp.textContent = '00:00:00'; }, 'ghost');
      root.appendChild(h.el('div', { class: 'form' }, mode.wrap, hh.wrap, mm.wrap, ss.wrap, dt.wrap));
      root.appendChild(h.el('div', { class: 'results' }, disp, state, h.el('div', { class: 'actions' }, startBtn, resetBtn)));
      sync(); show(300000);
    }
  });

  tool({
    id: 'stopwatch', cat: 'gen',
    name: 'Online Stopwatch',
    desc: 'A precise stopwatch with lap times and a copyable lap list. Works on phones and keeps time when the screen is locked briefly.',
    kw: ['stopwatch', 'online stopwatch', 'lap timer', 'timer'],
    about: 'Start, stop and reset a stopwatch with lap recording. Time is measured from the system clock, not by counting ticks, so it stays accurate even if the page is throttled. Each lap shows the split time and the total, and the whole list can be copied.',
    howto: ['Press Start to begin timing.', 'Press Lap to record a split.', 'Press Stop, then copy the laps if needed.'],
    faq: [
      { q: 'How accurate is it?', a: 'It shows hundredths of a second using the high-resolution clock in your browser. Display refresh and touch delay limit real-world accuracy to a few hundredths.' },
      { q: 'Are laps saved?', a: 'No. They stay on the page until you reset or close it. Use Copy laps to keep them.' }
    ],
    init: function (root, h) {
      var disp = h.el('div', { class: 'big-out', id: 'sw-display' }, '00:00.00'), body = h.el('tbody'), acc = 0, t0 = 0, raf = null, running = false, laps = [], lastLap = 0;
      var fmt = function (ms) { var c = Math.floor(ms / 10) % 100, s = Math.floor(ms / 1000) % 60, m = Math.floor(ms / 60000); return (m >= 60 ? pad(Math.floor(m / 60)) + ':' + pad(m % 60) : pad(m)) + ':' + pad(s) + '.' + pad(c); };
      function now() { return acc + (running ? performance.now() - t0 : 0); }
      function loop() { disp.textContent = fmt(now()); raf = requestAnimationFrame(loop); }
      var go = h.btn('Start', function () { if (running) { acc = now(); running = false; cancelAnimationFrame(raf); disp.textContent = fmt(acc); go.textContent = 'Resume'; lapBtn.disabled = true; } else { t0 = performance.now(); running = true; go.textContent = 'Stop'; lapBtn.disabled = false; loop(); } }, 'primary');
      var lapBtn = h.btn('Lap', function () { var t = now(); laps.push({ n: laps.length + 1, split: t - lastLap, total: t }); lastLap = t; body.insertBefore(h.el('tr', null, h.el('td', { text: '#' + laps.length }), h.el('td', { text: fmt(t - (laps.length > 1 ? laps[laps.length - 2].total : 0)) }), h.el('td', { text: fmt(t) })), body.firstChild); }, 'ghost'); lapBtn.disabled = true;
      var reset = h.btn('Reset', function () { running = false; cancelAnimationFrame(raf); acc = 0; lastLap = 0; laps = []; h.clear(body); disp.textContent = '00:00.00'; go.textContent = 'Start'; lapBtn.disabled = true; }, 'ghost');
      var copy = h.btn('Copy laps', function () { if (laps.length) h.copy(laps.map(function (l) { return '#' + l.n + '  ' + fmt(l.split) + '  total ' + fmt(l.total); }).join('\n')); }, 'ghost');
      root.appendChild(h.el('div', { class: 'results' }, disp, h.el('div', { class: 'actions' }, go, lapBtn, reset, copy), h.el('div', { class: 'tbl-wrap' }, h.el('table', { class: 'tbl' }, h.el('thead', null, h.el('tr', null, h.el('th', { text: 'Lap' }), h.el('th', { text: 'Split' }), h.el('th', { text: 'Total' }))), body))));
    }
  });

  tool({
    id: 'pomodoro-timer', cat: 'gen',
    name: 'Pomodoro Timer',
    desc: 'Focus in 25-minute sessions with short and long breaks. Adjustable lengths, a session counter and a sound at each switch.',
    kw: ['pomodoro timer', 'focus timer', 'study timer', 'pomodoro technique'],
    about: 'Work in focused blocks separated by short breaks, the Pomodoro method. The default is 25 minutes of focus, 5 minutes of short break and 15 minutes of long break after every fourth session, and every length can be changed. A sound plays at each switch and the page title shows the time left.',
    howto: ['Press Start to begin a focus session.', 'Take the break when the sound plays.', 'After four sessions take the long break.'],
    faq: [
      { q: 'Does the next session start automatically?', a: 'No. The timer stops at the end of each block so you control when to continue.' },
      { q: 'Are my settings remembered?', a: 'Session lengths are kept in this browser, so they are there next time you visit.' }
    ],
    init: function (root, h) {
      var cfg = h.storage.get('qb-pomo', { f: 25, s: 5, l: 15 }), mode = 'f', done = 0, end = 0, left = 0, timer = null, running = false, title = document.title;
      var fi = h.field({ id: 'f', type: 'number', label: 'Focus (min)', value: cfg.f, min: 1, max: 120 }, save), si = h.field({ id: 's', type: 'number', label: 'Short break (min)', value: cfg.s, min: 1, max: 60 }, save), li = h.field({ id: 'l', type: 'number', label: 'Long break (min)', value: cfg.l, min: 1, max: 90 }, save);
      var disp = h.el('div', { class: 'big-out', id: 'pomo-display' }), label = h.el('div', { class: 'hint', id: 'pomo-label' }), cnt = h.el('div', { class: 'hint', id: 'pomo-count' }, 'Focus sessions done: 0');
      function mins() { var m = { f: fi, s: si, l: li }[mode]; return Math.max(1, Math.floor(+m.get()) || 1); }
      function save() { h.storage.set('qb-pomo', { f: +fi.get() || 25, s: +si.get() || 5, l: +li.get() || 15 }); if (!running && !left) setMode(mode); }
      function show(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); disp.textContent = pad(Math.floor(s / 60)) + ':' + pad(s % 60); }
      function setMode(m) { mode = m; left = 0; label.textContent = { f: 'Focus time', s: 'Short break', l: 'Long break' }[m]; show(mins() * 60000); }
      function tick() { var ms = end - Date.now(); if (ms <= 0) { clearInterval(timer); running = false; go.textContent = 'Start'; beep(3); if (mode === 'f') { done++; cnt.textContent = 'Focus sessions done: ' + done; setMode(done % 4 === 0 ? 'l' : 's'); } else setMode('f'); document.title = title; return; } show(ms); document.title = disp.textContent + ' ' + label.textContent; }
      var go = h.btn('Start', function () { if (running) { left = end - Date.now(); clearInterval(timer); running = false; go.textContent = 'Resume'; return; } end = Date.now() + (left || mins() * 60000); left = 0; running = true; go.textContent = 'Pause'; tick(); timer = setInterval(tick, 250); }, 'primary');
      var rs = h.btn('Reset', function () { clearInterval(timer); running = false; go.textContent = 'Start'; done = 0; cnt.textContent = 'Focus sessions done: 0'; document.title = title; setMode('f'); }, 'ghost');
      var tabs = h.el('div', { class: 'actions' }, ['f', 's', 'l'].map(function (k) { return h.btn({ f: 'Focus', s: 'Short break', l: 'Long break' }[k], function () { clearInterval(timer); running = false; go.textContent = 'Start'; document.title = title; setMode(k); }, 'sm ghost'); }));
      root.appendChild(h.el('div', { class: 'results' }, tabs, label, disp, h.el('div', { class: 'actions' }, go, rs), cnt));
      root.appendChild(h.el('div', { class: 'form', style: { marginTop: '16px' } }, fi.wrap, si.wrap, li.wrap));
      setMode('f');
    }
  });

  tool({
    id: 'online-notepad', cat: 'gen',
    name: 'Online Notepad',
    desc: 'A distraction-free notepad that saves automatically in your browser. Download your notes as a text file any time.',
    kw: ['online notepad', 'notepad', 'quick notes', 'text editor online', 'write notes'],
    about: 'Jot down notes, lists or drafts in a clean page. Everything is saved automatically in this browser as you type, so it is still there after you close the tab. Nothing is sent to a server. Download the text as a file whenever you want a backup, because clearing browser data also clears the note.',
    howto: ['Start typing. The note saves by itself.', 'Use Download to keep a copy as a .txt file.', 'Use Clear to start fresh.'],
    faq: [
      { q: 'Where is my note stored?', a: 'In your browser local storage on this device only. It will not appear on other devices or browsers, and clearing site data removes it.' },
      { q: 'Is there a size limit?', a: 'Browsers allow roughly 5 MB per site, which is several hundred thousand words of plain text.' }
    ],
    init: function (root, h) {
      var KEY = 'qb-notepad', ta = h.el('textarea', { id: 'np-text', class: 'notepad', rows: 16, placeholder: 'Start typing…', 'aria-label': 'Note', spellcheck: 'true' }), info = h.el('div', { class: 'hint', id: 'np-info' });
      var saved = h.storage.get(KEY, ''); ta.value = typeof saved === 'string' ? saved : '';
      var warned = false;
      function upd(ok) { var w = (ta.value.trim().match(/\S+/g) || []).length; info.textContent = w + ' words, ' + ta.value.length + ' characters' + (ok === false ? '. Could not save in this browser (storage blocked or full).' : ok ? '. Saved' : ''); }
      var tm = null; ta.addEventListener('input', function () { upd(); clearTimeout(tm); tm = setTimeout(function () { var ok = h.storage.set(KEY, ta.value); upd(ok); if (!ok && !warned) { warned = true; h.toast('Could not save: browser storage is unavailable.', 'err'); } }, 400); });
      var dl = h.btn('Download .txt', function () { h.download(ta.value, 'note.txt', 'text/plain'); }, 'primary');
      var cp = h.btn('Copy', function () { h.copy(ta.value); }, 'ghost');
      var cl = h.btn('Clear', function () { if (!ta.value || this.dataset.sure === '1') { ta.value = ''; h.storage.set(KEY, ''); upd(true); this.textContent = 'Clear'; this.dataset.sure = ''; } else { this.dataset.sure = '1'; this.textContent = 'Tap again to confirm'; var b = this; setTimeout(function () { b.dataset.sure = ''; b.textContent = 'Clear'; }, 3000); } }, 'ghost danger');
      root.appendChild(h.el('div', { class: 'results' }, ta, info, h.el('div', { class: 'actions' }, dl, cp, cl))); upd();
    }
  });

  tool({
    id: 'color-palette-generator', cat: 'gen',
    name: 'Color Palette Generator',
    desc: 'Build matching colour palettes from one base colour: complementary, analogous, triadic, tetradic or monochrome. Copy any HEX code.',
    kw: ['color palette generator', 'color scheme', 'complementary colors', 'hex color palette', 'colour harmony'],
    about: 'Pick a base colour and the tool calculates a harmonious palette using classic colour-wheel rules. Choose complementary, analogous, triadic, tetradic or a monochrome scale, then click any swatch to copy its HEX code. Press Random to explore new base colours quickly.',
    howto: ['Choose a base colour or press Random.', 'Pick a harmony rule.', 'Click a swatch to copy its HEX code.'],
    faq: [
      { q: 'What is a complementary palette?', a: 'Colours opposite each other on the wheel, such as blue and orange. They create strong contrast.' },
      { q: 'Which palette is easiest for beginners?', a: 'Analogous palettes use neighbouring colours and almost always look pleasant together.' }
    ],
    init: function (root, h) {
      var base = h.field({ id: 'base', type: 'color', label: 'Base colour', value: '#0f766e' }, draw), rule = h.field({ id: 'rule', type: 'select', label: 'Harmony', value: 'analogous', options: [['analogous', 'Analogous'], ['complementary', 'Complementary'], ['triadic', 'Triadic'], ['tetradic', 'Tetradic'], ['split', 'Split complementary'], ['mono', 'Monochrome']] }, draw);
      var grid = h.el('div', { class: 'sw-grid', id: 'pal-grid' });
      function toHsl(hex) { var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), hh = 0; if (d) { if (mx === r) hh = ((g - b) / d) % 6; else if (mx === g) hh = (b - r) / d + 2; else hh = (r - g) / d + 4; hh *= 60; if (hh < 0) hh += 360; } return [hh, s, l]; }
      function toHex(hh, s, l) { hh = ((hh % 360) + 360) % 360; var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2, r, g, b; if (hh < 60) { r = c; g = x; b = 0; } else if (hh < 120) { r = x; g = c; b = 0; } else if (hh < 180) { r = 0; g = c; b = x; } else if (hh < 240) { r = 0; g = x; b = c; } else if (hh < 300) { r = x; g = 0; b = c; } else { r = c; g = 0; b = x; } return '#' + [r, g, b].map(function (k) { return pad(Math.round((k + m) * 255).toString(16)).toUpperCase(); }).join(''); }
      function draw() {
        var c = toHsl(base.get()), H = c[0], S = c[1], L = c[2], cols;
        var r = rule.get(), q = function (d) { return toHex(H + d, S, L); };
        if (r === 'analogous') cols = [q(-60), q(-30), q(0), q(30), q(60)]; else if (r === 'complementary') cols = [q(0), toHex(H, S, Math.min(.9, L + .25)), q(180), toHex(H + 180, S, Math.max(.1, L - .2)), toHex(H + 180, S, Math.min(.9, L + .25))];
        else if (r === 'triadic') cols = [q(0), q(120), q(240), toHex(H, S, Math.min(.92, L + .3)), toHex(H + 120, S, Math.max(.1, L - .25))]; else if (r === 'tetradic') cols = [q(0), q(90), q(180), q(270), toHex(H, S * .5, Math.min(.92, L + .3))];
        else if (r === 'split') cols = [q(0), q(150), q(210), toHex(H, S, Math.min(.92, L + .3)), toHex(H + 180, S * .6, Math.max(.1, L - .15))]; else cols = [.15, .3, .5, .7, .88].map(function (l) { return toHex(H, S, l); });
        h.clear(grid); cols.forEach(function (x) { var b = h.el('button', { type: 'button', class: 'sw', title: 'Copy ' + x }, h.el('i', { style: { background: x } }), h.el('b', { text: x })); b.addEventListener('click', function () { h.copy(x); }); grid.appendChild(b); });
      }
      var rb = h.btn('Random colour', function () { base.set('#' + pad(rnd(256).toString(16)) + pad(rnd(256).toString(16)) + pad(rnd(256).toString(16))); draw(); }, 'ghost');
      var all = h.btn('Copy all codes', function () { h.copy(Array.prototype.map.call(grid.querySelectorAll('b'), function (b) { return b.textContent; }).join(', ')); }, 'ghost');
      root.appendChild(h.el('div', { class: 'form' }, base.wrap, rule.wrap)); root.appendChild(h.el('div', { class: 'results' }, grid, h.el('div', { class: 'actions' }, rb, all))); draw();
    }
  });

  tool({
    id: 'typing-speed-test', cat: 'gen',
    name: 'Typing Speed Test',
    desc: 'Measure your typing speed in words per minute and your accuracy with a 30, 60 or 120 second test on fresh sample text.',
    kw: ['typing test', 'typing speed test', 'wpm test', 'words per minute', 'typing practice'],
    about: 'Type the shown text as fast and accurately as you can. The timer starts with your first keystroke. When it ends you see words per minute, accuracy and the number of mistakes. A word is counted as five characters, the standard used by typing tests, and only correctly typed characters count toward speed.',
    howto: ['Choose a duration and click the typing box.', 'Type the text exactly as shown. The clock starts on the first key.', 'Read your WPM and accuracy when time is up.'],
    faq: [
      { q: 'How is WPM calculated?', a: 'Correct characters divided by five, divided by the minutes elapsed. This is the standard gross-minus-errors method.' },
      { q: 'What is a good speed?', a: 'Around 40 WPM is average, 60 to 80 is good and above 100 is excellent.' }
    ],
    init: function (root, h) {
      var P = ['The quick brown fox jumps over the lazy dog while the morning sun rises above the quiet hills and a gentle wind moves through the tall green grass.', 'Learning to type quickly is a useful skill that saves time every day, whether you are writing an email, a report or a short message to a friend.', 'A small habit practiced every day becomes a strong skill over time, so keep your hands relaxed, look at the screen and let your fingers find the keys.', 'Good tools should be simple and fast. They should open quickly, do one job well and never ask for more than they need to get the work done.'];
      var dur = h.field({ id: 'dur', type: 'select', label: 'Duration', value: '60', options: [['30', '30 seconds'], ['60', '60 seconds'], ['120', '2 minutes']] }, newTest);
      var textEl = h.el('div', { class: 'type-text', id: 'tt-text', 'aria-hidden': 'true' }), inp = h.el('textarea', { id: 'tt-input', class: 'type-input', rows: 3, placeholder: 'Click here and start typing…', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-label': 'Type the text here' });
      var timeEl = h.el('div', { class: 'big-out', id: 'tt-time' }, '60'), out = h.el('div', { id: 'tt-result' }), target = '', started = 0, tm = null, finished = false;
      function newTest() { clearInterval(tm); started = 0; finished = false; inp.disabled = false; inp.value = ''; target = ''; while (target.length < 600) target += (target ? ' ' : '') + P[rnd(P.length)]; timeEl.textContent = dur.get(); h.clear(out); paint(); }
      function paint() { var t = inp.value, html = ''; for (var i = 0; i < Math.min(target.length, t.length + 160); i++) { var c = h.esc(target[i]); html += i < t.length ? '<span class="' + (t[i] === target[i] ? 'ok' : 'bad') + '">' + c + '</span>' : (i === t.length ? '<span class="cur">' + c + '</span>' : c); } textEl.innerHTML = html; }
      function stats() { var t = inp.value, ok = 0; for (var i = 0; i < t.length; i++) if (t[i] === target[i]) ok++; return { ok: ok, total: t.length }; }
      function finish() { clearInterval(tm); finished = true; inp.disabled = true; var s = stats(), mins = (+dur.get()) / 60, wpm = Math.round(s.ok / 5 / mins), acc = s.total ? Math.round(s.ok / s.total * 100) : 0; h.renderResult({ stats: [['Speed', wpm + ' WPM'], ['Accuracy', acc + '%'], ['Correct characters', s.ok], ['Mistakes', s.total - s.ok]] }, out); }
      inp.addEventListener('input', function () { if (finished) return; if (!started) { started = Date.now(); var d = +dur.get(); tm = setInterval(function () { var l = d - Math.floor((Date.now() - started) / 1000); timeEl.textContent = Math.max(0, l); if (l <= 0) finish(); }, 200); } paint(); });
      var again = h.btn('New test', function () { newTest(); inp.focus(); }, 'ghost');
      root.appendChild(h.el('div', { class: 'form' }, dur.wrap)); root.appendChild(h.el('div', { class: 'results' }, timeEl, textEl, inp, h.el('div', { class: 'actions' }, again), out)); newTest();
    }
  });

  var TZ_POPULAR = ['UTC', 'Asia/Karachi', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Shanghai', 'Asia/Tokyo', 'Europe/London', 'Europe/Paris', 'Europe/Istanbul', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/Toronto', 'Australia/Sydney', 'Africa/Cairo', 'Africa/Lagos'];
  function zones() { var all = []; try { all = Intl.supportedValuesOf('timeZone'); } catch (e) { all = TZ_POPULAR; } return all.indexOf('UTC') < 0 ? ['UTC'].concat(all) : all; }
  function tzParts(ms, tz) { var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; }); return p; }
  function offsetMin(ms, tz) { var p = tzParts(ms, tz); return (Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000) / 60000; }
  function zonedToUtc(y, mo, d, hh, mi, tz) { var guess = Date.UTC(y, mo - 1, d, hh, mi), o1 = offsetMin(guess, tz), t = guess - o1 * 60000, o2 = offsetMin(t, tz); if (o2 !== o1) t = guess - o2 * 60000; return t; }
  function offLabel(ms, tz) { var m = offsetMin(ms, tz), s = m < 0 ? '-' : '+'; m = Math.abs(m); return 'UTC' + s + pad(Math.floor(m / 60)) + ':' + pad(m % 60); }

  tool({
    id: 'time-zone-converter', cat: 'gen',
    name: 'Time Zone Converter',
    desc: 'Convert a date and time from one time zone to many others at once, with daylight saving handled. Includes Pakistan time.',
    kw: ['time zone converter', 'timezone converter', 'pakistan time converter', 'convert time zones', 'meeting planner'],
    about: 'Enter a date and time in one zone and see what it is in other popular zones, including Pakistan Standard Time, Dubai, London and New York. Daylight saving rules are applied for the date you choose using the time zone database already inside your browser, so no data is fetched online.',
    howto: ['Choose the source time zone and enter the date and time.', 'Read the converted times in the table.', 'Change the zone list to see other places.'],
    faq: [
      { q: 'Does it handle daylight saving time?', a: 'Yes. Offsets are calculated for the exact date you enter, so a summer and a winter date can give different results.' },
      { q: 'What if the time does not exist on that day?', a: 'During a spring clock change one local hour is skipped. The tool then uses the nearest valid time after the change.' }
    ],
    init: function (root, h) {
      var Z = zones(), local = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', opts = Z.map(function (z) { return [z, z.replace(/_/g, ' ')]; });
      var n = new Date(), p = tzParts(n.getTime(), local);
      var src = h.field({ id: 'src', type: 'select', label: 'From time zone', value: Z.indexOf(local) > -1 ? local : 'UTC', options: opts }, draw);
      var when = h.field({ id: 'when', type: 'datetime-local', label: 'Date and time', value: p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute }, draw);
      var tbody = h.el('tbody', { id: 'tz-body' }), extra = h.field({ id: 'extra', type: 'select', label: 'Add another zone', value: '', options: [['', 'Choose…']].concat(opts) }, function () { var v = extra.get(); if (v && shown.indexOf(v) < 0) { shown.push(v); draw(); } extra.set(''); });
      var shown = TZ_POPULAR.filter(function (z) { return Z.indexOf(z) > -1; });
      function draw() {
        h.clear(tbody); var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(when.get() || ''); if (!m) return;
        var t = zonedToUtc(+m[1], +m[2], +m[3], +m[4], +m[5], src.get());
        [src.get()].concat(shown.filter(function (z) { return z !== src.get(); })).forEach(function (z) { var q = tzParts(t, z); tbody.appendChild(h.el('tr', null, h.el('td', { text: z.replace(/_/g, ' ') }), h.el('td', { text: q.year + '-' + q.month + '-' + q.day + '  ' + q.hour + ':' + q.minute }), h.el('td', { text: offLabel(t, z) }))); });
      }
      root.appendChild(h.el('div', { class: 'form' }, src.wrap, when.wrap, extra.wrap));
      root.appendChild(h.el('div', { class: 'results' }, h.el('div', { class: 'tbl-wrap' }, h.el('table', { class: 'tbl' }, h.el('thead', null, h.el('tr', null, h.el('th', { text: 'Time zone' }), h.el('th', { text: 'Date and time' }), h.el('th', { text: 'Offset' }))), tbody)))); draw();
    }
  });

  tool({
    id: 'world-clock', cat: 'gen',
    name: 'World Clock',
    desc: 'See the live time in cities and time zones around the world at once. Add or remove places and it updates every second.',
    kw: ['world clock', 'current time in', 'time in pakistan', 'live clock', 'time around the world'],
    about: 'Keep an eye on the current time in several places at once. The list starts with Pakistan, the Gulf, Europe and North America, and you can add any other time zone. Each row shows the time, the date and the offset from UTC, and daylight saving is applied automatically.',
    howto: ['Read the live times in the list.', 'Add a zone from the drop-down.', 'Remove a row with the cross button.'],
    faq: [
      { q: 'Are the times accurate?', a: 'They come from your device clock, so they are as accurate as your device time. Set it to automatic for best results.' },
      { q: 'Is my list remembered?', a: 'Yes, in this browser, so your cities are there the next time you open the page.' }
    ],
    init: function (root, h) {
      var Z = zones(), list = h.storage.get('qb-clocks', null); list = Array.isArray(list) ? list.filter(function (z) { return Z.indexOf(z) > -1; }) : null; if (!list || !list.length) list = ['Asia/Karachi', 'Asia/Dubai', 'Europe/London', 'America/New_York', 'Asia/Tokyo'].filter(function (z) { return Z.indexOf(z) > -1; });
      var rows = h.el('div', { class: 'clock-list', id: 'clock-list' });
      var add = h.field({ id: 'add', type: 'select', label: 'Add a time zone', value: '', options: [['', 'Choose…']].concat(Z.map(function (z) { return [z, z.replace(/_/g, ' ')]; })) }, function () { var v = add.get(); if (v && list.indexOf(v) < 0) { list.push(v); h.storage.set('qb-clocks', list); build(); } add.set(''); });
      function build() { h.clear(rows); list.forEach(function (z) { var t = h.el('div', { class: 'clock-time', text: '' }), d = h.el('div', { class: 'fsize', text: '' }), x = h.el('button', { type: 'button', class: 'btn icon danger', 'aria-label': 'Remove ' + z, title: 'Remove' }, '✕'); x.addEventListener('click', function () { list.splice(list.indexOf(z), 1); h.storage.set('qb-clocks', list); build(); }); var r = h.el('div', { class: 'frow clock-row', 'data-z': z }, h.el('div', { class: 'fmeta' }, h.el('div', { class: 'fname', text: z.replace(/_/g, ' ') }), d), t, h.el('div', { class: 'fbtns' }, x)); r._t = t; r._d = d; rows.appendChild(r); }); tick(); }
      function tick() { var now = Date.now(); Array.prototype.forEach.call(rows.children, function (r) { var z = r.getAttribute('data-z'), p = tzParts(now, z); r._t.textContent = p.hour + ':' + p.minute + ':' + p.second; r._d.textContent = p.year + '-' + p.month + '-' + p.day + '  ' + offLabel(now, z); }); }
      root.appendChild(h.el('div', { class: 'form' }, add.wrap)); root.appendChild(h.el('div', { class: 'results files' }, rows)); build(); setInterval(tick, 1000);
    }
  });

  tool({
    id: 'device-info', cat: 'gen',
    name: 'My Device and Browser Info',
    desc: 'See your screen size, pixel ratio, browser, language, time zone, CPU cores and more, as your browser reports them to websites.',
    kw: ['device info', 'screen resolution', 'what is my browser', 'user agent', 'browser info'],
    about: 'A quick look at what any website can learn from your browser without asking: screen and window size, pixel density, language, time zone, number of CPU threads, touch support, colour scheme preference and your user agent string. Everything is read locally and nothing is sent anywhere.',
    howto: ['Open the page. The details load immediately.', 'Resize the window or rotate your phone to see values change.', 'Use Copy to share the report with a support team.'],
    faq: [
      { q: 'Why is my device memory only an approximate number?', a: 'Browsers round the value and cap it on purpose to limit fingerprinting, so it will not match your exact RAM.' },
      { q: 'Does this show my IP address?', a: 'No. An IP address is only visible to a server, and this tool does not contact one.' }
    ],
    init: function (root, h) {
      var body = h.el('tbody', { id: 'di-body' }), rep = '';
      function get() {
        var n = navigator, s = screen, mq = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
        return [['Screen size', s.width + ' x ' + s.height + ' px'], ['Window (viewport)', window.innerWidth + ' x ' + window.innerHeight + ' px'], ['Pixel ratio', String(window.devicePixelRatio || 1)], ['Colour depth', s.colorDepth + ' bit'], ['Orientation', (s.orientation && s.orientation.type) || (window.innerWidth > window.innerHeight ? 'landscape' : 'portrait')],
          ['Language', n.language + (n.languages && n.languages.length > 1 ? ' (also ' + n.languages.slice(1, 4).join(', ') + ')' : '')], ['Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown'], ['Platform', (n.userAgentData && n.userAgentData.platform) || n.platform || 'Unknown'],
          ['CPU threads', n.hardwareConcurrency ? String(n.hardwareConcurrency) : 'Not reported'], ['Device memory', n.deviceMemory ? 'about ' + n.deviceMemory + ' GB' : 'Not reported'], ['Touch points', String(n.maxTouchPoints || 0)], ['Online', n.onLine ? 'Yes' : 'No'], ['Cookies enabled', n.cookieEnabled ? 'Yes' : 'No'],
          ['Dark mode preferred', mq('(prefers-color-scheme: dark)') ? 'Yes' : 'No'], ['Reduced motion', mq('(prefers-reduced-motion: reduce)') ? 'Yes' : 'No'], ['User agent', n.userAgent]];
      }
      function draw() { var d = get(); h.clear(body); d.forEach(function (r) { body.appendChild(h.el('tr', null, h.el('th', { text: r[0], scope: 'row' }), h.el('td', { text: r[1] }))); }); rep = d.map(function (r) { return r[0] + ': ' + r[1]; }).join('\n'); }
      window.addEventListener('resize', draw);
      root.appendChild(h.el('div', { class: 'results' }, h.el('div', { class: 'tbl-wrap' }, h.el('table', { class: 'tbl' }, body)), h.el('div', { class: 'actions' }, h.btn('Copy report', function () { h.copy(rep); }, 'primary')))); draw();
    }
  });
})();
