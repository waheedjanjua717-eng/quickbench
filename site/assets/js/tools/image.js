/* Image tools. Everything runs on canvas in the browser. */
(function () {
  'use strict';
  var tool = window.ToolHub.tool;

  /* ------------------------------------------------------------------ */
  /* Shared helpers (functions only; DOM is touched when they are called) */
  /* ------------------------------------------------------------------ */
  var MAX_SIDE = 16384, MAX_AREA = 268000000;
  var MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  var EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  var LABEL = { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP' };
  var FMT_OPTIONS = [['same', 'Same as original'], ['image/png', 'PNG'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP']];
  var FMT3 = [['image/png', 'PNG'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP']];

  function checkSize(w, hh) {
    if (!(w >= 1 && hh >= 1)) throw new Error('The image has no pixels to work with.');
    if (w > MAX_SIDE || hh > MAX_SIDE) throw new Error('That size (' + w + ' × ' + hh + ' px) is too large. Browsers handle at most ' + MAX_SIDE + ' px on a side. Try a smaller size.');
    if (w * hh > MAX_AREA) throw new Error('That size (' + w + ' × ' + hh + ' px) needs more memory than browsers allow. Try a smaller size.');
  }
  function mk(h, w, hh) {
    w = Math.max(1, Math.round(w)); hh = Math.max(1, Math.round(hh));
    checkSize(w, hh);
    var c = h.makeCanvas(w, hh);
    var ctx = c.getContext('2d', { willReadFrequently: false });
    if (!ctx) throw new Error('Your browser could not allocate a canvas this large. Try a smaller image.');
    return c;
  }
  /* Load a File into a full-size canvas and release the object URL. */
  async function fileToCanvas(h, file) {
    var img = await h.loadImage(file);
    try {
      var w = img.naturalWidth, hh = img.naturalHeight;
      if (!w || !hh) throw new Error('The image has no readable size. SVG files without a width and height are not supported here.');
      var c = mk(h, w, hh);
      c.getContext('2d').drawImage(img, 0, 0);
      return c;
    } finally {
      if (img._objectUrl) URL.revokeObjectURL(img._objectUrl);
    }
  }
  async function withImage(h, file, fn) {
    var img = await h.loadImage(file);
    try { return await fn(img); } finally { if (img._objectUrl) URL.revokeObjectURL(img._objectUrl); }
  }
  /* High-quality resample by repeated halving. src: image or canvas. */
  function drawScaled(h, src, sw, sh, w, hh) {
    checkSize(w, hh);
    var cur = src, cw = sw, ch = sh;
    while (cw / 2 >= w && ch / 2 >= hh) {
      var nw = Math.max(1, Math.floor(cw / 2)), nh = Math.max(1, Math.floor(ch / 2));
      var t = mk(h, nw, nh), tc = t.getContext('2d');
      tc.imageSmoothingQuality = 'high';
      tc.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh);
      cur = t; cw = nw; ch = nh;
    }
    var out = mk(h, w, hh), oc = out.getContext('2d');
    oc.imageSmoothingEnabled = true; oc.imageSmoothingQuality = 'high';
    oc.drawImage(cur, 0, 0, cw, ch, 0, 0, w, hh);
    return out;
  }
  function pickType(file, fmt) {
    if (fmt && fmt !== 'same') return fmt;
    return file && /^image\/(jpeg|webp|png)$/.test(file.type) ? file.type : 'image/png';
  }
  function flatten(h, canvas, color) {
    var c = mk(h, canvas.width, canvas.height), ctx = c.getContext('2d');
    ctx.fillStyle = color || '#ffffff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(canvas, 0, 0);
    return c;
  }
  async function encode(h, canvas, type, q) {
    var src = type === 'image/jpeg' ? flatten(h, canvas) : canvas;
    var blob = await h.canvasBlob(src, type, q == null ? 0.92 : q);
    if (blob.type !== type) throw new Error('Your browser cannot save ' + (LABEL[type] || type) + ' files. Choose PNG or JPG instead.');
    return blob;
  }
  /* Canvas -> {blob,name,info} for the files pattern. */
  async function saveCanvas(h, canvas, file, o, suffix, extra) {
    var type = pickType(file, o.fmt);
    var blob = await encode(h, canvas, type, o.q != null && !isNaN(o.q) ? o.q / 100 : 0.92);
    return {
      blob: blob, name: h.baseName(file.name) + suffix + '.' + EXT[type],
      info: canvas.width + ' × ' + canvas.height + ' px, ' + LABEL[type] + ', ' + h.bytes(blob.size) + (extra ? ' · ' + extra : '')
    };
  }
  function fmtFields(withQuality) {
    var f = [{ id: 'fmt', type: 'select', label: 'Output format', options: FMT_OPTIONS, value: 'same' }];
    if (withQuality !== false) f.push({ id: 'q', type: 'range', label: 'Quality (JPG and WebP)', min: 30, max: 100, value: 92, unit: '%', show: function (v) { return v.fmt !== 'image/png'; } });
    return f;
  }
  function hex2(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? '0' : '') + n.toString(16); }
  function toHex(r, g, b) { return ('#' + hex2(r) + hex2(g) + hex2(b)).toUpperCase(); }
  function toHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, s = 0, hu = 0, d = mx - mn;
    if (d) {
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) hu = (g - b) / d + (g < b ? 6 : 0); else if (mx === g) hu = (b - r) / d + 2; else hu = (r - g) / d + 4;
      hu *= 60;
    }
    return 'hsl(' + Math.round(hu) + ', ' + Math.round(s * 100) + '%, ' + Math.round(l * 100) + '%)';
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function errBox(h, host, e) {
    h.clear(host);
    host.appendChild(h.el('div', { class: 'msg err', role: 'alert', text: (e && e.message) || String(e) }));
  }
  /* Single-image loader for custom tools. onCanvas(canvas, file) gets a full-size canvas. */
  function imagePicker(h, root, onCanvas, errHost, label) {
    var drop = h.drop({
      accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/svg+xml,image/avif', multiple: false, label: label,
      onFiles: async function (list) {
        var f = list[0];
        if (f.size > 80 * 1048576) { h.clear(errHost); errBox(h, errHost, new Error('That file is larger than 80 MB.')); return; }
        try {
          h.clear(errHost);
          var c = await fileToCanvas(h, f);
          onCanvas(c, f);
        } catch (e) { errBox(h, errHost, e); }
      }
    });
    root.appendChild(drop);
    return drop;
  }
  function pointerPos(canvas, e) {
    var r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height), k: canvas.width / r.width };
  }
  /* Detect embedded metadata in raw bytes. Returns a list of labels. */
  function metaFound(buf, type) {
    var u = new Uint8Array(buf), found = [], i;
    function str(a, n) { var s = ''; for (var k = 0; k < n && a + k < u.length; k++) s += String.fromCharCode(u[a + k]); return s; }
    if (type === 'image/jpeg' && u[0] === 0xFF && u[1] === 0xD8) {
      i = 2;
      while (i + 4 < u.length && u[i] === 0xFF) {
        var m = u[i + 1];
        if (m === 0xDA || m === 0xD9) break;
        var len = (u[i + 2] << 8) | u[i + 3];
        if (m === 0xE1) {
          if (str(i + 4, 6) === 'Exif\0\0') found.push('EXIF');
          else if (str(i + 4, 28).indexOf('http://ns.adobe.com/xap') === 0) found.push('XMP');
        } else if (m === 0xED && str(i + 4, 9) === 'Photoshop') found.push('IPTC/Photoshop');
        else if (m === 0xE2 && str(i + 4, 11) === 'ICC_PROFILE') found.push('ICC profile');
        else if (m === 0xFE) found.push('Comment');
        i += 2 + len;
      }
    } else if (type === 'image/png' && str(1, 3) === 'PNG') {
      i = 8;
      while (i + 8 <= u.length) {
        var cl = ((u[i] << 24) | (u[i + 1] << 16) | (u[i + 2] << 8) | u[i + 3]) >>> 0, ty = str(i + 4, 4);
        if (ty === 'eXIf') found.push('EXIF'); else if (ty === 'tEXt' || ty === 'iTXt' || ty === 'zTXt') { if (found.indexOf('Text chunks') < 0) found.push('Text chunks'); } else if (ty === 'iCCP') found.push('ICC profile');
        if (ty === 'IDAT' || ty === 'IEND') break;
        i += 12 + cl;
      }
    } else if (type === 'image/webp' && str(0, 4) === 'RIFF') {
      i = 12;
      while (i + 8 <= u.length) {
        var wl = u[i + 4] | (u[i + 5] << 8) | (u[i + 6] << 16) | (u[i + 7] << 24), wt = str(i, 4);
        if (wt === 'EXIF') found.push('EXIF'); else if (wt === 'XMP ') found.push('XMP'); else if (wt === 'ICCP') found.push('ICC profile');
        i += 8 + wl + (wl & 1);
      }
    }
    return found;
  }

  /* ---- pixel effects used by photo-filters and blur-or-pixelate ---- */
  function boxesFor(sigma, n) {
    var wi = Math.sqrt(12 * sigma * sigma / n + 1), wl = Math.floor(wi);
    if (wl % 2 === 0) wl--;
    var wu = wl + 2, m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4)), s = [];
    for (var i = 0; i < n; i++) s.push(i < m ? wl : wu);
    return s;
  }
  function boxPass(src, dst, w, hh, r, horiz) {
    var n = horiz ? w : hh, lines = horiz ? hh : w, step = horiz ? 4 : w * 4, lstep = horiz ? w * 4 : 4, div = 2 * r + 1;
    for (var l = 0; l < lines; l++) {
      var base = l * lstep;
      for (var c = 0; c < 4; c++) {
        var sum = 0, k;
        for (k = -r; k <= r; k++) sum += src[base + Math.min(n - 1, Math.max(0, k)) * step + c];
        for (var i = 0; i < n; i++) {
          dst[base + i * step + c] = sum / div;
          sum += src[base + Math.min(n - 1, i + r + 1) * step + c] - src[base + Math.max(0, i - r) * step + c];
        }
      }
    }
  }
  function blurData(data, w, hh, radius) {
    if (!(radius >= 0.5)) return;
    var boxes = boxesFor(radius, 3), tmp = new Uint8ClampedArray(data.length);
    for (var i = 0; i < boxes.length; i++) {
      var r = (boxes[i] - 1) / 2;
      boxPass(data, tmp, w, hh, r, true);
      boxPass(tmp, data, w, hh, r, false);
    }
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function filterData(d, p) {
    var br = p.brightness / 100, co = p.contrast / 100, sa = p.saturate / 100, gr = p.grayscale / 100, se = p.sepia / 100, inv = p.invert / 100;
    var neutral = br === 1 && co === 1 && sa === 1 && !gr && !se && !inv;
    if (neutral) return;
    for (var i = 0; i < d.length; i += 4) {
      var r = d[i] * br, g = d[i + 1] * br, b = d[i + 2] * br;
      r = (r - 127.5) * co + 127.5; g = (g - 127.5) * co + 127.5; b = (b - 127.5) * co + 127.5;
      var l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = l + (r - l) * sa; g = l + (g - l) * sa; b = l + (b - l) * sa;
      if (gr) { l = 0.2126 * r + 0.7152 * g + 0.0722 * b; r = lerp(r, l, gr); g = lerp(g, l, gr); b = lerp(b, l, gr); }
      if (se) {
        var sr = 0.393 * r + 0.769 * g + 0.189 * b, sg = 0.349 * r + 0.686 * g + 0.168 * b, sb = 0.272 * r + 0.534 * g + 0.131 * b;
        r = lerp(r, sr, se); g = lerp(g, sg, se); b = lerp(b, sb, se);
      }
      if (inv) { r = lerp(r, 255 - r, inv); g = lerp(g, 255 - g, inv); b = lerp(b, 255 - b, inv); }
      d[i] = r; d[i + 1] = g; d[i + 2] = b;
    }
  }
  function pixelateRegion(h, canvas, x, y, w, hh, block) {
    block = Math.max(2, Math.round(block));
    var sw = Math.max(1, Math.ceil(w / block)), sh = Math.max(1, Math.ceil(hh / block));
    var small = mk(h, sw, sh), sc = small.getContext('2d');
    sc.imageSmoothingEnabled = true; sc.imageSmoothingQuality = 'high';
    sc.drawImage(canvas, x, y, w, hh, 0, 0, sw, sh);
    var ctx = canvas.getContext('2d');
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, hh); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(x, y, w, hh);
    ctx.drawImage(small, 0, 0, sw, sh, x, y, sw * block, sh * block);
    ctx.restore();
  }
  function blurRegion(canvas, x, y, w, hh, radius) {
    var ctx = canvas.getContext('2d'), id = ctx.getImageData(x, y, w, hh);
    blurData(id.data, w, hh, radius);
    ctx.putImageData(id, x, y);
  }

  /* ------------------------------------------------------------------ */
  /* Image compressor                                                    */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'image-compressor', cat: 'image', featured: true,
    name: 'Image Compressor',
    desc: 'Reduce JPG, PNG and WebP file size without visible quality loss. Batch compress many photos privately in your browser.',
    kw: ['compress image', 'reduce image size', 'jpg compressor', 'png compressor', 'optimize photos', 'tinypng alternative'],
    about: 'Large photos slow down websites and fail email size limits. This tool re-encodes your images at a quality you choose and can also scale them down, usually shrinking photos by 50 to 90 percent with little visible difference. Because the work happens on your device, you can compress as many images as you like without uploads, limits or watermarks.',
    howto: ['Choose images or drop them onto the box. You can select many at once.', 'Pick an output format and a quality. Around 75 to 80 percent is a good balance.', 'Press Compress, then download each file or all of them as a ZIP.'],
    faq: [
      { q: 'Will my images be uploaded?', a: 'No. Compression runs entirely in your browser, so your photos never leave your device.' },
      { q: 'Which quality setting should I use?', a: 'For photos, 70 to 80 percent usually gives a much smaller file that looks the same on screen. Lower it for thumbnails, raise it for print.' },
      { q: 'Why did my PNG not get much smaller?', a: 'PNG is lossless, so photos stay large and the quality slider has no effect on it. Choose WebP or JPG as the output format for far smaller files.' },
      { q: 'Is any metadata kept?', a: 'No. Re-encoding drops EXIF data such as camera model and GPS location, which also saves a few kilobytes.' }
    ],
    files: { accept: 'image/png,image/jpeg,image/webp', multiple: true, maxMB: 60 },
    button: 'Compress images',
    fields: [
      { id: 'fmt', type: 'select', label: 'Output format', options: [['same', 'Same as original'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP']], value: 'same' },
      { id: 'q', type: 'range', label: 'Quality (JPG and WebP)', min: 10, max: 100, step: 1, value: 78, unit: '%' },
      { id: 'maxw', type: 'number', label: 'Max width (optional)', placeholder: 'e.g. 1920', unit: 'px', min: 1 }
    ],
    process: function (file, o, h) {
      return withImage(h, file, async function (img) {
        var w = img.naturalWidth, hh = img.naturalHeight, ow = w;
        if (!w || !hh) throw new Error('The image has no readable size.');
        var scaled = false;
        if (o.maxw > 0 && w > o.maxw) { hh = Math.round(hh * o.maxw / w); w = Math.max(1, Math.round(o.maxw)); scaled = true; }
        var type = o.fmt === 'same' ? (/^image\/(jpeg|webp|png)$/.test(file.type) ? file.type : 'image/png') : o.fmt;
        var c;
        if (scaled) c = drawScaled(h, img, img.naturalWidth, img.naturalHeight, w, hh);
        else { c = mk(h, w, hh); c.getContext('2d').drawImage(img, 0, 0); }
        var blob = await encode(h, c, type, o.q / 100);
        var ext = EXT[type];
        var saved = Math.round((1 - blob.size / file.size) * 100);
        if (blob.size >= file.size && type === file.type && !scaled) {
          return { blob: file, name: h.baseName(file.name) + '-compressed.' + ext, info: 'Already well optimized (' + h.bytes(file.size) + '), kept original' };
        }
        return { blob: blob, name: h.baseName(file.name) + '-compressed.' + ext, info: h.bytes(file.size) + ' → ' + h.bytes(blob.size) + ' (' + (saved > 0 ? '-' + saved + '%' : 'no saving') + ')' + (scaled ? ', ' + ow + ' → ' + w + ' px wide' : '') };
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Image resizer                                                       */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'image-resizer', cat: 'image', featured: true,
    name: 'Image Resizer',
    desc: 'Resize photos and images by exact pixels or by percent, keep the aspect ratio, and save as JPG, PNG or WebP. Batch friendly.',
    kw: ['resize image', 'change image dimensions', 'resize photo online', 'image size in pixels', 'scale image', 'resize to percent'],
    about: 'Set a new width and height in pixels, or scale the image by a percentage. With Keep aspect ratio switched on, entering only a width or only a height is enough, and entering both fits the picture inside that box without stretching. Large reductions are done in several smooth steps so small versions stay sharp. Several images can be resized at once with the same settings.',
    howto: ['Add one or more images.', 'Choose Pixels or Percent. For pixels, type a width, a height or both. Leave Keep aspect ratio on to avoid stretching.', 'Pick an output format, press Resize, and download the results.'],
    faq: [
      { q: 'What happens if I enter both width and height?', a: 'With Keep aspect ratio on, the image is scaled to fit inside that box, so one side may end up smaller than you typed. Turn it off to force the exact size, which can stretch the picture.' },
      { q: 'Can I make an image bigger?', a: 'Yes, but enlarging cannot add detail, so the picture looks softer. It is fine for modest increases.' },
      { q: 'Is there a maximum size?', a: 'Output is limited to 16384 pixels on a side and about 268 megapixels in total. Phones and tablets may allow less, in which case you will see an error.' },
      { q: 'Are my files uploaded?', a: 'No. Resizing happens in your browser, nothing leaves your device.' }
    ],
    files: { accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp', multiple: true, maxMB: 60 },
    button: 'Resize images',
    fields: [
      { id: 'mode', type: 'radio', label: 'Resize by', options: [['px', 'Pixels'], ['pct', 'Percent']], value: 'px' },
      { id: 'width', type: 'number', label: 'Width', unit: 'px', min: 1, placeholder: 'auto', show: function (v) { return v.mode === 'px'; } },
      { id: 'height', type: 'number', label: 'Height', unit: 'px', min: 1, placeholder: 'auto', show: function (v) { return v.mode === 'px'; } },
      { id: 'keep', type: 'checkbox', label: 'Keep aspect ratio', value: true, show: function (v) { return v.mode === 'px'; } },
      { id: 'pct', type: 'range', label: 'Scale', min: 1, max: 400, value: 50, unit: '%', show: function (v) { return v.mode === 'pct'; } }
    ].concat(fmtFields()),
    process: function (file, o, h) {
      return withImage(h, file, async function (img) {
        var iw = img.naturalWidth, ih = img.naturalHeight, w, hh;
        if (!iw || !ih) throw new Error('The image has no readable size.');
        if (o.mode === 'pct') {
          w = iw * o.pct / 100; hh = ih * o.pct / 100;
        } else {
          var hasW = o.width > 0, hasH = o.height > 0;
          if (!hasW && !hasH) throw new Error('Enter a width, a height or both.');
          if (o.keep) {
            var s = hasW && hasH ? Math.min(o.width / iw, o.height / ih) : hasW ? o.width / iw : o.height / ih;
            w = iw * s; hh = ih * s;
          } else { w = hasW ? o.width : iw; hh = hasH ? o.height : ih; }
        }
        w = Math.max(1, Math.round(w)); hh = Math.max(1, Math.round(hh));
        var c = drawScaled(h, img, iw, ih, w, hh);
        return saveCanvas(h, c, file, o, '-' + w + 'x' + hh, iw + ' × ' + ih + ' → ' + w + ' × ' + hh);
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Converter family (factory)                                          */
  /* ------------------------------------------------------------------ */
  var FORMATS = {
    png: { label: 'PNG', mime: 'image/png', accept: 'image/png,.png' },
    jpg: { label: 'JPG', mime: 'image/jpeg', accept: 'image/jpeg,.jpg,.jpeg' },
    webp: { label: 'WebP', mime: 'image/webp', accept: 'image/webp,.webp' }
  };
  var PAIRS = [
    { from: 'png', to: 'jpg', featured: true,
      desc: 'Convert PNG images to JPG online. Transparent areas become a background colour you choose (white by default) and file size drops a lot.',
      kw: ['png to jpg', 'convert png to jpeg', 'png to jpg converter', 'change png to jpg', 'png to jpeg online'],
      about: 'PNG files are lossless and often huge, especially screenshots and photos. Converting to JPG typically cuts the size by 70 percent or more, which helps with upload limits and page speed. JPG has no transparency, so any see-through areas are filled with a background colour, white by default, instead of turning black. You can pick another colour and the JPG quality.',
      extra: { q: 'Why did my transparent PNG get a white background?', a: 'JPG cannot store transparency. This converter paints transparent pixels with the background colour you choose (white by default) so the result looks as expected. Use PNG or WebP output if you need to keep transparency.' } },
    { from: 'jpg', to: 'png',
      desc: 'Convert JPG photos to PNG online. Saves a lossless copy in your browser. Great when an app or editor only accepts PNG files.',
      kw: ['jpg to png', 'jpeg to png', 'convert jpg to png', 'jpg to png converter', 'change jpeg to png'],
      about: 'Some design tools, stickers, game engines and forms only accept PNG. This converter decodes your JPG and writes it back as PNG without any further quality loss. Note that the JPG compression artifacts already in the picture stay, and the PNG will be larger, often three to five times the size. It does not make the image transparent or sharper.',
      extra: { q: 'Will converting JPG to PNG improve quality?', a: 'No. It stops further quality loss from re-saving, but detail already lost to JPG compression cannot come back. Expect a much bigger file with the same look.' } },
    { from: 'webp', to: 'jpg',
      desc: 'Convert WebP images to JPG so they open anywhere. Transparent areas are filled with white or a colour you choose. Free and private.',
      kw: ['webp to jpg', 'webp to jpeg', 'convert webp to jpg', 'webp to jpg converter', 'save webp as jpg'],
      about: 'WebP is common on the web but many email clients, older editors and print services still reject it. Converting to JPG makes the picture open almost everywhere. Animated WebP files become a still of the first frame, and transparent areas are filled with a background colour because JPG has no transparency.',
      extra: { q: 'What happens to animated WebP files?', a: 'Only the first frame is converted, because the browser canvas draws a single still image. Use a video or GIF tool for animations.' } },
    { from: 'jpg', to: 'webp',
      desc: 'Convert JPG to WebP to make images 25 to 35 percent smaller at similar quality. Runs in your browser with adjustable quality.',
      kw: ['jpg to webp', 'jpeg to webp', 'convert jpg to webp', 'jpg to webp converter', 'make images webp for seo'],
      about: 'WebP files are usually 25 to 35 percent smaller than JPG at comparable quality, which improves page speed and Core Web Vitals scores. Convert your JPG photos here and choose the quality, around 80 percent is a good start. All current browsers display WebP, though some older desktop programs and social uploads may not accept it.',
      extra: { q: 'Is WebP smaller than JPG for every photo?', a: 'Usually, but not always. Very small or already heavily compressed JPGs can come out similar in size. Compare the sizes shown after conversion and keep the smaller file.' } },
    { from: 'png', to: 'webp',
      desc: 'Convert PNG to WebP and keep transparency. Much smaller files for websites, with adjustable quality, converted privately in your browser.',
      kw: ['png to webp', 'convert png to webp', 'png to webp converter', 'png to webp with transparency', 'compress png to webp'],
      about: 'WebP supports transparency like PNG but is far smaller for most images, often 60 to 80 percent smaller for photos and logos with soft edges. This converter keeps the alpha channel, so cut-out graphics stay transparent. Lower the quality slider for smaller files, and compare the result on your page before replacing the original.',
      extra: { q: 'Does PNG to WebP keep transparency?', a: 'Yes. The alpha channel is preserved, so transparent logos and cut-outs stay transparent in the WebP file.' } },
    { from: 'webp', to: 'png',
      desc: 'Convert WebP to PNG without losing transparency. Use it when an editor, marketplace or document tool will not accept WebP files.',
      kw: ['webp to png', 'convert webp to png', 'webp to png converter', 'webp to png transparent', 'save webp as png'],
      about: 'If a design program, slide deck or online form refuses a WebP file, convert it to PNG. Transparency is kept, and the pixels are written losslessly, so nothing degrades further. PNG files are usually larger than the WebP original. Animated WebP files are converted to a still image of the first frame.',
      extra: { q: 'Why is the PNG bigger than my WebP?', a: 'WebP compresses much more efficiently than PNG, so the same pixels take more space in PNG. The look is identical, only the file size grows.' } }
  ];

  for (var pi = 0; pi < PAIRS.length; pi++) {
    (function (p) {
      var from = FORMATS[p.from], to = FORMATS[p.to], id = p.from + '-to-' + p.to;
      var lossy = to.mime !== 'image/png';
      var fields = [];
      if (to.mime === 'image/jpeg') fields.push({ id: 'bg', type: 'color', label: 'Background for transparent areas', value: '#ffffff' });
      if (lossy) fields.push({ id: 'q', type: 'range', label: 'Quality', min: 30, max: 100, value: to.mime === 'image/webp' ? 82 : 90, unit: '%' });
      tool({
        id: id, cat: 'image', featured: !!p.featured,
        name: from.label + ' to ' + to.label + ' Converter',
        desc: p.desc, kw: p.kw, about: p.about,
        howto: ['Choose your ' + from.label + ' images or drop them onto the box. Several files at once are fine.',
          to.mime === 'image/jpeg' ? 'Pick a background colour for transparent areas and a JPG quality (90 percent is a safe default).' : lossy ? 'Set the quality. 80 percent is a good balance of size and sharpness.' : 'There is nothing to configure, PNG output is always lossless.',
          'Press Convert, then download each ' + to.label + ' file or all of them as a ZIP.'],
        faq: [
          p.extra,
          { q: 'Are my images uploaded to a server?', a: 'No. The conversion runs in your browser using canvas, so your files never leave your device.' },
          { q: 'Is there a file size or count limit?', a: 'Each file can be up to 60 MB and the pixel size is limited to what your browser can draw, about 16384 pixels on a side. There is no limit on how many files you convert.' },
          { q: 'Is EXIF or camera data kept?', a: 'No. The image is redrawn and saved fresh, so camera details and GPS location are not copied into the ' + to.label + ' file.' }
        ],
        files: { accept: from.accept, multiple: true, maxMB: 60 },
        button: 'Convert to ' + to.label,
        fields: fields,
        process: function (file, o, h) {
          return withImage(h, file, async function (img) {
            var w = img.naturalWidth, hh = img.naturalHeight;
            if (!w || !hh) throw new Error('The image has no readable size.');
            var c = mk(h, w, hh), ctx = c.getContext('2d');
            if (to.mime === 'image/jpeg') { ctx.fillStyle = o.bg || '#ffffff'; ctx.fillRect(0, 0, w, hh); }
            ctx.drawImage(img, 0, 0);
            var blob = await encode(h, c, to.mime, lossy ? o.q / 100 : undefined);
            var saved = Math.round((1 - blob.size / file.size) * 100);
            return { blob: blob, name: h.baseName(file.name) + '.' + EXT[to.mime], info: w + ' × ' + hh + ' px, ' + h.bytes(file.size) + ' → ' + h.bytes(blob.size) + (saved > 0 ? ' (-' + saved + '%)' : saved < 0 ? ' (+' + (-saved) + '%)' : '') };
          });
        }
      });
    })(PAIRS[pi]);
  }

  /* ------------------------------------------------------------------ */
  /* Image cropper (interactive)                                         */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'image-cropper', cat: 'image',
    name: 'Image Cropper',
    desc: 'Crop a photo by dragging a box over it. Presets for 1:1, 4:3, 16:9 and free shape, exact pixel inputs, works with touch or mouse.',
    kw: ['crop image', 'crop photo online', 'image cropper', 'crop picture to square', 'crop to 16:9', 'trim image'],
    about: 'Drag on the picture to draw a crop box, drag inside the box to move it and drag its corners to resize. Choose a ratio such as 1:1 for avatars, 4:3 or 16:9 for slides and video thumbnails, or Free for any shape. The pixel boxes below the preview show the exact position and size, and you can type values for precise crops. The cropped area is cut from the original full-resolution image, not from the preview.',
    howto: ['Choose an image.', 'Pick a ratio, then drag the box on the picture. Drag inside to move it, drag a corner to resize, or type exact numbers.', 'Choose the format and press Crop and download.'],
    faq: [
      { q: 'Is the crop made from the full-resolution image?', a: 'Yes. The preview is scaled to fit the screen, but the crop is cut from the original pixels so you keep full quality.' },
      { q: 'Does it work on a phone?', a: 'Yes. It uses pointer events, so touch dragging works. The page will not scroll while your finger is on the picture.' },
      { q: 'How do I crop to an exact size?', a: 'Type the X, Y, Width and Height values in pixels. With a ratio selected, changing the width also updates the height.' }
    ],
    init: function (root, h) {
      var errHost = h.el('div'), ui = h.el('div', { hidden: true });
      var S = { src: null, file: null, W: 0, H: 0, r: { x: 0, y: 0, w: 0, h: 0 }, ratio: 0, view: null, dw: 0, dh: 0, mode: null };
      var view = h.el('canvas', { style: { touchAction: 'none', maxWidth: '100%', height: 'auto', cursor: 'crosshair', display: 'block' }, 'aria-label': 'Crop area. Drag to select.' });
      var stage = h.el('div', { class: 'stage' }, view);
      var info = h.el('div', { class: 'hint', 'aria-live': 'polite' });
      var presets = [['Free', 0], ['1:1', 1], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9], ['9:16', 9 / 16]];
      var pbtns = presets.map(function (p) {
        var b = h.btn(p[0], function () { setRatio(p[1]); }, 'sm ghost');
        b.dataset.ratio = p[1];
        return b;
      });
      var form = h.form([
        { id: 'cx', type: 'number', label: 'X', unit: 'px', min: 0, step: 1 },
        { id: 'cy', type: 'number', label: 'Y', unit: 'px', min: 0, step: 1 },
        { id: 'cw', type: 'number', label: 'Width', unit: 'px', min: 1, step: 1 },
        { id: 'ch', type: 'number', label: 'Height', unit: 'px', min: 1, step: 1 }
      ], function (id) { fromInputs(id); });
      var out = h.form([
        { id: 'fmt', type: 'select', label: 'Format', options: FMT3, value: 'image/png' },
        { id: 'q', type: 'range', label: 'Quality', min: 30, max: 100, value: 92, unit: '%', show: function (v) { return v.fmt !== 'image/png'; } }
      ]);
      var go = h.btn('Crop and download', async function () {
        try {
          var r = clampRect(S.r), o = out.values();
          var c = mk(h, r.w, r.h);
          c.getContext('2d').drawImage(S.src, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
          var blob = await encode(h, c, o.fmt, o.q / 100);
          h.download(blob, h.baseName(S.file.name) + '-cropped.' + EXT[o.fmt]);
          info.textContent = 'Saved ' + r.w + ' × ' + r.h + ' px, ' + h.bytes(blob.size) + '.';
        } catch (e) { errBox(h, errHost, e); }
      }, 'primary');

      function clampRect(r) {
        var x = Math.max(0, Math.min(S.W - 1, Math.round(r.x))), y = Math.max(0, Math.min(S.H - 1, Math.round(r.y)));
        return { x: x, y: y, w: Math.max(1, Math.min(S.W - x, Math.round(r.w))), h: Math.max(1, Math.min(S.H - y, Math.round(r.h))) };
      }
      function sync() {
        var r = clampRect(S.r);
        form.set({ cx: r.x, cy: r.y, cw: r.w, ch: r.h });
        info.textContent = 'Selection: ' + r.w + ' × ' + r.h + ' px at (' + r.x + ', ' + r.y + '). Original: ' + S.W + ' × ' + S.H + ' px.';
        draw();
      }
      function draw() {
        var ctx = view.getContext('2d'), k = S.dw / S.W, r = S.r;
        ctx.clearRect(0, 0, view.width, view.height);
        ctx.drawImage(S.src, 0, 0, S.dw, S.dh);
        var x = r.x * k, y = r.y * k, w = r.w * k, hh = r.h * k;
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillRect(0, 0, S.dw, y); ctx.fillRect(0, y + hh, S.dw, S.dh - y - hh);
        ctx.fillRect(0, y, x, hh); ctx.fillRect(x + w, y, S.dw - x - w, hh);
        ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
        ctx.beginPath();
        for (var i = 1; i < 3; i++) { ctx.moveTo(x + w * i / 3, y); ctx.lineTo(x + w * i / 3, y + hh); ctx.moveTo(x, y + hh * i / 3); ctx.lineTo(x + w, y + hh * i / 3); }
        ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, hh);
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 1;
        [[x, y], [x + w, y], [x, y + hh], [x + w, y + hh]].forEach(function (c) { ctx.fillRect(c[0] - 5, c[1] - 5, 10, 10); ctx.strokeRect(c[0] - 5, c[1] - 5, 10, 10); });
      }
      function fitRatio(w, hh, anchorLeft, anchorTop, ax, ay) {
        /* shrink (w,hh) to the ratio and to the room available from the anchor */
        var r = S.ratio;
        if (r) { if (w / hh > r) w = hh * r; else hh = w / r; }
        var roomW = anchorLeft ? S.W - ax : ax, roomH = anchorTop ? S.H - ay : ay;
        if (w > roomW) { w = roomW; if (r) hh = w / r; }
        if (hh > roomH) { hh = roomH; if (r) w = hh * r; }
        return { w: w, h: hh };
      }
      function rectFromAnchor(ax, ay, px, py) {
        px = Math.max(0, Math.min(S.W, px)); py = Math.max(0, Math.min(S.H, py));
        var dx = px - ax, dy = py - ay, sx = dx >= 0, sy = dy >= 0;
        var w = Math.abs(dx), hh = Math.abs(dy);
        if (S.ratio) { w = Math.max(w, hh * S.ratio); hh = w / S.ratio; }
        var f = fitRatio(w, hh, sx, sy, ax, ay);
        return { x: sx ? ax : ax - f.w, y: sy ? ay : ay - f.h, w: f.w, h: f.h };
      }
      function setRatio(r) {
        S.ratio = r;
        pbtns.forEach(function (b) { b.classList.toggle('primary', Number(b.dataset.ratio) === r); b.classList.toggle('ghost', Number(b.dataset.ratio) !== r); });
        if (!S.src || !r) return;
        var cx = S.r.x + S.r.w / 2, cy = S.r.y + S.r.h / 2;
        var w = Math.min(S.r.w, S.W), hh = w / r;
        if (hh > S.H) { hh = S.H; w = hh * r; }
        if (hh > S.r.h * 1.6 || w > S.W) { /* keep sensible size */ }
        var x = Math.max(0, Math.min(S.W - w, cx - w / 2)), y = Math.max(0, Math.min(S.H - hh, cy - hh / 2));
        S.r = { x: x, y: y, w: w, h: hh };
        sync();
      }
      function fromInputs(id) {
        var v = form.values(), r = { x: v.cx, y: v.cy, w: v.cw, h: v.ch };
        if (isNaN(r.x)) r.x = S.r.x; if (isNaN(r.y)) r.y = S.r.y; if (isNaN(r.w)) r.w = S.r.w; if (isNaN(r.h)) r.h = S.r.h;
        r.x = Math.max(0, Math.min(S.W - 1, r.x)); r.y = Math.max(0, Math.min(S.H - 1, r.y));
        r.w = Math.max(1, Math.min(S.W - r.x, r.w)); r.h = Math.max(1, Math.min(S.H - r.y, r.h));
        if (S.ratio) {
          if (id === 'ch') { r.w = r.h * S.ratio; if (r.w > S.W - r.x) { r.w = S.W - r.x; r.h = r.w / S.ratio; } }
          else { r.h = r.w / S.ratio; if (r.h > S.H - r.y) { r.h = S.H - r.y; r.w = r.h * S.ratio; } }
        }
        S.r = { x: r.x, y: r.y, w: r.w, h: r.h };
        var rr = clampRect(S.r);
        info.textContent = 'Selection: ' + rr.w + ' × ' + rr.h + ' px at (' + rr.x + ', ' + rr.y + ').';
        if (S.ratio) form.set({ cw: rr.w, ch: rr.h });
        draw();
      }
      /* pointer interaction */
      view.addEventListener('pointerdown', function (e) {
        if (!S.src) return;
        e.preventDefault();
        var p = pointerPos(view, e), r = S.r, hr = 20 * p.k;
        var corners = [[r.x, r.y, r.x + r.w, r.y + r.h], [r.x + r.w, r.y, r.x, r.y + r.h], [r.x, r.y + r.h, r.x + r.w, r.y], [r.x + r.w, r.y + r.h, r.x, r.y]];
        S.mode = null;
        for (var i = 0; i < corners.length; i++) {
          if (Math.abs(p.x - corners[i][0]) <= hr && Math.abs(p.y - corners[i][1]) <= hr) { S.mode = 'resize'; S.ax = corners[i][2]; S.ay = corners[i][3]; break; }
        }
        if (!S.mode) {
          if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { S.mode = 'move'; S.ox = p.x - r.x; S.oy = p.y - r.y; }
          else { S.mode = 'new'; S.ax = Math.max(0, Math.min(S.W, p.x)); S.ay = Math.max(0, Math.min(S.H, p.y)); }
        }
        try { view.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });
      view.addEventListener('pointermove', function (e) {
        if (!S.mode) return;
        e.preventDefault();
        var p = pointerPos(view, e);
        if (S.mode === 'move') {
          S.r = { x: Math.max(0, Math.min(S.W - S.r.w, p.x - S.ox)), y: Math.max(0, Math.min(S.H - S.r.h, p.y - S.oy)), w: S.r.w, h: S.r.h };
        } else S.r = rectFromAnchor(S.ax, S.ay, p.x, p.y);
        if (S.r.w < 1) S.r.w = 1; if (S.r.h < 1) S.r.h = 1;
        sync();
      });
      function end() { S.mode = null; }
      view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);

      ui.appendChild(h.el('div', { class: 'row' }, h.el('div', { class: 'seg-like actions' }, pbtns)));
      ui.appendChild(stage);
      ui.appendChild(info);
      ui.appendChild(h.el('div', { class: 'opts' }, form.el));
      ui.appendChild(h.el('div', { class: 'opts' }, out.el));
      ui.appendChild(h.el('div', { class: 'actions' }, go));
      imagePicker(h, root, function (c, f) {
        S.src = c; S.file = f; S.W = c.width; S.H = c.height;
        S.dw = Math.min(S.W, 720); S.dh = Math.max(1, Math.round(S.dw * S.H / S.W));
        view.width = S.dw; view.height = S.dh;
        S.r = { x: S.W * 0.1, y: S.H * 0.1, w: S.W * 0.8, h: S.H * 0.8 };
        ui.hidden = false;
        setRatio(0);
        S.r = { x: Math.round(S.W * 0.1), y: Math.round(S.H * 0.1), w: Math.round(S.W * 0.8), h: Math.round(S.H * 0.8) };
        sync();
      }, errHost);
      root.appendChild(errHost);
      root.appendChild(ui);
    }
  });

  /* ------------------------------------------------------------------ */
  /* Rotate and flip                                                     */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'rotate-flip-image', cat: 'image',
    name: 'Rotate and Flip Image',
    desc: 'Rotate images 90, 180 or 270 degrees, by any custom angle, or flip them horizontally and vertically. Batch ready, runs in your browser.',
    kw: ['rotate image', 'flip image', 'mirror image', 'rotate photo online', 'rotate picture 90 degrees', 'flip photo horizontally'],
    about: 'Fix sideways photos, mirror a selfie or straighten a scan. Choose a quarter turn or type any angle, and flip the image horizontally, vertically or both. Quarter turns keep every pixel intact and simply swap the width and height. A custom angle enlarges the canvas so the corners are not cut off, and fills the new corners with transparency or a colour of your choice.',
    howto: ['Add one or more images.', 'Choose a rotation, or pick Custom and type an angle in degrees. Positive angles turn clockwise.', 'Tick Flip horizontal or vertical if needed, then press Apply and download.'],
    faq: [
      { q: 'Which way does a positive angle turn?', a: 'Clockwise. Use a negative number such as -90 or -15 to turn the image counter-clockwise.' },
      { q: 'Why are there empty corners after a custom angle?', a: 'A tilted rectangle needs a larger canvas. The new corners are transparent for PNG and WebP, or filled with your colour. JPG always needs a solid colour, so transparent corners turn white.' },
      { q: 'Do I lose quality with 90 degree turns?', a: 'Not in PNG. For JPG and WebP the image is saved again at the quality you set, so use a high value if you rotate repeatedly.' }
    ],
    files: { accept: 'image/png,image/jpeg,image/webp,image/gif,image/bmp', multiple: true, maxMB: 60 },
    button: 'Apply',
    fields: [
      { id: 'rot', type: 'select', label: 'Rotate', options: [['0', 'No rotation'], ['90', '90° clockwise'], ['180', '180°'], ['270', '90° counter-clockwise'], ['custom', 'Custom angle']], value: '90' },
      { id: 'angle', type: 'number', label: 'Angle in degrees', value: 15, step: 'any', show: function (v) { return v.rot === 'custom'; } },
      { id: 'transparent', type: 'checkbox', label: 'Transparent corners (PNG and WebP)', value: true, show: function (v) { return v.rot === 'custom'; } },
      { id: 'bg', type: 'color', label: 'Corner colour', value: '#ffffff', show: function (v) { return v.rot === 'custom' && !v.transparent; } },
      { id: 'fh', type: 'checkbox', label: 'Flip horizontal (mirror left to right)' },
      { id: 'fv', type: 'checkbox', label: 'Flip vertical (mirror top to bottom)' }
    ].concat(fmtFields()),
    process: function (file, o, h) {
      return withImage(h, file, async function (img) {
        var w = img.naturalWidth, hh = img.naturalHeight;
        var deg = o.rot === 'custom' ? (isNaN(o.angle) ? 0 : o.angle) : Number(o.rot);
        var rad = deg * Math.PI / 180, cs = Math.abs(Math.cos(rad)), sn = Math.abs(Math.sin(rad));
        var nw = Math.round(w * cs + hh * sn), nh = Math.round(w * sn + hh * cs);
        if (deg % 90 === 0) { var q = ((deg % 360) + 360) % 360; if (q === 90 || q === 270) { nw = hh; nh = w; } else { nw = w; nh = hh; } }
        var c = mk(h, nw, nh), ctx = c.getContext('2d');
        if (o.rot === 'custom' && !o.transparent) { ctx.fillStyle = o.bg; ctx.fillRect(0, 0, nw, nh); }
        ctx.translate(nw / 2, nh / 2); ctx.rotate(rad); ctx.scale(o.fh ? -1 : 1, o.fv ? -1 : 1);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, -w / 2, -hh / 2);
        var what = [];
        if (deg) what.push('rotated ' + deg + '°'); if (o.fh) what.push('flipped horizontally'); if (o.fv) what.push('flipped vertically');
        return saveCanvas(h, c, file, o, '-rotated', what.join(', ') || 'unchanged');
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Image to Base64 / Base64 to image                                   */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'image-to-base64', cat: 'image',
    name: 'Image to Base64 Converter',
    desc: 'Turn an image into a Base64 data URL, raw Base64, an HTML img tag or CSS background, ready to copy. Nothing is uploaded.',
    kw: ['image to base64', 'convert image to base64', 'image to data url', 'base64 encode image', 'png to base64', 'embed image in html'],
    about: 'Base64 lets you embed a small image directly inside HTML, CSS, JSON or an email template, with no separate file request. Choose an image and copy the result as a full data URL, as raw Base64, as a ready-made img tag or as a CSS background rule. Base64 text is about one third bigger than the original file, so it suits icons and small graphics rather than large photos.',
    howto: ['Choose an image file.', 'Pick the output style: data URL, raw Base64, HTML img tag or CSS.', 'Press Copy, then paste it into your code.'],
    faq: [
      { q: 'Why is the Base64 text bigger than my file?', a: 'Base64 uses four characters for every three bytes, so the text is about 33 percent larger than the image. For big pictures a normal image file is better.' },
      { q: 'What is the difference between a data URL and raw Base64?', a: 'A data URL starts with data:image/png;base64, and can be used directly as an image source. Raw Base64 is only the encoded characters, used by APIs that add the type separately.' },
      { q: 'Can I embed large photos?', a: 'It works, but files above a few hundred kilobytes make pages slow and heavy. Files over 20 MB are refused because the text box cannot handle them.' }
    ],
    init: function (root, h) {
      var errHost = h.el('div'), outHost = h.el('div', { class: 'result' });
      var st = { data: '', file: null };
      var form = h.form([{ id: 'style', type: 'select', label: 'Output style', options: [['url', 'Data URL'], ['raw', 'Raw Base64 only'], ['img', 'HTML img tag'], ['css', 'CSS background']], value: 'url' }], function () { paint(); });
      function paint() {
        h.clear(outHost);
        if (!st.data) return;
        var s = form.values().style, comma = st.data.indexOf(','), raw = st.data.slice(comma + 1), text;
        if (s === 'url') text = st.data; else if (s === 'raw') text = raw;
        else if (s === 'img') text = '<img src="' + st.data + '" alt="" />'; else text = 'background-image: url("' + st.data + '");';
        outHost.appendChild(h.el('div', { class: 'stats' },
          h.el('div', { class: 'stat' }, h.el('div', { class: 'stat-v', text: h.bytes(st.file.size) }), h.el('div', { class: 'stat-k', text: 'Original file' })),
          h.el('div', { class: 'stat' }, h.el('div', { class: 'stat-v', text: h.num(text.length, 0) }), h.el('div', { class: 'stat-k', text: 'Characters' })),
          h.el('div', { class: 'stat' }, h.el('div', { class: 'stat-v', text: st.file.type || '-' }), h.el('div', { class: 'stat-k', text: 'Type' }))));
        var ta = h.el('textarea', { class: 'out-text mono', readOnly: true, rows: 8, 'aria-label': 'Base64 output' });
        ta.value = text;
        outHost.appendChild(ta);
        outHost.appendChild(h.el('div', { class: 'actions' },
          h.btn('Copy', function () { h.copy(text); }, 'primary sm'),
          h.btn('Download .txt', function () { h.download(text, h.baseName(st.file.name) + '-base64.txt'); }, 'ghost sm')));
        outHost.appendChild(h.el('div', { class: 'stage', style: { marginTop: '12px' } }, h.el('img', { src: st.data, alt: 'Preview of the encoded image', style: { maxHeight: '240px', width: 'auto' } })));
      }
      var drop = h.drop({
        accept: 'image/*', multiple: false, label: 'Choose an image or drop it here',
        onFiles: async function (list) {
          var f = list[0]; h.clear(errHost);
          if (f.size > 20 * 1048576) { errBox(h, errHost, new Error('That file is larger than 20 MB, which is too big to show as text.')); return; }
          try { st.data = await h.readFile(f, 'dataurl'); st.file = f; paint(); } catch (e) { errBox(h, errHost, e); }
        }
      });
      root.appendChild(drop); root.appendChild(errHost);
      root.appendChild(h.el('div', { class: 'opts' }, form.el));
      root.appendChild(outHost);
    }
  });

  tool({
    id: 'base64-to-image', cat: 'image',
    name: 'Base64 to Image Converter',
    desc: 'Paste a Base64 string or data URL and get the picture back with a preview, its size and a download button. Detects PNG, JPG, GIF, WebP and SVG.',
    kw: ['base64 to image', 'decode base64 image', 'data url to image', 'base64 to png', 'base64 to jpg', 'view base64 image'],
    about: 'Paste a data URL such as data:image/png;base64,... or just the raw Base64 characters. The tool reads the file signature to work out whether it is PNG, JPG, GIF, WebP, BMP or SVG, shows a preview and lets you download the file with the correct extension. Spaces, line breaks and URL-safe characters are cleaned up automatically.',
    howto: ['Paste the Base64 text or the whole data URL into the box.', 'Press Convert to image.', 'Check the preview, then download the file.'],
    faq: [
      { q: 'My Base64 has no data: prefix. Will it work?', a: 'Yes. The file type is detected from the first bytes of the decoded data, so raw Base64 works too.' },
      { q: 'Why do I get an invalid image error?', a: 'The text may be cut off, may contain extra characters, or may not be an image at all. Make sure you copied the whole string.' },
      { q: 'Can it decode PDFs or other files?', a: 'No. It only accepts images that a browser can display: PNG, JPG, GIF, WebP, BMP, AVIF and SVG.' }
    ],
    fields: [{ id: 'src', type: 'textarea', label: 'Base64 or data URL', rows: 8, mono: true, placeholder: 'data:image/png;base64,iVBORw0KGgo...' }],
    button: 'Convert to image',
    run: async function (v, h) {
      var s = String(v.src || '').trim();
      if (!s) return { error: 'Paste a Base64 string or data URL first.' };
      if (s.length > 40000000) return { error: 'That text is too large (over 40 million characters).' };
      var m = /^data:([^;,]*)((?:;[^;,]*)*),/i.exec(s), declared = '', b64 = s;
      if (m) { declared = m[1].toLowerCase(); b64 = s.slice(m[0].length); if (!/;base64/i.test(m[2])) return { error: 'This data URL is not Base64 encoded.' }; }
      b64 = b64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
      if (!/^[A-Za-z0-9+/]*$/.test(b64) || !b64.length) return { error: 'This does not look like valid Base64. It contains characters that Base64 cannot have.' };
      while (b64.length % 4) b64 += '=';
      var bin;
      try { bin = atob(b64); } catch (e) { return { error: 'This Base64 text could not be decoded. It may be incomplete.' }; }
      var u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      function at(n) { return String.fromCharCode.apply(null, Array.prototype.slice.call(u, 0, n)); }
      var head = at(Math.min(16, u.length)), type = '';
      if (u[0] === 0x89 && head.slice(1, 4) === 'PNG') type = 'image/png';
      else if (u[0] === 0xFF && u[1] === 0xD8) type = 'image/jpeg';
      else if (head.slice(0, 3) === 'GIF') type = 'image/gif';
      else if (head.slice(0, 4) === 'RIFF' && head.slice(8, 12) === 'WEBP') type = 'image/webp';
      else if (head.slice(0, 2) === 'BM') type = 'image/bmp';
      else if (head.slice(4, 12) === 'ftypavif') type = 'image/avif';
      else if (/^\s*(<\?xml|<svg)/i.test(bin.slice(0, 200))) type = 'image/svg+xml';
      else if (/^image\/(png|jpeg|gif|webp|bmp|avif|svg\+xml)$/.test(declared)) type = declared;
      if (!type) return { error: 'The decoded data is not a recognised image (PNG, JPG, GIF, WebP, BMP, AVIF or SVG).' };
      var blob = new Blob([u], { type: type }), url = URL.createObjectURL(blob), img;
      try { img = await h.loadImage(url); } catch (e) { URL.revokeObjectURL(url); return { error: 'The data was decoded but is not a valid image. It may be truncated.' }; }
      var w = img.naturalWidth, hh = img.naturalHeight;
      URL.revokeObjectURL(url);
      var ext = type === 'image/jpeg' ? 'jpg' : type === 'image/svg+xml' ? 'svg' : type.split('/')[1];
      var shown = type === 'image/svg+xml' ? 'data:' + type + ';base64,' + btoa(bin) : 'data:' + type + ';base64,' + btoa(bin);
      var notes = declared && declared !== type && declared !== 'application/octet-stream' ? 'Note: the data URL said ' + declared + ' but the content is ' + type + '.' : '';
      return { parts: [
        { stats: [['Type', type], ['Dimensions', w + ' × ' + hh + ' px'], ['File size', h.bytes(u.length)]] },
        notes ? { note: notes } : null,
        { html: '<div class="stage"><img alt="Decoded image" style="max-height:360px;width:auto" src="' + h.esc(shown) + '"></div>' },
        { blob: blob, filename: 'decoded-image.' + ext }
      ].filter(Boolean) };
    }
  });

  /* ------------------------------------------------------------------ */
  /* Photo filters                                                       */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'photo-filters', cat: 'image',
    name: 'Photo Filters and Adjustments',
    desc: 'Apply grayscale, sepia, brightness, contrast, saturation, blur and invert with a live preview, then download the full-size result.',
    kw: ['photo filters', 'image filters online', 'black and white photo', 'sepia filter', 'adjust brightness contrast', 'grayscale image'],
    about: 'Adjust brightness, contrast and saturation, turn a photo black and white, give it a warm sepia tone, invert the colours or soften it with blur. The preview updates as you move the sliders. One-tap presets give quick looks, and the download is rendered from the original full-size image, not the preview. Grayscale here also covers converting a colour picture to black and white.',
    howto: ['Choose an image.', 'Move the sliders or tap a preset and watch the preview change.', 'Pick PNG or JPG and press Download.'],
    faq: [
      { q: 'Is the downloaded image full resolution?', a: 'Yes. The preview is smaller for speed, but the filters are applied again to the original pixels when you download.' },
      { q: 'Why is the blur in the download similar to the preview?', a: 'The blur radius is scaled to the image size, so the look matches the preview at any resolution.' },
      { q: 'Can I make a picture black and white?', a: 'Yes. Set Grayscale to 100 or tap the Black and white preset.' },
      { q: 'Large photos feel slow. Why?', a: 'Filtering happens pixel by pixel on your device. Very large photos take a few seconds to export, especially on phones.' }
    ],
    init: function (root, h) {
      var errHost = h.el('div'), ui = h.el('div', { hidden: true });
      var S = { src: null, small: null, file: null, scale: 1 };
      var view = h.el('canvas', { 'aria-label': 'Filtered preview' });
      var stage = h.el('div', { class: 'stage' }, view);
      var defaults = { brightness: 100, contrast: 100, saturate: 100, grayscale: 0, sepia: 0, invert: 0, blur: 0 };
      var rng = function (id, label, min, max, unit) { return { id: id, type: 'range', label: label, min: min, max: max, value: defaults[id], unit: unit || '%' }; };
      var form = h.form([
        rng('brightness', 'Brightness', 0, 200), rng('contrast', 'Contrast', 0, 200), rng('saturate', 'Saturation', 0, 300),
        rng('grayscale', 'Grayscale', 0, 100), rng('sepia', 'Sepia', 0, 100), rng('invert', 'Invert', 0, 100),
        { id: 'blur', type: 'range', label: 'Blur (px at 1000 px wide)', min: 0, max: 20, step: 0.5, value: 0, unit: 'px' }
      ], function () { schedule(); });
      var outForm = h.form([
        { id: 'fmt', type: 'select', label: 'Download as', options: FMT3, value: 'image/png' },
        { id: 'q', type: 'range', label: 'Quality', min: 30, max: 100, value: 92, unit: '%', show: function (v) { return v.fmt !== 'image/png'; } }
      ]);
      var presets = [['Original', {}], ['Black and white', { grayscale: 100, contrast: 110 }], ['Sepia', { sepia: 100 }], ['Vivid', { saturate: 150, contrast: 115 }], ['Faded', { contrast: 85, brightness: 110, saturate: 80 }], ['Negative', { invert: 100 }]];
      var pbar = h.el('div', { class: 'actions' }, presets.map(function (p) {
        return h.btn(p[0], function () { var v = Object.assign({}, defaults, p[1]); form.set(v); schedule(); }, 'sm ghost');
      }));
      var pending = false;
      function schedule() { if (pending) return; pending = true; requestAnimationFrame(function () { pending = false; renderPreview(); }); }
      function params(scale) { var v = form.values(); v.blur = v.blur * scale; return v; }
      function renderPreview() {
        if (!S.small) return;
        var ctx = view.getContext('2d');
        ctx.clearRect(0, 0, view.width, view.height);
        ctx.drawImage(S.small, 0, 0);
        var id = ctx.getImageData(0, 0, view.width, view.height), v = params(S.small.width / 1000);
        blurData(id.data, id.width, id.height, v.blur);
        filterData(id.data, v);
        ctx.putImageData(id, 0, 0);
      }
      var dl = h.btn('Download full size', async function (ev) {
        var b = ev.currentTarget; b.disabled = true;
        try {
          h.clear(errHost);
          var c = mk(h, S.src.width, S.src.height), ctx = c.getContext('2d');
          ctx.drawImage(S.src, 0, 0);
          var id = ctx.getImageData(0, 0, c.width, c.height), v = params(c.width / 1000);
          blurData(id.data, id.width, id.height, v.blur); filterData(id.data, v);
          ctx.putImageData(id, 0, 0);
          var o = outForm.values(), blob = await encode(h, c, o.fmt, o.q / 100);
          h.download(blob, h.baseName(S.file.name) + '-edited.' + EXT[o.fmt]);
          h.toast('Saved ' + c.width + ' × ' + c.height + ' px, ' + h.bytes(blob.size));
        } catch (e) { errBox(h, errHost, e); }
        b.disabled = false;
      }, 'primary');
      ui.appendChild(pbar); ui.appendChild(stage);
      ui.appendChild(h.el('div', { class: 'opts' }, form.el));
      ui.appendChild(h.el('div', { class: 'opts' }, outForm.el));
      ui.appendChild(h.el('div', { class: 'actions' }, dl));
      imagePicker(h, root, function (c, f) {
        S.src = c; S.file = f;
        var k = Math.min(1, 720 / c.width), sw = Math.max(1, Math.round(c.width * k)), sh = Math.max(1, Math.round(c.height * k));
        S.small = mk(h, sw, sh); S.small.getContext('2d').drawImage(c, 0, 0, sw, sh);
        view.width = sw; view.height = sh; ui.hidden = false;
        renderPreview();
      }, errHost);
      root.appendChild(errHost); root.appendChild(ui);
    }
  });

  /* ------------------------------------------------------------------ */
  /* Watermark                                                           */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'add-watermark-to-image', cat: 'image',
    name: 'Add Watermark to Image',
    desc: 'Stamp a text watermark on photos. Choose position or tiled pattern, size, opacity, colour and angle. Batch watermark many images at once.',
    kw: ['add watermark to image', 'watermark photos', 'text watermark online', 'batch watermark', 'put name on photo', 'copyright watermark'],
    about: 'Protect your photos and credit your work by adding a text watermark such as a name, a website or a copyright line. Place it in a corner or the centre, or tile it across the whole image so it is hard to crop out. Size is relative to the image width, so the watermark looks the same on small and large pictures in a batch. An optional dark outline keeps light text readable on bright backgrounds.',
    howto: ['Add one or more images.', 'Type your watermark text, then choose position, size, opacity and colour.', 'Press Add watermark and download the files or a ZIP.'],
    faq: [
      { q: 'Can I watermark many photos at once?', a: 'Yes. Every image gets the same settings, and size scales with each picture so results look consistent. Download them together as a ZIP.' },
      { q: 'Can I use my logo as the watermark?', a: 'This tool does text watermarks only. For a logo, you can place it on photos with a separate editor.' },
      { q: 'Can a watermark be removed?', a: 'A tiled, semi-transparent watermark is much harder to remove than one in a corner, but no watermark is impossible to remove. Never rely on it as the only protection.' },
      { q: 'Which fonts are used?', a: 'A bold system sans-serif font. Custom fonts are not supported.' }
    ],
    files: { accept: 'image/png,image/jpeg,image/webp', multiple: true, maxMB: 60 },
    button: 'Add watermark',
    fields: [
      { id: 'text', type: 'text', label: 'Watermark text', value: '© Your Name', maxlength: 120 },
      { id: 'pos', type: 'select', label: 'Position', options: [['br', 'Bottom right'], ['bl', 'Bottom left'], ['tr', 'Top right'], ['tl', 'Top left'], ['c', 'Centre'], ['tile', 'Tiled across the image']], value: 'br' },
      { id: 'size', type: 'range', label: 'Size (percent of image width)', min: 2, max: 40, value: 8, unit: '%' },
      { id: 'opacity', type: 'range', label: 'Opacity', min: 5, max: 100, value: 60, unit: '%' },
      { id: 'angle', type: 'range', label: 'Angle', min: -90, max: 90, value: 0, unit: '°' },
      { id: 'color', type: 'color', label: 'Text colour', value: '#ffffff' },
      { id: 'outline', type: 'checkbox', label: 'Dark outline for readability', value: true }
    ].concat(fmtFields()),
    process: function (file, o, h) {
      var text = String(o.text || '').trim();
      if (!text) throw new Error('Type the watermark text first.');
      return withImage(h, file, async function (img) {
        var w = img.naturalWidth, hh = img.naturalHeight, c = mk(h, w, hh), ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        var fs = Math.max(8, w * o.size / 100), fam = '"Helvetica Neue", Helvetica, Arial, "Segoe UI", sans-serif';
        ctx.font = '700 ' + fs + 'px ' + fam;
        var tw = ctx.measureText(text).width;
        if (o.pos !== 'tile' && tw > w * 0.96) { fs = fs * w * 0.96 / tw; ctx.font = '700 ' + fs + 'px ' + fam; tw = ctx.measureText(text).width; }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.globalAlpha = o.opacity / 100;
        ctx.fillStyle = o.color; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1, fs / 9);
        var rad = o.angle * Math.PI / 180;
        function stamp(x, y) {
          ctx.save(); ctx.translate(x, y); ctx.rotate(rad);
          if (o.outline) ctx.strokeText(text, 0, 0);
          ctx.fillText(text, 0, 0); ctx.restore();
        }
        var m = Math.max(6, w * 0.025) + Math.max(tw, fs) / 2 * Math.abs(Math.cos(rad)) * 0, mx = tw / 2 + m * 0.6, my = fs / 2 + m * 0.6;
        if (o.pos === 'tile') {
          var D = Math.hypot(w, hh) / 2, sx = tw + fs * 2, sy = fs * 3, row = 0;
          ctx.save(); ctx.translate(w / 2, hh / 2); ctx.rotate(rad);
          for (var y = -D; y <= D; y += sy, row++) {
            for (var x = -D - (row % 2 ? sx / 2 : 0); x <= D; x += sx) {
              if (o.outline) ctx.strokeText(text, x, y);
              ctx.fillText(text, x, y);
            }
          }
          ctx.restore();
        } else {
          var px = o.pos === 'c' ? w / 2 : /l$/.test(o.pos) ? mx : w - mx, py = o.pos === 'c' ? hh / 2 : /^t/.test(o.pos) ? my : hh - my;
          stamp(px, py);
        }
        ctx.globalAlpha = 1;
        return saveCanvas(h, c, file, o, '-watermarked');
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Meme generator                                                      */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'meme-generator', cat: 'image',
    name: 'Meme Generator',
    desc: 'Add classic top and bottom meme text to any picture. Impact-style white text with black outline, live preview, download as PNG or JPG.',
    kw: ['meme generator', 'make a meme', 'meme maker', 'add text to image meme', 'impact font meme', 'top text bottom text'],
    about: 'Upload a picture, type a top line and a bottom line, and get the classic meme look: bold capital letters, white fill and a thick black outline, centred and wrapped to fit. Adjust text size and colours, and the preview updates as you type. The meme is rendered at the original picture size, so it stays sharp when you share it.',
    howto: ['Choose a picture.', 'Type the top and bottom text. Change size or colours if you like.', 'Press Download to save your meme.'],
    faq: [
      { q: 'Does it use the real Impact font?', a: 'It asks your device for Impact first. If it is not installed, such as on some phones, it falls back to Arial Black or another bold sans-serif that looks very similar.' },
      { q: 'Does long text wrap?', a: 'Yes. Lines wrap to fit the picture, and each caption can use several lines. Make the size smaller if the text covers too much.' },
      { q: 'Is the meme watermarked or uploaded?', a: 'No watermark, and nothing is uploaded. Everything is drawn in your browser.' }
    ],
    init: function (root, h) {
      var errHost = h.el('div'), ui = h.el('div', { hidden: true }), S = { src: null, file: null };
      var view = h.el('canvas', { 'aria-label': 'Meme preview' }), stage = h.el('div', { class: 'stage' }, view);
      var form = h.form([
        { id: 'top', type: 'text', label: 'Top text', value: '', placeholder: 'TOP TEXT' },
        { id: 'bottom', type: 'text', label: 'Bottom text', value: '', placeholder: 'BOTTOM TEXT' },
        { id: 'size', type: 'range', label: 'Text size (percent of width)', min: 3, max: 20, value: 9, unit: '%' },
        { id: 'fill', type: 'color', label: 'Text colour', value: '#ffffff' },
        { id: 'stroke', type: 'color', label: 'Outline colour', value: '#000000' },
        { id: 'upper', type: 'checkbox', label: 'Uppercase', value: true },
        { id: 'fmt', type: 'select', label: 'Download as', options: FMT3, value: 'image/png' }
      ], function () { draw(); });
      function wrap(ctx, text, maxW) {
        var words = text.split(/\s+/).filter(Boolean), lines = [], cur = '';
        words.forEach(function (w) {
          var t = cur ? cur + ' ' + w : w;
          if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
        });
        if (cur) lines.push(cur);
        return lines;
      }
      function paint(c, v) {
        var ctx = c.getContext('2d'), w = c.width, hh = c.height;
        ctx.clearRect(0, 0, w, hh); ctx.drawImage(S.src, 0, 0, w, hh);
        var fs = w * v.size / 100, fam = 'Impact, Haettenschweiler, "Arial Narrow Bold", "Arial Black", sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineJoin = 'round'; ctx.fillStyle = v.fill; ctx.strokeStyle = v.stroke;
        function block(text, atBottom) {
          text = String(text || '').trim(); if (!text) return;
          if (v.upper) text = text.toUpperCase();
          var size = fs, lines;
          for (var i = 0; i < 12; i++) {
            ctx.font = '900 ' + size + 'px ' + fam;
            lines = wrap(ctx, text, w * 0.94);
            var widest = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; }));
            if (widest <= w * 0.96 && lines.length * size * 1.08 <= hh * 0.45) break;
            size *= 0.88;
          }
          ctx.lineWidth = Math.max(2, size / 7);
          var lh = size * 1.08, total = lines.length * lh, y0 = atBottom ? hh - total - hh * 0.02 : hh * 0.02;
          lines.forEach(function (l, i) { ctx.strokeText(l, w / 2, y0 + i * lh); ctx.fillText(l, w / 2, y0 + i * lh); });
        }
        block(v.top, false); block(v.bottom, true);
      }
      function draw() { if (S.src) paint(view, form.values()); }
      var dl = h.btn('Download meme', async function (ev) {
        var b = ev.currentTarget; b.disabled = true;
        try {
          h.clear(errHost);
          var v = form.values(), c = mk(h, S.src.width, S.src.height);
          paint(c, v);
          var blob = await encode(h, c, v.fmt, 0.92);
          h.download(blob, h.baseName(S.file.name) + '-meme.' + EXT[v.fmt]);
        } catch (e) { errBox(h, errHost, e); }
        b.disabled = false;
      }, 'primary');
      ui.appendChild(stage); ui.appendChild(h.el('div', { class: 'opts' }, form.el)); ui.appendChild(h.el('div', { class: 'actions' }, dl));
      imagePicker(h, root, function (c, f) {
        S.src = c; S.file = f;
        /* preview canvas: keep the full size when reasonable, else scale down */
        var k = Math.min(1, 1000 / c.width);
        view.width = Math.max(1, Math.round(c.width * k)); view.height = Math.max(1, Math.round(c.height * k));
        ui.hidden = false; draw();
      }, errHost);
      root.appendChild(errHost); root.appendChild(ui);
    }
  });

  /* ------------------------------------------------------------------ */
  /* Favicon generator                                                   */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'favicon-generator', cat: 'image',
    name: 'Favicon Generator',
    desc: 'Make favicon PNGs (16, 32, 48, 180, 192, 512) and a favicon.ico from one image, plus the HTML tags to paste. Download all as a ZIP.',
    kw: ['favicon generator', 'create favicon', 'image to favicon', 'favicon.ico maker', 'apple touch icon', 'png to ico'],
    about: 'Upload one logo or icon and get every common favicon size as a PNG: 16, 32 and 48 for browser tabs, 180 for the Apple touch icon and 192 and 512 for Android and web app manifests. It also builds a favicon.ico that contains the 16, 32 and 48 pixel versions, and a snippet of HTML link tags to paste into your page head. Start from a square image of at least 512 pixels for the best result.',
    howto: ['Choose a square logo or icon, ideally 512 pixels or larger.', 'Choose how to handle non-square images: crop to fill, or fit with transparent padding.', 'Press Generate, then download all files as a ZIP and add the HTML tags to your site.'],
    faq: [
      { q: 'Is the favicon.ico a real ICO file?', a: 'Yes. It is a valid ICO container with the 16, 32 and 48 pixel images stored as compressed PNG. Every modern browser reads it. Very old software from before Windows Vista may not.' },
      { q: 'What if my image is not square?', a: 'Choose Crop to fill to cut the centre square, or Fit inside to keep the whole image and add transparent space on the sides.' },
      { q: 'Does it make an SVG or a web manifest?', a: 'No. You get PNG sizes, an ICO and HTML tags. A site.webmanifest file and an SVG icon are not generated.' },
      { q: 'Will tiny sizes look sharp?', a: 'Simple, bold shapes work best at 16 pixels. Fine detail and thin text disappear when an image is scaled that small.' }
    ],
    files: { accept: 'image/png,image/jpeg,image/webp,image/svg+xml,image/gif', multiple: false, maxMB: 30 },
    button: 'Generate favicons',
    fields: [{ id: 'fit', type: 'select', label: 'Non-square images', options: [['cover', 'Crop to fill the square'], ['contain', 'Fit inside, transparent padding']], value: 'cover' }],
    process: function (file, o, h) {
      return withImage(h, file, async function (img) {
        var iw = img.naturalWidth, ih = img.naturalHeight;
        if (!iw || !ih) throw new Error('The image has no readable size.');
        var sizes = [16, 32, 48, 180, 192, 512], outs = [], pngs = {};
        for (var i = 0; i < sizes.length; i++) {
          var n = sizes[i], sq = mk(h, 512 > n ? Math.max(n, Math.min(512, Math.max(iw, ih))) : n, 512 > n ? Math.max(n, Math.min(512, Math.max(iw, ih))) : n);
          var base = sq.width, ctx = sq.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          if (o.fit === 'cover') { var s = Math.min(iw, ih); ctx.drawImage(img, (iw - s) / 2, (ih - s) / 2, s, s, 0, 0, base, base); }
          else { var k = base / Math.max(iw, ih), dw = iw * k, dh = ih * k; ctx.drawImage(img, 0, 0, iw, ih, (base - dw) / 2, (base - dh) / 2, dw, dh); }
          var fin = base === n ? sq : drawScaled(h, sq, base, base, n, n);
          var blob = await encode(h, fin, 'image/png');
          pngs[n] = blob;
          var nm = n === 180 ? 'apple-touch-icon.png' : n === 192 ? 'android-chrome-192x192.png' : n === 512 ? 'android-chrome-512x512.png' : 'favicon-' + n + 'x' + n + '.png';
          outs.push({ blob: blob, name: nm, info: n + ' × ' + n + ' px, ' + h.bytes(blob.size) });
        }
        var ico = [16, 32, 48], bufs = [];
        for (var j = 0; j < ico.length; j++) bufs.push(new Uint8Array(await pngs[ico[j]].arrayBuffer()));
        var head = new Uint8Array(6 + 16 * ico.length), dv = new DataView(head.buffer), off = head.length;
        dv.setUint16(2, 1, true); dv.setUint16(4, ico.length, true);
        for (var e = 0; e < ico.length; e++) {
          var p = 6 + e * 16;
          dv.setUint8(p, ico[e]); dv.setUint8(p + 1, ico[e]); dv.setUint16(p + 4, 1, true); dv.setUint16(p + 6, 32, true);
          dv.setUint32(p + 8, bufs[e].length, true); dv.setUint32(p + 12, off, true); off += bufs[e].length;
        }
        var icoBlob = new Blob([head].concat(bufs), { type: 'image/x-icon' });
        outs.unshift({ blob: icoBlob, name: 'favicon.ico', info: 'Contains 16, 32 and 48 px (PNG-compressed ICO), ' + h.bytes(icoBlob.size) });
        var snippet = '<link rel="icon" href="/favicon.ico" sizes="48x48">\n<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">\n<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">\n<link rel="apple-touch-icon" href="/apple-touch-icon.png">\n';
        outs.push({ blob: new Blob([snippet], { type: 'text/plain' }), name: 'favicon-html-tags.txt', info: 'Paste into the <head> of your page. Upload the files to your site root.', text: snippet });
        return outs;
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Color picker from image                                             */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'color-picker-from-image', cat: 'image',
    name: 'Color Picker from Image',
    desc: 'Click anywhere on a photo to read the exact HEX, RGB and HSL colour of that pixel. Build a list of picked colours and copy any of them.',
    kw: ['color picker from image', 'pick color from photo', 'image color picker', 'get hex from image', 'eyedropper online', 'rgb from image'],
    about: 'Open a picture and tap or click any point to read the exact colour of that pixel as HEX, RGB and HSL. The colour is added to a list you can copy from, which is useful for matching brand colours, building a theme from a photo or checking a screenshot. Moving the mouse shows a live colour preview. The pixel is read from the original image at full resolution, not from the scaled preview.',
    howto: ['Choose an image.', 'Click or tap the spot whose colour you want. Each pick is added to the list.', 'Press a colour value to copy it, or copy the whole list.'],
    faq: [
      { q: 'Is the colour exact?', a: 'It is the value of a single pixel in the decoded image. Photos have noise, so nearby pixels can differ slightly. For a typical colour of an area, try the Image Color Palette tool.' },
      { q: 'Does colour management change the result?', a: 'Browsers may convert images with embedded colour profiles to sRGB when decoding, so values can differ slightly from what a desktop editor shows.' },
      { q: 'Can I pick colours on a phone?', a: 'Yes. Tap the image. Zoom the page first for small details.' }
    ],
    init: function (root, h) {
      var errHost = h.el('div'), ui = h.el('div', { hidden: true }), S = { c: null, picks: [] };
      var view = h.el('canvas', { style: { cursor: 'crosshair', touchAction: 'manipulation' }, 'aria-label': 'Image. Click to pick a colour.' });
      var stage = h.el('div', { class: 'stage' }, view);
      var live = h.el('div', { class: 'hint', 'aria-live': 'off', text: 'Move over the image to preview a colour, click to add it.' });
      var list = h.el('div', { class: 'sw-grid', style: { marginTop: '12px' } });
      function at(e) {
        var p = pointerPos(view, e), x = Math.max(0, Math.min(S.c.width - 1, Math.floor(p.x))), y = Math.max(0, Math.min(S.c.height - 1, Math.floor(p.y)));
        var d = S.c.getContext('2d').getImageData(x, y, 1, 1).data;
        return { x: x, y: y, r: d[0], g: d[1], b: d[2], a: d[3] };
      }
      view.addEventListener('pointermove', function (e) { if (!S.c) return; var c = at(e); live.textContent = toHex(c.r, c.g, c.b) + '  rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')  at (' + c.x + ', ' + c.y + ')'; });
      view.addEventListener('click', function (e) {
        if (!S.c) return;
        var c = at(e); S.picks.unshift(c); if (S.picks.length > 60) S.picks.pop();
        paint();
      });
      function paint() {
        h.clear(list);
        S.picks.forEach(function (c) {
          var hx = toHex(c.r, c.g, c.b), rgb = 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')', hsl = toHsl(c.r, c.g, c.b);
          var box = h.el('div', { class: 'sw pick', style: { cursor: 'default' }, 'data-hex': hx },
            h.el('i', { style: { background: hx } }),
            h.el('b', { text: hx, style: { cursor: 'pointer' }, title: 'Copy HEX', on: { click: function () { h.copy(hx); } } }),
            h.el('b', { text: rgb, style: { cursor: 'pointer', fontWeight: '400' }, title: 'Copy RGB', on: { click: function () { h.copy(rgb); } } }),
            h.el('b', { text: hsl, style: { cursor: 'pointer', fontWeight: '400' }, title: 'Copy HSL', on: { click: function () { h.copy(hsl); } } }),
            h.el('b', { class: 'xy', text: '(' + c.x + ', ' + c.y + ')' + (c.a < 255 ? ' alpha ' + Math.round(c.a / 2.55) + '%' : ''), style: { fontWeight: '400', opacity: '.7' } }));
          list.appendChild(box);
        });
      }
      ui.appendChild(stage); ui.appendChild(live);
      ui.appendChild(h.el('div', { class: 'actions' },
        h.btn('Copy all HEX', function () { if (!S.picks.length) { h.toast('Pick a colour first', 'err'); return; } h.copy(S.picks.map(function (c) { return toHex(c.r, c.g, c.b); }).join('\n')); }, 'sm'),
        h.btn('Clear list', function () { S.picks = []; paint(); }, 'sm ghost')));
      ui.appendChild(list);
      imagePicker(h, root, function (c) {
        S.c = c; S.picks = []; paint();
        view.width = c.width; view.height = c.height; view.getContext('2d').drawImage(c, 0, 0);
        ui.hidden = false;
      }, errHost);
      root.appendChild(errHost); root.appendChild(ui);
    }
  });

  /* ------------------------------------------------------------------ */
  /* Image color palette                                                 */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'image-color-palette', cat: 'image',
    name: 'Image Color Palette Extractor',
    desc: 'Find the dominant colours in any image and get them as HEX codes with percentages. Copy the palette as a list or CSS variables.',
    kw: ['image color palette', 'extract colors from image', 'dominant colors', 'color palette generator from photo', 'get colors from picture'],
    about: 'Upload a photo, logo or screenshot and the tool groups similar pixels together to find the main colours. You get between 3 and 12 swatches, each with its HEX code and the share of the image it covers. The palette can be copied as plain HEX codes or as CSS custom properties. The method is a simple colour-bucket count, so very small accent colours may merge into a nearby bigger one.',
    howto: ['Choose an image.', 'Pick how many colours you want.', 'Press a swatch to copy its HEX code, or copy the entire palette.'],
    faq: [
      { q: 'How are the colours chosen?', a: 'Pixels are sorted into colour buckets, the most common buckets are picked, and buckets close to an already chosen colour are merged into it. Each swatch is the average of the pixels it represents.' },
      { q: 'Why is a colour I can see not in the palette?', a: 'Small details are outweighed by large areas. Lower the number of colours to see only the main ones, or raise it to include more accents.' },
      { q: 'Are transparent pixels counted?', a: 'No. Fully or mostly transparent pixels are ignored, so a logo on a transparent background gives only its own colours.' }
    ],
    init: function (root, h) {
      var errHost = h.el('div'), ui = h.el('div', { hidden: true }), S = { small: null, cols: [] };
      var grid = h.el('div', { class: 'sw-grid', style: { marginTop: '12px' } });
      var form = h.form([{ id: 'n', type: 'select', label: 'Number of colours', options: [['3', '3'], ['5', '5'], ['6', '6'], ['8', '8'], ['10', '10'], ['12', '12']], value: '6' }], function () { compute(); });
      var thumb = h.el('div', { class: 'stage' });
      function compute() {
        if (!S.small) return;
        var n = Number(form.values().n), cv = S.small, d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
        var bins = {}, total = 0, i;
        for (i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 128) continue;
          var key = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3), b = bins[key] || (bins[key] = { n: 0, r: 0, g: 0, b: 0 });
          b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; total++;
        }
        var arr = Object.keys(bins).map(function (k) { var b = bins[k]; return { n: b.n, r: b.r / b.n, g: b.g / b.n, b: b.b / b.n }; });
        arr.sort(function (a, b) { return b.n - a.n; });
        function dist(a, b) { return Math.sqrt((a.r - b.r) * (a.r - b.r) + (a.g - b.g) * (a.g - b.g) + (a.b - b.b) * (a.b - b.b)); }
        var reps = [], ths = [64, 44, 30, 20, 10, 0];
        for (var t = 0; t < ths.length; t++) {
          reps = [];
          for (i = 0; i < arr.length && reps.length < n; i++) {
            var ok = true;
            for (var j = 0; j < reps.length; j++) if (dist(arr[i], reps[j]) < ths[t]) { ok = false; break; }
            if (ok) reps.push({ r: arr[i].r, g: arr[i].g, b: arr[i].b });
          }
          if (reps.length >= n) break;
        }
        var acc = reps.map(function () { return { n: 0, r: 0, g: 0, b: 0 }; });
        arr.forEach(function (c) {
          var bi = 0, bd = Infinity;
          reps.forEach(function (r, k) { var dd = dist(c, r); if (dd < bd) { bd = dd; bi = k; } });
          var a = acc[bi]; a.n += c.n; a.r += c.r * c.n; a.g += c.g * c.n; a.b += c.b * c.n;
        });
        S.cols = acc.filter(function (a) { return a.n > 0; }).map(function (a) { return { r: a.r / a.n, g: a.g / a.n, b: a.b / a.n, pct: total ? a.n * 100 / total : 0 }; });
        S.cols.sort(function (a, b) { return b.pct - a.pct; });
        paint();
      }
      function paint() {
        h.clear(grid);
        if (!S.cols.length) { grid.appendChild(h.el('div', { class: 'msg info', text: 'No opaque pixels were found in this image.' })); return; }
        S.cols.forEach(function (c) {
          var hx = toHex(c.r, c.g, c.b);
          grid.appendChild(h.el('button', { type: 'button', class: 'sw', 'data-hex': hx, title: 'Copy ' + hx, on: { click: function () { h.copy(hx); } } },
            h.el('i', { style: { background: hx } }), h.el('b', { text: hx }), h.el('b', { text: c.pct.toFixed(1) + '%', style: { fontWeight: '400' } })));
        });
      }
      ui.appendChild(thumb);
      ui.appendChild(h.el('div', { class: 'opts' }, form.el));
      ui.appendChild(grid);
      ui.appendChild(h.el('div', { class: 'actions' },
        h.btn('Copy HEX list', function () { if (S.cols.length) h.copy(S.cols.map(function (c) { return toHex(c.r, c.g, c.b); }).join('\n')); }, 'sm primary'),
        h.btn('Copy CSS variables', function () { if (S.cols.length) h.copy(':root {\n' + S.cols.map(function (c, i) { return '  --color-' + (i + 1) + ': ' + toHex(c.r, c.g, c.b) + ';'; }).join('\n') + '\n}'); }, 'sm ghost')));
      imagePicker(h, root, function (c) {
        var k = Math.min(1, 200 / Math.max(c.width, c.height)), w = Math.max(1, Math.round(c.width * k)), hh = Math.max(1, Math.round(c.height * k));
        S.small = mk(h, w, hh); var sc = S.small.getContext('2d'); sc.imageSmoothingEnabled = false; sc.drawImage(c, 0, 0, c.width, c.height, 0, 0, w, hh);
        var tk = Math.min(1, 480 / c.width), tv = h.makeCanvas(Math.max(1, Math.round(c.width * tk)), Math.max(1, Math.round(c.height * tk)));
        tv.getContext('2d').drawImage(c, 0, 0, tv.width, tv.height);
        h.clear(thumb); thumb.appendChild(tv);
        ui.hidden = false; compute();
      }, errHost);
      root.appendChild(errHost); root.appendChild(ui);
    }
  });

  /* ------------------------------------------------------------------ */
  /* SVG to PNG                                                          */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'svg-to-png', cat: 'image',
    name: 'SVG to PNG Converter',
    desc: 'Convert SVG vector graphics to sharp PNG, JPG or WebP at 1x to 4x scale or an exact width. Transparent or coloured background.',
    kw: ['svg to png', 'convert svg to png', 'svg to jpg', 'svg to image', 'svg to png high resolution', 'rasterize svg'],
    about: 'SVG files are vectors, so they can be rendered at any size without blurring. Choose a scale of 1x to 4x, or type an exact output width in pixels, and the browser draws the SVG at that size before saving it as PNG, JPG or WebP. The background can be transparent for PNG and WebP, or a solid colour. The SVG needs a width and height or a viewBox so its size is known.',
    howto: ['Choose one or more SVG files.', 'Pick a scale or enter an exact width in pixels, and choose a background.', 'Press Convert and download the PNG files.'],
    faq: [
      { q: 'Why is my SVG blank or wrong?', a: 'The browser draws SVG without loading outside files. Images, fonts or stylesheets the SVG links to from other files will not appear. Inline everything or embed the fonts.' },
      { q: 'How do I get a huge, sharp PNG?', a: 'Use 4x or type a large width such as 4000. SVG stays crisp at any size, limited only by the 16384 pixel browser canvas limit.' },
      { q: 'What if my SVG has no width and height?', a: 'The size is taken from the viewBox. If neither exists the tool falls back to 300 by 150 pixels, so use the width box to choose the output size.' }
    ],
    files: { accept: 'image/svg+xml,.svg', multiple: true, maxMB: 20 },
    button: 'Convert to image',
    fields: [
      { id: 'scale', type: 'select', label: 'Scale', options: [['1', '1x (original size)'], ['2', '2x'], ['3', '3x'], ['4', '4x']], value: '2' },
      { id: 'width', type: 'number', label: 'Exact output width (optional, overrides scale)', unit: 'px', min: 1, placeholder: 'e.g. 1024' },
      { id: 'fmt', type: 'select', label: 'Output format', options: FMT3, value: 'image/png' },
      { id: 'transparent', type: 'checkbox', label: 'Transparent background (PNG and WebP)', value: true },
      { id: 'bg', type: 'color', label: 'Background colour', value: '#ffffff', show: function (v) { return !v.transparent || v.fmt === 'image/jpeg'; } },
      { id: 'q', type: 'range', label: 'Quality', min: 30, max: 100, value: 92, unit: '%', show: function (v) { return v.fmt !== 'image/png'; } }
    ],
    process: async function (file, o, h) {
      var text = await h.readFile(file, 'text');
      var doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      var svg = doc.documentElement;
      if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('This file is not a valid SVG.');
      function len(v) { var m = /^\s*([\d.]+)\s*(px)?\s*$/.exec(v || ''); return m ? parseFloat(m[1]) : 0; }
      var w = len(svg.getAttribute('width')), hh = len(svg.getAttribute('height')), vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(parseFloat);
      if ((!w || !hh) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
        if (w && !hh) hh = w * vb[3] / vb[2]; else if (hh && !w) w = hh * vb[2] / vb[3]; else { w = vb[2]; hh = vb[3]; }
      }
      if (!w || !hh) { w = 300; hh = 150; }
      var k = o.width > 0 ? o.width / w : Number(o.scale), ow = Math.max(1, Math.round(w * k)), oh = Math.max(1, Math.round(hh * k));
      checkSize(ow, oh);
      svg.setAttribute('width', String(ow)); svg.setAttribute('height', String(oh));
      if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 ' + w + ' ' + hh);
      var xml = new XMLSerializer().serializeToString(svg);
      var blob = new Blob([xml], { type: 'image/svg+xml' });
      var img = await h.loadImage(blob);
      try {
        var c = mk(h, ow, oh), ctx = c.getContext('2d');
        if (!o.transparent || o.fmt === 'image/jpeg') { ctx.fillStyle = o.bg; ctx.fillRect(0, 0, ow, oh); }
        ctx.drawImage(img, 0, 0, ow, oh);
      } finally { if (img._objectUrl) URL.revokeObjectURL(img._objectUrl); }
      var out = await encode(h, c, o.fmt, o.q / 100);
      return { blob: out, name: h.baseName(file.name) + (o.width > 0 ? '-' + ow + 'px' : '@' + o.scale + 'x') + '.' + EXT[o.fmt], info: ow + ' × ' + oh + ' px, ' + LABEL[o.fmt] + ', ' + h.bytes(out.size) };
    }
  });

  /* ------------------------------------------------------------------ */
  /* Remove EXIF                                                         */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'remove-exif-data', cat: 'image',
    name: 'Remove EXIF Data from Photos',
    desc: 'Strip location, camera and other hidden metadata from JPG, PNG and WebP photos by re-saving the pixels. Batch, private, in your browser.',
    kw: ['remove exif data', 'strip metadata from photo', 'remove gps from photo', 'delete image metadata', 'exif remover', 'clean photo metadata'],
    about: 'Photos from phones and cameras can carry hidden details: GPS coordinates, camera model, date and time, editing software and thumbnails. This tool redraws the picture and saves it again, which leaves all of that behind. It also tells you which kinds of metadata it found in each original. Because the image is re-encoded, JPG and WebP get a second round of compression, so a high quality setting is used by default. The colour profile is dropped too.',
    howto: ['Add your photos.', 'Keep the format the same or switch it, and leave quality high.', 'Press Remove metadata. Each result shows what was found in the original. Download the clean files.'],
    faq: [
      { q: 'How does it remove metadata?', a: 'The browser decodes only the pixels and this tool writes a new file from them. Nothing else is copied, so EXIF, GPS, XMP, IPTC and comments are not carried over.' },
      { q: 'Does it change my image?', a: 'The picture looks the same, but JPG and WebP are compressed again, which is slightly lossy. PNG output is lossless. The embedded colour profile is also dropped, so colours of wide-gamut photos can shift slightly.' },
      { q: 'What about the rotation of my photo?', a: 'Browsers apply the EXIF rotation when they open the photo, so the clean file is saved the right way up and no rotation tag is needed.' },
      { q: 'Can I be sure nothing is left?', a: 'The result contains only a freshly encoded image, so file metadata is gone. Anything visible in the picture itself, such as a street sign, is still there.' }
    ],
    files: { accept: 'image/png,image/jpeg,image/webp', multiple: true, maxMB: 60 },
    button: 'Remove metadata',
    fields: [
      { id: 'fmt', type: 'select', label: 'Output format', options: FMT_OPTIONS, value: 'same' },
      { id: 'q', type: 'range', label: 'Quality (JPG and WebP)', min: 60, max: 100, value: 95, unit: '%', show: function (v) { return v.fmt !== 'image/png'; } }
    ],
    process: async function (file, o, h) {
      var found = [];
      try { found = metaFound(await h.readFile(file, 'buffer'), file.type); } catch (e) { found = []; }
      var c = await fileToCanvas(h, file);
      var res = await saveCanvas(h, c, file, o, '-clean');
      res.info = (found.length ? 'Removed: ' + found.join(', ') : 'No EXIF, XMP or text metadata was found') + '. ' + res.info;
      return res;
    }
  });

  /* ------------------------------------------------------------------ */
  /* Image info viewer                                                   */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'image-info-viewer', cat: 'image',
    name: 'Image Info Viewer',
    desc: 'See an image\'s dimensions, file type, size, aspect ratio, megapixels, transparency and embedded metadata. Several files at once.',
    kw: ['image info', 'image dimensions checker', 'image size checker', 'check image resolution', 'image properties', 'aspect ratio of image'],
    about: 'Drop one or more images to read their properties without uploading anything: pixel width and height, file type, file size, aspect ratio, megapixels, whether the picture has transparent pixels and which metadata blocks such as EXIF or XMP are embedded. It is useful for checking requirements before uploading to a website, a marketplace or a print service.',
    howto: ['Choose images or drop them onto the box.', 'Read the table of properties for each file.', 'Copy any value you need.'],
    faq: [
      { q: 'How is megapixels calculated?', a: 'Width times height divided by one million. A 4000 by 3000 photo is 12 megapixels.' },
      { q: 'Does the tool read DPI?', a: 'No. Browsers do not expose the DPI setting of an image. Pixel dimensions are what matter for screens, and print size depends on the DPI you choose.' },
      { q: 'How does it know about transparency?', a: 'It looks at the alpha value of every pixel, using a reduced copy for large images, so a tiny transparent area may be missed on very big files.' },
      { q: 'Why do dimensions differ from my editor?', a: 'Browsers apply the EXIF rotation of phone photos, so a portrait photo reports its upright size, which may be swapped from the stored size.' }
    ],
    init: function (root, h) {
      var out = h.el('div', { class: 'result empty' });
      var drop = h.drop({
        accept: 'image/*', multiple: true, label: 'Choose images or drop them here',
        onFiles: async function (files) {
          h.clear(out); out.classList.remove('empty');
          for (var i = 0; i < files.length; i++) {
            var f = files[i];
            try {
              var img = await h.loadImage(f), w = img.naturalWidth, hh = img.naturalHeight, alpha = 'No';
              try {
                var k = Math.min(1, 300 / Math.max(w, hh)), c = h.makeCanvas(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(hh * k))), ctx = c.getContext('2d');
                ctx.drawImage(img, 0, 0, c.width, c.height);
                var d = ctx.getImageData(0, 0, c.width, c.height).data; alpha = 'No';
                for (var j = 3; j < d.length; j += 4) if (d[j] < 255) { alpha = 'Yes'; break; }
                if (/jpeg|bmp/.test(f.type)) alpha = 'No (format has none)';
              } catch (e) { alpha = 'Unknown'; }
              if (img._objectUrl) URL.revokeObjectURL(img._objectUrl);
              var meta = [];
              try { if (f.size < 80 * 1048576) meta = metaFound(await h.readFile(f, 'buffer'), f.type); } catch (e) { meta = []; }
              var g = gcd(w, hh), ratio = (w / g) + ':' + (hh / g);
              if (w / g > 50) ratio = (w / hh).toFixed(3) + ':1';
              var table = { head: ['Property', 'Value'], rows: [
                ['File name', f.name], ['Type', f.type || 'unknown'], ['File size', h.bytes(f.size) + ' (' + h.num(f.size, 0) + ' bytes)'],
                ['Dimensions', w + ' × ' + hh + ' px'], ['Width', w + ' px'], ['Height', hh + ' px'], ['Aspect ratio', ratio + ' (' + (w / hh).toFixed(3) + ')'],
                ['Megapixels', (w * hh / 1e6).toFixed(2) + ' MP'], ['Orientation', w > hh ? 'Landscape' : w < hh ? 'Portrait' : 'Square'],
                ['Transparent pixels', alpha], ['Embedded metadata', meta.length ? meta.join(', ') : 'None found'],
                ['Last modified', f.lastModified ? new Date(f.lastModified).toLocaleString() : '-']
              ] };
              var box = h.el('div', { class: 'part' }, h.el('h3', { class: 'part-title', text: f.name }));
              h.renderResult({ table: table }, box.appendChild(h.el('div')));
              out.appendChild(box);
            } catch (e) { out.appendChild(h.el('div', { class: 'msg err', role: 'alert', text: f.name + ': ' + e.message })); }
          }
        }
      });
      root.appendChild(drop); root.appendChild(out);
    }
  });

  /* ------------------------------------------------------------------ */
  /* Add border                                                          */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'add-border-to-image', cat: 'image',
    name: 'Add Border to Image',
    desc: 'Add a coloured border and inner padding frame around photos. Choose colours and thickness in pixels. Works on many images at once.',
    kw: ['add border to image', 'photo frame online', 'image border maker', 'add white border to photo', 'frame picture', 'add padding to image'],
    about: 'Frame a photo with a solid border, with optional padding between the picture and the border in its own colour. A white border with padding suits Instagram style posts, a thin black border sets screenshots apart, and a wide white margin gives a gallery look. The border is added outside the picture, so the output is larger than the original by twice the border plus padding on each side.',
    howto: ['Add one or more images.', 'Set the border colour and thickness. Optionally add padding and choose its colour.', 'Press Add border and download the framed images.'],
    faq: [
      { q: 'Does the border cover part of my picture?', a: 'No. It is added around the picture, so the output is bigger. A 20 pixel border and 10 pixel padding make the image 60 pixels wider and taller.' },
      { q: 'What is padding for?', a: 'Padding is an inner band between the picture and the border, with its own colour. Leave it at 0 for a single plain border.' },
      { q: 'Can I add a border to a transparent PNG?', a: 'Yes, the border and padding are solid colours drawn around the transparent area. Keep PNG as the output format.' }
    ],
    files: { accept: 'image/png,image/jpeg,image/webp', multiple: true, maxMB: 60 },
    button: 'Add border',
    fields: [
      { id: 'color', type: 'color', label: 'Border colour', value: '#000000' },
      { id: 'thick', type: 'number', label: 'Border thickness', value: 20, min: 0, unit: 'px' },
      { id: 'pad', type: 'number', label: 'Padding between picture and border', value: 0, min: 0, unit: 'px' },
      { id: 'padColor', type: 'color', label: 'Padding colour', value: '#ffffff', show: function (v) { return v.pad > 0; } }
    ].concat(fmtFields()),
    process: function (file, o, h) {
      var t = Math.round(isNaN(o.thick) ? 0 : Math.max(0, o.thick)), p = Math.round(isNaN(o.pad) ? 0 : Math.max(0, o.pad));
      if (!t && !p) throw new Error('Enter a border thickness or padding above zero.');
      return withImage(h, file, async function (img) {
        var w = img.naturalWidth, hh = img.naturalHeight, m = t + p, c = mk(h, w + 2 * m, hh + 2 * m), ctx = c.getContext('2d');
        ctx.fillStyle = o.color; ctx.fillRect(0, 0, c.width, c.height);
        if (p) { ctx.fillStyle = o.padColor; ctx.fillRect(t, t, w + 2 * p, hh + 2 * p); }
        ctx.drawImage(img, m, m);
        return saveCanvas(h, c, file, o, '-bordered');
      });
    }
  });

  /* ------------------------------------------------------------------ */
  /* Blur or pixelate                                                    */
  /* ------------------------------------------------------------------ */
  tool({
    id: 'blur-or-pixelate-image', cat: 'image',
    name: 'Blur or Pixelate Image',
    desc: 'Hide faces, plates or private details by blurring or pixelating the whole image or a rectangle you drag. Undo supported, private.',
    kw: ['blur image', 'pixelate image', 'blur face in photo', 'hide license plate', 'censor image online', 'blur part of picture'],
    about: 'Drag a rectangle over the part of the picture you want to hide, choose Blur or Pixelate and the strength, then press Apply. With no rectangle drawn the effect covers the whole image. You can apply the effect several times to different areas and undo the last steps. Pixelation with large blocks is the safer way to hide text and faces, since light blur can sometimes be partly reversed.',
    howto: ['Choose an image.', 'Drag on the picture to select an area, or leave it empty for the whole image. Pick Blur or Pixelate and the strength.', 'Press Apply, repeat for other areas if needed, then Download.'],
    faq: [
      { q: 'Is blurring enough to hide a face or text?', a: 'For anything sensitive use Pixelate with large blocks, or a high blur strength. Mild blur can sometimes be reversed or guessed, so check the result at full size.' },
      { q: 'Does it edit the original file?', a: 'No. Your original stays untouched and you download a new file. Undo steps back through your applied effects.' },
      { q: 'Does pixelating work on touch screens?', a: 'Yes. Drag with a finger over the picture to select an area.' }
    ],
    init: function (root, h) {
      var errHost = h.el('div'), ui = h.el('div', { hidden: true });
      var S = { work: null, file: null, sel: null, hist: [], drag: null, dw: 0, dh: 0 };
      var view = h.el('canvas', { style: { touchAction: 'none', cursor: 'crosshair', maxWidth: '100%', height: 'auto' }, 'aria-label': 'Image. Drag to select an area.' });
      var stage = h.el('div', { class: 'stage' }, view), info = h.el('div', { class: 'hint', 'aria-live': 'polite' });
      var form = h.form([
        { id: 'mode', type: 'radio', label: 'Effect', options: [['blur', 'Blur'], ['pixel', 'Pixelate']], value: 'pixel' },
        { id: 'amount', type: 'range', label: 'Strength', min: 1, max: 100, value: 40, unit: '%' },
        { id: 'fmt', type: 'select', label: 'Download as', options: FMT3, value: 'image/png' }
      ]);
      function draw() {
        var ctx = view.getContext('2d'); ctx.clearRect(0, 0, view.width, view.height);
        ctx.drawImage(S.work, 0, 0, view.width, view.height);
        if (S.sel) {
          var k = view.width / S.work.width, s = S.sel;
          ctx.setLineDash([6, 4]); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.strokeRect(s.x * k, s.y * k, s.w * k, s.h * k);
          ctx.strokeStyle = '#000'; ctx.lineDashOffset = 5; ctx.strokeRect(s.x * k, s.y * k, s.w * k, s.h * k); ctx.setLineDash([]); ctx.lineDashOffset = 0;
        }
        info.textContent = (S.sel ? 'Selected area: ' + S.sel.w + ' × ' + S.sel.h + ' px. ' : 'No area selected, the effect applies to the whole image. ') + 'Image: ' + S.work.width + ' × ' + S.work.height + ' px.' + (S.hist.length ? ' Effects applied: ' + S.hist.length + '.' : '');
      }
      view.addEventListener('pointerdown', function (e) {
        if (!S.work) return; e.preventDefault();
        var p = pointerPos(view, e); var k = S.work.width / view.width;
        S.drag = { x: Math.max(0, Math.min(S.work.width, p.x * 1)), y: Math.max(0, Math.min(S.work.height, p.y * 1)) };
        void k;
        try { view.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      });
      view.addEventListener('pointermove', function (e) {
        if (!S.drag) return; e.preventDefault();
        var p = pointerPos(view, e), W = S.work.width, H = S.work.height;
        var x2 = Math.max(0, Math.min(W, p.x)), y2 = Math.max(0, Math.min(H, p.y));
        var x = Math.round(Math.min(S.drag.x, x2)), y = Math.round(Math.min(S.drag.y, y2)), w = Math.round(Math.abs(x2 - S.drag.x)), hh = Math.round(Math.abs(y2 - S.drag.y));
        S.sel = w >= 2 && hh >= 2 ? { x: x, y: y, w: w, h: hh } : null;
        draw();
      });
      function end() { S.drag = null; }
      view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
      var apply = h.btn('Apply effect', function () {
        try {
          h.clear(errHost);
          var v = form.values(), W = S.work.width, H = S.work.height, r = S.sel || { x: 0, y: 0, w: W, h: H };
          var snap = mk(h, W, H); snap.getContext('2d').drawImage(S.work, 0, 0);
          S.hist.push(snap); if (S.hist.length > 8) S.hist.shift();
          var base = Math.max(r.w, r.h) / 100;
          if (v.mode === 'blur') blurRegion(S.work, r.x, r.y, r.w, r.h, Math.max(1, base * v.amount / 100 * 12 + v.amount / 20));
          else pixelateRegion(h, S.work, r.x, r.y, r.w, r.h, Math.max(2, Math.min(r.w, r.h) / 60 * (v.amount / 100) * 8 + v.amount / 8));
          draw();
        } catch (e) { errBox(h, errHost, e); }
      }, 'primary');
      var undo = h.btn('Undo', function () {
        var s = S.hist.pop(); if (!s) { h.toast('Nothing to undo'); return; }
        S.work = s; draw();
      }, 'ghost');
      var clearSel = h.btn('Clear selection', function () { S.sel = null; draw(); }, 'ghost sm');
      var dl = h.btn('Download', async function (ev) {
        var b = ev.currentTarget; b.disabled = true;
        try {
          h.clear(errHost);
          var v = form.values(), blob = await encode(h, S.work, v.fmt, 0.92);
          h.download(blob, h.baseName(S.file.name) + '-edited.' + EXT[v.fmt]);
          h.toast('Saved ' + S.work.width + ' × ' + S.work.height + ' px, ' + h.bytes(blob.size));
        } catch (e) { errBox(h, errHost, e); }
        b.disabled = false;
      }, '');
      ui.appendChild(stage); ui.appendChild(info);
      ui.appendChild(h.el('div', { class: 'opts' }, form.el));
      ui.appendChild(h.el('div', { class: 'actions' }, apply, undo, clearSel, dl));
      imagePicker(h, root, function (c, f) {
        S.work = c; S.file = f; S.sel = null; S.hist = [];
        var k = Math.min(1, 720 / c.width); view.width = Math.max(1, Math.round(c.width * k)); view.height = Math.max(1, Math.round(c.height * k));
        ui.hidden = false; draw();
      }, errHost);
      root.appendChild(errHost); root.appendChild(ui);
    }
  });
})();
