// Shadow Chinese — L1 web demo. Plain ES module, no build step.
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HAN = /[一-鿿]/;
const ICON = {
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path d="M12 22c4 0 7-2.8 7-6.8 0-4.4-3.6-6.7-4.4-11.2-2.6 1.6-4.1 4.2-3.9 7-1.3-.6-2.2-1.9-2.4-3.4C6.6 9.4 5 12 5 15.2 5 19.2 8 22 12 22z"/></svg>',
  speaker: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg>',
  stop: '<svg viewBox="0 0 24 24"><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/></svg>',
  replay: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg>',
  gem: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>',   // spendable stars (data still lives in S.gems)
  map: '<svg viewBox="0 0 24 24"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>',
  target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>',
  chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  book: '<svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21a2 2 0 0 1 2-2h13"/></svg>',
  parent: '<svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="3"/><circle cx="17" cy="9" r="2.3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14.5 20c0-2.6 1.1-4.6 3.5-4.6S21.5 17.4 21.5 20"/></svg>',
};
const starRow = (n, max = 3) => `<span class="stars" aria-label="${n} of ${max} stars">${Array.from({ length: max }, (_, i) => `<span class="${i < n ? 'on' : ''}">${ICON.star}</span>`).join('')}</span>`;
const tzg = (c, cls = '') => `<span class="tzg ${cls}"><span>${esc(c)}</span></span>`;

/* ---------- state ---------- */
const KEY = 'shadowchinese.v1';
const today = () => new Date().toLocaleDateString('en-CA');
const blank = () => ({ mic: { ok: false }, settings: { pinyin: false, goal: 2, rate: 0.8, meaning: false, review: 8 }, srs: {}, reviewDay: '', done: {}, days: {}, learned: [], misses: {}, streak: { n: 0, last: '', best: 0 },
  gems: { balance: 0, total: 0 }, badges: { owned: [], worn: null } });
let S;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); }
S.settings.review ??= 8; S.srs ||= {};
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode */ } };
const dayRec = (d = today()) => (S.days[d] ||= { lessons: 0, secs: 0, scores: [] });

/* ---------- course ---------- */
const { renderScene, KIT } = await import('./scene-kit.js' + new URL(import.meta.url).search);
const C = await (await fetch('data/course.json', { cache: 'no-cache' })).json();   // always revalidate (cheap ETag check)
let BADGES = { themes: {}, badges: [] };
try { BADGES = await (await fetch('data/badges.json', { cache: 'no-cache' })).json(); } catch (e) { /* none */ }
let OVR = {}; const LOCAL = {};                  // per-clip fixes made in admin mode (version stamps / this device's fresh copy)
try { OVR = await (await fetch('data/audio-overrides.json', { cache: 'no-cache' })).json(); } catch (e) { /* none yet */ }
let HUMAN = {};                         // single characters recorded by a person: { 大: { v } }
try { HUMAN = await (await fetch('data/human-audio.json', { cache: 'no-cache' })).json(); } catch (e) { /* none yet */ }
const ADM = await import('./admin-mode.js' + new URL(import.meta.url).search);
const sceneSvg = L => L.scene ? renderScene(L.scene, C.artStyle || 'flat') : '';
const lessonById = Object.fromEntries(C.lessons.map(L => [L.id, L]));
const charPy = Object.fromEntries(C.chars.map(c => [c.c, c.py]));
for (const L of C.lessons) for (const ln of L.lines) {
  const py = ln.py.split(' '); let k = 0, pv = new Set(L.preview || []);
  ln.tokens = [...ln.zh].map(ch => HAN.test(ch) ? { c: ch, py: py[k++], pv: pv.has(ch) } : { c: ch });
  for (const t of ln.tokens) if (t.py && !charPy[t.c]) charPy[t.c] = t.py;
}


/* ---------- characters: distinct silhouettes (Mia: two buns · Leo: yellow cap · Mom: top bun, long hair, earrings · Dad: short hair, glasses) ---------- */
const SKIN = '#ffd9c2', INK = '#2b1b3d';
const face = (eyesY = 38) => `<circle cx="32" cy="37" r="13.5" fill="${SKIN}"/>
  <circle cx="26.5" cy="${eyesY}" r="1.9" fill="${INK}"/><circle cx="37.5" cy="${eyesY}" r="1.9" fill="${INK}"/>
  <circle cx="23" cy="42.5" r="2.4" fill="#ff9a8a" opacity=".7"/><circle cx="41" cy="42.5" r="2.4" fill="#ff9a8a" opacity=".7"/>`;
const AVATAR = {
  mia: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#e8503a"/>
    <circle cx="13" cy="21" r="8.5" fill="${INK}"/><circle cx="51" cy="21" r="8.5" fill="${INK}"/>
    <path d="M10 15l5 4M54 15l-5 4" stroke="#ffc21a" stroke-width="3" stroke-linecap="round"/>
    <path d="M16 40a16 17 0 0 1 32 0v3H16z" fill="${INK}"/>${face()}
    <path d="M18.5 35c1.5-8.5 7-13 13.5-13s12 4.5 13.5 13c-5-1.5-9.5-4.5-11-8.5-3 4.5-9 7.5-16 8.5z" fill="${INK}"/>
    <path d="M28 44q4 3 8 0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M15 64c2-8 8.5-11 17-11s15 3 17 11z" fill="#fff"/></svg>`,
  leo: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#2f6fe4"/>
    <path d="M18.5 36c0-9 6-14 13.5-14s13.5 5 13.5 14z" fill="#6b3b1e"/>${face(39)}
    <path d="M17 31.5c0-9.5 6.5-15.5 15-15.5s15 6 15 15.5z" fill="#ffc21a"/>
    <path d="M44 30.5h11.5c2 0 2 2.6 0 3.2L44 34.5z" fill="#e39400"/><circle cx="32" cy="16.5" r="2" fill="#e39400"/>
    <path d="M26.5 43.5q5.5 4.5 11 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M15 64c2-8 8.5-11 17-11s15 3 17 11z" fill="#17946a"/></svg>`,
  mom: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#8a4fd8"/>
    <circle cx="32" cy="12.5" r="7.5" fill="#5a2e1a"/>
    <path d="M14.5 41c0-14.5 7.5-22 17.5-22s17.5 7.5 17.5 22v12h-35z" fill="#5a2e1a"/>${face()}
    <path d="M19 34c3-8 8.5-11.5 15-11.5 5.5 0 9.5 3 11.5 9-6.5-.5-13-3-16.5-6.5-2 4-5.5 7-10 9z" fill="#5a2e1a"/>
    <circle cx="18.3" cy="44" r="2.2" fill="#ffc21a"/><circle cx="45.7" cy="44" r="2.2" fill="#ffc21a"/>
    <path d="M28 44.5q4 2.5 8 0" stroke="#c93a26" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M15 64c2-8 8.5-11 17-11s15 3 17 11z" fill="#ffc9d6"/></svg>`,
  teacher: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#2fa6a0"/>
    <path d="M15.5 44V33c0-10 7-16.5 16.5-16.5S48.5 23 48.5 33v11z" fill="#3b2a20"/>${face()}
    <path d="M18.5 33c1.5-8 7-12.5 13.5-12.5s12 4.5 13.5 12.5c-5-4-10-5.5-13.5-5.5S23.5 29 18.5 33z" fill="#3b2a20"/>
    <path d="M27.5 44.5q4.5 3 9 0" stroke="#c93a26" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M15 64c2-8 8.5-11 17-11s15 3 17 11z" fill="#ffffff"/></svg>`,
  dad: `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="#3d6fb6"/>
    <path d="M17.5 36c0-11 6.5-17 14.5-17s14.5 6 14.5 17z" fill="${INK}"/>${face()}
    <path d="M18.5 32c1-8 6.5-12 13.5-12s12.5 4 13.5 12c-4-4-9-5.5-13.5-5.5S22.5 28 18.5 32z" fill="${INK}"/>
    <g fill="none" stroke="${INK}" stroke-width="1.8"><circle cx="26.5" cy="38" r="4.3"/><circle cx="37.5" cy="38" r="4.3"/><path d="M30.8 38h2.4"/></g>
    <path d="M27 44.5q5 3.5 10 0" stroke="${INK}" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M15 64c2-8 8.5-11 17-11s15 3 17 11z" fill="#4a4a68"/></svg>`,
};
const speakerByName = Object.fromEntries(Object.entries(C.speakers).map(([k, v]) => [v.name, k]));
const WRENCH = '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>';
const fixBtn = (key, text, role = 'narrator') => ADM.isAdmin()
  ? `<span class="fix" role="button" tabindex="0" data-fix="${esc(key)}" data-text="${esc(text)}" data-role="${esc(role)}" aria-label="Fix this sound">${WRENCH}</span>` : '';
const who = (k, cls = '') => `<span class="who ${cls}">${AVATAR[k] || ''}<small>${esc(C.speakers[k]?.name || k)}</small></span>`;

/* ---------- sound: speech (placeholder until real recordings) + effects ---------- */
let actx = null;
const audioCtx = () => { actx ||= new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume(); return actx; };
function chime(ok) {
  try {
    const ctx = audioCtx(), t = ctx.currentTime;
    (ok ? [660, 990] : [220, 180]).forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = ok ? 'triangle' : 'sawtooth'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.11); g.gain.exponentialRampToValueAtTime(ok ? 0.25 : 0.08, t + i * 0.11 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.11 + 0.25);
      o.connect(g).connect(ctx.destination); o.start(t + i * 0.11); o.stop(t + i * 0.11 + 0.3);
    });
  } catch (e) { /* no audio */ }
}
let zhVoice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter(v => /^zh(-|_)?(CN|Hans)?/i.test(v.lang) && !/HK|TW|yue/i.test(v.lang));
  zhVoice = vs.find(v => /Xiaoxiao|Tingting|Ting-Ting|Google 普通话|普通话|Mandarin/i.test(v.name)) || vs.find(v => /zh.CN/i.test(v.lang)) || vs[0] || null;
}
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
// Clips: course.json "audio" maps the exact spoken text to a file in audio/ (real recordings or pre-made voice).
// Files play in every browser (WeChat included); the browser's own speech is only a fallback.
const AUDIO = C.audio || {};
const CHAR = Object.fromEntries((C.chars || []).map(x => [x.c, x]));
// a person's recording always wins over synthesis: the whole cue ("大，大小的大") and the character cut from it
const humanFile = (key, kind) => 'human/h' + [...key].map(ch => ch.codePointAt(0).toString(16)).join('_') + (kind === 'w' ? '-w' : '') + '.mp3';
const HUMAN_TEXTS = new Set();
function applyHuman(key, h) {
  HUMAN_TEXTS.add(key); if (h.cue) HUMAN_TEXTS.add(h.cue);
  if (h.cue) { AUDIO[h.cue] = humanFile(key, 'w'); OVR[h.cue] = h.v; }
  AUDIO[key] = humanFile(key, 'c'); OVR[key] = h.v;
}
for (const [key, h] of Object.entries(HUMAN)) applyHuman(key, h);
const cueFor = c => HUMAN[c]?.cue || CHAR[c]?.cue || (C.lessons.flatMap(L => L.newChars).find(n => n[0] === c) || [])[2] || c;
const player = new Audio();
const FILE_RATE = r => r < 0.7 ? 0.8 : r < 0.9 ? 0.92 : 1;
let unlocked = false;
document.addEventListener('pointerdown', () => {   // iOS: an audio element must first play inside a tap
  if (unlocked) return; unlocked = true;
  player.src = 'data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YSADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=='; player.play().catch(() => {});
}, true);
function stopSound() { playTok++; player.pause(); window.speechSynthesis?.cancel(); }
// Clips are fetched ahead of time (per step), so "Play all" never waits on the network between items.
const CLIP_CACHE = new Map();                       // url -> Promise<blob url>
function preloadClips(urls) {
  urls.filter(u => u && !u.startsWith('blob:') && !CLIP_CACHE.has(u)).forEach(u => {
    const p = fetch(u).then(r => r.ok ? r.blob() : Promise.reject()).then(b => URL.createObjectURL(b));
    p.catch(() => CLIP_CACHE.delete(u)); CLIP_CACHE.set(u, p);
  });
}
async function clipSrc(src) {
  const p = CLIP_CACHE.get(src); if (!p) return src;
  try { return await Promise.race([p, new Promise((_, no) => setTimeout(no, 8000))]); } catch { return src; }
}
function playFile(src, rate) {
  return new Promise(async res => {
    stopSound();
    const tok = ++playTok; src = await clipSrc(src); if (tok !== playTok) return res();
    player.src = src; player.playbackRate = FILE_RATE(rate); player.preservesPitch = true;
    let tm;
    const done = () => { clearTimeout(tm); player.onended = player.onerror = player.onplaying = null; res(); };
    const arm = ms => { clearTimeout(tm); tm = setTimeout(done, ms); };
    arm(8000);                                     // nothing started at all
    player.onplaying = () => { if (isFinite(player.duration)) arm((player.duration - player.currentTime) / player.playbackRate * 1000 + 1500); };   // some phones skip 'ended'
    player.onended = done; player.onerror = done;
    player.play().catch(done);
  });
}
let playTok = 0;
const clipUrl = k => LOCAL[k] || ('audio/' + AUDIO[k] + '?v=' + (OVR[k] || C.audioVersion || '1'));
const speakKey = (k, text) => AUDIO[k] ? playFile(clipUrl(k), S.settings.rate) : speak(text || k);
const speakLine = (ln, rate) => AUDIO[`${ln.s}|${ln.zh}`] ? playFile(clipUrl(`${ln.s}|${ln.zh}`), rate ?? S.settings.rate) : speak(ln.zh, rate);
function speak(text, rate = S.settings.rate) {
  if (AUDIO[text]) return playFile(clipUrl(text), rate);
  return new Promise(res => {
    if (!('speechSynthesis' in window)) { toast('Sound for this is not ready yet'); return res(); }
    stopSound();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN'; if (zhVoice) u.voice = zhVoice; u.rate = rate;
    const done = () => { clearTimeout(tm); res(); };
    const tm = setTimeout(done, 2500 + text.length * 450 / rate);
    u.onend = done; u.onerror = done;
    speechSynthesis.speak(u);
  });
}

