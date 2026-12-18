/* Audio and media tools. Everything uses the browser's own codecs, so supported formats depend on the device. */
(function () {
  'use strict';
  var tool = window.ToolHub.tool;

  function wavBlob(buf) {
    var ch = buf.numberOfChannels, sr = buf.sampleRate, n = buf.length, bytes = n * ch * 2, ab = new ArrayBuffer(44 + bytes), v = new DataView(ab);
    var w = function (o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true); v.setUint32(24, sr, true); v.setUint32(28, sr * ch * 2, true); v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, bytes, true);
    var data = [], c, i, o = 44; for (c = 0; c < ch; c++) data.push(buf.getChannelData(c));
    for (i = 0; i < n; i++) for (c = 0; c < ch; c++) { var s = Math.max(-1, Math.min(1, data[c][i])); v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7FFF, true); o += 2; }
    return new Blob([ab], { type: 'audio/wav' });
  }
  function decode(file) {
    var AC = window.AudioContext || window.webkitAudioContext;
    return file.arrayBuffer().then(function (ab) {
      var ctx = new AC();
      return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, function () { rej(new Error('This browser cannot read the audio in this file. Try an MP3, WAV, M4A or OGG file, or a different browser.')); }); }).then(function (b) { try { ctx.close(); } catch (e) { /* ignore */ } return b; });
    });
  }
  function sliceBuf(buf, a, b, fade) {
    var AC = window.AudioContext || window.webkitAudioContext, c = new AC(), sr = buf.sampleRate, s = Math.floor(a * sr), e = Math.min(buf.length, Math.floor(b * sr)), out = c.createBuffer(buf.numberOfChannels, e - s, sr), f = Math.min(Math.floor(fade * sr), Math.floor((e - s) / 2));
    for (var ch = 0; ch < buf.numberOfChannels; ch++) { var src = buf.getChannelData(ch), dst = out.getChannelData(ch); for (var i = 0; i < e - s; i++) { var g = 1; if (f) { if (i < f) g = i / f; else if (i > e - s - f) g = (e - s - i) / f; } dst[i] = src[s + i] * g; } }
    try { c.close(); } catch (er) { /* ignore */ }
    return out;
  }
  var AUDIO_FILES = { accept: 'audio/*,video/*,.mp3,.wav,.m4a,.ogg,.aac,.flac,.mp4,.webm', multiple: false, maxMB: 200, label: 'Choose an audio file' };

  tool({
    id: 'audio-trimmer', cat: 'media', featured: true,
    name: 'Audio Trimmer and Cutter',
    desc: 'Cut a section out of an audio file by start and end time, add fade in and out and save it as a WAV. Nothing is uploaded.',
    kw: ['audio trimmer', 'audio cutter', 'cut mp3', 'trim audio online', 'ringtone maker'],
    about: 'Keep only the part of a recording you need. Enter a start and end time in seconds, optionally add a short fade at both ends so the cut sounds smooth, and download the result as an uncompressed WAV file. It is useful for ringtones, voice notes and clips. The file is decoded by your browser, so it must be a format your device can play.',
    howto: ['Choose your audio file.', 'Enter the start and end time in seconds.', 'Press Process and download the trimmed WAV.'],
    faq: [
      { q: 'Why is the output a WAV and not an MP3?', a: 'Browsers cannot encode MP3 without extra software. WAV is lossless and plays everywhere, but the file is larger than an MP3.' },
      { q: 'Is there a size limit?', a: 'Files up to 200 MB are accepted, but long recordings are decoded fully in memory, so very long files may be slow on a phone.' }
    ],
    files: AUDIO_FILES, button: 'Trim audio',
    fields: [{ id: 'start', type: 'number', label: 'Start (seconds)', value: 0, min: 0, step: 0.1 }, { id: 'end', type: 'number', label: 'End (seconds, 0 = to the end)', value: 0, min: 0, step: 0.1 }, { id: 'fade', type: 'number', label: 'Fade in/out (seconds)', value: 0.2, min: 0, max: 5, step: 0.1 }],
    process: function (file, o, h, ctx) {
      ctx.status('Reading audio…');
      return decode(file).then(function (buf) {
        var s = isNaN(o.start) ? 0 : Math.max(0, o.start), e = !o.end || isNaN(o.end) ? buf.duration : Math.min(buf.duration, o.end);
        if (s >= buf.duration) throw new Error('The start time is after the end of the audio (' + buf.duration.toFixed(1) + ' s).');
        if (e <= s) throw new Error('The end time must be later than the start time.');
        var out = sliceBuf(buf, s, e, isNaN(o.fade) ? 0 : o.fade);
        return { blob: wavBlob(out), name: h.baseName(file.name) + '-trimmed.wav', info: (e - s).toFixed(1) + ' s kept of ' + buf.duration.toFixed(1) + ' s' };
      });
    }
  });

  tool({
    id: 'audio-to-wav-converter', cat: 'media',
    name: 'Audio to WAV Converter',
    desc: 'Convert MP3, M4A, OGG, AAC or the sound track of a video to a standard WAV file, with an optional mono or 16 kHz option.',
    kw: ['mp3 to wav', 'audio converter', 'm4a to wav', 'convert audio to wav', 'ogg to wav'],
    about: 'Turn almost any audio file your device can play into a standard 16-bit WAV. You can downmix to mono and lower the sample rate to 16 kHz or 22 kHz, which makes smaller files suited to speech tools and some editing apps. Conversion happens on your device and the original file is not changed.',
    howto: ['Choose the audio file.', 'Pick mono and sample rate if you want a smaller file.', 'Download the WAV.'],
    faq: [
      { q: 'Can it convert to MP3?', a: 'No. Encoding MP3 needs a codec that browsers do not include. This tool creates WAV, which almost every audio program accepts.' },
      { q: 'Which formats can it read?', a: 'Whatever your browser can play. MP3, WAV, OGG and M4A or AAC work on most phones and computers. FLAC and Opus depend on the browser.' }
    ],
    files: AUDIO_FILES, button: 'Convert to WAV',
    fields: [{ id: 'rate', type: 'select', label: 'Sample rate', value: '0', options: [['0', 'Keep original'], ['44100', '44.1 kHz'], ['22050', '22.05 kHz'], ['16000', '16 kHz (speech)']] }, { id: 'mono', type: 'checkbox', label: 'Convert to mono' }],
    process: function (file, o, h, ctx) {
      ctx.status('Converting…');
      return decode(file).then(function (buf) {
        var sr = +o.rate || buf.sampleRate, ch = o.mono ? 1 : buf.numberOfChannels;
        if (sr === buf.sampleRate && ch === buf.numberOfChannels) return buf;
        var oc = new OfflineAudioContext(ch, Math.max(1, Math.ceil(buf.duration * sr)), sr), src = oc.createBufferSource(); src.buffer = buf; src.connect(oc.destination); src.start(); return oc.startRendering();
      }).then(function (out) { var b = wavBlob(out); return { blob: b, name: h.baseName(file.name) + '.wav', info: out.numberOfChannels + ' ch, ' + out.sampleRate + ' Hz, ' + h.bytes(b.size) }; });
    }
  });

  tool({
    id: 'video-to-audio-extractor', cat: 'media',
    name: 'Video to Audio Extractor',
    desc: 'Pull the sound out of a video file and save it as a WAV. Works on MP4 and WebM files that your browser can play.',
    kw: ['video to audio', 'extract audio from video', 'mp4 to wav', 'video to mp3', 'get sound from video'],
    about: 'Extract the audio track from a video, for example to save a lecture, song or voice message. The browser reads the sound from the file and writes it as a WAV. Long videos produce large WAV files, so for videos over about 30 minutes use a computer rather than a phone.',
    howto: ['Choose the video file.', 'Press Extract audio.', 'Download the WAV file.'],
    faq: [
      { q: 'Why does my video fail to open?', a: 'Your browser can only read formats it can play. MP4 with AAC audio and WebM usually work. Rare containers such as MKV or AVI may not.' },
      { q: 'Does this lower the quality?', a: 'The audio is decoded and saved without further compression, so there is no extra loss, but the original was already compressed inside the video.' }
    ],
    files: { accept: 'video/*,audio/*,.mp4,.webm,.mov,.m4v', multiple: false, maxMB: 500, label: 'Choose a video file' }, button: 'Extract audio',
    process: function (file, o, h, ctx) {
      ctx.status('Reading the sound track…');
      return decode(file).then(function (buf) { var b = wavBlob(buf); return { blob: b, name: h.baseName(file.name) + '.wav', info: buf.duration.toFixed(1) + ' s, ' + h.bytes(b.size) }; });
    }
  });

  tool({
    id: 'audio-speed-changer', cat: 'media',
    name: 'Audio Speed Changer',
    desc: 'Speed up or slow down an audio file from 0.5x to 3x and save the result as a WAV. Note that pitch changes with the speed.',
    kw: ['change audio speed', 'speed up audio', 'slow down audio', 'audio speed changer'],
    about: 'Make a recording faster for quick listening or slower for transcribing. The audio is resampled, so a faster speed also raises the pitch and a slower speed lowers it, like a tape played at a different speed. The tool does not preserve pitch.',
    howto: ['Choose the audio file.', 'Set the speed, for example 1.5 for one and a half times faster.', 'Download the new WAV.'],
    faq: [
      { q: 'Can the pitch stay the same?', a: 'Not with this tool. Pitch-preserving speed change needs time-stretching, which browsers do not offer for files. Use the speed control of a media player if you need that.' },
      { q: 'What speeds are allowed?', a: 'From 0.5 times to 3 times the original speed.' }
    ],
    files: AUDIO_FILES, button: 'Change speed',
    fields: [{ id: 'speed', type: 'number', label: 'Speed (1 = normal)', value: 1.5, min: 0.5, max: 3, step: 0.05 }],
    process: function (file, o, h, ctx) {
      var sp = o.speed; if (isNaN(sp) || sp < 0.5 || sp > 3) throw new Error('Speed must be between 0.5 and 3.');
      ctx.status('Processing…');
      return decode(file).then(function (buf) {
        var oc = new OfflineAudioContext(buf.numberOfChannels, Math.max(1, Math.ceil(buf.length / sp)), buf.sampleRate), src = oc.createBufferSource(); src.buffer = buf; src.playbackRate.value = sp; src.connect(oc.destination); src.start(); return oc.startRendering();
      }).then(function (out) { return { blob: wavBlob(out), name: h.baseName(file.name) + '-' + sp + 'x.wav', info: out.duration.toFixed(1) + ' s at ' + sp + 'x' }; });
    }
  });

  tool({
    id: 'voice-recorder', cat: 'media', featured: true,
    name: 'Online Voice Recorder',
    desc: 'Record your voice with the microphone, play it back and download the audio. No sign-up and the recording stays on your device.',
    kw: ['voice recorder', 'online voice recorder', 'record audio', 'microphone test', 'audio recorder'],
    about: 'Record audio straight from your microphone in the browser. Press record, pause if needed, then stop to play the recording back and download it. The file format is whatever your browser records, usually WebM or MP4 audio. The recording is created in memory on your device and is never uploaded.',
    howto: ['Press Record and allow microphone access.', 'Press Stop when you are finished and listen to the playback.', 'Press Download to save the file.'],
    faq: [
      { q: 'The browser says the microphone is blocked. What now?', a: 'Tap the lock icon in the address bar, allow Microphone for this site and reload the page.' },
      { q: 'Which format is the download?', a: 'The browser decides. Chrome and Firefox produce WebM or OGG, Safari produces MP4 audio. All play on modern phones and computers.' }
    ],
    init: function (root, h) {
      var rec = null, chunks = [], stream = null, t0 = 0, acc = 0, tm = null, url = null, mime = '';
      var time = h.el('div', { class: 'big-out', id: 'vr-time' }, '00:00'), state = h.el('div', { class: 'hint', id: 'vr-state' }, 'Ready'), audio = h.el('audio', { controls: true, id: 'vr-audio' }), msg = h.el('div', { class: 'msg err', role: 'alert' }); msg.hidden = true; audio.hidden = true;
      var rb = h.btn('Record', start, 'primary'), pb = h.btn('Pause', pause, 'ghost'), sb = h.btn('Stop', stop, 'ghost'), db = h.btn('Download', function () { if (url) { var ext = /mp4/.test(mime) ? 'm4a' : /ogg/.test(mime) ? 'ogg' : 'webm'; var a = h.el('a', { href: url, download: 'recording.' + ext }); document.body.appendChild(a); a.click(); a.remove(); } }, 'ghost');
      pb.disabled = sb.disabled = db.disabled = true;
      function fmt(ms) { var s = Math.floor(ms / 1000); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); } function pad(n) { return String(n).padStart(2, '0'); }
      function tick() { time.textContent = fmt(acc + (Date.now() - t0)); }
      function start() {
        msg.hidden = true;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { msg.hidden = false; msg.textContent = 'This browser cannot record audio. Try the latest Chrome, Firefox or Safari.'; return; }
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
          stream = s; chunks = []; if (url) { URL.revokeObjectURL(url); url = null; } audio.hidden = true;
          rec = new MediaRecorder(s); mime = rec.mimeType || '';
          rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
          rec.onstop = function () { stream.getTracks().forEach(function (t) { t.stop(); }); var b = new Blob(chunks, { type: mime || 'audio/webm' }); url = URL.createObjectURL(b); audio.src = url; audio.hidden = false; db.disabled = false; };
          rec.start(); acc = 0; t0 = Date.now(); tm = setInterval(tick, 250); rb.disabled = true; pb.disabled = sb.disabled = false; db.disabled = true; state.textContent = 'Recording…';
        }).catch(function (e) { msg.hidden = false; msg.textContent = e && e.name === 'NotAllowedError' ? 'Microphone access was blocked. Allow it in the address bar and try again.' : e && e.name === 'NotFoundError' ? 'No microphone was found on this device.' : 'Could not start the microphone: ' + (e && e.message || e); });
      }
      function pause() { if (!rec) return; if (rec.state === 'recording') { rec.pause(); acc += Date.now() - t0; clearInterval(tm); pb.textContent = 'Resume'; state.textContent = 'Paused'; } else if (rec.state === 'paused') { rec.resume(); t0 = Date.now(); tm = setInterval(tick, 250); pb.textContent = 'Pause'; state.textContent = 'Recording…'; } }
      function stop() { if (!rec || rec.state === 'inactive') return; if (rec.state === 'recording') acc += Date.now() - t0; clearInterval(tm); time.textContent = fmt(acc); rec.stop(); rb.disabled = false; pb.disabled = sb.disabled = true; pb.textContent = 'Pause'; state.textContent = 'Done. Listen below or download.'; }
      root.appendChild(h.el('div', { class: 'results' }, time, state, msg, h.el('div', { class: 'actions' }, rb, pb, sb, db), audio));
    }
  });

  tool({
    id: 'screen-recorder', cat: 'media',
    name: 'Online Screen Recorder',
    desc: 'Record your computer screen, a window or a browser tab, with optional microphone sound, and save it as a video. No watermark.',
    kw: ['screen recorder', 'record screen online', 'screen capture video', 'free screen recorder no watermark'],
    about: 'Capture your screen straight from the browser with no installation, no time limit and no watermark. Choose a whole screen, a window or a tab, add your microphone if you want to narrate, and download the video when you stop. This works in desktop browsers. Phone browsers, including Chrome on Android, do not allow web pages to record the screen.',
    howto: ['Choose whether to include your microphone.', 'Press Start and pick what to share.', 'Press Stop and download the video.'],
    faq: [
      { q: 'Why does it not work on my phone?', a: 'Mobile browsers do not support screen capture for websites. Use the screen recorder built into Android or iOS, or open this page on a computer.' },
      { q: 'Can it record sound from the computer?', a: 'Tab audio can be shared in Chrome and Edge when you tick the share audio box in the picker. System sound for whole screens depends on your operating system.' }
    ],
    init: function (root, h) {
      var mic = h.field({ id: 'mic', type: 'checkbox', label: 'Include microphone' }), rec = null, chunks = [], streams = [], url = null, mime = '';
      var msg = h.el('div', { class: 'msg err', role: 'alert' }); msg.hidden = true; var info = h.el('div', { class: 'msg info' }, 'Screen recording works in desktop browsers (Chrome, Edge, Firefox). Phone browsers do not support it.');
      var video = h.el('video', { controls: true, id: 'sr-video', playsinline: true, style: { maxWidth: '100%', borderRadius: '10px' } }); video.hidden = true; var state = h.el('div', { class: 'hint', id: 'sr-state' }, 'Ready');
      var sb = h.btn('Start recording', start, 'primary'), xb = h.btn('Stop', stop, 'ghost'), db = h.btn('Download', function () { if (url) { var a = h.el('a', { href: url, download: 'screen-recording.' + (/mp4/.test(mime) ? 'mp4' : 'webm') }); document.body.appendChild(a); a.click(); a.remove(); } }, 'ghost'); xb.disabled = db.disabled = true;
      function fail(t) { msg.hidden = false; msg.textContent = t; }
      function start() {
        msg.hidden = true;
        if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia || !window.MediaRecorder) { fail('This browser cannot record the screen. Use Chrome, Edge or Firefox on a computer.'); return; }
        navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }).then(function (scr) {
          streams = [scr]; var tracks = scr.getTracks();
          return (mic.get() ? navigator.mediaDevices.getUserMedia({ audio: true }).then(function (m) { streams.push(m); return m.getAudioTracks(); }, function () { fail('Microphone was blocked, recording the screen without it.'); return []; }) : Promise.resolve([])).then(function (mt) {
            var all = new MediaStream(tracks.filter(function (t) { return t.kind === 'video'; }).concat(tracks.filter(function (t) { return t.kind === 'audio'; }), mt));
            chunks = []; if (url) { URL.revokeObjectURL(url); url = null; } video.hidden = true; rec = new MediaRecorder(all); mime = rec.mimeType || 'video/webm';
            rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
            rec.onstop = function () { streams.forEach(function (s) { s.getTracks().forEach(function (t) { t.stop(); }); }); url = URL.createObjectURL(new Blob(chunks, { type: mime })); video.src = url; video.hidden = false; db.disabled = false; sb.disabled = false; xb.disabled = true; state.textContent = 'Done. Preview below or download.'; };
            scr.getVideoTracks()[0].addEventListener('ended', function () { if (rec && rec.state !== 'inactive') stop(); });
            rec.start(1000); sb.disabled = true; xb.disabled = false; db.disabled = true; state.textContent = 'Recording…';
          });
        }).catch(function (e) { fail(e && e.name === 'NotAllowedError' ? 'Screen sharing was cancelled or blocked.' : 'Could not start recording: ' + (e && e.message || e)); });
      }
      function stop() { if (rec && rec.state !== 'inactive') rec.stop(); }
      root.appendChild(h.el('div', { class: 'form' }, mic.wrap)); root.appendChild(h.el('div', { class: 'results' }, info, msg, state, h.el('div', { class: 'actions' }, sb, xb, db), video));
    }
  });

  tool({
    id: 'text-to-speech', cat: 'media',
    name: 'Text to Speech Reader',
    desc: 'Have your device read text aloud with a voice, speed and pitch you choose. Uses the voices already installed on your device.',
    kw: ['text to speech', 'read aloud', 'tts online', 'urdu text to speech', 'speak text'],
    about: 'Paste text and listen to it spoken by one of the voices installed on your phone or computer. Change the speed and pitch, and pause or stop at any time. The available voices and languages depend on your device, and some Android and Windows setups include Urdu and Hindi voices. The audio cannot be saved as a file by this tool.',
    howto: ['Paste your text.', 'Choose a voice, speed and pitch.', 'Press Speak. Use Pause or Stop as needed.'],
    faq: [
      { q: 'Why can I not find an Urdu voice?', a: 'Voices come from your device. Install an Urdu voice in the Android text-to-speech settings or in Windows language settings, then reload the page.' },
      { q: 'Can I download the audio?', a: 'No. Browsers play speech but do not give pages the audio data, so the voice cannot be saved from here.' }
    ],
    init: function (root, h) {
      var synth = window.speechSynthesis, text = h.field({ id: 'text', type: 'textarea', label: 'Text to read', rows: 7 }), voiceSel = h.field({ id: 'voice', type: 'select', label: 'Voice', value: '', options: [['', 'Default voice']] }), rate = h.field({ id: 'rate', type: 'range', label: 'Speed', min: 0.5, max: 2, step: 0.1, value: 1 }), pitch = h.field({ id: 'pitch', type: 'range', label: 'Pitch', min: 0.5, max: 2, step: 0.1, value: 1 });
      var msg = h.el('div', { class: 'msg err', role: 'alert' }); msg.hidden = true; var voices = [];
      if (!synth) { msg.hidden = false; msg.textContent = 'This browser does not support speech. Try Chrome, Edge or Safari.'; }
      function load() { if (!synth) return; voices = synth.getVoices(); var sel = voiceSel.input; var cur = sel.value; h.clear(sel); sel.appendChild(h.el('option', { value: '', text: 'Default voice' })); voices.forEach(function (v, i) { sel.appendChild(h.el('option', { value: String(i), text: v.name + ' (' + v.lang + ')' })); }); sel.value = cur; }
      if (synth) { load(); synth.onvoiceschanged = load; }
      var sp = h.btn('Speak', function () { msg.hidden = true; var t = text.get().trim(); if (!synth) return; if (!t) { msg.hidden = false; msg.textContent = 'Type or paste some text first.'; return; } synth.cancel(); var u = new SpeechSynthesisUtterance(t); var vi = voiceSel.get(); if (vi !== '' && voices[+vi]) { u.voice = voices[+vi]; u.lang = voices[+vi].lang; } u.rate = +rate.get(); u.pitch = +pitch.get(); u.onerror = function (e) { if (e.error !== 'canceled' && e.error !== 'interrupted') { msg.hidden = false; msg.textContent = 'Speech failed: ' + e.error; } }; synth.speak(u); }, 'primary');
      var ps = h.btn('Pause / resume', function () { if (!synth) return; if (synth.paused) synth.resume(); else synth.pause(); }, 'ghost'), st = h.btn('Stop', function () { if (synth) synth.cancel(); }, 'ghost');
      root.appendChild(h.el('div', { class: 'form' }, text.wrap, voiceSel.wrap, rate.wrap, pitch.wrap)); root.appendChild(h.el('div', { class: 'results' }, msg, h.el('div', { class: 'actions' }, sp, ps, st)));
    }
  });

  tool({
    id: 'speech-to-text', cat: 'media',
    name: 'Speech to Text Dictation',
    desc: 'Dictate with your microphone and see the words appear as text in English, Urdu, Hindi, Arabic and many other languages.',
    kw: ['speech to text', 'voice typing', 'dictation online', 'urdu voice typing', 'voice to text'],
    about: 'Speak and watch your words turn into text that you can copy or download. Pick the language before you start, including Urdu (Pakistan). Recognition is done by the speech service built into your browser, which in Chrome and Edge sends audio to the browser vendor for processing, so an internet connection is required and the audio is not handled by this site.',
    howto: ['Choose your language.', 'Press Start and allow the microphone.', 'Speak, then press Stop and copy the text.'],
    faq: [
      { q: 'Is my voice uploaded to this website?', a: 'No. This site never receives it. Chrome and Edge, however, send audio to their own speech service, so avoid dictating private information.' },
      { q: 'Why does it not work in my browser?', a: 'Speech recognition is available in Chrome, Edge and Safari. Firefox does not support it yet.' }
    ],
    init: function (root, h) {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition, lang = h.field({ id: 'lang', type: 'select', label: 'Language', value: 'en-US', options: [['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['ur-PK', 'Urdu (Pakistan)'], ['hi-IN', 'Hindi'], ['ar-SA', 'Arabic'], ['pa-IN', 'Punjabi'], ['es-ES', 'Spanish'], ['fr-FR', 'French'], ['de-DE', 'German'], ['tr-TR', 'Turkish']] });
      var out = h.el('textarea', { id: 'stt-out', class: 'out-text', rows: 9, 'aria-label': 'Transcribed text', placeholder: 'Your words will appear here…' }), msg = h.el('div', { class: 'msg err', role: 'alert' }), state = h.el('div', { class: 'hint', id: 'stt-state' }, 'Ready'); msg.hidden = true;
      var r = null, on = false, finalText = '';
      if (!SR) { msg.hidden = false; msg.textContent = 'This browser does not support speech recognition. Use Chrome, Edge or Safari.'; }
      var go = h.btn('Start', function () {
        if (!SR) return; if (on) { on = false; r.stop(); return; } msg.hidden = true; finalText = out.value ? out.value.replace(/\s*$/, ' ') : '';
        r = new SR(); r.lang = lang.get(); r.continuous = true; r.interimResults = true;
        r.onresult = function (e) { var interim = ''; for (var i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' '; else interim += e.results[i][0].transcript; } out.value = finalText + interim; };
        r.onerror = function (e) { on = false; go.textContent = 'Start'; state.textContent = 'Stopped'; msg.hidden = false; msg.textContent = e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone access was blocked. Allow it and try again.' : e.error === 'no-speech' ? 'No speech was heard. Try again closer to the microphone.' : e.error === 'network' ? 'Speech recognition needs an internet connection.' : e.error === 'language-not-supported' ? 'This language is not supported by your browser.' : 'Recognition error: ' + e.error; };
        r.onend = function () { if (on) { try { r.start(); } catch (x) { on = false; } } if (!on) { go.textContent = 'Start'; state.textContent = 'Stopped'; out.value = finalText || out.value; } };
        try { r.start(); on = true; go.textContent = 'Stop'; state.textContent = 'Listening…'; } catch (x) { msg.hidden = false; msg.textContent = 'Could not start: ' + x.message; }
      }, 'primary');
      var cp = h.btn('Copy', function () { h.copy(out.value); }, 'ghost'), dl = h.btn('Download .txt', function () { h.download(out.value, 'dictation.txt', 'text/plain'); }, 'ghost'), cl = h.btn('Clear', function () { out.value = ''; finalText = ''; }, 'ghost');
      root.appendChild(h.el('div', { class: 'form' }, lang.wrap)); root.appendChild(h.el('div', { class: 'results' }, msg, out, state, h.el('div', { class: 'actions' }, go, cp, dl, cl)));
    }
  });
})();
