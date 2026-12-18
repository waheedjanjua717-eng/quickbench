/* PDF tools: pdf-lib for editing, PDF.js for rendering and text. */
(function () {
  'use strict';
  var tool = window.ToolHub.tool;
  var PDF_ACC = 'application/pdf,.pdf';

  function parseRanges(str, max, opts) {
    opts = opts || {};
    str = String(str == null ? '' : str).trim().toLowerCase();
    if (!str || str === 'all') { var all = []; for (var a = 1; a <= max; a++) all.push(a); return all; }
    var out = [], seen = {};
    str.split(/[,\s;]+/).filter(Boolean).forEach(function (part) {
      var m = /^(\d*)\s*-\s*(\d*)$/.exec(part), lo, hi;
      if (m) { if (m[1] === '' && m[2] === '') throw new Error('“-” on its own is not a page range.'); lo = m[1] === '' ? 1 : +m[1]; hi = m[2] === '' ? max : +m[2]; }
      else if (/^\d+$/.test(part)) { lo = hi = +part; }
      else throw new Error('Cannot read “' + part + '”. Use numbers and ranges such as 1-3, 5, 8-.');
      if (lo < 1 || hi < 1) throw new Error('Page numbers start at 1.');
      if (lo > max || hi > max) throw new Error('This PDF has only ' + max + ' page' + (max === 1 ? '' : 's') + ', but “' + part + '” goes beyond that.');
      if (lo > hi) throw new Error('The range “' + part + '” is backwards.');
      for (var p = lo; p <= hi; p++) { if (opts.unique && seen[p]) continue; seen[p] = 1; out.push(p); }
    });
    if (!out.length) throw new Error('No pages selected.');
    return out;
  }
  function hexToRgb(PDFLib, hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); var n = m ? parseInt(m[1], 16) : 0x888888;
    return PDFLib.rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }
  async function loadDoc(file, h, opts) {
    var PDFLib = await h.pdfLib();
    var buf = await h.readFile(file, 'buffer');
    try { return { doc: await PDFLib.PDFDocument.load(buf, opts || {}), PDFLib: PDFLib, buf: buf }; }
    catch (e) {
      var msg = String(e && e.message || e);
      if (/encrypt/i.test(msg)) throw new Error('This PDF is password-protected. Remove the password first, then try again.');
      throw new Error('This file could not be read as a PDF. It may be damaged or not a real PDF.');
    }
  }
  async function openPdfJs(file, h) {
    var lib = await h.pdfJs();
    var buf = new Uint8Array(await h.readFile(file, 'buffer'));
    try { return await lib.getDocument({ data: buf }).promise; }
    catch (e) {
      if (e && (e.name === 'PasswordException' || /password/i.test(e.message || ''))) throw new Error('This PDF is password-protected. Remove the password first, then try again.');
      throw new Error('This file could not be read as a PDF. It may be damaged or not a real PDF.');
    }
  }
  async function renderPage(pdf, num, scale, h) {
    var page = await pdf.getPage(num), vp = page.getViewport({ scale: scale });
    var area = vp.width * vp.height;
    if (area > 36e6) { scale = scale * Math.sqrt(36e6 / area); vp = page.getViewport({ scale: scale }); }
    var c = h.makeCanvas(vp.width, vp.height), ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, canvas: c, viewport: vp }).promise;
    return c;
  }
  function pdfBlob(bytes) { return new Blob([bytes], { type: 'application/pdf' }); }
  function pages(doc) { return doc.getPageCount(); }
  var SIZE_NOTE = function (a, b, h) { return h.bytes(a) + ' → ' + h.bytes(b); };

  /* ---------- merge ---------- */
  tool({
    id: 'merge-pdf', cat: 'pdf', featured: true,
    name: 'Merge PDF',
    desc: 'Combine several PDF files into one document in the order you choose. Private, unlimited and no watermark.',
    kw: ['merge pdf', 'combine pdf', 'join pdf files', 'pdf merger', 'ilovepdf alternative'],
    about: 'Add two or more PDFs, drag them into the order you want with the arrow buttons and press Merge to get one file with every page in sequence. Page sizes, text, images and bookmarks of the pages are carried over as they are. Your files are processed in the browser using the open-source pdf-lib library, so there is no upload, no file-size queue, no daily limit and no watermark. Password-protected PDFs must be unlocked first.',
    howto: ['Choose or drop two or more PDF files.', 'Use the up and down arrows to put them in the right order.', 'Press Merge PDFs and download the combined file.'],
    faq: [{ q: 'Is there a limit on the number of files or pages?', a: 'No fixed limit. The practical limit is your device’s memory; merging a few hundred pages is fine on most phones and computers.' }, { q: 'Can I merge password-protected PDFs?', a: 'Not directly. Remove the password in a PDF viewer first, then merge.' }, { q: 'Will the quality change?', a: 'No. Pages are copied as they are, without re-compressing images or text.' }],
    files: { accept: PDF_ACC, multiple: true, reorder: true, maxMB: 300 }, button: 'Merge PDFs',
    processAll: async function (files, o, h, ctx) {
      if (files.length < 2) throw new Error('Add at least two PDF files to merge.');
      var PDFLib = await h.pdfLib(), out = await PDFLib.PDFDocument.create(), total = 0;
      for (var i = 0; i < files.length; i++) {
        ctx.status('Adding ' + files[i].name); ctx.progress(i / files.length);
        var L = await loadDoc(files[i], h), idx = L.doc.getPageIndices(), cp = await out.copyPages(L.doc, idx);
        cp.forEach(function (p) { out.addPage(p); }); total += idx.length;
      }
      var bytes = await out.save();
      return { blob: pdfBlob(bytes), name: 'merged.pdf', info: total + ' pages · ' + h.bytes(bytes.length) };
    }
  });

  /* ---------- split ---------- */
  tool({
    id: 'split-pdf', cat: 'pdf', featured: true,
    name: 'Split PDF',
    desc: 'Split a PDF into separate files by page ranges, every page, or every N pages. Download them all as a ZIP.',
    kw: ['split pdf', 'separate pdf pages', 'pdf splitter', 'divide pdf', 'break pdf into pages'],
    about: 'Choose how to cut the document: custom ranges such as 1-3, 4-6 produce one file per range, every page makes a one-page PDF for each page, and every N pages makes equal chunks. Results come as separate downloads or one ZIP. If you only need some pages in a single new file, use the Extract PDF Pages tool instead. Processing is local to your browser.',
    howto: ['Choose one PDF file.', 'Pick a split mode. For ranges, separate groups with commas, for example 1-3, 4-6, 7-.', 'Press Split PDF and download the files or the ZIP.'],
    faq: [{ q: 'How do I split into exact ranges?', a: 'Choose “Custom ranges” and type groups separated by commas. Each group becomes its own PDF: 1-3, 4-6 gives two files.' }, { q: 'What does 7- mean?', a: 'From page 7 to the last page.' }],
    files: { accept: PDF_ACC, multiple: false }, button: 'Split PDF',
    fields: [{ id: 'mode', type: 'select', label: 'Split mode', options: [['ranges', 'Custom ranges'], ['each', 'Every page'], ['n', 'Every N pages']], value: 'ranges' }, { id: 'ranges', type: 'text', label: 'Ranges (comma separated groups)', value: '1-2, 3-', show: function (v) { return v.mode === 'ranges'; } }, { id: 'n', type: 'number', label: 'Pages per file', value: 2, min: 1, show: function (v) { return v.mode === 'n'; } }],
    process: async function (file, o, h, ctx) {
      var L = await loadDoc(file, h), n = pages(L.doc), groups = [];
      if (o.mode === 'each') for (var i = 1; i <= n; i++) groups.push([i]);
      else if (o.mode === 'n') { var k = Math.round(o.n); if (!(k >= 1)) throw new Error('Pages per file must be 1 or more.'); for (var s = 1; s <= n; s += k) { var g = []; for (var j = s; j < s + k && j <= n; j++) g.push(j); groups.push(g); } }
      else { String(o.ranges).split(',').forEach(function (part) { if (part.trim()) groups.push(parseRanges(part, n)); }); if (!groups.length) throw new Error('Enter at least one range.'); }
      if (groups.length > 300) throw new Error('That would create ' + groups.length + ' files. Use larger ranges.');
      var res = [], base = h.baseName(file.name);
      for (var q = 0; q < groups.length; q++) {
        var d = await L.PDFLib.PDFDocument.create(), cp = await d.copyPages(L.doc, groups[q].map(function (x) { return x - 1; }));
        cp.forEach(function (p) { d.addPage(p); });
        var bytes = await d.save(), g0 = groups[q];
        res.push({ blob: pdfBlob(bytes), name: base + '-' + (g0.length === 1 ? 'page' + g0[0] : 'pages' + g0[0] + '-' + g0[g0.length - 1]) + '.pdf', info: g0.length + ' page' + (g0.length === 1 ? '' : 's') + ' · ' + h.bytes(bytes.length) });
        ctx.progress((q + 1) / groups.length);
      }
      return res;
    }
  });

  /* ---------- rotate ---------- */
  tool({
    id: 'rotate-pdf', cat: 'pdf',
    name: 'Rotate PDF Pages',
    desc: 'Rotate all or selected pages of a PDF by 90, 180 or 270 degrees and save a corrected file.',
    kw: ['rotate pdf', 'turn pdf pages', 'fix sideways pdf', 'rotate pdf pages permanently'],
    about: 'Scanned documents often come out sideways or upside down. Choose the angle and, if needed, limit the rotation to certain pages. The rotation is stored in the PDF page settings and adds to any rotation the page already has, so it displays correctly in every viewer. Nothing else in the file is modified.',
    howto: ['Choose a PDF.', 'Select the rotation and, optionally, the pages to rotate.', 'Press Rotate and download the result.'],
    faq: [{ q: 'Does it rotate clockwise?', a: 'Yes. 90 degrees turns the page a quarter turn clockwise.' }, { q: 'Can I rotate only some pages?', a: 'Yes. Enter page numbers or ranges such as 2, 4-6. Leave the box as “all” to rotate everything.' }],
    files: { accept: PDF_ACC, multiple: false }, button: 'Rotate PDF',
    fields: [{ id: 'deg', type: 'radio', label: 'Rotate clockwise by', options: [['90', '90°'], ['180', '180°'], ['270', '270°']], value: '90' }, { id: 'pg', type: 'text', label: 'Pages', value: 'all', hint: 'all, or for example 1, 3-5' }],
    process: async function (file, o, h) {
      var L = await loadDoc(file, h), n = pages(L.doc), sel = parseRanges(o.pg, n, { unique: true }), ps = L.doc.getPages();
      sel.forEach(function (p) { var pg = ps[p - 1]; pg.setRotation(L.PDFLib.degrees((pg.getRotation().angle + +o.deg) % 360)); });
      var bytes = await L.doc.save();
      return { blob: pdfBlob(bytes), name: h.baseName(file.name) + '-rotated.pdf', info: sel.length + ' of ' + n + ' pages rotated · ' + h.bytes(bytes.length) };
    }
  });

  /* ---------- delete / extract / organize ---------- */
  function pageSubsetTool(def) {
    tool({
      id: def.id, cat: 'pdf', name: def.name, desc: def.desc, kw: def.kw, about: def.about, howto: def.howto, faq: def.faq, featured: false,
      files: { accept: PDF_ACC, multiple: false }, button: def.button,
      fields: [{ id: 'pg', type: 'text', label: def.label, value: def.value, hint: def.hint }],
      process: async function (file, o, h) {
        var L = await loadDoc(file, h), n = pages(L.doc), sel = parseRanges(o.pg, n, { unique: def.unique !== false }), keep;
        if (def.mode === 'delete') { var del = {}; sel.forEach(function (p) { del[p] = 1; }); keep = []; for (var i = 1; i <= n; i++) if (!del[i]) keep.push(i); if (!keep.length) throw new Error('That would delete every page. Leave at least one page.'); }
        else keep = sel;
        var out = await L.PDFLib.PDFDocument.create(), cp = await out.copyPages(L.doc, keep.map(function (x) { return x - 1; }));
        cp.forEach(function (p) { out.addPage(p); });
        var bytes = await out.save();
        return { blob: pdfBlob(bytes), name: h.baseName(file.name) + def.suffix + '.pdf', info: keep.length + ' of ' + n + ' pages kept · ' + h.bytes(bytes.length) };
      }
    });
  }
  pageSubsetTool({
    id: 'delete-pdf-pages', mode: 'delete', suffix: '-edited', name: 'Delete PDF Pages', button: 'Delete pages', label: 'Pages to delete', value: '2', hint: 'For example 2, 5-7',
    desc: 'Remove unwanted pages from a PDF by page number or range and download the shortened document.',
    kw: ['delete pdf pages', 'remove pages from pdf', 'cut pages pdf', 'remove blank pages'],
    about: 'List the pages you do not want, such as a cover sheet, blank scans or an appendix, and the tool builds a new PDF without them. The remaining pages keep their original order, size and content. The original file is never changed; you download a new one.',
    howto: ['Choose your PDF.', 'Type the pages to remove, for example 2, 5-7.', 'Press Delete pages and download the new file.'],
    faq: [{ q: 'Can I undo it?', a: 'Your original file is untouched. Download is a new copy, so keep the original if you may need those pages.' }, { q: 'How do I remove the last pages?', a: 'Use an open range such as 10-, which means page 10 to the end.' }]
  });
  pageSubsetTool({
    id: 'extract-pdf-pages', mode: 'extract', suffix: '-extract', name: 'Extract PDF Pages', button: 'Extract pages', label: 'Pages to keep', value: '1-2', hint: 'For example 1, 3-5, 9-',
    desc: 'Pull selected pages out of a PDF into a new, smaller document. Enter page numbers or ranges.',
    kw: ['extract pdf pages', 'save selected pdf pages', 'pull pages from pdf', 'pdf page extractor'],
    about: 'Type the pages you want to keep and get a new PDF containing only those pages, in the order you listed them, so 5, 1-2 puts page 5 first. It is the quickest way to send one chapter, a signed page or a few invoices from a long file without sharing everything.',
    howto: ['Choose your PDF.', 'Enter the pages to keep, for example 1, 4-6.', 'Press Extract pages and download the result.'],
    faq: [{ q: 'Can I repeat a page?', a: 'Yes. Entering 1, 1, 2 puts page 1 twice in the output.' }, { q: 'How is this different from Split PDF?', a: 'Split makes several files. Extract makes one file from the pages you choose.' }],
    unique: false
  });
  pageSubsetTool({
    id: 'organize-pdf', mode: 'extract', suffix: '-reordered', name: 'Reorder PDF Pages', button: 'Reorder pages', label: 'New page order', value: '', hint: 'List every page in the new order, for example 3, 1, 2. Leave empty to keep the order.', unique: false,
    desc: 'Rearrange the pages of a PDF by typing the new order. Move, duplicate or drop pages in one step.',
    kw: ['reorder pdf pages', 'rearrange pdf', 'organize pdf', 'change page order pdf', 'sort pdf pages'],
    about: 'Type the page numbers in the order you want them. 3, 1, 2 moves the last page of a three-page file to the front. You can also reverse a document with a descending list, repeat a page or leave pages out. It works on the page order only; use Merge PDF to combine files.',
    howto: ['Choose your PDF and note its page count.', 'Type the page numbers in the new order, separated by commas.', 'Press Reorder pages and download the new PDF.'],
    faq: [{ q: 'How do I reverse the whole document?', a: 'List the pages from last to first, for example 5, 4, 3, 2, 1 for a five-page file.' }, { q: 'Do pages I leave out disappear?', a: 'Yes, only the listed pages are in the new file.' }]
  });

  /* ---------- compress ---------- */
  tool({
    id: 'compress-pdf', cat: 'pdf', featured: true,
    name: 'Compress PDF',
    desc: 'Reduce PDF file size by re-saving it efficiently, or by shrinking page images for scanned and photo-heavy files.',
    kw: ['compress pdf', 'reduce pdf size', 'pdf compressor', 'shrink pdf', 'make pdf smaller'],
    about: 'There are two honest ways to make a PDF smaller in a browser. Light mode re-saves the structure with compact object streams, which is lossless and keeps text selectable but saves only a little on files that are already optimised. Strong mode turns each page into a JPEG at the quality and resolution you choose, which can shrink scans and image-heavy files dramatically but makes the text non-selectable and non-searchable. The result shows the before and after size so you can pick what works, and if a result ends up larger than the original it tells you.',
    howto: ['Choose a PDF.', 'Pick Light for a lossless re-save, or Strong to rebuild the pages as images and set the quality.', 'Press Compress PDF and compare the sizes before downloading.'],
    faq: [{ q: 'Why is my PDF not much smaller?', a: 'Files from Word or print-to-PDF are usually already compact. Light mode cannot remove much. Try Strong mode if the PDF is a scan or full of photos.' }, { q: 'Does Strong mode lose text?', a: 'Pages become pictures, so you can no longer select, copy or search the text. Keep the original if you need that.' }],
    files: { accept: PDF_ACC, multiple: false, maxMB: 150 }, button: 'Compress PDF',
    fields: [{ id: 'mode', type: 'radio', label: 'Mode', options: [['light', 'Light (keep text)'], ['strong', 'Strong (pages as images)']], value: 'light' }, { id: 'q', type: 'range', label: 'Image quality', min: 30, max: 95, value: 65, unit: '%', show: function (v) { return v.mode === 'strong'; } }, { id: 'dpi', type: 'select', label: 'Resolution', options: [['72', '72 dpi (smallest)'], ['110', '110 dpi (screen)'], ['150', '150 dpi (good)'], ['200', '200 dpi (sharp)']], value: '110', show: function (v) { return v.mode === 'strong'; } }],
    process: async function (file, o, h, ctx) {
      var out;
      if (o.mode === 'light') {
        var L = await loadDoc(file, h);
        out = await L.doc.save({ useObjectStreams: true, addDefaultPage: false });
      } else {
        var pdf = await openPdfJs(file, h), PDFLib = await h.pdfLib(), d = await PDFLib.PDFDocument.create(), scale = +o.dpi / 72;
        for (var i = 1; i <= pdf.numPages; i++) {
          ctx.status('Page ' + i + ' of ' + pdf.numPages);
          var page = await pdf.getPage(i), vp1 = page.getViewport({ scale: 1 }), c = await renderPage(pdf, i, scale, h);
          var blob = await h.canvasBlob(c, 'image/jpeg', o.q / 100), img = await d.embedJpg(new Uint8Array(await blob.arrayBuffer()));
          var pg = d.addPage([vp1.width, vp1.height]); pg.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
          c.width = c.height = 1; ctx.progress(i / pdf.numPages);
        }
        out = await d.save({ useObjectStreams: true });
      }
      var saved = Math.round((1 - out.length / file.size) * 100);
      var info = SIZE_NOTE(file.size, out.length, h) + (saved > 0 ? ' (-' + saved + '%)' : ' (no saving)');
      if (out.length >= file.size) info += '. Larger than the original; keep the original file or try Strong mode.';
      return { blob: pdfBlob(out), name: h.baseName(file.name) + '-compressed.pdf', info: info };
    }
  });

  /* ---------- images to pdf ---------- */
  var SIZES = { a4: [595.28, 841.89], letter: [612, 792] };
  async function imagesToPdf(files, o, h, ctx) {
    var PDFLib = await h.pdfLib(), d = await PDFLib.PDFDocument.create(), margin = isNaN(o.margin) ? 0 : Math.max(0, o.margin);
    for (var i = 0; i < files.length; i++) {
      ctx.status('Adding ' + files[i].name); ctx.progress(i / files.length);
      var img = await h.loadImage(files[i]), w = img.naturalWidth, hh = img.naturalHeight, c = h.makeCanvas(w, hh), cx = c.getContext('2d');
      var isPng = files[i].type === 'image/png';
      if (!isPng) { cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, hh); }
      cx.drawImage(img, 0, 0); URL.revokeObjectURL(img._objectUrl);
      var blob = await h.canvasBlob(c, isPng ? 'image/png' : 'image/jpeg', 0.92), bytes = new Uint8Array(await blob.arrayBuffer());
      var emb = isPng ? await d.embedPng(bytes) : await d.embedJpg(bytes), pw, ph;
      if (o.size === 'fit') { var f = Math.min(1, 14000 / Math.max(w, hh)); pw = w * f * 0.75 + margin * 2; ph = hh * f * 0.75 + margin * 2; }
      else { var s = SIZES[o.size], land = w > hh; pw = land ? s[1] : s[0]; ph = land ? s[0] : s[1]; }
      var aw = pw - margin * 2, ah = ph - margin * 2; if (aw <= 10 || ah <= 10) throw new Error('The margin is too large for this page size.');
      var sc = Math.min(aw / w, ah / hh), dw = w * sc, dh = hh * sc, pg = d.addPage([pw, ph]);
      pg.drawImage(emb, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
      c.width = c.height = 1;
    }
    var out = await d.save();
    return { blob: pdfBlob(out), name: 'images.pdf', info: files.length + ' page' + (files.length === 1 ? '' : 's') + ' · ' + h.bytes(out.length) };
  }
  var IMG_FIELDS = [{ id: 'size', type: 'select', label: 'Page size', options: [['a4', 'A4'], ['letter', 'US Letter'], ['fit', 'Same as image']], value: 'a4' }, { id: 'margin', type: 'number', label: 'Margin (points)', value: 20, min: 0, max: 200, hint: '72 points = 1 inch' }];
  tool({
    id: 'images-to-pdf', cat: 'pdf', featured: true,
    name: 'Images to PDF',
    desc: 'Turn JPG, PNG, WebP and other images into a single PDF. Reorder pages and choose A4, Letter or image size.',
    kw: ['image to pdf', 'photos to pdf', 'png to pdf', 'combine images into pdf', 'scan to pdf'],
    about: 'Select one or many pictures and each becomes a page in a new PDF, in the order shown. Pick A4 or US Letter, where the page turns landscape automatically for wide images, or choose “Same as image” to match each picture exactly. Photos taken on a phone keep their correct orientation, and transparent PNGs stay transparent. Everything happens on your device, which makes it a good way to assemble documents such as ID copies or receipts privately.',
    howto: ['Choose your images or drop them in.', 'Put them in order with the arrows and choose the page size and margin.', 'Press Create PDF and download the file.'],
    faq: [{ q: 'Which image formats work?', a: 'JPG, PNG, WebP, GIF, BMP and any other format your browser can display.' }, { q: 'Will the image quality drop?', a: 'PNG images are embedded as they are. Other formats are re-encoded as high quality JPEG (92 percent).' }],
    files: { accept: 'image/*', multiple: true, reorder: true, maxMB: 80 }, button: 'Create PDF', fields: IMG_FIELDS, processAll: imagesToPdf
  });
  tool({
    id: 'jpg-to-pdf', cat: 'pdf',
    name: 'JPG to PDF',
    desc: 'Convert JPG and JPEG photos into one PDF, with page order, size and margin options. Private and free.',
    kw: ['jpg to pdf', 'jpeg to pdf', 'photo to pdf', 'convert jpg to pdf'],
    about: 'This is the JPG-focused version of the images to PDF converter. Add photos from your camera roll, set their order, and get a PDF ready to email or upload to a form that only accepts PDF. Phone photos are rotated correctly using their orientation data. A4 is the default; choose Letter or a custom fit if your form requires it.',
    howto: ['Add one or more JPG files.', 'Arrange the order, pick the page size and margin.', 'Create the PDF and download it.'],
    faq: [{ q: 'How do I keep the file small enough to upload?', a: 'Run the result through Compress PDF in Strong mode, or resize the photos first with the image resizer.' }, { q: 'Can I add more than one photo?', a: 'Yes. Each photo becomes its own page.' }],
    files: { accept: 'image/jpeg,.jpg,.jpeg', multiple: true, reorder: true, maxMB: 80 }, button: 'Create PDF', fields: IMG_FIELDS, processAll: imagesToPdf
  });

  /* ---------- pdf to jpg / png ---------- */
  function pdfToImg(id, name, ext, mime, desc, kw, about, faq) {
    tool({
      id: id, cat: 'pdf', name: name, desc: desc, kw: kw, about: about, faq: faq,
      howto: ['Choose a PDF.', 'Pick the pages and the resolution.', 'Press Convert and download each image or the whole ZIP.'],
      files: { accept: PDF_ACC, multiple: false, maxMB: 150 }, button: 'Convert to ' + ext.toUpperCase(),
      fields: [{ id: 'pg', type: 'text', label: 'Pages', value: 'all', hint: 'all, or for example 1, 3-5' }, { id: 'dpi', type: 'select', label: 'Resolution', options: [['72', '72 dpi (small)'], ['110', '110 dpi'], ['150', '150 dpi (good)'], ['200', '200 dpi'], ['300', '300 dpi (print)']], value: '150' }].concat(ext === 'jpg' ? [{ id: 'q', type: 'range', label: 'JPG quality', min: 40, max: 100, value: 90, unit: '%' }] : []),
      process: async function (file, o, h, ctx) {
        var pdf = await openPdfJs(file, h), sel = parseRanges(o.pg, pdf.numPages, { unique: true }), res = [], base = h.baseName(file.name), pad = String(pdf.numPages).length;
        if (sel.length > 200) throw new Error('Choose at most 200 pages at a time.');
        for (var i = 0; i < sel.length; i++) {
          ctx.status('Rendering page ' + sel[i]); var c = await renderPage(pdf, sel[i], +o.dpi / 72, h), b = await h.canvasBlob(c, mime, ext === 'jpg' ? o.q / 100 : undefined);
          res.push({ blob: b, name: base + '-page' + String(sel[i]).padStart(pad, '0') + '.' + ext, info: c.width + ' × ' + c.height + ' px · ' + h.bytes(b.size) }); c.width = c.height = 1; ctx.progress((i + 1) / sel.length);
        }
        return res;
      }
    });
  }
  pdfToImg('pdf-to-jpg', 'PDF to JPG', 'jpg', 'image/jpeg', 'Convert each page of a PDF to a high-quality JPG image. Choose the pages and resolution, then download a ZIP.', ['pdf to jpg', 'pdf to image', 'convert pdf to jpeg', 'pdf page to picture'],
    'Every selected page is drawn at the resolution you choose using the PDF.js renderer, then saved as a JPG on a white background. 150 dpi suits screens and sharing, while 300 dpi is better for printing. Multi-page files produce one image per page, bundled into a ZIP for convenience. Nothing is uploaded.',
    [{ q: 'What resolution should I choose?', a: '150 dpi for reading and sharing, 300 dpi for print. Higher values make larger files and take longer.' }, { q: 'Is there a page limit?', a: 'You can convert up to 200 pages per run. Use the page box to process a long document in parts.' }]);
  pdfToImg('pdf-to-png', 'PDF to PNG', 'png', 'image/png', 'Convert PDF pages to lossless PNG images, ideal for diagrams, screenshots and text that must stay crisp.', ['pdf to png', 'pdf to image lossless', 'convert pdf page to png'],
    'PNG keeps sharp edges and flat colors without compression artifacts, which suits charts, slides and text-heavy pages better than JPG. Files are larger than JPG for photographic pages. Choose the pages and resolution, and the pages are rendered locally in your browser.',
    [{ q: 'PNG or JPG for PDF pages?', a: 'Use PNG for text, diagrams and slides. Use JPG for pages that are mostly photographs to keep files smaller.' }, { q: 'Are the backgrounds transparent?', a: 'No. Pages are rendered on a white background, like the printed page.' }]);

  /* ---------- pdf to text ---------- */
  tool({
    id: 'pdf-to-text', cat: 'pdf',
    name: 'PDF to Text',
    desc: 'Extract the text from a PDF into plain text you can copy, search or edit. Works page by page in your browser.',
    kw: ['pdf to text', 'extract text from pdf', 'copy text from pdf', 'pdf to txt', 'pdf text extractor'],
    about: 'The tool reads the text layer of a PDF and returns it as plain text, keeping line breaks where the lines were on the page and adding a divider between pages. It works on PDFs created from documents, web pages and exports. Scanned documents contain only pictures of text, so there is nothing to extract from them without optical character recognition, which this tool does not perform.',
    howto: ['Choose a PDF.', 'Optionally limit the pages and tick the page-marker option.', 'Press Extract text, then copy or download the .txt file.'],
    faq: [{ q: 'Why is the result empty?', a: 'The PDF is probably a scan or image, so it has no text layer. You would need an OCR tool for that.' }, { q: 'Why is the order of text strange?', a: 'PDFs store text in drawing order, not reading order. Columns and tables can come out interleaved.' }],
    files: { accept: PDF_ACC, multiple: false, maxMB: 150 }, button: 'Extract text',
    fields: [{ id: 'pg', type: 'text', label: 'Pages', value: 'all' }, { id: 'mark', type: 'checkbox', label: 'Add a divider between pages', value: true }],
    process: async function (file, o, h, ctx) {
      var pdf = await openPdfJs(file, h), sel = parseRanges(o.pg, pdf.numPages, { unique: true }), out = [];
      for (var i = 0; i < sel.length; i++) {
        var page = await pdf.getPage(sel[i]), tc = await page.getTextContent(), line = '', lastY = null, lines = [];
        tc.items.forEach(function (it) { if (!('str' in it)) return; var y = it.transform ? Math.round(it.transform[5]) : 0; if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(line); line = ''; } line += it.str + (it.hasEOL ? '\n' : ''); lastY = y; });
        lines.push(line);
        var txt = lines.join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
        out.push((o.mark ? '--- Page ' + sel[i] + ' ---\n' : '') + txt); ctx.progress((i + 1) / sel.length);
      }
      var text = out.join('\n\n');
      if (!text.replace(/--- Page \d+ ---/g, '').trim()) throw new Error('No text found. This PDF is probably a scan or made of images, so it has no text layer to extract.');
      return { text: text, name: h.baseName(file.name) + '.txt', info: text.length.toLocaleString('en-US') + ' characters from ' + sel.length + ' page' + (sel.length === 1 ? '' : 's') };
    }
  });

  /* ---------- page numbers ---------- */
  tool({
    id: 'add-page-numbers-to-pdf', cat: 'pdf',
    name: 'Add Page Numbers to PDF',
    desc: 'Stamp page numbers on every page of a PDF. Choose position, format, starting number and font size.',
    kw: ['add page numbers to pdf', 'number pdf pages', 'pdf page numbering', 'insert page numbers pdf'],
    about: 'Add numbering to documents that lack it, such as merged reports and scanned bundles. Pick one of six positions, a simple number, “Page 3” or “Page 3 of 10” style, set the first number and skip the cover page if you like. Numbers are drawn as normal text on top of each page, using the Helvetica font, with margins you can adjust.',
    howto: ['Choose a PDF.', 'Select the position, format and start number.', 'Press Add numbers and download the numbered PDF.'],
    faq: [{ q: 'Can I start numbering from the second page?', a: 'Tick “skip the first page”. The second page then gets the starting number you set.' }, { q: 'Will it cover existing content?', a: 'Numbers are drawn at the page edge. Increase the margin if they overlap a footer.' }],
    files: { accept: PDF_ACC, multiple: false }, button: 'Add page numbers',
    fields: [{ id: 'pos', type: 'select', label: 'Position', options: [['bc', 'Bottom center'], ['br', 'Bottom right'], ['bl', 'Bottom left'], ['tc', 'Top center'], ['tr', 'Top right'], ['tl', 'Top left']], value: 'bc' }, { id: 'fmt', type: 'select', label: 'Format', options: [['n', '1'], ['p', 'Page 1'], ['po', 'Page 1 of N'], ['d', '- 1 -']], value: 'n' }, { id: 'start', type: 'number', label: 'First number', value: 1, min: 0, step: 1 }, { id: 'size', type: 'number', label: 'Font size', value: 11, min: 6, max: 40 }, { id: 'margin', type: 'number', label: 'Margin from edge (points)', value: 28, min: 8, max: 150 }, { id: 'skip', type: 'checkbox', label: 'Skip the first page' }],
    process: async function (file, o, h) {
      var L = await loadDoc(file, h), font = await L.doc.embedFont(L.PDFLib.StandardFonts.Helvetica), ps = L.doc.getPages(), n = ps.length, st = Math.round(isNaN(o.start) ? 1 : o.start), size = o.size || 11, mg = o.margin || 28, counted = 0;
      ps.forEach(function (pg, i) {
        if (o.skip && i === 0) return;
        var num = st + counted, total = st + (o.skip ? n - 1 : n) - 1; counted++;
        var t = o.fmt === 'p' ? 'Page ' + num : o.fmt === 'po' ? 'Page ' + num + ' of ' + total : o.fmt === 'd' ? '- ' + num + ' -' : String(num);
        var sz = pg.getSize(), rot = pg.getRotation().angle, w = sz.width, hh = sz.height, tw = font.widthOfTextAtSize(t, size), x, y;
        if (rot % 180 !== 0) { var tmp = w; w = hh; hh = tmp; }
        x = o.pos[1] === 'l' ? mg : o.pos[1] === 'r' ? w - mg - tw : (w - tw) / 2; y = o.pos[0] === 'b' ? mg : hh - mg - size;
        if (rot === 0) pg.drawText(t, { x: x, y: y, size: size, font: font, color: L.PDFLib.rgb(0.2, 0.2, 0.2) });
        else if (rot === 90) pg.drawText(t, { x: y + size, y: x, size: size, font: font, color: L.PDFLib.rgb(0.2, 0.2, 0.2), rotate: L.PDFLib.degrees(90) });
        else if (rot === 180) pg.drawText(t, { x: sz.width - x, y: sz.height - y - size, size: size, font: font, color: L.PDFLib.rgb(0.2, 0.2, 0.2), rotate: L.PDFLib.degrees(180) });
        else pg.drawText(t, { x: sz.width - y - size, y: sz.height - x, size: size, font: font, color: L.PDFLib.rgb(0.2, 0.2, 0.2), rotate: L.PDFLib.degrees(270) });
      });
      var bytes = await L.doc.save();
      return { blob: pdfBlob(bytes), name: h.baseName(file.name) + '-numbered.pdf', info: n + ' pages · ' + h.bytes(bytes.length) };
    }
  });

  /* ---------- watermark ---------- */
  function latin(s) { return /^[\u0020-\u007e\u00a0-\u00ff]*$/.test(s); }
  tool({
    id: 'add-watermark-to-pdf', cat: 'pdf',
    name: 'Add Watermark to PDF',
    desc: 'Stamp a diagonal text watermark such as CONFIDENTIAL or DRAFT across every page of a PDF.',
    kw: ['add watermark to pdf', 'pdf watermark', 'stamp pdf', 'confidential watermark', 'draft watermark pdf'],
    about: 'Overlay a line of text across the middle of each page with the size, color, opacity and angle you choose. Typical uses are DRAFT, CONFIDENTIAL or a company name on documents you share for review. The watermark is added as ordinary page content, so anyone with PDF editing software can remove it; it deters casual reuse but is not a security feature. Text must use Latin characters because the built-in Helvetica font is used.',
    howto: ['Choose a PDF and type the watermark text.', 'Set size, opacity, color and rotation.', 'Press Add watermark and download the result.'],
    faq: [{ q: 'Can I use Urdu, Arabic or Chinese text?', a: 'Not in this tool. It uses a built-in Latin font. For other scripts, create an image of the text and use an image-based stamp tool.' }, { q: 'Can the watermark be removed?', a: 'Yes, by someone with a PDF editor. For strong protection use password encryption or a rights-management system.' }],
    files: { accept: PDF_ACC, multiple: false }, button: 'Add watermark',
    fields: [{ id: 'text', type: 'text', label: 'Watermark text', value: 'CONFIDENTIAL' }, { id: 'size', type: 'number', label: 'Font size', value: 64, min: 8, max: 300 }, { id: 'op', type: 'range', label: 'Opacity', min: 5, max: 100, value: 25, unit: '%' }, { id: 'rot', type: 'range', label: 'Rotation', min: 0, max: 90, value: 45, unit: '°' }, { id: 'col', type: 'color', label: 'Color', value: '#c2410c' }],
    process: async function (file, o, h) {
      var t = (o.text || '').trim(); if (!t) throw new Error('Type the watermark text first.');
      if (!latin(t)) throw new Error('This watermark uses characters the built-in font cannot draw. Use Latin letters, digits and common punctuation.');
      var L = await loadDoc(file, h), font = await L.doc.embedFont(L.PDFLib.StandardFonts.HelveticaBold), color = hexToRgb(L.PDFLib, o.col), rad = o.rot * Math.PI / 180;
      L.doc.getPages().forEach(function (pg) {
        var s = pg.getSize(), size = o.size || 64, tw = font.widthOfTextAtSize(t, size), maxW = Math.min(s.width, s.height) * 1.2; if (tw > maxW) size = size * maxW / tw; tw = font.widthOfTextAtSize(t, size);
        var cx = s.width / 2, cy = s.height / 2, x = cx - (tw / 2) * Math.cos(rad) + (size / 3) * Math.sin(rad), y = cy - (tw / 2) * Math.sin(rad) - (size / 3) * Math.cos(rad);
        pg.drawText(t, { x: x, y: y, size: size, font: font, color: color, opacity: o.op / 100, rotate: L.PDFLib.degrees(o.rot) });
      });
      var bytes = await L.doc.save();
      return { blob: pdfBlob(bytes), name: h.baseName(file.name) + '-watermarked.pdf', info: pages(L.doc) + ' pages · ' + h.bytes(bytes.length) };
    }
  });

  /* ---------- text to pdf ---------- */
  function toLatin(s) {
    var map = { '\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"', '\u2013': '-', '\u2014': '-', '\u2026': '...', '\u2022': '*', '\u00a0': ' ', '\u20ac': 'EUR' };
    var bad = 0, out = s.replace(/[\u2018\u2019\u201c\u201d\u2013\u2014\u2026\u2022\u00a0\u20ac]/g, function (c) { return map[c]; }).replace(/\t/g, '    ').replace(/[^\n\u0020-\u007e\u00a1-\u00ff]/gu, function () { bad++; return '?'; });
    return { text: out, bad: bad };
  }
  tool({
    id: 'text-to-pdf', cat: 'pdf',
    name: 'Text to PDF',
    desc: 'Turn typed or pasted text into a clean, paginated PDF with your choice of font, size, margins and page size.',
    kw: ['text to pdf', 'txt to pdf', 'create pdf from text', 'notes to pdf'],
    about: 'Paste or type plain text and download it as a PDF. Long lines wrap to the page width, paragraphs and blank lines are preserved and new pages are added automatically. Choose Helvetica, Times or Courier, a font size and margins. The standard PDF fonts cover Western European characters; anything outside that set, such as Urdu or Chinese, is replaced with a question mark, and the tool tells you when that happens.',
    howto: ['Type or paste your text.', 'Choose page size, font, size and margin.', 'Press Create PDF and download the file.'],
    faq: [{ q: 'Does it support non-English languages?', a: 'Only languages that use Latin letters with accents. Scripts like Arabic, Urdu or Chinese need embedded fonts, which this simple tool does not include.' }, { q: 'Can I add images?', a: 'No. Use Images to PDF for pictures and Merge PDF to combine the results.' }],
    button: 'Create PDF', live: false, ext: 'pdf', download: false,
    fields: [{ id: 'text', type: 'textarea', label: 'Text', rows: 10, wide: true }, { id: 'size', type: 'select', label: 'Page size', options: [['a4', 'A4'], ['letter', 'US Letter']], value: 'a4' }, { id: 'font', type: 'select', label: 'Font', options: [['Helvetica', 'Helvetica (sans-serif)'], ['TimesRoman', 'Times (serif)'], ['Courier', 'Courier (monospace)']], value: 'Helvetica' }, { id: 'fs', type: 'number', label: 'Font size', value: 12, min: 6, max: 36 }, { id: 'mg', type: 'number', label: 'Margin (points)', value: 54, min: 18, max: 150 }],
    run: async function (v, h) {
      if (!v.text.trim()) return { error: 'Type or paste some text first.' };
      var PDFLib = await h.pdfLib(), d = await PDFLib.PDFDocument.create(), font = await d.embedFont(PDFLib.StandardFonts[v.font]), lt = toLatin(v.text), fs = v.fs || 12, mg = v.mg || 54, S = SIZES[v.size], lh = fs * 1.35, maxW = S[0] - mg * 2;
      if (S[1] - mg * 2 < lh * 2 || maxW < 50) return { error: 'The margin is too large for this page size.' };
      var lines = [];
      lt.text.split('\n').forEach(function (para) {
        if (!para.trim()) { lines.push(''); return; }
        var words = para.split(' '), cur = '';
        words.forEach(function (w) {
          var trial = cur ? cur + ' ' + w : w;
          if (font.widthOfTextAtSize(trial, fs) <= maxW) { cur = trial; return; }
          if (cur) lines.push(cur);
          while (font.widthOfTextAtSize(w, fs) > maxW) { var k = w.length; while (k > 1 && font.widthOfTextAtSize(w.slice(0, k), fs) > maxW) k--; lines.push(w.slice(0, k)); w = w.slice(k); }
          cur = w;
        });
        lines.push(cur);
      });
      var perPage = Math.floor((S[1] - mg * 2) / lh), pg, y, count = 0;
      lines.forEach(function (ln, i) { if (i % perPage === 0) { pg = d.addPage(S); count++; } y = S[1] - mg - fs - (i % perPage) * lh; if (ln) pg.drawText(ln, { x: mg, y: y, size: fs, font: font }); });
      var bytes = await d.save(), blob = pdfBlob(bytes), parts = [{ stats: [['Pages', count], ['Size', h.bytes(bytes.length)]] }];
      if (lt.bad) parts.push({ note: lt.bad + ' character' + (lt.bad === 1 ? '' : 's') + ' outside the Latin range were replaced with “?”.', kind: 'info' });
      parts.push({ blob: blob, filename: 'text.pdf' });
      return { parts: parts };
    }
  });

  /* ---------- metadata ---------- */
  tool({
    id: 'edit-pdf-metadata', cat: 'pdf',
    name: 'Edit PDF Metadata',
    desc: 'Change or remove the title, author, subject and keywords stored inside a PDF before you share it.',
    kw: ['edit pdf metadata', 'remove pdf metadata', 'change pdf title', 'pdf properties', 'pdf author'],
    about: 'PDFs carry hidden document properties such as the title, author, subject, keywords and the software that created them. These can reveal a real name or an internal project title when you share a file. Type new values for the fields you want to set, leave a field empty to keep what the file already has, or tick the clear option to remove all of them. The page content is not touched.',
    howto: ['Choose a PDF.', 'Fill in the fields to change, or tick “clear all metadata”.', 'Press Update metadata and download the new file.'],
    faq: [{ q: 'Does this remove every trace of the author?', a: 'It clears the standard document properties. Some PDFs also embed XMP metadata, which this tool resets, but text on the pages themselves is not changed.' }, { q: 'Why change the title?', a: 'Browsers and screen readers show the title. Setting a clear title also helps accessibility and search.' }],
    files: { accept: PDF_ACC, multiple: false }, button: 'Update metadata',
    fields: [{ id: 'clear', type: 'checkbox', label: 'Clear all metadata' }, { id: 'title', type: 'text', label: 'Title', show: function (v) { return !v.clear; } }, { id: 'author', type: 'text', label: 'Author', show: function (v) { return !v.clear; } }, { id: 'subject', type: 'text', label: 'Subject', show: function (v) { return !v.clear; } }, { id: 'kw', type: 'text', label: 'Keywords (comma separated)', show: function (v) { return !v.clear; } }],
    process: async function (file, o, h) {
      var L = await loadDoc(file, h, { updateMetadata: false }), d = L.doc;
      if (o.clear) { d.setTitle(''); d.setAuthor(''); d.setSubject(''); d.setKeywords([]); d.setProducer(''); d.setCreator(''); }
      else {
        if (o.title.trim()) d.setTitle(o.title.trim()); if (o.author.trim()) d.setAuthor(o.author.trim()); if (o.subject.trim()) d.setSubject(o.subject.trim());
        if (o.kw.trim()) d.setKeywords(o.kw.split(',').map(function (x) { return x.trim(); }).filter(Boolean));
        if (!o.title.trim() && !o.author.trim() && !o.subject.trim() && !o.kw.trim()) throw new Error('Fill in at least one field, or tick “clear all metadata”.');
      }
      var bytes = await d.save();
      return { blob: pdfBlob(bytes), name: h.baseName(file.name) + '-metadata.pdf', info: 'Updated · ' + h.bytes(bytes.length) };
    }
  });
})();