/* ---------- speech recognition (on-device, open-source) ---------- */
let worker = null, asrState = 'idle', asrWaiters = [], reqId = 0;
const pending = new Map();
function asrInit(onProgress) {
  if (asrState === 'ready') return Promise.resolve();
  return new Promise((res, rej) => {
    asrWaiters.push({ res, rej, onProgress });
    if (asrState === 'loading') return;
    asrState = 'loading';
    worker = new Worker(new URL('./asr-worker.js' + new URL(import.meta.url).search, import.meta.url), { type: 'module' });  // same ?v= as app.js
    worker.onmessage = e => {
      const m = e.data;
      if (m.type === 'progress') asrWaiters.forEach(w => w.onProgress && w.onProgress(m.value));
      else if (m.type === 'ready') { asrState = 'ready'; asrWaiters.forEach(w => w.res()); asrWaiters = []; }
      else if (m.type === 'result') { pending.get(m.id)?.res(m); pending.delete(m.id); }
      else if (m.type === 'error') {
        if (pending.has(m.id)) { pending.get(m.id).rej(new Error(m.message)); pending.delete(m.id); }
        else { asrState = 'idle'; worker.terminate(); worker = null; asrWaiters.forEach(w => w.rej(new Error(m.message))); asrWaiters = []; }
      }
    };
    worker.onerror = e => { asrState = 'idle'; asrWaiters.forEach(w => w.rej(new Error(e.message || 'Speech engine failed to start'))); asrWaiters = []; };
    worker.postMessage({ type: 'init' });
  });
}
function recognize(samples, sampleRate) {
  const id = ++reqId;
  return new Promise((res, rej) => { pending.set(id, { res, rej }); const copy = samples.slice(); worker.postMessage({ type: 'recognize', id, samples: copy, sampleRate }, [copy.buffer]); });
}

// Record until the child stops talking (or taps stop). Mic is released after each take (keeps iOS playback loud).
let recording = null;
async function record({ maxSecs, onLevel }) {
  const ctx = audioCtx();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const mute = ctx.createGain(); mute.gain.value = 0;
  const chunks = []; let n = 0, floor = 1, peak = 0, speech = false, lastVoice = 0, t0 = ctx.currentTime;
  return new Promise(resolve => {
    const finish = (why) => {
      if (!recording) return; recording = null;
      proc.disconnect(); src.disconnect(); mute.disconnect(); stream.getTracks().forEach(t => t.stop());
      const out = new Float32Array(n); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
      resolve({ samples: out, sampleRate: ctx.sampleRate, heard: speech, peak, why });
    };
    recording = { stop: () => finish('tap') };
    proc.onaudioprocess = e => {
      const d = e.inputBuffer.getChannelData(0); chunks.push(new Float32Array(d)); n += d.length;
      let s = 0; for (let i = 0; i < d.length; i++) s += d[i] * d[i];
      const rms = Math.sqrt(s / d.length), t = ctx.currentTime - t0;
      peak = Math.max(peak, rms);
      if (t < 0.6) floor = Math.min(floor, rms);            // quietest moment at the start = room noise
      const thr = Math.max(0.006, floor * 3);               // quiet laptop mics speak at ~0.01–0.03
      if (rms > thr && t > 0.1) { speech = true; lastVoice = t; }
      onLevel && onLevel(Math.min(1, rms / (thr * 4)));
      if (speech && t - lastVoice > 1.2) finish('silence');
      else if (!speech && t > 8) finish('nothing');
      else if (t > maxSecs) finish('max');
    };
    src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
  });
}

// Play back the child's own take (quiet mics are boosted so it can be heard).
let takeSrc = null;
function playTake(take) {
  const ctx = audioCtx(); stopSound(); try { takeSrc?.stop(); } catch (e) { /* already stopped */ }
  let mx = 0; for (let i = 0; i < take.samples.length; i++) mx = Math.max(mx, Math.abs(take.samples[i]));
  const buf = ctx.createBuffer(1, take.samples.length, take.sampleRate); buf.copyToChannel(take.samples, 0);
  const g = ctx.createGain(); g.gain.value = mx > 0 ? Math.min(10, 0.9 / mx) : 1;
  takeSrc = ctx.createBufferSource(); takeSrc.buffer = buf; takeSrc.connect(g).connect(ctx.destination); takeSrc.start();
}

/* ---------- scoring: align recognized text with the target, character by character ---------- */
const DIG = { 0: '零', 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八', 9: '九' };
const toneless = p => p.normalize('NFD').replace(/[̀-ͯ]/g, '').replace('ü', 'v');
function cost(target, py, got) {
  if (got === target) return 0;
  const r = C.readings[got] || [];
  if (r.includes(py)) return 0.15;                                     // homophone: the engine wrote a different character for the same sound
  if (r.some(x => toneless(x) === toneless(py))) return 0.5;          // right syllable, other tone (or engine guessed)
  return 1;
}
function score(tokens, text) {
  const T = tokens.filter(t => t.py);
  const inLine = new Set(T.map(t => t.c));
  const R = [...text.replace(/10/g, '十').replace(/\d/g, d => DIG[d])]
    .filter(c => HAN.test(c) && (inLine.has(c) || !'嗯呃额哦噢唔'.includes(c)));   // ignore hesitation sounds
  const n = T.length, m = R.length;
  const D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => i + j));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 0.6, D[i - 1][j - 1] + cost(T[i - 1].c, T[i - 1].py, R[j - 1]));
  const marks = new Array(n).fill('miss');
  let extra = 0;                                                        // characters said that are not in the line
  for (let i = n, j = m; i > 0 || j > 0;) {
    if (i === 0) { extra++; j--; continue; }
    if (j > 0 && D[i][j] === D[i - 1][j - 1] + cost(T[i - 1].c, T[i - 1].py, R[j - 1])) {
      const c = cost(T[i - 1].c, T[i - 1].py, R[j - 1]); marks[i - 1] = c <= 0.15 ? 'good' : c <= 0.5 ? 'ok' : 'miss'; i--; j--;
    } else if (j > 0 && D[i][j] === D[i][j - 1] + 0.6) { extra++; j--; }
    else i--;
  }
  T.forEach((t, i) => { if (t.py === 'r' && marks[i] === 'miss' && i) marks[i] = marks[i - 1]; });   // erhua 儿 (nǎr): speech often drops it
  const pts = marks.reduce((a, k) => a + (k === 'good' ? 1 : k === 'ok' ? 0.5 : 0), 0);
  const pct = n ? Math.round(pts / (n + 0.5 * extra) * 100) : 0;     // saying lots of other words lowers the score
  return { marks, pct, stars: pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0 };
}

/* ---------- small UI helpers ---------- */
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }
// Characters with pinyin above. Punctuation never starts a line: closing marks stick to the character
// before them, opening quotes to the character after them.
const CLOSE = '，。！？；：、”’）》…', OPEN = '“‘（《';
function zhHtml(tokens, marks) {
  let k = 0;
  const groups = [];
  let pendingOpen = '';
  for (const t of tokens) {
    const html = t.py
      ? `<span class="c ${marks ? marks[k++] : ''}${t.pv ? ' pv' : ''}"><i>${esc(t.py)}</i><b>${esc(t.c)}</b></span>`
      : `<span class="p">${esc(t.c)}</span>`;
    if (!t.py && OPEN.includes(t.c)) pendingOpen += html;
    else if (!t.py && CLOSE.includes(t.c) && groups.length) groups[groups.length - 1] += html;
    else { groups.push(pendingOpen + html); pendingOpen = ''; }
  }
  if (pendingOpen) groups.push(pendingOpen);
  return `<span class="zh">${groups.map(g => `<span class="g">${g}</span>`).join('')}</span>`;
}
const badgeById = id => BADGES.badges.find(b => b.id === id);
const wornBadge = () => { const b = badgeById(S.badges.worn); return b ? `<a class="worn" href="#progress" title="${esc(b.name)}"><img src="${esc(b.img)}" alt="${esc(b.name)} badge"></a>` : ''; };

/* ---------- stars: each earned star flies from the star the child just won to the counter, one at a time ---------- */
const FLY_SVG = '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="#ffc83d" stroke="#e0a100" stroke-width="1.2"/></svg>';
function award(srcs) {                     // srcs: the star elements earned; one star each
  srcs = [...srcs].filter(Boolean); const n = srcs.length; if (!n) return;
  S.gems.balance += n; S.gems.total += n; save();
  const target = $('#gemStat'), num = $('#gemNum');
  const base = S.gems.balance - n;
  if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches) { if (num) num.textContent = S.gems.balance; return; }
  const t = target.getBoundingClientRect(), tx = t.left + 12, ty = t.top + t.height / 2;
  let landed = 0;
  srcs.forEach((el, i) => setTimeout(() => {
    const land = () => { landed++; if (num) num.textContent = base + landed; target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 260 }); ting(); };
    if (!el.isConnected) return land();
    const a = el.getBoundingClientRect(), sx = a.left + a.width / 2, sy = a.top + a.height / 2;
    const g = document.createElement('div'); g.className = 'gem-fly'; g.innerHTML = FLY_SVG;
    g.style.left = sx + 'px'; g.style.top = sy + 'px'; g.style.width = g.style.height = Math.max(20, a.width) + 'px'; document.body.appendChild(g);
    g.animate([
      { transform: 'translate(-50%,-50%) scale(1) rotate(0deg)' },
      { transform: 'translate(-50%,-50%) scale(1.5) rotate(-15deg)', offset: .18 },
      { transform: `translate(calc(-50% + ${tx - sx}px), calc(-50% + ${ty - sy}px)) scale(.6) rotate(200deg)` },
    ], { duration: 650, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'forwards' }).onfinish = () => { g.remove(); land(); };
  }, i * 720));
}
function ting() {
  try {
    const ctx = audioCtx(), t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(1320, t); o.frequency.exponentialRampToValueAtTime(1760, t + .08);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.12, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .25);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .3);
  } catch (e) { /* no audio */ }
}

