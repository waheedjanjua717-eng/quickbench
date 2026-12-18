/* Text tools. Reference examples of the "simple" (fields + run) pattern. */
(function () {
  'use strict';
  var tool = window.ToolHub.tool;

  tool({
    id: 'word-counter', cat: 'text', featured: true,
    name: 'Word Counter',
    desc: 'Count words, characters, sentences, paragraphs and estimated reading time as you type or paste text.',
    kw: ['word count', 'character count', 'letter counter', 'reading time', 'sentence counter'],
    about: 'Paste or type any text and the counts update instantly: words, characters with and without spaces, sentences, paragraphs and lines. It also estimates how long the text takes to read aloud and silently, which helps with essays, speeches, captions and SEO copy that must stay within a length limit.',
    howto: ['Type or paste your text into the box.', 'Read the live counts under the box. They update as you type.', 'Use the reading and speaking time to check that a speech or video script fits its slot.'],
    faq: [
      { q: 'How are words counted?', a: 'A word is any run of characters separated by spaces or line breaks. Hyphenated words such as well-known count as one word.' },
      { q: 'Is my text saved or uploaded?', a: 'No. The counting happens in your browser and your text never leaves your device.' }
    ],
    split: false,
    fields: [{ id: 'text', type: 'textarea', label: 'Your text', rows: 9, placeholder: 'Start typing or paste your text here…' }],
    sample: { text: 'Quickbench is a collection of free tools. Every tool runs in your browser.\n\nNothing is uploaded, so your files stay private.' },
    run: function (v, h) {
      var t = v.text;
      var words = (t.trim().match(/\S+/g) || []).length;
      var sentences = (t.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || []).filter(function (s) { return /\w/.test(s); }).length;
      var paragraphs = t.split(/\n\s*\n/).filter(function (p) { return /\S/.test(p); }).length;
      var lines = t.length ? t.split('\n').length : 0;
      var mins = function (wpm) { var m = words / wpm; return m < 1 ? Math.max(1, Math.round(m * 60)) + ' sec' : h.num(m, 1) + ' min'; };
      return { stats: [
        ['Words', h.num(words, 0)], ['Characters', h.num(t.length, 0)],
        ['Characters (no spaces)', h.num(t.replace(/\s/g, '').length, 0)], ['Sentences', h.num(sentences, 0)],
        ['Paragraphs', h.num(paragraphs, 0)], ['Lines', h.num(lines, 0)],
        ['Reading time', words ? mins(238) : '0 sec'], ['Speaking time', words ? mins(150) : '0 sec']
      ] };
    }
  });

  tool({
    id: 'remove-duplicate-lines', cat: 'text',
    name: 'Remove Duplicate Lines',
    desc: 'Delete repeated lines from a list and keep only the unique ones. Optional trimming and case-insensitive matching.',
    kw: ['remove duplicates', 'unique lines', 'dedupe list', 'delete duplicate lines'],
    about: 'Paste a list with repeated entries and get back only the unique lines in their original order. You can ignore upper and lower case, trim spaces before comparing and drop empty lines, which makes it handy for email lists, keyword lists, log files and spreadsheets columns.',
    howto: ['Paste your list with one item per line.', 'Choose whether to ignore case, trim spaces or remove empty lines.', 'Copy the cleaned list from the result box.'],
    faq: [
      { q: 'Which copy of a duplicate is kept?', a: 'The first occurrence stays in place and every later copy is removed, so the original order is preserved.' },
      { q: 'Is there a limit on list size?', a: 'There is no fixed limit. Lists of hundreds of thousands of lines work on most devices.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Your list (one item per line)', rows: 8 },
      { id: 'ci', type: 'checkbox', label: 'Ignore upper/lower case' },
      { id: 'trim', type: 'checkbox', label: 'Trim spaces around each line', value: true },
      { id: 'empty', type: 'checkbox', label: 'Remove empty lines', value: true }
    ],
    sample: { text: 'apple\nBanana\napple\ncherry\nbanana\n\ncherry' },
    run: function (v, h) {
      var seen = {}, out = [], removed = 0;
      v.text.split(/\r?\n/).forEach(function (line) {
        var l = v.trim ? line.trim() : line;
        if (v.empty && l === '') { removed++; return; }
        var key = v.ci ? l.toLowerCase() : l;
        if (Object.prototype.hasOwnProperty.call(seen, key)) { removed++; return; }
        seen[key] = 1; out.push(l);
      });
      if (!v.text) return null;
      return { parts: [{ stats: [['Unique lines', out.length], ['Removed', removed]] }, { text: out.join('\n') }] };
    }
  });

  tool({
    id: 'character-counter', cat: 'text',
    name: 'Character Counter',
    desc: 'Count characters with and without spaces and check your text against limits for X, SMS, meta titles and descriptions.',
    kw: ['character count', 'characters limit', 'twitter character counter', 'meta description length', 'sms length'],
    about: 'Type or paste text to see the exact character count, with and without spaces, plus a quick check against common limits: 280 for a post on X, 160 for one SMS, 60 for an SEO title and 155 for a meta description. Characters are counted as the user sees them, so an emoji counts once.',
    howto: ['Paste or type your text.', 'Read the totals and the limit checks below it.', 'Trim the text until the limit you care about shows as within range.'],
    faq: [
      { q: 'Does an emoji count as one character?', a: 'Yes. Characters are counted as visible symbols, so one emoji counts once even though it is stored as several code units.' },
      { q: 'Are the SEO limits exact?', a: 'They are common guidelines. Search engines cut titles and descriptions by pixel width, so treat them as a safe target rather than a hard rule.' }
    ],
    split: false,
    fields: [{ id: 'text', type: 'textarea', label: 'Your text', rows: 8 }],
    sample: { text: 'Free online tools that run in your browser. No uploads, no sign-up.' },
    run: function (v, h) {
      var chars = Array.from(v.text).length, ns = Array.from(v.text.replace(/\s/g, '')).length;
      var lim = [['X post (280)', 280], ['SMS (160)', 160], ['SEO title (60)', 60], ['Meta description (155)', 155]];
      return { parts: [
        { stats: [['Characters', h.num(chars, 0)], ['Without spaces', h.num(ns, 0)], ['Words', (v.text.trim().match(/\S+/g) || []).length]] },
        { table: { head: ['Limit', 'Used', 'Status'], rows: lim.map(function (l) { return [l[0], chars + ' / ' + l[1], chars <= l[1] ? 'Within limit' : (chars - l[1]) + ' over']; }) } }
      ] };
    }
  });

  tool({
    id: 'case-converter', cat: 'text', featured: true,
    name: 'Case Converter',
    desc: 'Change text to UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case, kebab-case and more in one click.',
    kw: ['uppercase', 'lowercase', 'title case', 'camel case', 'snake case', 'text case'],
    about: 'Switch the capitalisation of any text without retyping it. Pick a style and the converted text appears at once. Besides the usual upper, lower, title and sentence case it handles the naming styles programmers use: camelCase, PascalCase, snake_case, kebab-case and CONSTANT_CASE.',
    howto: ['Paste your text.', 'Choose the case style from the list.', 'Copy the converted text.'],
    faq: [
      { q: 'Does Title Case skip small words?', a: 'Yes. Words such as a, an, the, of, in and or stay lowercase unless they begin the text.' },
      { q: 'What happens to punctuation in camelCase?', a: 'Punctuation and spaces are treated as word breaks and removed, so Hello, big world! becomes helloBigWorld.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Your text', rows: 7 },
      { id: 'mode', type: 'select', label: 'Convert to', value: 'upper', options: [['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['title', 'Title Case'], ['sentence', 'Sentence case'], ['camel', 'camelCase'], ['pascal', 'PascalCase'], ['snake', 'snake_case'], ['kebab', 'kebab-case'], ['constant', 'CONSTANT_CASE'], ['toggle', 'tOGGLE cASE']] }
    ],
    sample: { text: 'the quick brown fox jumps over the lazy dog' },
    run: function (v) {
      var t = v.text, small = /^(a|an|the|and|but|or|nor|for|of|in|on|at|to|by|as|vs)$/;
      var words = function (x) { return x.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9\u00C0-\u024F]+/).filter(Boolean).map(function (w) { return w.toLowerCase(); }); };
      var cap = function (w) { return w.charAt(0).toUpperCase() + w.slice(1); };
      switch (v.mode) {
        case 'upper': return t.toUpperCase();
        case 'lower': return t.toLowerCase();
        case 'title': return t.toLowerCase().replace(/[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F']*/g, function (w, i) { return i > 0 && small.test(w) ? w : cap(w); });
        case 'sentence': return t.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)([a-z\u00E0-\u024F])/g, function (m, a, b) { return a + b.toUpperCase(); });
        case 'camel': return words(t).map(function (w, i) { return i ? cap(w) : w; }).join('');
        case 'pascal': return words(t).map(cap).join('');
        case 'snake': return words(t).join('_');
        case 'kebab': return words(t).join('-');
        case 'constant': return words(t).join('_').toUpperCase();
        default: return Array.from(t).map(function (c) { return c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase(); }).join('');
      }
    }
  });

  tool({
    id: 'sort-lines', cat: 'text',
    name: 'Sort Lines Alphabetically',
    desc: 'Sort a list of lines A to Z, Z to A, by length, numerically or in random order. Optionally ignore case and remove duplicates.',
    kw: ['sort lines', 'alphabetize list', 'sort alphabetically', 'sort numbers'],
    about: 'Paste a list with one item per line and sort it the way you need: alphabetical, reverse alphabetical, shortest or longest first, by number, or shuffled. Sorting is natural, so item2 comes before item10, and you can ignore case and drop duplicates in the same step.',
    howto: ['Paste your list, one item per line.', 'Pick a sort order and any options.', 'Copy the sorted list.'],
    faq: [
      { q: 'What is natural sorting?', a: 'Numbers inside text are compared by value, so file2 is placed before file10 instead of after it.' },
      { q: 'How does numeric sort treat lines that are not numbers?', a: 'Lines that do not start with a number are placed at the end in their original order.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Your list', rows: 8 },
      { id: 'mode', type: 'select', label: 'Order', value: 'az', options: [['az', 'A to Z'], ['za', 'Z to A'], ['short', 'Shortest first'], ['long', 'Longest first'], ['num', 'Numeric (low to high)'], ['numd', 'Numeric (high to low)'], ['rand', 'Random']] },
      { id: 'ci', type: 'checkbox', label: 'Ignore case', value: true },
      { id: 'uniq', type: 'checkbox', label: 'Remove duplicates' }
    ],
    sample: { text: 'pear\nApple\nfile10\nfile2\nbanana\nApple' },
    run: function (v) {
      var a = v.text.split(/\r?\n/).filter(function (l) { return l.trim() !== ''; });
      if (!a.length) return null;
      if (v.uniq) { var seen = {}; a = a.filter(function (l) { var k = v.ci ? l.toLowerCase() : l; if (seen[k]) return false; seen[k] = 1; return true; }); }
      var col = new Intl.Collator(undefined, { numeric: true, sensitivity: v.ci ? 'base' : 'variant' });
      var num = function (l) { var m = l.trim().match(/^[-+]?\d*\.?\d+(e[-+]?\d+)?/i); return m ? parseFloat(m[0]) : NaN; };
      if (v.mode === 'az') a.sort(col.compare);
      else if (v.mode === 'za') a.sort(function (x, y) { return col.compare(y, x); });
      else if (v.mode === 'short') a.sort(function (x, y) { return x.length - y.length; });
      else if (v.mode === 'long') a.sort(function (x, y) { return y.length - x.length; });
      else if (v.mode === 'num' || v.mode === 'numd') {
        var d = v.mode === 'num' ? 1 : -1;
        a = a.map(function (l, i) { return { l: l, n: num(l), i: i }; }).sort(function (x, y) {
          var xn = isNaN(x.n), yn = isNaN(y.n); if (xn && yn) return x.i - y.i; if (xn) return 1; if (yn) return -1; return (x.n - y.n) * d;
        }).map(function (o) { return o.l; });
      } else { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } }
      return a.join('\n');
    }
  });

  tool({
    id: 'find-and-replace', cat: 'text',
    name: 'Find and Replace Text',
    desc: 'Find a word or pattern in your text and replace every match. Supports case matching, whole words and regular expressions.',
    kw: ['find and replace', 'replace text online', 'regex replace', 'bulk replace'],
    about: 'Replace every occurrence of a word or phrase across a block of text in one go. Turn on match case or whole word when you need precision, or switch to regular expressions for patterns such as phone numbers or dates. The tool tells you how many replacements were made.',
    howto: ['Paste your text.', 'Type what to find and what to replace it with.', 'Check the match count and copy the new text.'],
    faq: [
      { q: 'Can I use capture groups?', a: 'Yes. In regular expression mode write $1, $2 and so on in the replacement to reuse parts of a match.' },
      { q: 'What if my pattern is invalid?', a: 'You will see a plain error message and your text stays untouched.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Your text', rows: 7 },
      { id: 'find', type: 'text', label: 'Find' },
      { id: 'rep', type: 'text', label: 'Replace with' },
      { id: 'cs', type: 'checkbox', label: 'Match case' },
      { id: 'ww', type: 'checkbox', label: 'Whole word only' },
      { id: 'rx', type: 'checkbox', label: 'Regular expression' }
    ],
    sample: { text: 'Colour is a colour. The colourful cat.', find: 'colour', rep: 'color' },
    run: function (v) {
      if (!v.text || !v.find) return null;
      var src = v.rx ? v.find : v.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (v.ww) src = '\\b(?:' + src + ')\\b';
      var re; try { re = new RegExp(src, 'g' + (v.cs ? '' : 'i')); } catch (e) { return { error: 'That pattern is not valid: ' + e.message }; }
      var n = 0; var out = v.text.replace(re, function () { n++; var a = arguments; var rep = v.rx ? v.rep.replace(/\$(\d+|&)/g, function (m, g) { return g === '&' ? a[0] : (a[+g] !== undefined && typeof a[+g] === 'string' ? a[+g] : ''); }) : v.rep; return rep; });
      return { parts: [{ stats: [['Replacements', n]] }, { text: out }] };
    }
  });

  tool({
    id: 'remove-extra-spaces', cat: 'text',
    name: 'Remove Extra Spaces',
    desc: 'Clean text by collapsing double spaces, trimming line edges, deleting blank lines and removing line breaks.',
    kw: ['remove extra spaces', 'remove line breaks', 'clean text', 'strip whitespace', 'remove blank lines'],
    about: 'Text copied from PDFs, emails and web pages often carries double spaces, stray tabs and broken lines. Choose which clean-ups to apply: collapse repeated spaces, trim each line, remove blank lines or join everything into a single paragraph.',
    howto: ['Paste the messy text.', 'Tick the clean-ups you want.', 'Copy the tidy result.'],
    faq: [
      { q: 'Does joining lines add a space between them?', a: 'Yes. Each line break becomes one space so words do not run together.' },
      { q: 'Will it change my words?', a: 'No. Only spaces, tabs and line breaks are touched.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Your text', rows: 8 },
      { id: 'multi', type: 'checkbox', label: 'Collapse repeated spaces and tabs', value: true },
      { id: 'trim', type: 'checkbox', label: 'Trim each line', value: true },
      { id: 'blank', type: 'checkbox', label: 'Remove blank lines' },
      { id: 'join', type: 'checkbox', label: 'Join all lines into one paragraph' }
    ],
    sample: { text: '  This   text has   odd spacing.  \n\n\n  And    blank   lines.  ' },
    run: function (v) {
      if (!v.text) return null;
      var t = v.text.replace(/\r\n?/g, '\n');
      if (v.multi) t = t.replace(/[ \t\u00A0]+/g, ' ');
      if (v.trim) t = t.split('\n').map(function (l) { return l.trim(); }).join('\n');
      if (v.blank) t = t.split('\n').filter(function (l) { return l.trim() !== ''; }).join('\n');
      if (v.join) t = t.split('\n').filter(function (l) { return l.trim() !== ''; }).join(' ');
      return t;
    }
  });

  tool({
    id: 'lorem-ipsum-generator', cat: 'text',
    name: 'Lorem Ipsum Generator',
    desc: 'Generate placeholder text by paragraphs, sentences or words for mockups, designs and templates. Copy it in one click.',
    kw: ['lorem ipsum', 'dummy text', 'placeholder text', 'filler text generator'],
    about: 'Create classic Latin placeholder text for layouts and prototypes. Pick the number of paragraphs, sentences or words, and decide whether the text should open with the traditional Lorem ipsum dolor sit amet line. Each press of the button produces a fresh random variation.',
    howto: ['Choose paragraphs, sentences or words.', 'Set how many you need.', 'Press Generate and copy the text.'],
    faq: [
      { q: 'Is the text random every time?', a: 'Yes. Words are picked at random from a Latin word list, so each run gives different text.' },
      { q: 'Can I start with the standard opening?', a: 'Yes. Keep the option on and the first sentence will begin with Lorem ipsum dolor sit amet.' }
    ],
    fields: [
      { id: 'unit', type: 'select', label: 'Generate', value: 'p', options: [['p', 'Paragraphs'], ['s', 'Sentences'], ['w', 'Words']] },
      { id: 'n', type: 'number', label: 'How many', value: 3, min: 1, max: 200 },
      { id: 'start', type: 'checkbox', label: 'Start with "Lorem ipsum dolor sit amet"', value: true }
    ],
    button: 'Generate',
    run: function (v) {
      var W = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum at vero eos accusamus iusto odio dignissimos ducimus blanditiis praesentium voluptatum deleniti atque corrupti quos dolores quas molestias excepturi occaecati cupiditate provident similique'.split(' ');
      var n = Math.max(1, Math.min(200, Math.floor(v.n) || 1));
      var pick = function () { return W[Math.floor(Math.random() * W.length)]; };
      var sentence = function (first) {
        var len = 6 + Math.floor(Math.random() * 10), w = [];
        for (var i = 0; i < len; i++) w.push(pick());
        if (first) w = 'lorem ipsum dolor sit amet'.split(' ').concat(w.slice(0, Math.max(2, len - 5)));
        var s = w.join(' '); return s.charAt(0).toUpperCase() + s.slice(1) + '.';
      };
      if (v.unit === 'w') {
        var w = []; for (var i = 0; i < n; i++) w.push(pick());
        if (v.start) { var o = 'lorem ipsum dolor sit amet consectetur adipiscing elit'.split(' '); for (var k = 0; k < Math.min(n, o.length); k++) w[k] = o[k]; }
        var t = w.join(' '); return t.charAt(0).toUpperCase() + t.slice(1);
      }
      if (v.unit === 's') { var a = []; for (var j = 0; j < n; j++) a.push(sentence(v.start && j === 0)); return a.join(' '); }
      var ps = []; for (var p = 0; p < n; p++) { var ss = [], c = 3 + Math.floor(Math.random() * 4); for (var q = 0; q < c; q++) ss.push(sentence(v.start && p === 0 && q === 0)); ps.push(ss.join(' ')); }
      return ps.join('\n\n');
    }
  });

  tool({
    id: 'reverse-text', cat: 'text',
    name: 'Reverse Text',
    desc: 'Flip text backwards by characters, by words or by lines. Handles emoji and accented letters without breaking them.',
    kw: ['reverse text', 'backwards text', 'flip text', 'reverse string', 'reverse words'],
    about: 'Reverse a piece of text in the direction you choose: every character, the order of the words, or the order of the lines. Characters are reversed as whole symbols, so emoji and letters with accents are not split into broken pieces.',
    howto: ['Paste your text.', 'Choose characters, words or lines.', 'Copy the reversed result.'],
    faq: [
      { q: 'What is the difference between the modes?', a: 'Characters flips the whole string, words keeps each word spelled normally but reverses their order, and lines reverses the order of the rows.' },
      { q: 'Does it work for Urdu or Arabic?', a: 'The characters are reversed in storage order. Right-to-left scripts may still look reordered because your screen applies its own text direction.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Your text', rows: 6 },
      { id: 'mode', type: 'select', label: 'Reverse', value: 'chars', options: [['chars', 'Every character'], ['words', 'Order of words'], ['lines', 'Order of lines']] }
    ],
    sample: { text: 'Hello world' },
    run: function (v) {
      if (!v.text) return null;
      if (v.mode === 'chars') return Array.from(v.text).reverse().join('');
      if (v.mode === 'words') return v.text.split('\n').map(function (l) { return l.split(/\s+/).filter(Boolean).reverse().join(' '); }).join('\n');
      return v.text.split(/\r?\n/).reverse().join('\n');
    }
  });

  tool({
    id: 'slug-generator', cat: 'text',
    name: 'Slug Generator',
    desc: 'Turn a title into a clean, SEO-friendly URL slug. Removes accents and symbols and lets you pick the separator.',
    kw: ['slug generator', 'url slug', 'seo friendly url', 'permalink generator'],
    about: 'Convert a post title or product name into a short URL slug made of lowercase letters, digits and hyphens. Accents are folded to plain letters, symbols are dropped and repeated separators are merged. Each line you enter gets its own slug.',
    howto: ['Type or paste your title, one per line if you have several.', 'Pick a separator and an optional length limit.', 'Copy the slug.'],
    faq: [
      { q: 'What happens to non-Latin letters such as Urdu?', a: 'They are removed because they are not safe in every URL. Add an English word or transliteration to the title for a readable slug.' },
      { q: 'Should I remove words like "the" and "and"?', a: 'It can shorten the slug. Enable the stop-word option if you want that.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Title', rows: 3 },
      { id: 'sep', type: 'select', label: 'Separator', value: '-', options: [['-', 'Hyphen -'], ['_', 'Underscore _']] },
      { id: 'stop', type: 'checkbox', label: 'Remove common stop words' },
      { id: 'max', type: 'number', label: 'Maximum length (0 = no limit)', value: 0, min: 0, max: 200 }
    ],
    sample: { text: 'How to Compress Images Without Losing Quality!' },
    run: function (v) {
      if (!v.text.trim()) return null;
      var stop = /^(a|an|the|and|or|of|to|in|on|for|is|are|with)$/;
      return v.text.split(/\r?\n/).filter(function (l) { return l.trim(); }).map(function (l) {
        var w = l.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
        if (v.stop) { var f = w.filter(function (x) { return !stop.test(x); }); if (f.length) w = f; }
        var s = w.join(v.sep);
        var m = Math.floor(v.max) || 0;
        if (m > 0 && s.length > m) { s = s.slice(0, m); var cut = s.lastIndexOf(v.sep); if (cut > m * 0.5) s = s.slice(0, cut); s = s.replace(/[-_]+$/, ''); }
        return s;
      }).join('\n');
    }
  });

  tool({
    id: 'text-to-binary', cat: 'text',
    name: 'Text to Binary Converter',
    desc: 'Convert text to binary, hexadecimal or decimal codes and decode them back to readable text. UTF-8 safe.',
    kw: ['text to binary', 'binary to text', 'ascii converter', 'text to hex', 'binary translator'],
    about: 'Encode any text as 8-bit binary, hexadecimal or decimal byte values, or paste codes and turn them back into text. It uses UTF-8, so characters beyond plain English, such as Urdu or emoji, are converted correctly using several bytes each.',
    howto: ['Choose Encode or Decode and the number format.', 'Paste your text or codes.', 'Copy the result.'],
    faq: [
      { q: 'How should the codes be separated when decoding?', a: 'Spaces, commas or new lines all work. Binary may also be written without separators in groups of eight digits.' },
      { q: 'Why is one character more than 8 bits?', a: 'In UTF-8 letters outside basic English take two to four bytes, and each byte is shown as its own 8-bit group.' }
    ],
    fields: [
      { id: 'dir', type: 'select', label: 'Direction', value: 'enc', options: [['enc', 'Text to codes'], ['dec', 'Codes to text']] },
      { id: 'fmt', type: 'select', label: 'Format', value: 'bin', options: [['bin', 'Binary'], ['hex', 'Hexadecimal'], ['dec', 'Decimal']] },
      { id: 'text', type: 'textarea', label: 'Input', rows: 6 }
    ],
    sample: { text: 'Hi!' },
    run: function (v) {
      if (!v.text) return null;
      var radix = { bin: 2, hex: 16, dec: 10 }[v.fmt];
      if (v.dir === 'enc') {
        return Array.from(new TextEncoder().encode(v.text)).map(function (b) { var s = b.toString(radix); return v.fmt === 'bin' ? s.padStart(8, '0') : v.fmt === 'hex' ? s.padStart(2, '0') : s; }).join(' ');
      }
      var raw = v.text.trim(), parts;
      if (v.fmt === 'bin' && !/[\s,]/.test(raw)) { if (/[^01]/.test(raw) || raw.length % 8) return { error: 'Binary without spaces must be groups of 8 digits (0 and 1 only).' }; parts = raw.match(/.{8}/g); }
      else parts = raw.split(/[\s,]+/).filter(Boolean);
      var okRe = { bin: /^[01]+$/, hex: /^(0x)?[0-9a-f]+$/i, dec: /^\d+$/ }[v.fmt], bytes = [];
      for (var i = 0; i < parts.length; i++) {
        if (!okRe.test(parts[i])) return { error: '"' + parts[i] + '" is not a valid ' + { bin: 'binary', hex: 'hexadecimal', dec: 'decimal' }[v.fmt] + ' value.' };
        var n = parseInt(parts[i].replace(/^0x/i, ''), radix); if (n > 255) return { error: parts[i] + ' is larger than one byte (255).' }; bytes.push(n);
      }
      return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
    }
  });

  tool({
    id: 'morse-code-translator', cat: 'text',
    name: 'Morse Code Translator',
    desc: 'Translate text to Morse code and Morse code back to text, with a button to play the dots and dashes as sound.',
    kw: ['morse code', 'morse translator', 'text to morse', 'morse to text', 'morse audio'],
    about: 'Convert letters, digits and common punctuation to International Morse code, or decode dots and dashes back to text. Use a slash or a wide gap between words. The player beeps the code at a speed you choose, which is handy for learning the rhythm.',
    howto: ['Pick the direction.', 'Type your text or paste Morse using . and -.', 'Copy the result or press Play to listen.'],
    faq: [
      { q: 'How do I separate letters and words in Morse?', a: 'Put a space between letters and a slash (/) between words.' },
      { q: 'Does it support Urdu letters?', a: 'No. Only the International Morse alphabet for Latin letters, digits and common punctuation is supported.' }
    ],
    init: function (root, h) {
      var M = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', "'": '.----.', '!': '-.-.--', '/': '-..-.', '(': '-.--.', ')': '-.--.-', '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-...-', '+': '.-.-.', '-': '-....-', '_': '..--.-', '"': '.-..-.', '@': '.--.-.' };
      var R = {}; Object.keys(M).forEach(function (k) { R[M[k]] = k; });
      var dir = h.field({ id: 'dir', type: 'select', label: 'Direction', value: 'enc', options: [['enc', 'Text to Morse'], ['dec', 'Morse to text']] }, function () { conv(); });
      var inp = h.field({ id: 'text', type: 'textarea', label: 'Input', rows: 5 }, function () { conv(); });
      var out = h.el('textarea', { class: 'out-text mono', rows: 5, readOnly: true, 'aria-label': 'Result', id: 'morse-out' });
      var play = h.el('button', { type: 'button', class: 'btn' }, 'Play sound');
      var msg = h.el('div', { class: 'msg err', role: 'alert' }); msg.hidden = true;
      function conv() {
        msg.hidden = true; var t = inp.get();
        if (dir.get() === 'enc') {
          var bad = {}; out.value = t.toUpperCase().split(/\r?\n/).map(function (l) { return l.split(/\s+/).filter(Boolean).map(function (w) { return Array.from(w).map(function (c) { if (M[c]) return M[c]; bad[c] = 1; return ''; }).filter(Boolean).join(' '); }).join(' / '); }).join('\n');
          var b = Object.keys(bad); if (b.length) { msg.hidden = false; msg.textContent = 'Skipped unsupported characters: ' + b.join(' '); }
        } else {
          var unk = []; out.value = t.split(/\r?\n/).map(function (l) { return l.split(/\s*\/\s*|\s{3,}/).map(function (w) { return w.trim().split(/\s+/).filter(Boolean).map(function (c) { var m = c.replace(/[·•]/g, '.').replace(/[–—−_]/g, '-'); if (R[m]) return R[m]; unk.push(c); return '?'; }).join(''); }).join(' '); }).join('\n');
          if (unk.length) { msg.hidden = false; msg.textContent = 'Unknown Morse sequence: ' + unk.slice(0, 5).join(' '); }
        }
      }
      var ctx = null, playing = false;
      play.addEventListener('click', function () {
        var code = dir.get() === 'enc' ? out.value : inp.get(); code = code.replace(/\n/g, ' / ');
        if (!/[.\-]/.test(code)) return;
        if (playing) return; playing = true; play.disabled = true;
        var AC = window.AudioContext || window.webkitAudioContext; ctx = ctx || new AC(); if (ctx.state === 'suspended') ctx.resume();
        var u = 0.08, t = ctx.currentTime + 0.05;
        Array.from(code).forEach(function (c) {
          if (c === '.' || c === '-') {
            var d = c === '.' ? u : u * 3, o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 650; o.connect(g); g.connect(ctx.destination);
            g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.005); g.gain.setValueAtTime(0.25, t + d - 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
            o.start(t); o.stop(t + d + 0.01); t += d + u;
          } else if (c === '/') t += u * 4; else if (c === ' ') t += u * 2;
        });
        setTimeout(function () { playing = false; play.disabled = false; }, Math.max(300, (t - ctx.currentTime) * 1000));
      });
      var copy = h.el('button', { type: 'button', class: 'btn primary' }, 'Copy result');
      copy.addEventListener('click', function () { h.copy(out.value); });
            root.appendChild(h.el('div', { class: 'form' }, [dir.wrap, inp.wrap]));
      root.appendChild(h.el('div', { class: 'results' }, [out, msg, h.el('div', { class: 'actions' }, [copy, play])]));
    }
  });

  tool({
    id: 'roman-numeral-converter', cat: 'text',
    name: 'Roman Numeral Converter',
    desc: 'Convert numbers to Roman numerals and Roman numerals back to numbers, from 1 to 3999, with the steps shown.',
    kw: ['roman numerals', 'roman numeral converter', 'number to roman', 'roman to number'],
    about: 'Type a number between 1 and 3999 to get its Roman numeral, or type a numeral such as MCMXCIV to get the number. Invalid numerals, for example IIII or VX, are rejected with a short explanation instead of a wrong answer.',
    howto: ['Choose number to Roman or Roman to number.', 'Enter the value.', 'Read the converted result.'],
    faq: [
      { q: 'Why is the limit 3999?', a: 'Standard Roman numerals have no symbol above M, so 3999 (MMMCMXCIX) is the largest value written without special bars.' },
      { q: 'Is lowercase accepted?', a: 'Yes. mcmxciv is read the same as MCMXCIV.' }
    ],
    fields: [
      { id: 'dir', type: 'select', label: 'Direction', value: 'enc', options: [['enc', 'Number to Roman'], ['dec', 'Roman to number']] },
      { id: 'val', type: 'text', label: 'Value', placeholder: 'e.g. 1994 or MCMXCIV' }
    ],
    sample: { val: '1994' },
    run: function (v) {
      var s = v.val.trim(); if (!s) return null;
      var T = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
      var enc = function (n) { var r = ''; T.forEach(function (p) { while (n >= p[0]) { r += p[1]; n -= p[0]; } }); return r; };
      if (v.dir === 'enc') {
        if (!/^\d+$/.test(s)) return { error: 'Enter a whole number from 1 to 3999.' };
        var n = parseInt(s, 10); if (n < 1 || n > 3999) return { error: 'The number must be between 1 and 3999.' };
        return { html: '<div class="big-out">' + enc(n) + '</div><p class="hint">' + n + ' in Roman numerals</p>' };
      }
      var u = s.toUpperCase(); if (!/^[MDCLXVI]+$/.test(u)) return { error: 'Roman numerals use only the letters M, D, C, L, X, V and I.' };
      var val = { M: 1000, D: 500, C: 100, L: 50, X: 10, V: 5, I: 1 }, total = 0;
      for (var i = 0; i < u.length; i++) { var a = val[u[i]], b = val[u[i + 1]] || 0; total += a < b ? -a : a; }
      if (total < 1 || enc(total) !== u) return { error: u + ' is not a valid Roman numeral.' + (total > 0 && total < 4000 ? ' Did you mean ' + enc(total) + '?' : '') };
      return { html: '<div class="big-out">' + total + '</div><p class="hint">' + u + ' as a number</p>' };
    }
  });

  tool({
    id: 'text-repeater', cat: 'text',
    name: 'Text Repeater',
    desc: 'Repeat a word, line or sentence any number of times with a separator of your choice. Good for testing and patterns.',
    kw: ['text repeater', 'repeat text', 'duplicate text', 'repeat string'],
    about: 'Repeat a piece of text up to a thousand times. Join the copies with a space, a new line, a comma or any custom separator, and optionally number each copy. Useful for generating test data, filling forms during development or making patterns.',
    howto: ['Enter the text to repeat.', 'Set the count and separator.', 'Copy the repeated text.'],
    faq: [
      { q: 'What is the maximum count?', a: 'You can repeat up to 1,000 times, which keeps the page responsive on phones.' },
      { q: 'Can I number each copy?', a: 'Yes. Turn on numbering and each copy gets a running number in front of it.' }
    ],
    fields: [
      { id: 'text', type: 'text', label: 'Text to repeat' },
      { id: 'n', type: 'number', label: 'Repeat count', value: 5, min: 1, max: 1000 },
      { id: 'sep', type: 'select', label: 'Separator', value: 'nl', options: [['nl', 'New line'], ['sp', 'Space'], ['co', 'Comma and space'], ['none', 'Nothing'], ['custom', 'Custom']] },
      { id: 'cs', type: 'text', label: 'Custom separator', show: function (v) { return v.sep === 'custom'; } },
      { id: 'num', type: 'checkbox', label: 'Number each copy' }
    ],
    sample: { text: 'Hello' },
    run: function (v) {
      if (!v.text) return null;
      var n = Math.min(1000, Math.max(1, Math.floor(v.n) || 1));
      var sep = { nl: '\n', sp: ' ', co: ', ', none: '', custom: v.cs || '' }[v.sep], a = [];
      for (var i = 1; i <= n; i++) a.push((v.num ? i + '. ' : '') + v.text);
      return a.join(sep);
    }
  });

  tool({
    id: 'add-line-numbers', cat: 'text',
    name: 'Add Line Numbers to Text',
    desc: 'Put a number at the start of every line of your text, with a custom start value, separator and optional zero padding.',
    kw: ['line numbers', 'number lines', 'add numbers to text', 'numbered list'],
    about: 'Number each line of a list, script or code snippet. Choose the first number, the characters placed after it, such as a dot or a bracket, and whether blank lines are numbered. Zero padding keeps the columns aligned for longer lists.',
    howto: ['Paste your lines.', 'Set the start number and separator.', 'Copy the numbered text.'],
    faq: [
      { q: 'Are empty lines numbered?', a: 'Only if you turn on that option. Otherwise they are kept as blank lines without a number.' },
      { q: 'Can I remove the numbers later?', a: 'Use the Find and Replace tool with the pattern ^\\d+[.)] and regular expressions on.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Your lines', rows: 7 },
      { id: 'start', type: 'number', label: 'Start at', value: 1, step: 1 },
      { id: 'sep', type: 'select', label: 'After the number', value: '. ', options: [['. ', 'Dot  1.'], [') ', 'Bracket  1)'], [': ', 'Colon  1:'], [' - ', 'Dash  1 -'], ['\t', 'Tab']] },
      { id: 'pad', type: 'checkbox', label: 'Pad with zeros (01, 02…)' },
      { id: 'blank', type: 'checkbox', label: 'Also number blank lines' }
    ],
    sample: { text: 'First item\nSecond item\n\nFourth item' },
    run: function (v) {
      if (!v.text) return null;
      var lines = v.text.split(/\r?\n/), s = isNaN(v.start) ? 1 : Math.floor(v.start), n = s, count = lines.filter(function (l) { return v.blank || l.trim(); }).length;
      var w = String(s + count - 1).length;
      return lines.map(function (l) { if (!v.blank && !l.trim()) return l; var x = String(n++); if (v.pad) x = x.padStart(w, '0'); return x + v.sep + l; }).join('\n');
    }
  });

  tool({
    id: 'random-list-picker', cat: 'text',
    name: 'Random List Shuffler and Picker',
    desc: 'Shuffle a list into random order or pick one or more random winners from it. Perfect for giveaways and team selection.',
    kw: ['list randomizer', 'shuffle list', 'random picker', 'pick a winner', 'giveaway picker'],
    about: 'Paste names or items, one per line, then shuffle the whole list or draw a set number of unique winners. The shuffle uses the Fisher-Yates method with your browser cryptographic random source, so every ordering is equally likely.',
    howto: ['Paste your list, one entry per line.', 'Choose shuffle or pick winners and the number.', 'Press the button again for a fresh draw.'],
    faq: [
      { q: 'Is the draw fair?', a: 'Yes. It uses crypto.getRandomValues with rejection sampling, which avoids the bias of simple random-number shortcuts.' },
      { q: 'Can the same name win twice?', a: 'No. Winners are drawn without replacement, so each entry appears at most once.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'List (one entry per line)', rows: 7 },
      { id: 'mode', type: 'select', label: 'Action', value: 'shuffle', options: [['shuffle', 'Shuffle all'], ['pick', 'Pick winners']] },
      { id: 'n', type: 'number', label: 'Number of winners', value: 1, min: 1, max: 1000, show: function (v) { return v.mode === 'pick'; } }
    ],
    button: 'Draw',
    sample: { text: 'Ali\nSara\nBilal\nAyesha\nHamza' },
    run: function (v) {
      var a = v.text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
      if (!a.length) return { error: 'Add at least one entry to the list.' };
      var rnd = function (max) { var lim = Math.floor(4294967296 / max) * max, x = new Uint32Array(1); do { crypto.getRandomValues(x); } while (x[0] >= lim); return x[0] % max; };
      for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
      if (v.mode === 'shuffle') return a.join('\n');
      var n = Math.max(1, Math.floor(v.n) || 1); if (n > a.length) return { error: 'You asked for ' + n + ' winners but the list only has ' + a.length + ' entries.' };
      return { parts: [{ note: 'Winners drawn: ' + n, kind: 'ok' }, { text: a.slice(0, n).join('\n') }] };
    }
  });

  tool({
    id: 'keyword-density-checker', cat: 'text',
    name: 'Keyword Density Checker',
    desc: 'Find the most repeated words and phrases in your article and see their density to avoid keyword stuffing.',
    kw: ['keyword density', 'word frequency', 'seo keyword checker', 'phrase frequency'],
    about: 'Paste an article to see which words and two or three word phrases appear most often and what share of the text each one takes. Common filler words can be ignored so that the list shows real topic terms. Use it to spot overused keywords before publishing.',
    howto: ['Paste your article.', 'Pick single words, two-word or three-word phrases.', 'Review the top results and their density.'],
    faq: [
      { q: 'What density is ideal?', a: 'There is no official number. Write for readers first. If one keyword takes more than about 3 percent of the text it often reads as stuffed.' },
      { q: 'Which words are ignored?', a: 'A list of common English words such as the, and, of and is. Turn the option off to count everything.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Your article', rows: 9 },
      { id: 'n', type: 'select', label: 'Look for', value: '1', options: [['1', 'Single words'], ['2', 'Two-word phrases'], ['3', 'Three-word phrases']] },
      { id: 'stop', type: 'checkbox', label: 'Ignore common words', value: true }
    ],
    sample: { text: 'Free online tools save time. Our free tools work in the browser, so your files stay private. Use free tools for images, PDF files and text.' },
    run: function (v, h) {
      var STOP = 'a an the and or but if of to in on at by for with as is are was were be been it its this that these those from so than then there their they we you your our i he she his her not no do does did can will just into about'.split(' ');
      var w = (v.text.toLowerCase().match(/[a-z\u00C0-\u024F0-9]+(?:'[a-z]+)?/g) || []);
      if (!w.length) return null;
      var n = +v.n, map = {}, total = 0;
      for (var i = 0; i + n <= w.length; i++) {
        var g = w.slice(i, i + n);
        if (v.stop && (n === 1 ? STOP.indexOf(g[0]) > -1 : (STOP.indexOf(g[0]) > -1 || STOP.indexOf(g[n - 1]) > -1))) continue;
        var k = g.join(' '); map[k] = (map[k] || 0) + 1; total++;
      }
      var rows = Object.keys(map).filter(function (k) { return n === 1 || map[k] > 1; }).sort(function (a, b) { return map[b] - map[a] || (a < b ? -1 : 1); }).slice(0, 25);
      if (!rows.length) return { note: 'No repeated phrases found. Try single words or a longer text.', kind: 'info' };
      return { parts: [{ stats: [['Total words', w.length], ['Unique terms', Object.keys(map).length]] }, { table: { head: ['Term', 'Count', 'Density'], rows: rows.map(function (k) { return [k, map[k], h.num(map[k] / w.length * 100, 2) + '%']; }) } }] };
    }
  });

  tool({
    id: 'email-and-url-extractor', cat: 'text',
    name: 'Email and URL Extractor',
    desc: 'Pull every email address, web link or phone number out of a block of text and get a clean, deduplicated list.',
    kw: ['extract emails', 'url extractor', 'email extractor', 'find links in text', 'extract phone numbers'],
    about: 'Paste any messy text, a web page source or an exported document and extract just the email addresses, links or phone numbers it contains. Duplicates are removed and the results are listed one per line, ready to copy into a spreadsheet.',
    howto: ['Paste your text.', 'Choose what to extract.', 'Copy the list from the result box.'],
    faq: [
      { q: 'Does it check that an email address really exists?', a: 'No. It only finds text shaped like an address. Nothing is sent over the internet.' },
      { q: 'How are phone numbers detected?', a: 'It looks for sequences of 7 to 15 digits that may include spaces, dashes, brackets and a leading plus sign.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Your text', rows: 8 },
      { id: 'what', type: 'select', label: 'Extract', value: 'email', options: [['email', 'Email addresses'], ['url', 'Web links'], ['phone', 'Phone numbers']] }
    ],
    sample: { text: 'Write to info@example.com or sales@example.org. Visit https://example.com/tools and www.example.net. Call +92 300 1234567.' },
    run: function (v) {
      if (!v.text) return null;
      var re = { email: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, url: /(?:https?:\/\/|www\.)[^\s<>"')]+[^\s<>"').,;:!?]/gi, phone: /\+?\d[\d\s().-]{5,}\d/g }[v.what];
      var m = (v.text.match(re) || []).map(function (x) { return x.trim(); });
      if (v.what === 'phone') m = m.filter(function (x) { var d = x.replace(/\D/g, '').length; return d >= 7 && d <= 15; });
      var seen = {}, u = m.filter(function (x) { var k = v.what === 'email' ? x.toLowerCase() : x; if (seen[k]) return false; seen[k] = 1; return true; });
      if (!u.length) return { note: 'Nothing found in this text.', kind: 'info' };
      return { parts: [{ stats: [['Found', m.length], ['Unique', u.length]] }, { text: u.join('\n') }] };
    }
  });

  tool({
    id: 'readability-score-checker', cat: 'text',
    name: 'Readability Score Checker',
    desc: 'Check how easy your English text is to read with Flesch reading ease, grade level and average sentence length.',
    kw: ['readability score', 'flesch reading ease', 'grade level', 'reading level checker'],
    about: 'Measure the reading difficulty of an English text using the Flesch Reading Ease score and the Flesch-Kincaid grade level. You also get average words per sentence and syllables per word, which show exactly where to simplify. Syllables are estimated by a rule-based counter, so scores are close but not exact.',
    howto: ['Paste at least a few sentences of English text.', 'Read the score and grade level.', 'Shorten long sentences and rewrite hard words, then check again.'],
    faq: [
      { q: 'What is a good Flesch score?', a: 'Scores of 60 to 70 are plain English that most adults follow easily. Above 80 is very easy and below 30 is very hard.' },
      { q: 'Does it work for Urdu?', a: 'No. The formulas are designed for English and the syllable rules do not apply to other languages.' }
    ],
    fields: [{ id: 'text', type: 'textarea', label: 'English text', rows: 9 }],
    sample: { text: 'Reading should be easy. Short sentences help. Long and complicated sentences with many multisyllabic words reduce comprehension considerably.' },
    run: function (v, h) {
      var words = v.text.match(/[A-Za-z']+/g) || [], sents = (v.text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).filter(function (s) { return /[A-Za-z]/.test(s); }).length;
      if (!words.length || !sents) return null;
      var syl = function (w) { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (w.length <= 3) return 1; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); var m = w.match(/[aeiouy]{1,2}/g); return Math.max(1, m ? m.length : 1); };
      var sy = words.reduce(function (a, w) { return a + syl(w); }, 0), wps = words.length / sents, spw = sy / words.length;
      var ease = 206.835 - 1.015 * wps - 84.6 * spw, grade = 0.39 * wps + 11.8 * spw - 15.59;
      var label = ease >= 90 ? 'Very easy' : ease >= 80 ? 'Easy' : ease >= 70 ? 'Fairly easy' : ease >= 60 ? 'Plain English' : ease >= 50 ? 'Fairly difficult' : ease >= 30 ? 'Difficult' : 'Very difficult';
      return { stats: [['Reading ease', h.num(ease, 1)], ['Level', label], ['Grade level', h.num(Math.max(0, grade), 1)], ['Words', words.length], ['Sentences', sents], ['Words per sentence', h.num(wps, 1)], ['Syllables per word', h.num(spw, 2)]] };
    }
  });

  tool({
    id: 'number-to-words-converter', cat: 'text',
    name: 'Number to Words Converter',
    desc: 'Write any number in words, such as 1250 as one thousand two hundred fifty, with Indian lakh and crore naming supported.',
    kw: ['number to words', 'amount in words', 'cheque amount in words', 'lakh crore words'],
    about: 'Convert a number into English words for cheques, invoices and forms. Choose the international system (thousand, million, billion) or the South Asian system (thousand, lakh, crore). Decimals are read digit by digit, and negative numbers are supported up to fifteen digits.',
    howto: ['Enter the number.', 'Choose international or lakh and crore naming.', 'Copy the words.'],
    faq: [
      { q: 'What is the largest number supported?', a: 'Whole parts up to 15 digits are converted exactly, which covers amounts into the hundreds of trillions.' },
      { q: 'How are decimals written?', a: 'Digits after the point are read one by one, so 12.05 becomes twelve point zero five.' }
    ],
    fields: [
      { id: 'num', type: 'text', label: 'Number', placeholder: 'e.g. 1250000.50' },
      { id: 'sys', type: 'select', label: 'Naming system', value: 'intl', options: [['intl', 'International (million, billion)'], ['indian', 'South Asian (lakh, crore)']] }
    ],
    sample: { num: '1250000' },
    run: function (v) {
      var s = v.num.replace(/[,\s]/g, ''); if (!s) return null;
      if (!/^-?\d+(\.\d+)?$/.test(s)) return { error: 'Enter a valid number, for example 1250 or -45.75.' };
      var neg = s[0] === '-'; if (neg) s = s.slice(1);
      var parts = s.split('.'), ip = parts[0].replace(/^0+(?=\d)/, '');
      if (ip.length > 15) return { error: 'This tool supports up to 15 digits before the decimal point.' };
      if (v.sys === 'indian' && ip.length > 12) return { error: 'South Asian naming is supported up to 12 digits. Use the international system for larger numbers.' };
      var O = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), T = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
      var below100 = function (n) { return n < 20 ? O[n] : T[Math.floor(n / 10)] + (n % 10 ? '-' + O[n % 10] : ''); };
      var below1000 = function (n) { var h = Math.floor(n / 100), r = n % 100; return (h ? O[h] + ' hundred' + (r ? ' ' : '') : '') + (r ? below100(r) : ''); };
      var n = parseInt(ip, 10), words;
      if (n === 0) words = 'zero';
      else {
        var out = [];
        if (v.sys === 'indian') {
          var cr = Math.floor(n / 1e7), lk = Math.floor(n / 1e5) % 100, th = Math.floor(n / 1e3) % 100, rest = n % 1000;
          if (cr >= 100) { out.push(below1000(Math.floor(cr / 100)) + ' arab'); cr = cr % 100; }
          if (cr) out.push(below100(cr) + ' crore');
          if (lk) out.push(below100(lk) + ' lakh'); if (th) out.push(below100(th) + ' thousand'); if (rest) out.push(below1000(rest));
        } else {
          var sc = ['', ' thousand', ' million', ' billion', ' trillion'], i = 0, x = n;
          while (x > 0) { var c = x % 1000; if (c) out.unshift(below1000(c) + sc[i]); x = Math.floor(x / 1000); i++; }
        }
        words = out.join(' ');
      }
      if (parts[1]) words += ' point ' + parts[1].split('').map(function (d) { return O[+d]; }).join(' ');
      return (neg && /[1-9]/.test(s) ? 'minus ' : '') + words;
    }
  });

  tool({
    id: 'fancy-text-generator', cat: 'text',
    name: 'Fancy Text Generator',
    desc: 'Turn plain text into bold, italic, script, gothic, bubble and other Unicode styles you can paste into bios and posts.',
    kw: ['fancy text', 'cool fonts', 'instagram fonts', 'unicode text generator', 'stylish text'],
    about: 'Type a name or caption and see it rendered in many Unicode styles at once, such as bold, italic, script, double-struck, monospace and circled letters. Copy the style you like and paste it into a profile, bio or message. These are special characters, not real fonts, so they work anywhere Unicode text is accepted.',
    howto: ['Type your text.', 'Scroll through the styled versions.', 'Press Copy next to the style you want.'],
    faq: [
      { q: 'Why do some styles show boxes on some devices?', a: 'Older phones may lack glyphs for rarer Unicode blocks. Bold, italic and monospace are the most widely supported.' },
      { q: 'Do these work for Urdu or numbers?', a: 'Only English letters and digits are restyled. Other characters are left as they are.' }
    ],
    init: function (root, h) {
      var up = 65, lo = 97, dg = 48;
      function mk(name, U, L, D) { return { name: name, U: U, L: L, D: D }; }
      var S = [
        mk('Bold', 0x1D400, 0x1D41A, 0x1D7CE), mk('Italic', 0x1D434, 0x1D44E, null), mk('Bold italic', 0x1D468, 0x1D482, null),
        mk('Script', 0x1D49C, 0x1D4B6, null), mk('Bold script', 0x1D4D0, 0x1D4EA, null), mk('Gothic', 0x1D504, 0x1D51E, null),
        mk('Double-struck', 0x1D538, 0x1D552, 0x1D7D8), mk('Sans bold', 0x1D5D4, 0x1D5EE, 0x1D7EC), mk('Monospace', 0x1D670, 0x1D68A, 0x1D7F6),
        mk('Circled', 0x24B6, 0x24D0, null), mk('Squared', 0x1F130, null, null)
      ];
      var holes = { 0x1D455: 0x210E, 0x1D49D: 0x212C, 0x1D4A0: 0x2130, 0x1D4A1: 0x2131, 0x1D4A3: 0x210B, 0x1D4A4: 0x2110, 0x1D4A7: 0x2112, 0x1D4A8: 0x2133, 0x1D4AD: 0x211B, 0x1D4BA: 0x212F, 0x1D4BC: 0x210A, 0x1D4C4: 0x2134, 0x1D506: 0x212D, 0x1D50B: 0x210C, 0x1D50C: 0x2111, 0x1D515: 0x211C, 0x1D51D: 0x2128, 0x1D53A: 0x2102, 0x1D53F: 0x210D, 0x1D545: 0x2115, 0x1D547: 0x2119, 0x1D548: 0x211A, 0x1D549: 0x211D, 0x1D551: 0x2124 };
      function conv(st, t) {
        return Array.from(t).map(function (c) {
          var k = c.charCodeAt(0), cp;
          if (k >= 65 && k <= 90 && st.U) cp = st.U + k - up; else if (k >= 97 && k <= 122 && (st.L || st.name === 'Squared')) cp = st.name === 'Squared' ? st.U + k - lo : st.L + k - lo;
          else if (k >= 48 && k <= 57 && st.D) cp = st.D + k - dg; else if (k >= 48 && k <= 57 && st.name === 'Circled') cp = k === 48 ? 0x24EA : 0x2460 + k - 49; else return c;
          if (holes[cp]) cp = holes[cp]; return String.fromCodePoint(cp);
        }).join('');
      }
      var inp = h.field({ id: 'text', type: 'text', label: 'Your text', value: 'Quickbench' }, function () { render(); });
      var list = h.el('div', { class: 'fancy-list' });
      function render() {
        list.innerHTML = ''; var t = inp.get() || 'Your text';
        S.concat([{ name: 'Upside-down', fn: 1 }, { name: 'Strikethrough', st: 1 }, { name: 'Underlined', ul: 1 }]).forEach(function (st) {
          var r;
          if (st.fn) { var m = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', '.': '˙', ',': "'", '?': '¿', '!': '¡' }; r = Array.from(t.toLowerCase()).reverse().map(function (c) { return m[c] || c; }).join(''); }
          else if (st.st) r = Array.from(t).map(function (c) { return c + '\u0336'; }).join(''); else if (st.ul) r = Array.from(t).map(function (c) { return c + '\u0332'; }).join(''); else r = conv(st, t);
          var b = h.el('button', { type: 'button', class: 'btn sm' }, 'Copy'); b.addEventListener('click', function () { h.copy(r); });
          list.appendChild(h.el('div', { class: 'frow fancy-row' }, [h.el('div', { class: 'fmeta' }, [h.el('div', { class: 'fsize' }, st.name), h.el('div', { class: 'fname fancy-out' }, r)]), h.el('div', { class: 'fbtns' }, [b])]));
        });
      }
      render();
      root.appendChild(h.el('div', { class: 'form' }, [inp.wrap])); root.appendChild(h.el('div', { class: 'results files' }, [list]));
    }
  });

  tool({
    id: 'palindrome-checker', cat: 'text',
    name: 'Palindrome Checker',
    desc: 'Check whether a word, phrase or number reads the same forwards and backwards, ignoring spaces, case and punctuation.',
    kw: ['palindrome checker', 'is palindrome', 'palindrome words', 'palindrome number'],
    about: 'Type a word, sentence or number and find out whether it is a palindrome. Spaces, punctuation and capital letters are ignored by default, so A man, a plan, a canal: Panama counts. Switch the options off for a strict character-by-character check.',
    howto: ['Type or paste your text.', 'Adjust the ignore options if needed.', 'Read the yes or no result and the cleaned text it compared.'],
    faq: [
      { q: 'Are numbers allowed?', a: 'Yes. 12321 is a palindrome and so is a phrase that contains digits.' },
      { q: 'What does strict mode do?', a: 'It compares every character exactly, including spaces and capital letters, so Madam fails but madam passes.' }
    ],
    fields: [
      { id: 'text', type: 'text', label: 'Word, phrase or number' },
      { id: 'loose', type: 'checkbox', label: 'Ignore spaces, punctuation and case', value: true }
    ],
    sample: { text: 'A man, a plan, a canal: Panama' },
    run: function (v) {
      if (!v.text) return null;
      var c = v.loose ? v.text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\u0600-\u06FF]/g, '') : v.text;
      if (!c) return { note: 'Nothing left to compare after ignoring spaces and punctuation.', kind: 'info' };
      var arr = Array.from(c), ok = arr.join('') === arr.slice().reverse().join('');
      return { parts: [{ note: ok ? 'Yes, this is a palindrome.' : 'No, this is not a palindrome.', kind: ok ? 'ok' : 'err' }, { text: 'Compared: ' + c + '\nReversed: ' + arr.reverse().join('') }] };
    }
  });

  tool({
    id: 'clean-pasted-text', cat: 'text',
    name: 'Clean Pasted Text',
    desc: 'Strip smart quotes, odd dashes, invisible characters and formatting leftovers from text copied out of Word, PDFs or the web.',
    kw: ['clean text', 'remove formatting', 'smart quotes remover', 'plain text converter', 'remove invisible characters'],
    about: 'Copied text often carries curly quotes, long dashes, non-breaking spaces and invisible zero-width characters that break code, spreadsheets and forms. This tool swaps them for plain equivalents and reports how many of each it fixed. Your own words are never changed.',
    howto: ['Paste the text copied from Word, a PDF or a web page.', 'Choose what to clean.', 'Copy the plain text.'],
    faq: [
      { q: 'What are zero-width characters?', a: 'Invisible characters used for spacing or direction control. They are common in copied web text and can break search, URLs and code.' },
      { q: 'Will emoji or Urdu text be removed?', a: 'No. Only the listed typographic characters are replaced; everything else is untouched. The zero-width joiner is kept inside emoji.' }
    ],
    fields: [
      { id: 'text', type: 'textarea', label: 'Pasted text', rows: 8 },
      { id: 'q', type: 'checkbox', label: 'Straighten curly quotes', value: true },
      { id: 'd', type: 'checkbox', label: 'Replace long dashes and ellipsis', value: true },
      { id: 'sp', type: 'checkbox', label: 'Replace non-breaking spaces', value: true },
      { id: 'zw', type: 'checkbox', label: 'Remove zero-width characters', value: true }
    ],
    sample: { text: '\u201CSmart quotes\u201D \u2013 and an ellipsis\u2026 it\u2019s here.' },
    run: function (v) {
      if (!v.text) return null; var t = v.text, n = 0;
      var rep = function (re, to) { t = t.replace(re, function () { n++; return to; }); };
      if (v.q) { rep(/[\u2018\u2019\u201A\u2032]/g, "'"); rep(/[\u201C\u201D\u201E\u2033]/g, '"'); }
      if (v.d) { rep(/[\u2013\u2014\u2212]/g, '-'); rep(/\u2026/g, '...'); }
      if (v.sp) rep(/[\u00A0\u2007\u202F\u2009\u200A]/g, ' ');
      if (v.zw) rep(/[\u200B\u200C\uFEFF\u2060\u00AD]/g, '');
      return { parts: [{ stats: [['Characters fixed', n]] }, { text: t }] };
    }
  });
})();
