/* Tool registry. Pure data, no DOM access: it is executed both in the browser and by build.mjs (in a sandbox). */
(function (root) {
  'use strict';
  var TH = (root.ToolHub = root.ToolHub || {});

  TH.CATS = [
    { id: 'image', slug: 'image-tools', name: 'Image Tools', short: 'Image', color: '#0F766E',
      blurb: 'Compress, resize, crop, convert and edit images right in your browser. Nothing is uploaded.' },
    { id: 'pdf', slug: 'pdf-tools', name: 'PDF Tools', short: 'PDF', color: '#B4410C',
      blurb: 'Merge, split, rotate, convert and mark up PDF files privately on your own device.' },
    { id: 'text', slug: 'text-tools', name: 'Text Tools', short: 'Text', color: '#5B7A2A',
      blurb: 'Count, clean, convert, compare and transform text in one click.' },
    { id: 'dev', slug: 'developer-tools', name: 'Developer Tools', short: 'Developer', color: '#35598F',
      blurb: 'Format, validate, encode, hash and test code, data and web assets.' },
    { id: 'calc', slug: 'calculators', name: 'Calculators', short: 'Calculators', color: '#8A4B7B',
      blurb: 'Finance, health, date and everyday calculators with clear step-by-step results.' },
    { id: 'units', slug: 'unit-converters', name: 'Unit Converters', short: 'Converters', color: '#A06B12',
      blurb: 'Convert length, weight, temperature, data size, speed and many other units.' },
    { id: 'gen', slug: 'generators', name: 'Generators & Utilities', short: 'Generators', color: '#B0405F',
      blurb: 'Passwords, QR codes, barcodes, random picks, timers and handy everyday utilities.' },
    { id: 'media', slug: 'audio-video-tools', name: 'Audio & Video', short: 'Audio/Video', color: '#2A7A8C',
      blurb: 'Record, trim and convert audio, capture your screen and speak or transcribe text.' }
  ];

  TH.tools = [];
  TH.byId = {};
  TH.catById = {};
  TH.CATS.forEach(function (c) { TH.catById[c.id] = c; });

  /* Register a tool definition. See DEV-GUIDE.md for the full shape. */
  TH.tool = function (def) {
    if (!def || !def.id) throw new Error('tool(): missing id');
    if (TH.byId[def.id]) throw new Error('tool(): duplicate id ' + def.id);
    if (!TH.catById[def.cat]) throw new Error('tool(' + def.id + '): unknown cat ' + def.cat);
    TH.tools.push(def);
    TH.byId[def.id] = def;
    return def;
  };
})(typeof window !== 'undefined' ? window : globalThis);