const totalStars = () => Object.values(S.done).reduce((a, d) => a + (d.stars || 0), 0);
function renderStats() {
  $('#stats').innerHTML = (ADM.isAdmin() ? `<span class="admin-menu"><button class="admin-badge" id="admMenu" aria-expanded="false" aria-haspopup="true">Admin ▾</button>
    <span class="admin-drop" id="admDrop" hidden role="menu">
      <a role="menuitem" href="admin/">Choose voices for the characters and the narrator</a>
      <a role="menuitem" href="#plan">Course plan</a>
      <a role="menuitem" href="#record">Record characters</a>
      <a role="menuitem" href="#badges-admin">Manage badges</a>
      <a role="menuitem" href="${ADM.repoUrl}/actions" target="_blank" rel="noopener">Jobs on GitHub</a>
      <button role="menuitem" id="admOut">Sign out on this device</button></span></span>` : '') + wornBadge() + `<a class="stat" href="#progress" title="Day streak">${ICON.flame}${S.streak.n}</a><a class="stat" id="gemStat" href="#progress" title="Stars">${ICON.gem}<b id="gemNum">${S.gems.balance}</b></a>`;
}
document.addEventListener('click', e => {           // admin menu in the header
  const btn = $('#admMenu'), drop = $('#admDrop');
  if (!btn) return;
  if (e.target.closest('#admOut')) { ADM.signOut(); renderStats(); toast('Signed out'); route(); return; }
  const open = e.target.closest('#admMenu') ? drop.hidden : false;
  drop.hidden = !open; btn.setAttribute('aria-expanded', open);
});
/* ---------- show, don't tell: nudge the next thing to tap; a locked button shakes and says why only when tried ---------- */
function nudge(el) { if (!el) return; el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); }
document.addEventListener('pointerdown', e => e.target.closest?.('.nudge')?.classList.remove('nudge'), true);
function lock(btn, why) { if (!btn) return; btn.classList.add('locked'); btn.setAttribute('aria-disabled', 'true'); btn.dataset.why = why || ''; }
function unlock(btn) { if (!btn || !btn.classList.contains('locked')) return; btn.classList.remove('locked'); btn.removeAttribute('aria-disabled'); nudge(btn); }
document.addEventListener('click', e => {
  const b = e.target.closest?.('.locked'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
  if (b.dataset.why) {
    document.querySelectorAll('.why').forEach(x => x.remove());
    const w = document.createElement('span'); w.className = 'why'; w.textContent = b.dataset.why;
    b.parentElement.appendChild(w); setTimeout(() => w.remove(), 2200);
  }
}, true);
function setPy() { document.body.classList.toggle('nopy', !S.settings.pinyin); }
function go(hash) { location.hash = hash; }


/* ---------- spaced review: each learned character has a box; right answers push it further out ---------- */
const IVL = [0, 1, 3, 7, 14, 30, 60];                  // days until the next review, by box
const addDays = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA');
function srsInit() { for (const c of S.learned) S.srs[c] ||= { box: 1, due: today() }; }
function srsAdd(c) { S.srs[c] ||= { box: 1, due: addDays(1) }; }
function srsMark(c, ok) {
  const r = S.srs[c] ||= { box: 1, due: today() };
  if (ok) r.box = Math.min(IVL.length - 1, r.box + 1); else { r.box = 1; S.misses[c] = (S.misses[c] || 0) + 1; }
  r.due = addDays(IVL[r.box]); save();
}
const dueChars = () => { srsInit(); return Object.entries(S.srs).filter(([, r]) => r.due <= today()).sort((a, b) => a[1].box - b[1].box || a[1].due.localeCompare(b[1].due)).map(([c]) => c); };
const needReview = () => S.settings.review > 0 && S.reviewDay !== today() && dueChars().length > 0;
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- compact step header: [progress ········ lesson tag] / [Title  hint] ---------- */
// Today's tasks stay on top everywhere in a lesson or review; the steps inside are small dots (like Shadow's line dots).
const todayBar = () => `<div class="today" aria-label="Today"><span>Today</span><div class="steps">${todaySegs().map(c => `<i class="${c}"></i>`).join('')}</div></div>`;
const stepHead = (states, tag, title, sub) => todayBar() + `<div class="stephead"><h1 class="step-title">${title}${sub ? ` <span class="sub">${sub}</span>` : ''}</h1>
  <span class="ldots sdots" aria-label="Step ${states.indexOf('now') + 1} of ${states.length}">${states.map(c => `<i class="${c}"></i>`).join('')}</span><span class="lessontag">${tag}</span></div>`;

/* ---------- microphone check: speech checker download + a test sentence. Opens by itself the first time on a device,
   from the home bar until it has passed, from Settings, and when recording keeps going wrong. ---------- */
const MIC_SAY = '我们去看看吧', MIC_KEY = 'mia|我们去看看吧！';      // the same line from lesson 1-2, a real recording
/* ---------- Meet the family (course/DESIGN.md 人物设定): before the very first lesson, and any time from All lessons.
   Each character introduces itself; the child listens (the lines are not for reading yet). ---------- */
function people(then, only) {
  const P = Object.entries(C.people || {}).filter(([k, v]) => AVATAR[k] && (only ? only.includes(k) : !v.later));
  let run = 0;
  view.innerHTML = (only ? `<h1>Meet ${esc(P.map(([, v]) => v.name).join(' and '))}</h1><p class="sub">${esc(P.map(([, v]) => v.name).join(' and '))} ${P.length > 1 ? 'are' : 'is'} in today's story. Listen to the hello.</p>`
    : `<h1>Meet the family</h1><p class="sub">Leo, Mia and Mom are in every story. Listen to them say hello.</p>`) + `
    <div class="ppl">${P.map(([k, v], i) => `<button class="card ppl-card" data-i="${i}">
      <span class="ppl-av">${AVATAR[k]}</span><span class="ppl-t"><b>${esc(v.name)}</b><small>${esc(v.role)}${v.age ? ' · ' + v.age : ''}</small>
      <span class="zh ppl-zh">${esc(v.intro.zh)}</span>${S.settings.pinyin ? `<small class="ppl-py">${esc(v.intro.py)}</small>` : ''}<small class="ppl-en">${esc(v.intro.en)}</small></span>
      <span class="ppl-play">${ICON.play || '▶'}</span></button>`).join('')}</div>
    <div class="actionbar"><button class="btn wide big" id="pplGo">${then ? 'Start the lesson' : 'Done'}</button></div>`;
  const cards = [...view.querySelectorAll('.ppl-card')];
  const say = async i => { const [k, v] = P[i]; cards.forEach(c => c.classList.toggle('now', c === cards[i])); await speakKey(`${k}|${v.intro.zh}`, v.intro.zh); cards[i]?.classList.remove('now'); };
  cards.forEach((c, i) => c.onclick = () => { run++; stopSound(); say(i); });
  (async () => { const my = ++run; for (let i = 0; i < P.length && run === my && view.contains(cards[i]); i++) { await say(i); await new Promise(r => setTimeout(r, 350)); } })();
  $('#pplGo').onclick = () => { run++; stopSound(); if (only) { S.metP ||= {}; only.forEach(k => S.metP[k] = true); } else S.met = true; save(); then ? location.replace('#' + then) : go('#home'); };
}
function micCheck({ first = false } = {}) {
  if ($('.mcheck')) return;
  if (recording) recording.stop(); stopSound();
  const w = document.createElement('div'); w.className = 'sheet-wrap mc-wrap';
  w.innerHTML = `<div class="sheet mcheck" role="dialog" aria-modal="true" aria-labelledby="mcT">
    <h2 id="mcT">${first ? 'Let’s get ready' : 'Microphone check'}</h2>
    <div class="mstep" id="mStep1"><span class="mnum">1</span><div><b>Speech checker</b><div class="progress"><i></i></div><small id="mModel">Downloading… (first time only)</small></div></div>
    <div class="mstep" id="mStep2"><span class="mnum">2</span><div><b>Listen, then say it after me</b>
      <div class="mhear"><button class="round listen" id="mHear" aria-label="Hear it">${ICON.speaker}</button>
        <span><span class="zh msay">${MIC_SAY}</span><small>wǒmen qù kànkan ba · “Let’s go and see!”</small></span></div>
      <div class="mrow"><button class="mic" id="mMic" aria-label="Record"><span class="lvl"></span>${ICON.mic}</button>
        <div class="mres"><div class="mlevel"><i id="mLvl"></i></div><small id="mOut"></small></div>
        <button class="round mine" id="mMe" disabled aria-label="Hear my voice">${ICON.replay}<small>Me</small></button></div></div></div>
    <div class="row"><button class="btn ghost" id="mLater">${first ? 'Later' : 'Close'}</button><button class="btn locked" id="mDone" aria-disabled="true" data-why="Do the check first">${first ? 'Start' : 'Done'}</button></div></div>`;
  document.body.appendChild(w);
  const q = sel => w.querySelector(sel), out = q('#mOut'), mic = q('#mMic');
  let ready = asrState === 'ready', take = null;
  const close = () => { if (recording) recording.stop(); w.remove(); route(); };
  q('#mLater').onclick = close;
  q('#mDone').onclick = () => { if (!q('#mDone').classList.contains('locked')) close(); };
  const model = () => asrInit(v => { q('#mStep1 .progress i').style.width = (v * 100).toFixed(0) + '%'; })
    .then(() => { ready = true; q('#mStep1').classList.add('ok'); q('#mModel').textContent = 'Ready'; q('#mStep1 .progress i').style.width = '100%'; })
    .catch(e => { q('#mStep1').classList.add('bad'); q('#mModel').innerHTML = `Could not load: ${esc(e.message)} <button class="pill" id="mRetry">Try again</button>`; q('#mRetry').onclick = model; });
  if (ready) { q('#mStep1').classList.add('ok'); q('#mModel').textContent = 'Ready'; q('#mStep1 .progress i').style.width = '100%'; } else model();
  q('#mMe').onclick = () => take && playTake(take);
  const sayIt = () => speak(AUDIO[MIC_KEY] ? MIC_KEY : MIC_SAY);       // children can't read it yet: they hear it and say it back
  q('#mHear').onclick = () => { sayIt().then(() => nudge(mic)); };
  mic.onclick = async () => {
    if (recording) { recording.stop(); return; }
    audioCtx(); stopSound();
    if (!ready) { out.textContent = 'Wait for step 1 to finish…'; return; }
    out.textContent = 'Listening… say: 我们去看看吧'; w.querySelector('#mStep2').classList.remove('ok', 'bad');
    try {
      mic.classList.add('rec'); mic.innerHTML = `<span class="lvl"></span>${ICON.stop}`;
      take = await record({ maxSecs: 5, onLevel: v => { q('#mLvl').style.width = Math.min(100, v * 140).toFixed(0) + '%'; mic.style.setProperty('--l', 1 + v * 0.35); } });
    } catch (e) {
      w.querySelector('#mStep2').classList.add('bad');
      out.textContent = e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it for this site in the browser settings (the lock icon next to the address), then try again.' : 'No microphone found: ' + e.message;
      return;
    } finally { mic.classList.remove('rec'); mic.innerHTML = `<span class="lvl"></span>${ICON.mic}`; }
    q('#mMe').disabled = false;
    out.textContent = 'Checking…';
    const r = await recognize(take.samples, take.sampleRate).catch(() => ({ text: '' }));
    const hit = [...new Set(MIC_SAY)].filter(c => r.text.includes(c)).length;
    const good = take.peak >= 0.004 && hit >= 3;
    w.querySelector('#mStep2').classList.add(good ? 'ok' : 'bad');
    out.textContent = good ? `Heard: ${r.text}. Your microphone works!`
      : take.peak < 0.004 ? 'Very quiet. Move closer to the device, or check that the right microphone is chosen, then try again.'
      : `Heard: ${r.text || '(nothing)'}. Tap the yellow button to hear it again, then try once more.`;
    chime(good);
    if (good) { S.mic = { ok: true, ts: Date.now() }; micIssue.n = 0; save(); unlock(q('#mDone')); }
    playTake(take);
  };
  nudge(q('#mHear'));
}
// Recording keeps going wrong → offer the check (once per visit). One silent take alone says nothing.
function micIssue(kind) {
  if (kind === 'silent' && ++micIssue.n < 2) return;
  if (micIssue.shown || $('.mcheck')) return;
  micIssue.shown = true;
  const msg = { blocked: 'The microphone is blocked.', engine: 'The speech checker did not start.', silent: 'I can’t hear you well.' }[kind];
  const c = document.createElement('div'); c.className = 'micwarn'; c.setAttribute('role', 'alert');
  c.innerHTML = `${ICON.mic}<span>${msg}</span><button class="btn" id="mwGo">Check microphone</button><button class="mwx" aria-label="Close">×</button>`;
  document.body.appendChild(c);
  c.querySelector('#mwGo').onclick = () => { c.remove(); micCheck(); };
  c.querySelector('.mwx').onclick = () => c.remove();
  setTimeout(() => c.remove(), 15000);
}
micIssue.n = 0;
const micGood = () => { micIssue.n = 0; if (!S.mic?.ok) { S.mic = { ok: true, ts: Date.now() }; save(); } };

/* ---------- one take with the mic: returns the recognition result, or null (the hint says why) ---------- */
const micHtml = () => `<button class="mic" id="mic" aria-label="Record"><span class="lvl"></span>${ICON.mic}</button>`;
async function listenOnce({ mic, hint, pg, maxSecs, prompt }) {
  if (recording) { recording.stop(); return null; }
  audioCtx(); stopSound();
  try {
    if (asrState !== 'ready') {
      pg.hidden = false; hint.textContent = 'Getting the listening robot ready (first time only)…';
      await asrInit(v => { pg.querySelector('i').style.width = (v * 100).toFixed(0) + '%'; });
      pg.hidden = true;
    }
  } catch (e) { pg.hidden = true; hint.textContent = 'The speech checker could not start: ' + e.message; micIssue('engine'); return null; }
  let take;
  try {
    mic.classList.add('rec'); mic.innerHTML = `<span class="lvl"></span>${ICON.stop}`; hint.textContent = prompt;
    take = await record({ maxSecs, onLevel: v => mic.style.setProperty('--l', 1 + v * 0.35) });
  } catch (e) {
    hint.textContent = e.name === 'NotAllowedError' ? 'Microphone is blocked. Ask a parent to allow it in the browser settings.' : 'No microphone found: ' + e.message;
    micIssue('blocked'); return null;
  } finally { mic.classList.remove('rec'); mic.innerHTML = `<span class="lvl"></span>${ICON.mic}`; }
  hint.textContent = 'Checking…';
  try {
    const r = await recognize(take.samples, take.sampleRate); r.take = take;
    if (![...r.text].some(c => HAN.test(c) || /\d/.test(c))) {
      hint.textContent = take.peak < 0.004 ? 'Your microphone sounds very quiet. Move closer and try again.' : "I couldn't hear any words. Try again a little louder!";
      micIssue('silent'); return null;
    }
    micGood(); return r;
  } catch (e) { hint.textContent = 'Checking failed: ' + e.message; return null; }
}
// did the child say character c? (any homophone the engine wrote counts)
const saidChar = (c, text) => [...text].some(x => cost(c, charPy[c] || '', x) <= 0.5);

/* ---------- read-along: light up each character while its line plays ---------- */
function speakLineHL(ln, box, rate) {
  const p = speakLine(ln, rate);
  const cs = box ? [...box.querySelectorAll('.c')] : [];
  if (!cs.length || !AUDIO[`${ln.s}|${ln.zh}`]) return p;
  let on = true, mine = '';
  const clear = () => { cs.forEach(c => c.classList.remove('hl')); box.classList.remove('reading'); };
  box.classList.add('reading');
  p.then(() => { on = false; clear(); });
  const tick = () => {
    if (!on) return;
    if (!player.paused && player.currentSrc && player.currentTime > 0) {
      if (!mine) mine = player.currentSrc;
      if (player.currentSrc !== mine) { on = false; clear(); return; }
      const d = player.duration;
      if (isFinite(d) && d > 0) {
        const lead = Math.min(0.15, d * 0.08), k = Math.floor((player.currentTime - lead) / Math.max(0.1, d - 2 * lead) * cs.length);
        cs.forEach((c, i) => c.classList.toggle('hl', i === Math.max(0, Math.min(cs.length - 1, k))));
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return p;
}

/* ---------- one character question, two directions: hear → pick the character, or see → pick the sound ---------- */
// host: element to fill; returns a promise of true (right) / false (wrong). One answer only; a wrong one shows the right answer.
// One character question. hear: big listen button (left/top) + up to 4 character tiles (right/bottom).
// see: the character (left/top) + three numbered sound cards (right/bottom) that play 1→2→3 by themselves; tap a card to answer.
// One answer; feedback right on the answers (green + pinyin / red shake). Resolves true or false.
function charQuestion(host, c, dir, pool, { star = true } = {}) {
  return new Promise(resolve => {
    const py = charPy[c] || '', cue = cueFor(c);
    const others = shuffle(pool.filter(x => x !== c && toneless(charPy[x] || '') !== toneless(py) && (dir === 'hear' || AUDIO[x]))).slice(0, dir === 'hear' ? 3 : 2);
    const opts = shuffle([c, ...others]);                                 // never more than 4 choices
    const starEl = `<div class="qstar ${star ? '' : 'again'}" id="qstar">${star ? starRow(1, 1) : `${ICON.replay}${starRow(0, 1)}`}</div>`;   // a second try wins no star
    let locked = false, cycling = 0;
    const reveal = el => { if (!el.querySelector('.py')) el.insertAdjacentHTML('beforeend', `<small class="py">${esc(py)}</small>`); };
    const finish = (ok, el) => {
      locked = true; cycling++; chime(ok);
      el.classList.add(ok ? 'right' : 'wrong');
      const good = host.querySelector(`[data-o="${CSS.escape(c)}"]`); good.classList.add('right'); reveal(good);
      if (ok && star) award(host.querySelectorAll('#qstar .stars .on'));
      if (!ok) setTimeout(() => speak(cue), 350);  // show the right one and say it
      setTimeout(() => resolve(ok), ok ? (star ? 1400 : 800) : 2400);
    };
    if (dir === 'hear') {
      host.innerHTML = `<div class="duo qduo"><div class="duo-a q-look">${starEl}
          <button class="round huge listen" id="again" aria-label="Hear it again">${ICON.speaker}</button></div>
        <div class="duo-b"><div class="quiz tiles n${opts.length}">${opts.map(o => `<button data-o="${esc(o)}" aria-label="${esc(o)}">${tzg(o)}</button>`).join('')}</div></div></div>`;
      host.querySelector('#again').onclick = () => speak(cue);
      host.querySelectorAll('.quiz button').forEach(b => b.onclick = () => { if (!locked) finish(b.dataset.o === c, b); });
      speak(cue);
    } else {
      host.innerHTML = `<div class="duo qduo"><div class="duo-a q-look">${starEl}<div class="seechar">${tzg(c, 'xl')}</div>
          <button class="round listen" id="again" aria-label="Play the sounds again">${ICON.replay}</button></div>
        <div class="duo-b"><div class="sounds">${opts.map((o, i) => `<button class="snd" data-o="${esc(o)}" aria-label="Sound ${i + 1}"><b>${i + 1}</b><span class="wave"><i></i><i></i><i></i><i></i></span></button>`).join('')}</div></div></div>`;
      const cards = [...host.querySelectorAll('.snd')];
      const cycle = async () => {                                         // play 1 → 2 → 3, lighting up each card while it speaks
        const my = ++cycling;
        for (const d of cards) {
          if (my !== cycling || !d.isConnected) return;
          cards.forEach(x => x.classList.toggle('playing', x === d));
          await speak(cueFor(d.dataset.o));                               // with its word: 大，大小的大
          await new Promise(r => setTimeout(r, 250));
        }
        if (my === cycling) cards.forEach(x => x.classList.remove('playing'));
      };
      host.querySelector('#again').onclick = () => { if (!locked) { stopSound(); cycle(); } };
      cards.forEach(d => d.onclick = () => { if (locked) return; stopSound(); cards.forEach(x => x.classList.remove('playing')); finish(d.dataset.o === c, d); });
      setTimeout(cycle, 400);
    }
  });
}

/* ---------- home ---------- */
const adminLessonTools = L => ADM.isAdmin() ? `<div class="admin-tools"><span class="badge">Admin</span>
  <button class="mini-btn" data-go="#edit-${esc(L.id)}">Edit lesson</button>
  <button class="mini-btn" data-go="#scene-${esc(L.id)}">Edit picture</button></div>` : '';
function todaySegs() {
  const d = dayRec(), goal = S.settings.goal, segs = [];
  if (S.settings.review > 0 && (needReview() || S.reviewDay === today())) segs.push(needReview() ? '' : 'done');
  for (let i = 0; i < Math.max(goal, d.lessons); i++) segs.push(i < d.lessons ? 'done' : '');
  const at = segs.indexOf(''); if (at >= 0) segs[at] = 'now';
  return segs;
}
function home() {
  const d = dayRec(), goal = S.settings.goal;
  const cur = S.cur && !S.cur.finished && lessonById[S.cur.id] ? S.cur : null;
  const next = cur ? lessonById[cur.id] : C.lessons.find(L => !S.done[L.id]) || C.lessons[0];
  const prev = S.done[next.id];
  // One big button, and it always says the next thing to do: today's review first, then the lesson.
  const [label, to] = needReview() ? ['Start review', `#review/lesson-${next.id}`]
    : cur ? ['Continue', `#lesson-${next.id}`] : [prev ? 'Practise again' : 'Start lesson', `#lesson-${next.id}`];
  // Today's tasks as segments (like the lesson steps): review first if there is one today, then the goal lessons.
  view.innerHTML = `
    ${todayBar()}
    ${S.mic?.ok ? '' : `<button class="micbar" id="micBar">${ICON.mic}<span>Set up the microphone</span>${ICON.chev}</button>`}
    <article class="hero-card">
      <div class="scene" data-go="${to}">${sceneSvg(next)}</div>
      <div class="hc-body">
        <h1 class="hz-title"><small>${esc(next.titlePinyin || '')}</small>${esc(next.title)}</h1>
        <p class="en-title">${esc(next.en)}</p>
        ${prev ? `<p class="prev">${starRow(prev.stars)}</p>` : ''}
        <button class="btn wide big ${needReview() ? 'review' : ''}" id="heroGo" data-go="${to}">${label}</button>
        ${adminLessonTools(next)}
      </div>
    </article>`;
  $('#micBar')?.addEventListener('click', () => micCheck());
  nudge($('#heroGo'));
}

/* ---------- for parents: one door, four rooms (no gate) ---------- */
// For parents: four tabs on one page; Parent report is open first. Switching tabs does not add Back steps.
const FTABS = [['report', ICON.chart, 'Parent report', () => parent()], ['lessons', ICON.map, 'All lessons', () => lessonsPage()],
  ['chars', ICON.book, 'All characters', () => chars()], ['test', ICON.target, 'Level test', () => levelTest()], ['settings', ICON.gear, 'Settings', () => settings()]];
/* ---------- level test (placement): read 5 words of each level aloud; 4 right → the next level; the first level
   that isn't passed is where to start. Words come from the course plan (docs/data/plan.json). ---------- */
async function levelTest() {
  const R = S.placement;
  view.innerHTML = `<h1>Level test</h1><section class="card lt">
    <p class="sub">Your child reads 5 words from each level out loud, starting with the easiest. Passing a level (4 of 5) moves on to the next; the test stops at the first level not passed. About 3–8 minutes.</p>
    ${R ? `<p class="lt-res">Last result (${new Date(R.ts).toLocaleDateString()}): <b>start at level L${R.level}</b> · ${R.rows.map(r => `L${r.level} ${r.right}/${r.of}`).join(' · ')}</p>` : ''}
    <button class="btn big" id="ltGo">${R ? 'Test again' : 'Start the test'}</button></section>`;
  $('#ltGo').onclick = () => runLevelTest();
}
async function runLevelTest() {
  const plan = await fetch('data/plan.json', { cache: 'no-cache' }).then(r => r.json());
  const { pinyin } = await import('./vendor/pinyin-pro/index.mjs');
  const sound = t => pinyin(t.replace(/[^\u4e00-\u9fff]/g, ''), { toneType: 'none', type: 'array' }).join(' ').replace(/ü/g, 'v');
  const levels = [...new Set(plan.lessons.map(L => L.level))];
  const rows = [];
  for (const lv of levels) {
    const ws = shuffle(plan.lessons.filter(L => L.level === lv).flatMap(L => L.words).filter(w => [...w.w].length === 2 && (w.hsk || w.tb))).slice(0, 5);
    let right = 0;
    for (let k = 0; k < ws.length; k++) {
      const ok = await new Promise(done => {
        view.innerHTML = `<div class="duo"><section class="card lt-card"><div class="lt-top"><b>L${lv}</b><span class="ldots">${ws.map((_, j) => `<i class="${j < k ? 'done' : j === k ? 'now' : ''}"></i>`).join('')}</span></div>
            <div class="lt-word zh">${esc(ws[k].w)}</div></section>
          <div class="lt-ops"><div class="controls">${micHtml()}<button class="round go" id="ltSkip" aria-label="I can't read it">${ICON.chev}<small>Skip</small></button></div>
            <div class="progress" id="pg" hidden><i></i></div></div></div>`;
        let tries = 0;
        $('#ltSkip').onclick = () => done(false);
        $('#mic').onclick = async () => {
          const r = await listenOnce({ mic: $('#mic'), hint: { set textContent(t) { if (/blocked|No microphone|could not|failed/.test(t)) toast(t); } }, pg: $('#pg'), maxSecs: 3, prompt: '' });
          if (!r) { nudge($('#mic')); return; }
          const good = sound(r.text).includes(sound(ws[k].w));
          tries++;
          if (good || tries >= 2) { chime(good); $('.lt-card').classList.add(good ? 'good' : 'bad'); setTimeout(() => done(good), 700); }
          else { $('.lt-card').classList.add('shake'); setTimeout(() => $('.lt-card')?.classList.remove('shake'), 400); nudge($('#mic')); }
        };
        nudge($('#mic'));
      });
      if (ok) right++;
      if (!$('.lt-card') && !view.querySelector('.lt-card')) { /* page re-rendered by the loop */ }
    }
    rows.push({ level: lv, right, of: ws.length });
    if (right < 4) break;
  }
  const failed = rows.find(r => r.right < 4);
  const level = failed ? failed.level : levels.at(-1);
  S.placement = { level, rows, ts: Date.now() }; save(); chime(true);
  const first = plan.lessons.find(L => L.level === level);
  view.innerHTML = `<h1>Level test</h1><section class="card lt"><p class="lt-res">Start at <b>level L${level}</b>${first ? ` (lesson ${esc(first.id)})` : ''}.</p>
    <ul>${rows.map(r => `<li>L${r.level}: ${r.right} of ${r.of} words read</li>`).join('')}</ul>
    <p class="sub">The app's lessons follow the new course plan once it is published; until then this result is kept for the parent report.</p>
    <button class="btn" data-go="#family/test">Done</button></section>`;
}
function family(tab = 'report') {
  const T = FTABS.find(t => t[0] === tab) || FTABS[0];
  T[3]();                                                                 // the tab's own content, then the tab bar on top
  view.querySelector('h1')?.remove();
  view.insertAdjacentHTML('afterbegin', `<h1 class="fam-title">For parents</h1><div class="ftabs" role="tablist">${FTABS.map(([k, ic, name]) =>
    `<button role="tab" class="ftab ${k === T[0] ? 'on' : ''}" aria-selected="${k === T[0]}" data-tab="${k}">${ic}<span>${name}</span></button>`).join('')}</div>`);
  view.insertAdjacentHTML('beforeend', `<a class="admin-key" href="#admin" aria-label="Admin"><svg viewBox="0 0 24 24"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/></svg></a>`);
  view.querySelectorAll('.ftab').forEach(b => b.onclick = () => {
    if (b.classList.contains('on')) return;
    history.replaceState(history.state, '', b.dataset.tab === 'report' ? '#family' : `#family/${b.dataset.tab}`);
    family(b.dataset.tab); window.scrollTo(0, 0);
  });
}

/* ---------- course map (all lessons) ---------- */
function lessonsPage() {
  const lit = new Set(S.learned);
  const next = C.lessons.find(L => !S.done[L.id]) || C.lessons[0];
  view.innerHTML = `<h1>All lessons</h1>${C.people ? `<button class="micbar ppl-link" data-go="#people">${AVATAR.leo}${AVATAR.mia}<span>Meet the family: Leo, Mia and Mom</span>${ICON.chev}</button>` : ''}` + C.units.map(u => {
    const ls = C.lessons.filter(L => L.unit === u.n);
    return `<section class="card unit ${ls.length ? '' : 'locked'}">
      <div class="unit-head"><h2>Unit ${u.n}</h2><span class="sub">${u.chars.filter(c => lit.has(c)).length}/${u.chars.length}</span></div>
      <div class="chips" aria-hidden="true">${u.chars.map(c => `<span class="${lit.has(c) ? 'lit' : ''}">${esc(c)}</span>`).join('')}</div>
      ${ls.length ? ls.map(L => `<button class="lesson ${L === next ? 'is-next' : ''}" data-go="#lesson-${L.id}">
          ${tzg(L.title[0])}<span class="t"><b>${esc(L.title)}</b><small>${esc(L.id)} · ${esc(L.en)}</small></span>${starRow(S.done[L.id]?.stars || 0)}
        </button>${adminLessonTools(L)}`).join('') : `<p class="sub soon-line">${ICON.lock}</p>`}
    </section>`;
  }).join('');
}

/* ---------- lesson player ----------
   Each step is a page in the browser history (#lesson-1-1/2), so Back goes one step back.
   The run is saved in S.cur, so leaving and coming back continues where the child stopped. */
function lesson(id, stepArg, subArg) {
  const L = lessonById[id]; if (!L) return go('#home');
  let cur = S.cur && S.cur.id === id ? S.cur : null;
  if (cur?.finished && stepArg !== 5) cur = null;                    // finished: a new visit starts again; the done page itself stays
  if (!cur) {
    cur = S.cur = { id, step: 0, max: 0, started: Date.now(), g0: S.gems.total,
      st: { lineIdx: 0, best: L.lines.map(() => null), quizRight: 0, quizTotal: 0, quizPts: 0, qRight: false, qTries: 0, got: [], takes: {}, meet: null } };
    save();
  }
  if (stepArg == null || stepArg > cur.max) { stepArg = stepArg == null ? cur.step : cur.max; history.replaceState(history.state, '', `#lesson-${id}/${stepArg}`); }
  cur.step = stepArg; save();
  const st = cur.st;
  preloadClips([...L.newChars.map(n => n[2]), ...L.lines.map(l => `${l.s}|${l.zh}`)].filter(k => AUDIO[k]).map(clipUrl));
  const STEPS = ['meet', 'listen', 'shadow', 'check', 'question', 'done'];
  const [un, ln] = L.id.split('-');
  const head = (title, sub) => stepHead(STEPS.slice(0, 5).map((_, i) => i < cur.step ? 'done' : i === cur.step ? 'now' : ''), `<small>Unit ${un} · Lesson ${ln}</small>${esc(L.title)}`, title, sub);
  const bar = (label, why) => `<div class="actionbar"><button class="btn wide big ${why ? 'locked' : ''}" id="nx" ${why ? `aria-disabled="true" data-why="${esc(why)}"` : ''}>${label}</button></div>`;
  const qHead = () => head('').replace(/<h1 class="step-title">.*?<\/h1>/s, '');
  const got = new Set(st.got); const gotAdd = k => { got.add(k); st.got = [...got]; save(); };
  const next = () => { stopSound(); const n = cur.step + 1; cur.max = Math.max(cur.max, n); save(); go(`#lesson-${id}/${n}`); };
  // Pages inside a step (each character in Meet, each line in Shadow) are history entries too: Back = the previous page.
  const subPage = (at, maxAt) => {
    let k = subArg == null ? at : Math.max(0, Math.min(subArg, maxAt));
    if (subArg !== k) history.replaceState(history.state, '', `#lesson-${id}/${cur.step}/${k}`);
    return k;
  };
  const goSub = k => { stopSound(); go(`#lesson-${id}/${cur.step}/${k}`); };
  ({ meet, listen, shadow, check, question, done })[STEPS[cur.step]](); view.focus();

  // Meet: one character at a time — hear it, say it (no score, just speaking); every few characters "Find it!".
  function meet() {
    const NC = L.newChars.map(x => [x[0], x[1], HUMAN[x[0]]?.cue || x[2]]), n = NC.length;
    const G = Math.max(1, Math.floor(n / 4)), groups = [];
    for (let g = 0, at = 0; g < G; g++) { const len = Math.floor(n / G) + (g < n % G ? 1 : 0); groups.push(NC.slice(at, at + len)); at += len; }
    const W = (L.warm || []).filter(c => charPy[c]);                  // warm-up (course/DESIGN.md 复现规则): old characters to bring back
    const P = W.map((c, wi) => ({ warm: wi }));                          // the pages: warm-up, each character, then "Find it" after each group
    // After each group: "Find it" once for every character of the group (each right first try = 1 star).
    groups.forEach((g, gi) => { g.forEach((_, ci) => P.push({ gi, ci })); if (g.length > 1) g.forEach((_, fi) => P.push({ gi, find: true, fi })); });
    P.push({ all: true });
    const m = st.meet ||= { pos: 0, maxP: 0 };
    m.said ||= []; m.finds ||= {}; m.order ||= {};                                     // for the summary: characters said right; Find it right first time
    if (m.pos == null) Object.assign(m, { pos: 0, maxP: 0 });           // older saved runs
    m.maxP = Math.min(m.maxP, P.length - 1); m.pos = subPage(Math.min(m.pos, P.length - 1), m.maxP); save();
    const idxOf = p => groups.slice(0, p.gi).reduce((a, g) => a + g.length, 0) + p.ci;
    m.seen = P.slice(0, m.maxP).filter(p => p.ci != null).length;       // characters already passed
    const ahead = () => { const k = m.pos + 1; m.maxP = Math.max(m.maxP, k); save(); goSub(k); };
    // The new characters of this lesson, met ones lit; at most two rows, scrolling inside, the current one always in view.
    const list = cur => `<div class="mc-list"><div class="meet mini" id="mlist">${NC.map(([c, , h], k) => {
      const lit = k < m.seen || k === cur;
      return `<button data-h="${esc(h)}" class="${k === cur ? 'cur' : lit ? '' : 'off'}" ${lit ? '' : 'disabled'} aria-label="${esc(c)}">${tzg(c)}<small>${esc(charPy[c] || '')}</small></button>`; }).join('')}</div></div>`;
    const fitList = () => {
      const box = $('#mlist'); if (!box) return;
      const b0 = box.querySelector('button'); if (!b0) return;
      const gap = parseFloat(getComputedStyle(box).rowGap) || 0, rowH = b0.offsetHeight + gap;
      box.style.maxHeight = '';
      const barTop = $('.actionbar')?.getBoundingClientRect().top ?? innerHeight;
      const room = barTop - box.getBoundingClientRect().top - 6;           // never under the Next bar
      const rows = Math.max(1, Math.min(2, Math.floor((room + gap) / rowH)));
      box.style.maxHeight = (rows * rowH - gap) + 'px';
      const c = box.querySelector('.cur');
      if (c) box.scrollTop = Math.max(0, c.offsetTop - box.offsetTop - (rows - 1) * rowH);   // the current one's row in full
    };
    const frame = (look, ops, doneAll, cur = -1) => {
      view.innerHTML = head('Meet the characters') +
        `<div class="duo meet-duo"><section class="card meet-card" id="mc">${look}</section>
         <div class="mc-ops" id="ops">${ops || ''}</div>${doneAll ? '' : list(cur)}</div>${bar('Next', doneAll ? '' : `Meet all ${n} first`)}`;
      view.querySelectorAll('#mlist button').forEach(b => b.onclick = () => speak(b.dataset.h));
      requestAnimationFrame(fitList);
      $('#nx').onclick = next;
      if (doneAll) nudge($('#nx'));
    };
    window.__mfit = fitList;
    if (!window.__mfitOn) { window.__mfitOn = 1; addEventListener('resize', () => requestAnimationFrame(() => $('#mlist') && window.__mfit())); }
    const show = p => {
      const [c, w, h] = groups[p.gi][p.ci], idx = idxOf(p);
      frame(`<div class="mc-big">${tzg(c, 'xl')}<small>${esc(charPy[c] || '')}</small></div>
        <p class="mc-cue"><span class="zh">${esc(h)}</span>${fixBtn(h, h)}</p>`,
        `<div class="controls"><button class="round listen" id="say" aria-label="Hear it">${ICON.speaker}<small>Hear</small></button>${micHtml()}
          <button class="round go" id="go" aria-label="Next character">${ICON.chev}<small>Next</small></button></div><div class="progress" id="pg" hidden><i></i></div>`, false, idx);
      const card = $('#mc');
      $('#say').onclick = () => speak(h);
      $('#mic').onclick = async () => {
        const r = await listenOnce({ mic: $('#mic'), hint: { set textContent(t) { if (/blocked|No microphone|could not|failed/.test(t)) toast(t); } }, pg: $('#pg'), maxSecs: 4, prompt: '' });
        if (!r) { nudge($('#mic')); return; }
        const ok = saidChar(c, r.text);
        if (ok && !m.said.includes(c)) { m.said.push(c); save(); }
        chime(ok); card.classList.toggle('good', ok);
        if (ok) setTimeout(() => { if ($('#go')) $('#go').click(); }, 900);
        else { await speak(h); nudge($('#mic')); }                        // not quite: hear it again, then try
      };
      $('#go').onclick = () => { if (recording) recording.stop(); ahead(); };
      speak(h).then(() => nudge($('#mic')));
    };
    const findIt = p => {
      const grp = groups[p.gi], key = `${p.gi}-${p.fi}`;
      const order = m.order[p.gi] ||= shuffle(grp.map((_, i) => i)); save();     // every character of the group once, in a fixed random order
      const [c, , h] = grp[order[p.fi]];
      const opts = shuffle([c, ...shuffle(grp.map(x => x[0]).filter(x => x !== c)).slice(0, 3)]);   // at most 4 choices
      const canWin = !(key in m.finds) && !got.has('f' + c);
      frame(`<div class="q-look"><div class="qstar ${canWin ? '' : 'again'}" id="qstar">${canWin ? starRow(1, 1) : `${ICON.replay}${starRow(0, 1)}`}</div>
          <button class="round huge listen" id="again" aria-label="Hear it again">${ICON.speaker}</button></div>`,
        `<div class="quiz tiles n${opts.length}">${opts.map(o => `<button data-o="${esc(o)}" aria-label="${esc(o)}">${tzg(o)}</button>`).join('')}</div>`);
      $('#mc').classList.add('find');
      $('#again').onclick = () => speak(h);
      let locked = false;
      view.querySelectorAll('#ops .quiz button').forEach(b => b.onclick = () => {
        if (locked) return; locked = true;
        const ok = b.dataset.o === c; chime(ok);
        if (!(key in m.finds)) { m.finds[key] = ok; save(); }
        if (ok && canWin) { gotAdd('f' + c); award($('#qstar').querySelectorAll('.stars .on')); }
        b.classList.add(ok ? 'right' : 'wrong');
        const good = view.querySelector(`#ops [data-o="${CSS.escape(c)}"]`); good.classList.add('right');
        good.insertAdjacentHTML('beforeend', `<small class="py">${esc(charPy[c] || '')}</small>`);
        if (!ok) { S.misses[c] = (S.misses[c] || 0) + 1; save(); setTimeout(() => speak(h), 300); }
        setTimeout(() => { if ($('#mc')) ahead(); }, ok ? (canWin ? 1400 : 900) : 2200);
      });
      speak(h);
    };
    // All met: every character on the left; on the right one big button that reads them all, lighting each one.
    const finished = () => {
      frame(`<div class="mc-all">${NC.map(([c, , h]) => `<button data-h="${esc(h)}" aria-label="${esc(c)}">${tzg(c)}<small>${esc(charPy[c] || '')}</small></button>`).join('')}</div>`,
        `<button class="round huge listen" id="hearAll" aria-label="Hear them all">${ICON.speaker}</button>
         <h2 class="cheer">${m.said.length >= n / 2 ? 'Great start!' : 'Nice work!'}</h2>
         <ul class="achv">
           <li>${ICON.book}<b>${n}</b><small>new characters met</small></li>
           <li>${ICON.mic}<b>${m.said.length}</b><small>said out loud</small></li>
           ${Object.keys(m.finds).length ? `<li>${ICON.target}<b>${Object.values(m.finds).filter(Boolean).length}/${Object.keys(m.finds).length}</b><small>found first time</small></li>` : ''}
         </ul>`, true);
      const btns = [...view.querySelectorAll('.mc-all button')];
      let run = 0;
      const one = async (b, my) => { btns.forEach(x => x.classList.toggle('playing', x === b)); await speak(b.dataset.h); if (run === my) b.classList.remove('playing'); };
      btns.forEach(b => b.onclick = () => one(b, ++run));
      $('#hearAll').onclick = async () => { const my = ++run; for (const b of btns) { if (run !== my || !b.isConnected) return; await one(b, my); await new Promise(r => setTimeout(r, 250)); } if (run === my) nudge($('#nx')); };
      nudge($('#hearAll'));
    };
    // Warm-up page: a character met before; hear it, say it. Saying it right counts as a review.
    const warmUp = p => {
      const c = W[p.warm], h = HUMAN[c]?.cue || C.chars.find(x => x.c === c)?.cue || c;
      frame(`<p class="mc-tag">Warm-up · ${p.warm + 1} of ${W.length} · you know this one</p><div class="mc-big">${tzg(c, 'xl')}<small>${esc(charPy[c] || '')}</small></div>
        <p class="mc-cue"><span class="zh">${esc(h)}</span></p>`,
        `<div class="controls"><button class="round listen" id="say" aria-label="Hear it">${ICON.speaker}<small>Hear</small></button>${micHtml()}
          <button class="round go" id="go" aria-label="Next">${ICON.chev}<small>Next</small></button></div><div class="progress" id="pg" hidden><i></i></div>`);
      const card = $('#mc');
      $('#say').onclick = () => speak(h);
      $('#mic').onclick = async () => {
        const r = await listenOnce({ mic: $('#mic'), hint: { set textContent(t) { if (/blocked|No microphone|could not|failed/.test(t)) toast(t); } }, pg: $('#pg'), maxSecs: 4, prompt: '' });
        if (!r) { nudge($('#mic')); return; }
        const ok = saidChar(c, r.text);
        m.warmed ||= {}; if (!(c in m.warmed)) { m.warmed[c] = ok; if (S.srs[c]) srsMark(c, ok); save(); }
        chime(ok); card.classList.toggle('good', ok);
        if (ok) setTimeout(() => { if ($('#go')) $('#go').click(); }, 900); else { await speak(h); nudge($('#mic')); }
      };
      $('#go').onclick = () => { if (recording) recording.stop(); ahead(); };
      speak(h).then(() => nudge($('#mic')));
    };
    const p = P[m.pos];
    if (p.all) finished(); else if (p.warm != null) warmUp(p); else if (p.find) findIt(p); else show(p);
  }

  function lineHtml(ln, i) {
    return `<div class="line" data-i="${i}" role="button" tabindex="0">${who(ln.s)}
      <span class="zh">${zhHtml(ln.tokens)}</span>${fixBtn(`${ln.s}|${ln.zh}`, ln.zh, ln.s)}
      ${S.settings.meaning ? `<span class="en">${esc(ln.en)}</span>` : ''}</div>`;
  }

  // Listen: the picture to look at; the buttons and a reel of lines to the right (below in portrait).
  // It starts playing by itself; the line being read sits in the middle, read lines float up and fade.
  function listen() {
    view.innerHTML = head('Listen first') +
      `<div class="duo listen-duo"><div class="duo-a">${L.scene ? `<div class="scene small">${sceneSvg(L)}</div>` : ''}</div>
       <div class="duo-b lt-ops"><div class="tools"><button class="pill playall listen" id="all">${ICON.speaker}<span>Play all</span></button>
         <span class="toggles"><button class="tog" id="pyT" aria-pressed="${S.settings.pinyin}" aria-label="Pinyin">pīn</button><button class="tog" id="enT" aria-pressed="${S.settings.meaning}" aria-label="English meaning">EN</button></span></div>
         <div class="reel" id="reel"><div class="reel-in">${L.lines.map(lineHtml).join('')}</div></div></div></div>
       ${bar('Next')}`;
    const lines = [...view.querySelectorAll('.line')], reel = $('#reel'), inner = reel.querySelector('.reel-in');
    let run = 0, at = 0;
    const setCur = i => {
      at = Math.max(0, Math.min(lines.length - 1, i));
      lines.forEach((l, k) => { l.classList.toggle('past', k < at - 1); l.classList.toggle('prev', k === at - 1); l.classList.toggle('cur', k === at); l.classList.toggle('next', k > at); });
      const l = lines[at];
      // Room for exactly one line above (the one just read, faded); in a very short reel the current line wins.
      const H = reel.clientHeight, prev = lines[at - 1], above = prev ? prev.offsetHeight + 12 : 8;
      const y = Math.max(l.offsetHeight / 2 + 4, Math.min(above + l.offsetHeight / 2 + 4, H - l.offsetHeight / 2 - 4));
      inner.style.transform = `translateY(${Math.round(y - (l.offsetTop + l.offsetHeight / 2))}px)`;
    };
    const mark = l => lines.forEach(x => x.classList.toggle('playing', x === l));
    const allBtn = $('#all');
    const setAll = on => { allBtn.innerHTML = on ? `${ICON.stop}<span>Stop</span>` : `${ICON.speaker}<span>Play all</span>`; allBtn.classList.toggle('on', on); };
    const say = async (l, my) => { setCur(lines.indexOf(l)); mark(l); await speakLineHL(L.lines[l.dataset.i], l); if (run === my) mark(null); };
    const playAll = async () => {
      const my = ++run; setAll(true);
      for (const l of lines) { if (run !== my) return; await say(l, my); await new Promise(r => setTimeout(r, 350)); }
      if (run === my) { setAll(false); mark(null); nudge($('#nx')); }
    };
    lines.forEach((l, k) => l.onclick = async () => {
      const my = ++run; setAll(false); await say(l, my);
      if (run === my && k < lines.length - 1) setTimeout(() => { if (run === my) setCur(k + 1); }, 300);
    });
    allBtn.onclick = () => { if (allBtn.classList.contains('on')) { run++; setAll(false); stopSound(); mark(null); } else playAll(); };
    let wheelLock = 0;
    reel.addEventListener('wheel', e => { e.preventDefault(); if (Date.now() < wheelLock) return; wheelLock = Date.now() + 350; setCur(at + Math.sign(e.deltaY)); }, { passive: false });
    let ty = null;
    reel.addEventListener('touchstart', e => { ty = e.touches[0].clientY; }, { passive: true });
    reel.addEventListener('touchend', e => { if (ty == null) return; const d = ty - e.changedTouches[0].clientY; if (Math.abs(d) > 30) setCur(at + Math.sign(d)); ty = null; });
    addEventListener('resize', () => setCur(at));
    $('#pyT').onclick = () => { S.settings.pinyin = !S.settings.pinyin; save(); setPy(); $('#pyT').setAttribute('aria-pressed', S.settings.pinyin); requestAnimationFrame(() => setCur(at)); };
    $('#enT').onclick = () => { run++; S.settings.meaning = !S.settings.meaning; save(); listen(); };
    $('#nx').onclick = () => { run++; next(); };
    inner.style.transition = 'none'; setCur(0); requestAnimationFrame(() => { inner.style.transition = ''; });
    setTimeout(() => { if (lines[0]?.isConnected && !run) playAll(); }, 500);      // the story plays by itself
  }

  // Shadow: the line, its colours and stars on the left; Listen / Record / My voice on the right.
  function shadow() {
    const reach = st.best.findIndex(x => !x);
    st.lineIdx = subPage(st.lineIdx, reach < 0 ? L.lines.length - 1 : reach); save();
    const i = st.lineIdx, ln = L.lines[i], b = st.best[i];
    const dots = L.lines.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join('');
    view.innerHTML = head('Shadow it') +
      `<section class="card shadow-card">
        <div class="sc-l"><div class="lineno">${who(ln.s, 'inline')}<span class="ldots" aria-label="Line ${i + 1} of ${L.lines.length}">${dots}</span>${fixBtn(`${ln.s}|${ln.zh}`, ln.zh, ln.s)}</div>
        <div id="txt">${zhHtml(ln.tokens, b?.marks)}</div>
        ${S.settings.meaning ? `<div class="en">${esc(ln.en)}</div>` : ''}
        <div class="score" id="sc">${b && !b.skipped ? starRow(b.stars) : ''}</div>
        <div class="legend" id="lg" hidden><span class="good">✓</span><span class="ok">~</span><span class="miss">✗</span></div></div>
        <div class="sc-r"><div class="controls">
          <button class="round listen" id="say" aria-label="Listen to the line">${ICON.speaker}<small>Listen</small></button>
          <button class="mic" id="mic" aria-label="Record"><span class="lvl"></span>${ICON.mic}</button>
          <button class="round mine" id="me" disabled aria-label="Hear my voice">${ICON.replay}<small>Me</small></button>
        </div><div class="progress" id="pg" hidden><i></i></div></div>
        <button class="skip" id="skip" aria-label="Skip this line" title="Can't record now? Skip this line">${ICON.chev}${ICON.chev}</button>
      </section>
      ${bar(i + 1 < L.lines.length ? 'Next line' : 'Next', b ? '' : 'Record it first')}`;
    const mic = $('#mic');
    const note = t => toast(t);                                         // only problems are spelled out
    const say = () => speakLineHL(ln, $('#txt'));
    let lastTake = null;
    $('#say').onclick = say;
    $('#me').onclick = () => lastTake && playTake(lastTake);
    const advance = () => { stopSound(); if (i + 1 < L.lines.length) { st.lineIdx = i + 1; save(); goSub(i + 1); } else next(); };
    $('#nx').onclick = advance;
    $('#skip').onclick = () => { if (recording) recording.stop(); st.best[i] ||= { pct: 0, stars: 0, marks: null, skipped: true }; save(); advance(); };
    mic.onclick = async () => {
      if (recording) { recording.stop(); return; }
      audioCtx(); stopSound();
      try {
        if (asrState !== 'ready') { $('#pg').hidden = false; await asrInit(v => { $('#pg i').style.width = (v * 100).toFixed(0) + '%'; }); $('#pg').hidden = true; }
      } catch (e) { $('#pg').hidden = true; micIssue('engine'); return; }
      let take;
      try {
        mic.classList.add('rec'); mic.innerHTML = `<span class="lvl"></span>${ICON.stop}`;
        take = await record({ maxSecs: 3 + ln.tokens.length * 0.6, onLevel: v => mic.style.setProperty('--l', 1 + v * 0.35) });
      } catch (e) {
        micIssue('blocked');
        mic.classList.remove('rec'); mic.innerHTML = `<span class="lvl"></span>${ICON.mic}`; return;
      }
      mic.classList.remove('rec'); mic.innerHTML = `<span class="lvl"></span>${ICON.mic}`;
      lastTake = take; $('#me').disabled = false;
      let r;
      try { r = await recognize(take.samples, take.sampleRate); } catch (e) { note('Checking failed: ' + e.message); return; }
      console.info('[asr]', JSON.stringify(r.text), r.ms + 'ms', 'peak', take.peak.toFixed(4), take.why);
      if (![...r.text].some(c => HAN.test(c) || /\d/.test(c))) { mic.classList.add('shake'); setTimeout(() => mic.classList.remove('shake'), 500); nudge(mic); micIssue('silent'); return; }
      micGood();   // heard nothing: not the child's fault, try again
      const res = score(ln.tokens, r.text);
      res.heard = r.text;
      if (!st.best[i] || res.pct >= st.best[i].pct) st.best[i] = res;
      (S.heard ||= {})[`${L.id}|${i}`] = { text: r.text, pct: res.pct, ts: Date.now() };   // for the parent report
      $('#txt').innerHTML = zhHtml(ln.tokens, res.marks);
      $('#sc').innerHTML = `<span class="pop">${starRow(res.stars)}</span>`;
      if (!S.seenLegend) { $('#lg').hidden = false; S.seenLegend = true; }
      if (res.stars && (st.takes[i] || 0) < 3) { st.takes[i] = (st.takes[i] || 0) + 1; setTimeout(() => award($('#sc').querySelectorAll('.stars .on')), 450); }
      chime(res.stars >= 2);
      const missed = ln.tokens.filter(t => t.py).filter((t, k) => res.marks[k] === 'miss').map(t => t.c);
      missed.forEach(c => S.misses[c] = (S.misses[c] || 0) + 1);
      ln.tokens.filter(t => t.py).forEach((t, k) => { if (res.marks[k] !== 'miss' && S.srs[t.c] && S.srs[t.c].due <= today()) srsMark(t.c, true); });
      save();
      unlock($('#nx'));
      if (res.stars < 3) nudge($('#say'));
    };
    if (!b) say().then(() => nudge(mic));
  }

  // Check: every new character once, both directions mixed; one answer each; a wrong one comes back at the end.
  // Check: every new character once, both directions mixed; a wrong one comes back at the end.
  // Each question is a page (Back shows the one before); a question already answered can be tried again but scores nothing.
  function check() {
    const pool = C.units.filter(u => u.n <= L.unit).flatMap(u => u.chars);
    const q = st.chk ||= { items: shuffle(L.newChars.map(n => n[0])).map((c, k) => ({ c, dir: k % 2 && AUDIO[c] ? 'see' : 'hear', again: false })), max: 0, at: 0 };
    const total = q.items.filter(x => !x.again).length;
    const k = q.at = subPage(q.at, q.max); save();
    const it = q.items[k];
    const firstN = Math.min(total, q.items.slice(0, k + 1).filter(x => !x.again).length);
    view.innerHTML = head('Character check', `${firstN}/${total}`) + '<div id="cq"></div>';
    charQuestion($('#cq'), it.c, it.dir, pool, { star: !it.again && it.ok == null }).then(ok => {
      if (!$('#cq')) return;                                              // left the page
      if (it.ok == null) {
        it.ok = ok;
        if (!it.again) {
          st.quizTotal++;
          if (ok) { st.quizPts += 1; st.quizRight++; }
          else { S.misses[it.c] = (S.misses[it.c] || 0) + 1; q.items.push({ c: it.c, dir: it.dir === 'see' || !AUDIO[it.c] ? 'hear' : 'see', again: true }); }
        } else if (ok) st.quizPts += 0.5;
      }
      const n2 = k + 1; q.max = Math.max(q.max, n2); save();
      if (n2 >= q.items.length) next(); else goSub(n2);
    });
  }

  function question() {
    if (L.question.type === 'match') return matchQ();
    const q = L.question;
    let left = 3, qdone = false;
    // The question is what the child must look at: big, on the left (top in portrait); the answers on the right.
    view.innerHTML = qHead() + `<div class="duo think-duo"><section class="card qprompt"><div class="qstar" id="tries"></div><h1 class="qtext">${esc(q.q)}</h1></section>
      <div class="opts ${q.options.every(o => speakerByName[o]) ? 'people' : ''}">${q.options.map((o, i) => `<button class="opt" data-i="${i}">${
        speakerByName[o] ? who(speakerByName[o], 'big') : HAN.test(o) ? `<span class="zh">${esc(o)}</span>` : esc(o)}</button>`).join('')}</div></div>`;
    const showLeft = () => { $('#tries').innerHTML = starRow(left); };
    showLeft();
    view.querySelectorAll('.opt').forEach(b => b.onclick = () => {
      if (b.classList.contains('wrong') || qdone) return;
      const ok = +b.dataset.i === q.answer;
      b.classList.add(ok ? 'right' : 'wrong'); chime(ok);
      if (ok) { qdone = true; if (!st.qTries) st.qRight = true; save(); if (!got.has('q')) { gotAdd('q'); award($('#tries').querySelectorAll('.stars .on')); } setTimeout(next, 1100 + left * 720); }
      else { st.qTries++; left = Math.max(0, left - 1); showLeft(); }
    });
  }

  // Match: tap a picture/word on the left, then its partner on the right (either order). Right pairs get a line.
  function matchQ() {
    const q = L.question, P = q.pairs;
    let left = 3, sel = null, matched = 0;
    const item = (x, side, k) => `<button class="mt-i ${speakerByName[x] ? 'pic' : ''}" data-side="${side}" data-k="${k}">${
      speakerByName[x] ? who(speakerByName[x], 'big') : HAN.test(x) ? `<span class="zh">${esc(x)}</span>` : esc(x)}</button>`;
    let order = P.map((_, k) => k); do order.sort(() => Math.random() - 0.5); while (P.length > 1 && order.every((k, i) => k === i));
    view.innerHTML = qHead() + `<section class="qprompt wide"><h1 class="qtext">${esc(q.q)}</h1><div class="qstar" id="tries"></div></section>
      <div class="match" id="mt"><svg class="mt-lines" aria-hidden="true"></svg>
        <div class="mt-col">${P.map((p, k) => item(p[0], 'l', k)).join('')}</div>
        <div class="mt-col">${order.map(k => item(P[k][1], 'r', k)).join('')}</div>
        ${S.seenMatchHint ? '' : '<span class="hand" aria-hidden="true">👆</span>'}</div>`;
    const box = $('#mt'), svg = box.querySelector('svg');
    const showLeft = () => { $('#tries').innerHTML = starRow(left); };
    const el = (side, k) => box.querySelector(`[data-side="${side}"][data-k="${k}"]`);
    const draw = () => {
      if (!box.isConnected) return removeEventListener('resize', draw);
      const r0 = box.getBoundingClientRect(); svg.setAttribute('viewBox', `0 0 ${r0.width} ${r0.height}`);
      svg.innerHTML = [...box.querySelectorAll('[data-side="l"].ok')].map(a => {
        const b = el('r', a.dataset.k), ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        return `<line x1="${ra.right - r0.left}" y1="${ra.top + ra.height / 2 - r0.top}" x2="${rb.left - r0.left}" y2="${rb.top + rb.height / 2 - r0.top}"/>`;
      }).join('');
    };
    addEventListener('resize', draw);
    showLeft();
    const hand = box.querySelector('.hand');
    if (hand) {                                                           // first time only: a finger shows "this one … then that one"
      const a = el('l', 0), b2 = el('r', 0), r0 = box.getBoundingClientRect(), ra = a.getBoundingClientRect(), rb = b2.getBoundingClientRect();
      hand.animate([
        { transform: `translate(${ra.left - r0.left + ra.width / 2}px, ${ra.top - r0.top + ra.height / 2}px)`, opacity: 0 },
        { transform: `translate(${ra.left - r0.left + ra.width / 2}px, ${ra.top - r0.top + ra.height / 2}px)`, opacity: 1, offset: .2 },
        { transform: `translate(${rb.left - r0.left + rb.width / 2}px, ${rb.top - r0.top + rb.height / 2}px)`, opacity: 1, offset: .8 },
        { transform: `translate(${rb.left - r0.left + rb.width / 2}px, ${rb.top - r0.top + rb.height / 2}px)`, opacity: 0 }], { duration: 1800, iterations: 2 }).onfinish = () => hand.remove();
      S.seenMatchHint = true; save();
    }
    box.querySelectorAll('.mt-i').forEach(b => b.onclick = () => {
      if (b.classList.contains('ok')) return;
      box.querySelector('.hand')?.remove();
      const side = b.dataset.side, k = +b.dataset.k;
      if (!sel || sel.side === side) { box.querySelectorAll('.mt-i.sel').forEach(x => x.classList.remove('sel')); sel = { side, k }; b.classList.add('sel'); return; }
      const other = el(sel.side, sel.k); other.classList.remove('sel');
      if (sel.k === k) {
        b.classList.add('ok'); other.classList.add('ok'); sel = null; matched++; chime(true); draw();
        if (matched === P.length) {
          if (!st.qTries) st.qRight = true; save();
          if (!got.has('q')) { gotAdd('q'); award($('#tries').querySelectorAll('.stars .on')); }
          setTimeout(() => { removeEventListener('resize', draw); next(); }, 1300 + left * 720);
        }
      } else {
        sel = null; chime(false); st.qTries++; left = Math.max(0, left - 1); showLeft();
        [b, other].forEach(x => { x.classList.remove('bad'); void x.offsetWidth; x.classList.add('bad'); });
      }
    });
  }

  // Done: stars and the new characters on the left; next lesson / home on the right. Numbers for adults go to the parent report.
  function done() {
    if (!cur.result) {
      const lines = st.best.map(b => b?.pct ?? 0);
      const shadowPct = Math.round(lines.reduce((a, b) => a + b, 0) / lines.length);
      const quizPct = st.quizTotal ? Math.round(st.quizPts / st.quizTotal * 100) : 0;
      const total = Math.round(shadowPct * 0.6 + quizPct * 0.3 + (st.qRight ? 10 : 0));
      const stars = total >= 85 ? 3 : total >= 60 ? 2 : 1;
      const prev = S.done[L.id];
      S.done[L.id] = { stars: Math.max(stars, prev?.stars || 0), best: Math.max(total, prev?.best || 0), last: total, ts: Date.now(), shadow: shadowPct, check: quizPct };
      const newOnes = L.newChars.map(([c]) => c).filter(c => !S.learned.includes(c));
      S.learned.push(...newOnes); L.newChars.forEach(([c]) => srsAdd(c));
      const d = dayRec(); d.lessons++; d.secs += Math.round((Date.now() - cur.started) / 1000); d.scores.push(shadowPct);
      const t = today();
      if (S.streak.last !== t) {
        const y = new Date(Date.now() - 864e5).toLocaleDateString('en-CA');
        S.streak.n = S.streak.last === y ? S.streak.n + 1 : 1; S.streak.last = t;
      }
      S.streak.best = Math.max(S.streak.best || 0, S.streak.n);
      cur.result = { stars, newOnes, goalJustMet: d.lessons === S.settings.goal };
      cur.finished = true; save(); renderStats(); chime(true);
    }
    const { stars, newOnes } = cur.result;
    const earned = cur.result.earned ??= Math.max(0, S.gems.total - (cur.g0 ?? S.gems.total)); save();
    const nextL = C.lessons[C.lessons.indexOf(L) + 1];
    const row = (ic, big, small) => `<li>${ic}<b>${big}</b><small>${small}</small></li>`;
    view.innerHTML = todayBar() + `<div class="duo done-duo"><section class="card done">
        <span class="pop big-stars">${starRow(stars)}</span>
        ${newOnes.length ? `<div class="collected">${newOnes.map(c => `<button data-c="${esc(c)}" aria-label="${esc(c)}">${tzg(c)}</button>`).join('')}</div>` : ''}
      </section>
      <div class="done-ops"><h1 class="cheer">${['', 'Good job!', 'Great job!', 'Amazing!'][stars]}</h1>
        <ul class="achv">
          ${row(ICON.book, `+${newOnes.length}`, `new characters · ${S.learned.length} in all`)}
          ${row(ICON.star, `+${earned}`, 'stars')}
          ${row(ICON.flame, S.streak.n, S.streak.n === 1 ? 'day in a row' : 'days in a row')}
        </ul>
        <div class="done-btns"><button class="btn ghost" data-go="#home"><svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z"/></svg>Home</button>
          ${nextL ? `<button class="btn" id="nextL" data-go="#lesson-${nextL.id}">${esc(nextL.title)} ${ICON.chev}</button>` : ''}</div></div></div>`;
    view.querySelectorAll('.collected button').forEach(b => b.onclick = () => speak(cueFor(b.dataset.c)));
    nudge($('#nextL'));
  }
}


/* ---------- daily review: due characters (spaced), then read 1–2 old sentences on your own before hearing them ---------- */
function review(then, subArg) {
  then = then || 'home';
  const base = `#review/${then}`;
  let R = S.rv;
  if (!R || R.day !== today()) {
    const chars = dueChars().slice(0, S.settings.review || 8);
    const learned = new Set(S.learned), dueSet = new Set(chars);
    // sentences from finished lessons that use only learned characters; prefer ones with characters due today
    const lines = C.lessons.filter(L => S.done[L.id]).flatMap(L => L.lines.map((l, li) => ({ l, lid: L.id, li }))).filter(x => x.l.tokens.every(t => !t.py || learned.has(t.c)));
    const reads = shuffle(lines).sort((a, b) => b.l.tokens.filter(t => dueSet.has(t.c)).length - a.l.tokens.filter(t => dueSet.has(t.c)).length).slice(0, lines.length > 3 ? 2 : 1);
    R = S.rv = { day: today(), chars, right: 0, max: 0, at: 0,
      items: [...chars.map((c, k) => ({ t: 'c', c, dir: k % 2 && AUDIO[c] ? 'see' : 'hear', again: false })), ...reads.map(x => ({ t: 'r', lid: x.lid, li: x.li }))] };
    save();
  }
  const pool = S.learned.length >= 6 ? S.learned : C.units[0].chars;
  if (!R.items.length) { S.reviewDay = today(); save(); history.replaceState(history.state, '', '#' + then); return route(); }
  // Pages: each question, each sentence, then the finish page. Back = the page before.
  let k = subArg == null ? R.at : Math.max(0, Math.min(subArg, R.max));
  if (subArg !== k) history.replaceState(history.state, '', `${base}/${k}`);
  R.at = k; save();
  const ahead = () => { stopSound(); const n2 = k + 1; R.max = Math.max(R.max, n2); save(); go(`${base}/${n2}`); };
  const firsts = R.items.filter(x => !x.again), total = firsts.length;
  const pos = Math.min(total, R.items.slice(0, k + 1).filter(x => !x.again).length);
  const headR = () => stepHead(firsts.map((_, i) => i < pos - 1 ? 'done' : i === pos - 1 ? 'now' : ''), 'Daily review', 'Warm-up', `${pos}/${total}`);
  const toLesson = then.startsWith('lesson-');
  const it = R.items[k];
  if (!it) {                                                            // finish page
    S.reviewDay = today(); save(); chime(true);
    view.innerHTML = todayBar() + `<div class="duo done-duo"><section class="card done"><div class="big pop">${R.right}/${R.chars.length}</div>
        <div class="collected">${R.chars.map(c => `<button data-c="${esc(c)}" aria-label="${esc(c)}">${tzg(c)}</button>`).join('')}</div></section>
      <div class="done-ops"><button class="btn wide big" id="rvGo" data-go="#${then}">${toLesson ? `${esc(lessonById[then.slice(7)]?.title || 'Lesson')} ${ICON.chev}` : 'Home'}</button></div></div>`;
    view.querySelectorAll('.collected button').forEach(b => b.onclick = () => speak(cueFor(b.dataset.c)));
    return nudge($('#rvGo'));
  }
  if (it.t === 'c') {
    view.innerHTML = headR() + '<div id="cq"></div>';
    charQuestion($('#cq'), it.c, it.dir, pool, { star: !it.again && it.ok == null }).then(ok => {
      if (!$('#cq')) return;
      if (it.ok == null) {
        it.ok = ok;
        if (!it.again) { srsMark(it.c, ok); if (ok) R.right++; else R.items.splice(R.items.findIndex(x => x.t === 'r') < 0 ? R.items.length : R.items.findIndex(x => x.t === 'r'), 0, { t: 'c', c: it.c, dir: 'hear', again: true }); }
      }
      ahead();
    });
    return;
  }
  // Cold read: read it yourself first (mic), and only then may you hear it.
  const ln = lessonById[it.lid]?.lines[it.li]; if (!ln) return ahead();
  view.innerHTML = headR() + `<section class="card shadow-card cold">
      <div class="sc-l"><div class="lineno">${who(ln.s, 'inline')}<button class="tog" id="pyH" aria-pressed="false" aria-label="Show pinyin">pīn</button></div>
      <div id="txt" class="hidepy">${zhHtml(ln.tokens)}</div>
      <div class="score" id="sc"></div></div>
      <div class="sc-r"><div class="controls">
        <button class="round listen locked" id="say" aria-disabled="true" data-why="Read it yourself first" aria-label="Listen">${ICON.speaker}<small>Listen</small></button>${micHtml()}
        <button class="round go" id="go" aria-label="Next">${ICON.chev}<small>Next</small></button></div>
      <div class="progress" id="pg" hidden><i></i></div></div></section>`;
  let helped = false;
  $('#pyH').onclick = e => { helped = true; $('#txt').classList.remove('hidepy'); e.currentTarget.setAttribute('aria-pressed', 'true'); };
  $('#say').onclick = () => { if (!$('#say').classList.contains('locked')) speakLineHL(ln, $('#txt')); };
  $('#go').onclick = () => { if (recording) recording.stop(); ahead(); };
  $('#mic').onclick = async () => {
    const r = await listenOnce({ mic: $('#mic'), hint: { set textContent(t) { if (/blocked|No microphone|could not|failed/.test(t)) toast(t); } }, pg: $('#pg'), maxSecs: 3 + ln.tokens.length * 0.6, prompt: '' });
    if (!r) { nudge($('#mic')); return; }
    const res = score(ln.tokens, r.text);
    $('#txt').innerHTML = zhHtml(ln.tokens, res.marks); $('#txt').classList.remove('hidepy');
    $('#sc').innerHTML = `<span class="pop">${starRow(res.stars)}</span>`;
    chime(res.stars >= 2);
    if (!it.scored && res.stars && !helped) { it.scored = true; save(); setTimeout(() => award($('#sc').querySelectorAll('.stars .on')), 450); }
    ln.tokens.filter(t => t.py).forEach((t, j) => { if (res.marks[j] === 'miss') srsMark(t.c, false); });
    unlock($('#say'));
    setTimeout(() => speakLineHL(ln, $('#txt')).then(() => nudge($('#go'))), 700);
  };
  nudge($('#mic'));
}

/* ---------- character collection ---------- */
function chars() {
  const lit = new Set(S.learned);
  view.innerHTML = `<h1>All characters <small class="count">${lit.size}/${C.chars.length}</small></h1>
    ${C.units.map(u => `<h2>Unit ${u.n}</h2><div class="book">${u.chars.map(c => `<button class="${lit.has(c) ? '' : 'off'}" data-c="${esc(c)}" aria-label="${esc(c)}">${tzg(c)}<small class="py">${esc(charPy[c] || '')}</small>${fixBtn(c, c)}</button>`).join('')}</div>`).join('')}`;
  view.querySelectorAll('.book button').forEach(b => b.onclick = () => { speak(cueFor(b.dataset.c)); b.classList.remove('say'); void b.offsetWidth; b.classList.add('say'); });
}

/* ---------- parent report: data for adults ---------- */
function parent() {
  const days = [...Array(7)].map((_, i) => new Date(Date.now() - (6 - i) * 864e5).toLocaleDateString('en-CA'));
  const recs = days.map(d => S.days[d] || { lessons: 0, secs: 0, scores: [] });
  const maxL = Math.max(S.settings.goal, ...recs.map(r => r.lessons));
  const allScores = recs.flatMap(r => r.scores);
  const avg = allScores.length ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length) : '–';
  const weak = Object.entries(S.misses).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c]) => c);
  const mins = Math.round(recs.reduce((a, r) => a + r.secs, 0) / 60);
  const doneL = C.lessons.filter(L => S.done[L.id]);
  view.innerHTML = `<h1>Parent report</h1><p class="sub">Last 7 days on this device.</p>
    <div class="kpis"><div><b>${recs.reduce((a, r) => a + r.lessons, 0)}</b><small>lessons</small></div><div><b>${mins}</b><small>minutes</small></div><div><b>${avg}${avg === '–' ? '' : '%'}</b><small>avg shadowing</small></div><div><b>${S.streak.n}</b><small>day streak (best ${S.streak.best || S.streak.n})</small></div></div>
    <section class="card"><div class="bars">${recs.map((r, i) => `<div class="bar"><span>${new Date(days[i] + 'T12:00').toLocaleDateString('en', { weekday: 'short' })}</span><div><i style="width:${(r.lessons / maxL * 100).toFixed(0)}%"></i></div><span>${r.lessons} · ${Math.round(r.secs / 60)} min</span></div>`).join('')}</div></section>
    ${S.placement ? `<h2>Level test</h2><p class="sub">Start at level L${S.placement.level} · ${new Date(S.placement.ts).toLocaleDateString()}</p>` : ''}
    <h2>Characters</h2><p class="sub">${S.learned.length} of ${C.chars.length} collected · ${dueChars().length} due for review${S.reviewDay === today() ? ' (today’s review done)' : ''}</p>
    <h2>Needs practice</h2><p class="${weak.length ? 'weak' : 'sub'}">${weak.length ? esc(weak.join('')) : 'Nothing yet.'}</p>
    ${doneL.length ? `<h2>Lessons</h2><section class="card"><table class="rep"><thead><tr><th>Lesson</th><th>Stars</th><th>Shadowing</th><th>Character check</th><th>Last</th></tr></thead><tbody>
      ${doneL.map(L => { const r = S.done[L.id]; return `<tr><td>${esc(L.id)} ${esc(L.title)}</td><td>${starRow(r.stars)}</td><td>${r.shadow ?? '–'}${r.shadow == null ? '' : '%'}</td><td>${r.check ?? '–'}${r.check == null ? '' : '%'}</td><td>${new Date(r.ts).toLocaleDateString()}</td></tr>`; }).join('')}
      </tbody></table></section>` : ''}
    <p class="note">Audio is never uploaded.</p>`;
}

/* ---------- settings ---------- */
function settings() {
  const ms = S.mic?.ok ? ['ok', `Works · checked ${new Date(S.mic.ts).toLocaleDateString()}`] : ['bad', 'Not checked on this device yet'];
  view.innerHTML = `<h1>Settings</h1>
    <section class="card">
      <div class="field"><span><b>Microphone and speech checker</b><br><span class="sub mstat ${ms[0]}">${ms[1]}</span></span><button class="pill" id="micT">Check</button></div>
      <div class="field"><span><b>Daily goal</b><br><span class="sub">Lessons per day</span></span>
        <select id="goal">${[1, 2, 3, 4].map(n => `<option ${n === S.settings.goal ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="field"><span><b>Daily review</b><br><span class="sub">Old characters reviewed before the day's first lesson</span></span>
        <select id="rev">${[[0, 'Off'], [5, '5 a day'], [8, '8 a day'], [12, '12 a day']].map(([v, t]) => `<option value="${v}" ${v === S.settings.review ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><span><b>Show pinyin</b><br><span class="sub">Turn off when your child is ready</span></span>
        <button class="switch" id="py" role="switch" aria-checked="${S.settings.pinyin}" aria-label="Show pinyin"></button></div>
      <div class="field"><span><b>Show English meaning</b></span>
        <button class="switch" id="mn" role="switch" aria-checked="${S.settings.meaning}" aria-label="Show English meaning"></button></div>
      <div class="field"><span><b>Voice speed</b></span>
        <select id="rate"><option value="0.65" ${S.settings.rate < 0.7 ? 'selected' : ''}>Slow</option><option value="0.8" ${S.settings.rate >= 0.7 && S.settings.rate < 0.9 ? 'selected' : ''}>Normal</option><option value="1" ${S.settings.rate >= 0.9 ? 'selected' : ''}>Natural</option></select></div>
      <div class="field"><span><b>Reset progress</b><br><span class="sub">Clears stars, streak and report</span></span><button class="pill" id="reset">Reset</button></div>
    </section>`;
  $('#micT').onclick = () => micCheck();
  $('#goal').onchange = e => { S.settings.goal = +e.target.value; save(); };
  $('#rev').onchange = e => { S.settings.review = +e.target.value; save(); };
  $('#rate').onchange = e => { S.settings.rate = +e.target.value; save(); speak('你好'); };
  $('#py').onclick = e => { S.settings.pinyin = !S.settings.pinyin; save(); setPy(); e.currentTarget.setAttribute('aria-checked', S.settings.pinyin); };
  $('#mn').onclick = e => { S.settings.meaning = !S.settings.meaning; save(); e.currentTarget.setAttribute('aria-checked', S.settings.meaning); };
  $('#reset').onclick = e => {
    if (e.currentTarget.dataset.sure) { S = blank(); save(); renderStats(); setPy(); toast('Progress cleared'); family('settings'); }
    else { e.currentTarget.dataset.sure = 1; e.currentTarget.textContent = 'Tap again to confirm'; }
  };
}


/* ---------- progress planet + badge shop ---------- */
const ISLES = [[110, 318], [196, 352], [286, 322], [322, 246], [292, 168], [214, 124], [128, 146], [84, 222], [168, 232], [252, 238]];
let shopTheme = 'all';
function planetSvg(next) {
  const done = L => !!S.done[L.id];
  const stars = Array.from({ length: 28 }, (_, i) => `<circle cx="${(i * 137) % 400}" cy="${(i * 71) % 70 + 6}" r="${i % 3 ? 1 : 1.8}" fill="#fff" opacity="${.4 + (i % 4) * .15}"/>`).join('');
  const path = 'M' + ISLES.map(([x, y]) => `${x} ${y}`).join(' L');
  const isles = C.units.map((u, k) => {
    const [x, y] = ISLES[k] || [200, 220];
    const ls = C.lessons.filter(L => L.unit === u.n);
    const allDone = ls.length && ls.every(done), isCur = next && next.unit === u.n, open = ls.length > 0;
    const fill = allDone ? '#ffc21a' : isCur ? '#7cc95a' : open ? '#9ad66b' : '#cfc8dc';
    const dots = ls.map((L, j) => {
      const dx = (j - (ls.length - 1) / 2) * 15, cls = done(L) ? 'pd done' : L === next ? 'pd next' : 'pd';
      return `<circle class="${cls}" cx="${x + dx}" cy="${y - 30}" r="5.5" data-go="#lesson-${L.id}"><title>Lesson ${L.id} ${L.title}</title></circle>`;
    }).join('');
    const go = open ? `data-go="#lesson-${(ls.find(L => !done(L)) || ls[0]).id}"` : '';
    return `<g class="isle ${open ? 'open' : 'locked'}" ${go}>
      <ellipse cx="${x}" cy="${y + 5}" rx="31" ry="19" fill="${open ? '#5a9e46' : '#a59cb8'}"/>
      <ellipse cx="${x}" cy="${y}" rx="31" ry="19" fill="${fill}"/>
      <circle cx="${x}" cy="${y}" r="11" fill="#fff" opacity=".92"/>
      <text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="13" font-weight="800" fill="#2b1b3d">${u.n}</text>
      ${open ? '' : `<path d="M${x + 18} ${y - 12}h10v8h-10zM${x + 20} ${y - 12}v-3a3 3 0 0 1 6 0v3" fill="none" stroke="#6b5d7a" stroke-width="2"/>`}
      <title>Unit ${u.n}: ${u.chars.filter(c => S.learned.includes(c)).length}/${u.chars.length} characters</title></g>${dots}`;
  }).join('');
  const cur = next ? ISLES[next.unit - 1] : null;
  const rocket = cur ? `<g transform="translate(${cur[0] + 24} ${cur[1] - 58})"><g class="rocket"><path d="M14 2c6 5 8 13 5 24h-10C6 15 8 7 14 2z" fill="#fff"/><circle cx="14" cy="12" r="3.5" fill="#8fd3ff"/><path d="M9 22l-5 5 2-9zM19 22l5 5-2-9z" fill="#e8503a"/><path d="M10 26h8l-4 7z" fill="#ffc21a"/></g></g>` : '';
  return `<svg viewBox="0 0 400 420" role="img" aria-label="Your learning planet">
    <defs><radialGradient id="pl" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8fd3ff"/><stop offset=".6" stop-color="#4aa3df"/><stop offset="1" stop-color="#2f6fb0"/></radialGradient></defs>
    <rect width="400" height="420" rx="24" fill="#1d1d4f"/>${stars}
    <circle cx="350" cy="62" r="16" fill="#ffe08a"/><circle cx="356" cy="58" r="14" fill="#1d1d4f"/>
    <circle cx="200" cy="238" r="178" fill="url(#pl)"/>
    <ellipse cx="200" cy="238" rx="178" ry="178" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="6"/>
    <path d="${path}" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="2 9" stroke-linecap="round" opacity=".8"/>
    ${isles}${rocket}</svg>`;
}
function progress() {
  const next = C.lessons.find(L => !S.done[L.id]);
  const themes = { all: 'All', ...BADGES.themes };
  const list = BADGES.badges.filter(b => shopTheme === 'all' || b.theme === shopTheme).sort((a, b) => a.price - b.price);
  view.innerHTML = `<div class="duo prog-duo"><div class="planet">${planetSvg(next)}</div>
    <div class="prog-r"><div class="pstats">
      <div><b>${ICON.flame}${S.streak.n}</b><small>days</small></div>
      <div><b class="gemnum">${ICON.gem}${S.gems.balance}</b><small>stars</small></div>
      <div><b>${S.learned.length}</b><small>characters</small></div>
    </div>
    <div class="tabs" role="tablist">${Object.entries(themes).map(([k, v]) => `<button role="tab" class="pill ${shopTheme === k ? 'on' : ''}" data-th="${esc(k)}" aria-selected="${shopTheme === k}">${esc(v)}</button>`).join('')}</div>
    <div class="shop">${list.map(b => {
      const own = S.badges.owned.includes(b.id), worn = S.badges.worn === b.id, can = S.gems.balance >= b.price;
      return `<div class="bcard ${own ? 'own' : ''}" data-b="${esc(b.id)}"><img src="${esc(b.img)}" alt=""><b>${esc(b.name)}</b>
        ${own ? `<button class="mini-btn ${worn ? 'on' : ''}" data-wear="${esc(b.id)}">${worn ? 'Wearing' : 'Wear'}</button>`
              : `<button class="mini-btn buy" data-buy="${esc(b.id)}" ${can ? '' : 'disabled'}>${ICON.gem}${b.price}</button>`}</div>`;
    }).join('')}</div></div></div>`;
  view.querySelectorAll('[data-th]').forEach(t => t.onclick = () => { shopTheme = t.dataset.th; progress(); });
  view.querySelectorAll('[data-wear]').forEach(btn => btn.onclick = () => {
    S.badges.worn = S.badges.worn === btn.dataset.wear ? null : btn.dataset.wear; save(); renderStats(); progress();
  });
  view.querySelectorAll('[data-buy]').forEach(btn => btn.onclick = () => {
    const b = badgeById(btn.dataset.buy); if (!b || S.gems.balance < b.price) return;
    const w = document.createElement('div'); w.className = 'sheet-wrap';
    w.innerHTML = `<div class="sheet buy-sheet" role="dialog" aria-modal="true"><img src="${esc(b.img)}" alt=""><h2>Get the ${esc(b.name)} badge?</h2>
      <p class="sub">${ICON.gem}${b.price}</p>
      <div class="row"><button class="btn ghost" data-n>Not now</button><button class="btn" data-y>Get it!</button></div></div>`;
    document.body.appendChild(w);
    w.querySelector('[data-n]').onclick = () => w.remove();
    w.querySelector('[data-y]').onclick = () => {
      S.gems.balance -= b.price; S.badges.owned.push(b.id); S.badges.worn = b.id; save(); w.remove(); renderStats(); progress(); chime(true);
      const card = view.querySelector(`[data-b="${CSS.escape(b.id)}"] img`); card?.animate([{ transform: 'scale(.4) rotate(-30deg)' }, { transform: 'scale(1.3) rotate(10deg)' }, { transform: 'scale(1)' }], { duration: 650, easing: 'ease-out' });
          };
  });
}


/* ---------- admin: manage badges ---------- */
function badgesAdmin() {
  const data = JSON.parse(JSON.stringify(BADGES));
  const uploads = [];
  const themeSel = (v, k) => `<select data-k="theme" ${k}>${Object.entries(data.themes).map(([t, n]) => `<option value="${esc(t)}" ${t === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
  const render = () => {
    view.innerHTML = `<p class="kicker">Admin</p><h1 class="step-title">Manage badges</h1>
      <p class="sub">Change names and prices, remove badges, or add new ones. Children keep badges they already have.</p>
      ${data.badges.map((b, i) => `<div class="ed-row" data-i="${i}"><img class="bthumb" src="${esc(b.local || b.img)}" alt="">
        <label>Name <input data-k="name" value="${esc(b.name)}"></label>${themeSel(b.theme)}
        <label class="price">Price <input data-k="price" type="number" min="1" step="1" value="${b.price}"></label>
        <button class="iconx" data-del="${i}" aria-label="Remove ${esc(b.name)}">✕</button></div>`).join('')}
      <section class="card le-sec"><h2>Add a badge</h2>
        <label>Picture (PNG, JPG or SVG, square, up to 300 KB) <input type="file" id="bImg" accept="image/png,image/jpeg,image/svg+xml"></label>
        <div class="le-grid"><label>Name <input id="bName"></label><label>Theme ${themeSel('culture', 'id="bTheme"')}</label><label>Price <input id="bPrice" type="number" min="1" value="100"></label></div>
        <button class="pill" id="bAdd">+ Add to the list</button></section>
      <p class="status" id="bStatus"></p>
      <div class="actionbar"><button class="btn wide big" id="bSave">Save badges</button><button class="link" data-go="#progress">See the badge shop</button></div>`;
    view.querySelectorAll('.ed-row').forEach(row => {
      const b = data.badges[+row.dataset.i];
      row.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => { b[inp.dataset.k] = inp.dataset.k === 'price' ? Math.max(1, Math.round(+inp.value || 1)) : inp.value.trim() || b[inp.dataset.k]; });
    });
    view.querySelectorAll('[data-del]').forEach(x => x.onclick = () => { data.badges.splice(+x.dataset.del, 1); render(); });
    $('#bAdd').onclick = async () => {
      const f = $('#bImg').files[0], name = $('#bName').value.trim(), price = Math.round(+$('#bPrice').value);
      if (!f || !name || !(price > 0)) { $('#bStatus').textContent = 'Choose a picture, a name and a price.'; return; }
      if (f.size > 300 * 1024) { $('#bStatus').textContent = 'That picture is larger than 300 KB.'; return; }
      const ext = f.type === 'image/svg+xml' ? 'svg' : f.type === 'image/png' ? 'png' : 'jpg';
      const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) + '-' + Date.now().toString(36);
      const bytes = new Uint8Array(await f.arrayBuffer());
      uploads.push({ path: `docs/badges/${id}.${ext}`, bytes });
      data.badges.push({ id, name, theme: $('#bTheme').value, price, img: `badges/${id}.${ext}`, local: URL.createObjectURL(f) });
      render(); $('#bStatus').textContent = `${name} added to the list. Press Save to publish it.`;
    };
    $('#bSave').onclick = async e => {
      const btn = e.currentTarget; btn.disabled = true; $('#bStatus').textContent = 'Saving…';
      const clean = { themes: data.themes, badges: data.badges.map(({ local, ...b }) => b) };
      try { await ADM.saveBadges(clean, uploads); uploads.length = 0; BADGES = { ...clean, badges: data.badges }; renderStats(); $('#bStatus').textContent = 'Saved. Everyone sees the change after the site updates (about 1 minute).'; toast('Badges saved'); }
      catch (err) { $('#bStatus').textContent = 'Saving failed: ' + err.message; }
      btn.disabled = false;
    };
  };
  render();
}

/* ---------- admin ---------- */
const ADMIN_APP = {
  toast, speakKey,
  clipInfo: k => AUDIO[k] ? { file: AUDIO[k], human: HUMAN_TEXTS.has(k), recordKey: Object.keys(HUMAN).find(q => q === k || HUMAN[q].cue === k) } : null,
  human: () => HUMAN, humanFile, recordItems: () => C.record || [],
  playKey: k => AUDIO[k] ? playFile(clipUrl(k), 1) : speak(k), cueFor,
  setHuman: (key, h, charBytes, wordBytes) => {
    HUMAN[key] = h; applyHuman(key, h);
    const url = b => URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' }));
    if (h.cue) LOCAL[h.cue] = url(wordBytes);
    LOCAL[key] = url(charBytes);
  },
  // ASR check of a recorded cue: share of its characters heard (homophones count) and whether the character itself was heard
  checkPhrase: async (samples, sampleRate, phrase, c) => {
    await asrInit(); const r = await recognize(samples, sampleRate);
    const want = [...phrase].filter(x => HAN.test(x)), heard = [...r.text];
    let hit = 0; const left = [...heard];
    for (const w of want) { const k = left.findIndex(x => cost(w, charPy[w] || '', x) <= 0.5); if (k >= 0) { hit++; left.splice(k, 1); } }
    return { text: r.text, pct: want.length ? hit / want.length : 0, charOk: saidChar(c, r.text) };
  },
  // ASR check for a recording of one character: does what was heard contain c (or a homophone)?
  checkChar: async (samples, sampleRate, c) => { await asrInit(); const r = await recognize(samples, sampleRate); return { text: r.text, ok: saidChar(c, r.text) }; },
  charPy: c => charPy[c] || '', units: () => C.units, course: () => C, sceneSvg, speakText: t => speak(t), who: (k, cls) => who(k, cls),
  voiceOf: role => (C.voices || {})[role] ?? '',
  setOverride: (k, v, bytes) => { OVR[k] = v; LOCAL[k] = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })); },
  record: opts => record(opts), isRecording: () => !!recording, stopRecording: () => recording && recording.stop(),
};
ADM.init(ADMIN_APP);
async function lessonEditor(id) {
  const { openLessonEditor } = await import('./lesson-editor.js' + new URL(import.meta.url).search);
  openLessonEditor({ view, C, lessonId: id, overrides: OVR, adm: ADM, toast, back: () => history.back() });
}
async function sceneEditor(L) {
  const { openSceneEditor } = await import('./scene-editor.js' + new URL(import.meta.url).search);
  openSceneEditor({ view, lesson: L, renderScene, KIT, style: C.artStyle || 'flat', toast, back: () => history.back(),
    save: async sc => { await ADM.saveScene(L.id, sc); L.scene = sc; } });
}
function adminPage() {
  if (ADM.isAdmin()) return go('#home');
  view.innerHTML = ADM.signInHtml();
  $('#adminForm').onsubmit = async e => {
    e.preventDefault();
    const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Checking…';
    try { await ADM.signIn($('#tok').value); renderStats(); toast('Admin mode is on'); go('#home'); }
    catch (err) { toast(err.status === 401 ? 'That token is not valid.' : err.message); b.disabled = false; b.textContent = 'Sign in'; }
  };
}

/* ---------- router ---------- */
function route() {
  route.ran = true;
  if (recording) recording.stop();
  stopSound();
  const h = location.hash.slice(1) || 'home';
  $('#backBtn').hidden = h === 'home';
  $('#famBtn').hidden = h !== 'home';
  if (h.startsWith('lesson-') && needReview()) { history.replaceState(history.state, '', '#review/' + h.split('/')[0]); review(h.split('/')[0]); }   // today's review comes first
  else if (h.startsWith('lesson-') && !S.met && !Object.keys(S.done).length && !S.cur && C.people) { history.replaceState(history.state, '', '#people/' + h); people(h); }
  else if (h.startsWith('lesson-') && S.cur?.id !== h.slice(7).split('/')[0] && (lessonById[h.slice(7).split('/')[0]]?.newPeople || []).some(k => !S.metP?.[k] && C.people?.[k])) {
    const L = lessonById[h.slice(7).split('/')[0]]; history.replaceState(history.state, '', '#meet/' + h); people(h, L.newPeople.filter(k => !S.metP?.[k] && C.people?.[k]));
  }
  else if (h.startsWith('meet/')) { const t = h.slice(5), L = lessonById[t.slice(7).split('/')[0]]; people(t, L?.newPeople || []); }
  else if (h.startsWith('people')) people(h.split('/').slice(1).join('/') || '');
  else if (h.startsWith('lesson-')) { const [id, step, sub] = h.slice(7).split('/'); lesson(id, step == null ? null : +step, sub == null ? null : +sub); }
  else if (h.startsWith('review')) { const [, t, sub] = h.split('/'); review(t, sub == null || sub === '' ? null : +sub); }
  else if (h.startsWith('family')) family(h.split('/')[1]);
  else if (['parent', 'lessons', 'chars', 'settings'].includes(h)) family(h === 'parent' ? 'report' : h);
  else if (h === 'admin') adminPage();
  else if (h === 'progress') progress();
  else if (h === 'badges-admin' && ADM.isAdmin()) badgesAdmin();
  else if (h.startsWith('plan') && ADM.isAdmin()) import('./plan-review.js' + new URL(import.meta.url).search).then(m => m.planPage(view, ADMIN_APP, decodeURIComponent(h.split('/')[1] || ''), ADM));
  else if (h.startsWith('record') && ADM.isAdmin()) import('./recorder.js' + new URL(import.meta.url).search).then(m => m.recordPage(view, ADMIN_APP, ADM, decodeURIComponent(h.split('/')[1] || '')));
  else if (h.startsWith('edit-') && ADM.isAdmin() && lessonById[h.slice(5)]) lessonEditor(h.slice(5));
  else if (h.startsWith('scene-') && ADM.isAdmin() && lessonById[h.slice(6)]) sceneEditor(lessonById[h.slice(6)]);
  else home();
  window.scrollTo(0, 0);
}
document.addEventListener('click', e => {           // admin actions: capture phase, so the card/line underneath does not also react
  const f = e.target.closest('[data-fix]');
  if (f) { e.stopPropagation(); e.preventDefault(); stopSound(); ADM.openFix({ key: f.dataset.fix, text: f.dataset.text, role: f.dataset.role }); return; }
}, true);
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) go(g.dataset.go); });
// Back = one step back (the browser's own history: lesson steps are entries). The logo goes home.
let navN = 0;
const markNav = () => { if (history.state?.n == null) history.replaceState({ n: ++navN }, ''); else navN = history.state.n; };   // new entry: one deeper
// The page before this one, worked out from the address (used when the browser has no earlier entry,
// e.g. the app was opened on this page, or the browser dropped old entries — Chrome keeps only 50).
function prevPage(h) {
  let m = h.match(/^#lesson-([\d-]+)\/(\d+)(?:\/(\d+))?$/);
  if (m) { const [, id, st, sub] = m; if (sub > 0) return `#lesson-${id}/${st}/${sub - 1}`; return +st > 0 ? `#lesson-${id}/${st - 1}` : '#home'; }
  m = h.match(/^#review\/([^/]*)\/(\d+)$/);
  if (m && +m[2] > 0) return `#review/${m[1]}/${m[2] - 1}`;
  return '#home';
}
$('#backBtn').onclick = () => {
  const h0 = location.hash;
  const fallback = () => location.replace(prevPage(h0));                // replace, so the browser's own Back keeps working the same way
  if ((history.state?.n || 0) > 0) { history.back(); setTimeout(() => { if (location.hash === h0) fallback(); }, 400); }
  else fallback();
};
window.addEventListener('hashchange', () => { markNav(); route(); });
history.replaceState({ n: 0 }, '');
setPy(); renderStats(); route();
if (!S.mic?.ok && !/^#(admin|record|edit-|scene-|badges)/.test(location.hash)) micCheck({ first: true });
