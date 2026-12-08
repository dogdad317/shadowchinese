// Admin mode: sign in with a GitHub fine-grained token (this repo only; Contents + Actions read/write).
// The token stays in this browser's localStorage and is only ever sent to api.github.com.
// Adds: a "fix sound" button on every clip (new takes via the "Fix one clip" job, or record your own),
// and per-lesson "Regenerate audio" (the "Generate voice clips" job).
const TOKEN_KEY = 'shadowchinese.admin.token';
const OWNER = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : 'dogdad317';
const REPO = location.hostname.endsWith('.github.io') ? (location.pathname.split('/')[1] || 'shadowchinese') : 'shadowchinese';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
let token = null;
try { token = localStorage.getItem(TOKEN_KEY); } catch (e) { /* storage blocked */ }
let app = null;
const sheetAudio = new Audio();                                   // helpers handed over by app.js
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const isAdmin = () => !!token;
export const repoUrl = `https://github.com/${OWNER}/${REPO}`;
export function init(helpers) { app = helpers; }

async function gh(path, opts = {}) {
  const res = await fetch(path.startsWith('http') ? path : API + path, {
    ...opts,
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${opts.token || token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.message || `GitHub error ${res.status}`); e.status = res.status; throw e; }
  return data;
}
const b64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = str => Uint8Array.from(atob(str.replace(/\n/g, '')), c => c.charCodeAt(0));
async function getFile(path) {
  try { const d = await gh(`/contents/${encodeURI(path)}?ref=main`); return { sha: d.sha, bytes: unb64(d.content || '') }; }
  catch (e) { if (e.status === 404) return null; throw e; }
}
async function putFile(path, bytes, message) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const cur = await getFile(path);
    try { return await gh(`/contents/${encodeURI(path)}`, { method: 'PUT', body: JSON.stringify({ message, content: b64(bytes), branch: 'main', ...(cur ? { sha: cur.sha } : {}) }) }); }
    catch (e) { if (e.status !== 409 || attempt) throw e; }          // someone else just wrote: retry once
  }
}
async function deleteFile(path, message) {
  const cur = await getFile(path); if (!cur) return;
  await gh(`/contents/${encodeURI(path)}`, { method: 'DELETE', body: JSON.stringify({ message, sha: cur.sha, branch: 'main' }) });
}
async function markOverride(key) {                    // tells every browser to fetch the new file for this clip
  const path = 'docs/data/audio-overrides.json';
  const cur = await getFile(path);
  const map = cur ? JSON.parse(new TextDecoder().decode(cur.bytes) || '{}') : {};
  map[key] = String(Date.now());
  await putFile(path, new TextEncoder().encode(JSON.stringify(map, null, 1)), `Audio fixed: ${key}`);
  return map[key];
}
/* ---------- several files in ONE commit (Git Data API), retried if someone else commits first ---------- */
async function commitFiles(files, message) {            // files: [{ path, bytes }]
  for (let attempt = 0; attempt < 3; attempt++) {
    const ref = await gh('/git/ref/heads/main');
    const base = await gh(`/git/commits/${ref.object.sha}`);
    const blobs = await Promise.all(files.map(f => gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: b64(f.bytes), encoding: 'base64' }) })));
    const tree = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: base.tree.sha, tree: files.map((f, i) => ({ path: f.path, mode: '100644', type: 'blob', sha: blobs[i].sha })) }) });
    const commit = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message, tree: tree.sha, parents: [ref.object.sha] }) });
    try { await gh('/git/refs/heads/main', { method: 'PATCH', body: JSON.stringify({ sha: commit.sha }) }); return commit.sha; }
    catch (e) { if (e.status !== 422 || attempt === 2) throw e; }   // main moved on: rebuild on top of it
  }
}
// Save one person-recorded reading: the whole cue MP3 (+ the character cut from it) and its entry in human-audio.json, in one commit.
export async function saveHuman(key, entry, charMp3, wordMp3) {
  const path = 'docs/data/human-audio.json';
  const cur = await getFile(path);
  const map = cur ? JSON.parse(new TextDecoder().decode(cur.bytes) || '{}') : {};
  const h = { ...entry, v: String(Date.now()) };
  map[key] = h;
  const sorted = Object.fromEntries(Object.entries(map).sort());
  const files = [{ path: 'docs/audio/' + app.humanFile(key, 'w'), bytes: wordMp3 }, { path, bytes: new TextEncoder().encode(JSON.stringify(sorted, null, 1)) }];
  if (charMp3) files.unshift({ path: 'docs/audio/' + app.humanFile(key, 'c'), bytes: charMp3 });
  await commitFiles(files, `Recorded: ${entry.cue}`);
  return h;
}
export { loadLame };
const dispatch = (workflow, inputs) => gh(`/actions/workflows/${workflow}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs }) });

/* ---------- sign in / out ---------- */
export async function signIn(t) {
  t = t.trim();
  const repo = await gh('', { token: t });
  if (!repo.permissions?.push) throw new Error('This token cannot write to the repository.');
  await gh('/actions/workflows', { token: t });      // needs Actions permission
  token = t; try { localStorage.setItem(TOKEN_KEY, t); } catch (e) { /* session only */ }
}
export function signOut() { token = null; try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ } }

export function signInHtml() {
  return `<h1>Admin sign-in</h1>
  <p class="sub">For the course owner. Admin mode adds “fix sound” buttons and audio/picture tools.</p>
  <section class="card" style="margin-top:14px">
    <ol class="steps-list">
      <li>Open <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">GitHub → new fine-grained token</a>.</li>
      <li>Name it “Shadow Chinese admin”, choose an expiry (e.g. 90 days).</li>
      <li>Repository access: <b>Only select repositories → ${esc(REPO)}</b>.</li>
      <li>Repository permissions: <b>Contents: Read and write</b> and <b>Actions: Read and write</b>.</li>
      <li>Generate the token, copy it and paste it below.</li>
    </ol>
    <form id="adminForm" class="gate">
      <label for="tok" style="font-weight:800">Token</label>
      <input id="tok" type="password" autocomplete="off" spellcheck="false" style="margin:8px 0 12px" placeholder="github_pat_…">
      <button class="btn wide">Sign in</button>
    </form>
    <p class="note" style="text-align:left">The token is kept only in this browser on this device and is sent only to GitHub.</p>
  </section>`;
}
/* ---------- lesson pictures ---------- */
// The scene lives in two files: course/L1_lessons.json (source) and docs/data/course.json (what the app loads).
export async function saveScene(lessonId, scene) {
  const edit = async (path, indent) => {
    const f = await getFile(path); if (!f) throw new Error(path + ' not found');
    const data = JSON.parse(new TextDecoder().decode(f.bytes));
    const L = data.lessons.find(x => x.id === lessonId); if (!L) throw new Error('Lesson ' + lessonId + ' not found');
    L.scene = scene;
    await putFile(path, new TextEncoder().encode(JSON.stringify(data, null, indent) + (indent ? '\n' : '')), `Picture for lesson ${lessonId}`);
  };
  await edit('course/L1_lessons.json', 2);
  await edit('docs/data/course.json', 0);
}

/* ---------- course plan (admin Course plan page) ---------- */
export async function savePlan(plan, message) {
  const enc = o => new TextEncoder().encode(o);
  return commitFiles([{ path: 'course/plan.json', bytes: enc(JSON.stringify(plan, null, 1)) },
                      { path: 'docs/data/plan.json', bytes: enc(JSON.stringify(plan)) }], message);
}

/* ---------- badges ---------- */
// uploads: [{ path: 'docs/badges/x.png', bytes }]
export async function saveBadges(data, uploads) {
  for (const u of uploads) await putFile(u.path, u.bytes, 'New badge image');
  await putFile('docs/data/badges.json', new TextEncoder().encode(JSON.stringify(data, null, 1) + '\n'), 'Badges updated in the app');
}

/* ---------- lesson text (lesson editor) ---------- */
export async function saveLessonAndRebuild(lesson) {
  const path = 'course/L1_lessons.json';
  const f = await getFile(path); if (!f) throw new Error(path + ' not found');
  const data = JSON.parse(new TextDecoder().decode(f.bytes));
  const i = data.lessons.findIndex(x => x.id === lesson.id); if (i < 0) throw new Error('Lesson not found');
  data.lessons[i] = lesson;
  await putFile(path, new TextEncoder().encode(JSON.stringify(data, null, 2) + '\n'), `Lesson ${lesson.id} edited in the app`);
  const nonce = Math.random().toString(36).slice(2, 10);
  await dispatch('rebuild.yml', { nonce });
  return nonce;
}
export async function waitRebuild(nonce, onTick) {
  const t0 = Date.now();
  for (;;) {
    onTick && onTick();
    try {
      const f = await getFile('docs/data/rebuild-status.json');
      if (f) { const st = JSON.parse(new TextDecoder().decode(f.bytes)); if (st.nonce === nonce) return { ok: st.ok, error: st.error || '', newClips: st.newClips || [] }; }
    } catch (e) { /* keep waiting */ }
    if (Date.now() - t0 > 12 * 60e3) throw new Error('No result after 12 minutes. Check the job on GitHub.');
    await new Promise(r => setTimeout(r, 6000));
  }
}
export async function playRepoAudio(file) {
  const f = await getFile('docs/audio/' + file);
  if (f) playBytes(f.bytes);
}

/* ---------- fix one clip ---------- */
let lame = null;
function loadLame() {
  if (lame) return lame;
  lame = new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = new URL('./vendor/lamejs/lame.min.js', import.meta.url).href;
    s.onload = () => res(window.lamejs); s.onerror = () => rej(new Error('Could not load the MP3 encoder'));
    document.head.appendChild(s);
  });
  return lame;
}
function tidy(samples, sr) {                          // trim silence, normalise to a clear level
  let peak = 0; for (const v of samples) peak = Math.max(peak, Math.abs(v));
  const thr = Math.max(0.01, peak * 0.06);
  let a = 0, b = samples.length - 1;
  while (a < b && Math.abs(samples[a]) < thr) a++;
  while (b > a && Math.abs(samples[b]) < thr) b--;
  a = Math.max(0, a - Math.round(0.12 * sr)); b = Math.min(samples.length, b + Math.round(0.2 * sr));
  const g = peak > 0 ? 0.89 / peak : 1;
  return samples.slice(a, b).map(v => v * g);
}
async function toMp3(samples, sr) {
  const L = await loadLame();
  const enc = new L.Mp3Encoder(1, sr, 64);
  const pcm = Int16Array.from(samples, v => Math.max(-32768, Math.min(32767, Math.round(v * 32767))));
  const parts = [];
  for (let i = 0; i < pcm.length; i += 1152) { const o = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (o.length) parts.push(new Uint8Array(o)); }
  const end = enc.flush(); if (end.length) parts.push(new Uint8Array(end));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function playBytes(bytes) { sheetAudio.pause(); sheetAudio.src = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })); sheetAudio.play().catch(() => {}); }

export function openFix({ key, text, role }) {
  const item = app.clipInfo(key);
  if (!item) { app.toast('This sound has no clip file yet.'); return; }
  if (item.human) { app.toast('This is a person’s recording. Re-record it on the “Record characters” page.'); location.hash = '#record/' + encodeURIComponent(item.recordKey || key); return; }
  const stem = item.file.replace(/\.mp3$/, '');
  const roleVoice = app.voiceOf(role);
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Fix this sound">
    <div class="sheet-head"><div><p class="kicker">Fix this sound · ${esc(role)} · voice ${roleVoice}</p><h2 class="sheet-zh">${esc(text)}</h2></div>
      <button class="iconx" data-x aria-label="Close">✕</button></div>
    <button class="pill" data-cur>▶ Current sound</button>
    <h3>Make new versions</h3>
    <div class="fixrow"><label>Say it as <input id="sayAs" placeholder="${esc(text)}" autocomplete="off"></label>
      <label>Voice <input id="fxVoice" inputmode="numeric" placeholder="${roleVoice}" autocomplete="off"></label></div>
    <p class="note left">“Say it as”: type a homophone or other wording to fix a wrong reading; the app still shows the original text.</p>
    <button class="btn" data-gen>Make 3 new versions</button>
    <div id="cands" class="cands"></div>
    <h3>Or record your own</h3>
    <div class="row"><button class="btn ghost" data-rec>● Record</button><button class="btn ghost" data-play disabled>▶ Play back</button><button class="btn" data-save disabled>Save recording</button></div>
    <p class="status" id="fxStatus"></p>
  </div>`;
  document.body.appendChild(wrap);
  const $ = s => wrap.querySelector(s);
  const status = t => { $('#fxStatus').textContent = t; };
  let closed = false, take = null, mp3 = null;
  const close = () => { closed = true; sheetAudio.pause(); if (app.isRecording()) app.stopRecording(); wrap.remove(); };
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-x]')) close(); });
  $('[data-cur]').onclick = () => app.speakKey(key);

  const useBytes = async (bytes, label) => {
    status('Saving…');
    await putFile(`docs/audio/${item.file}`, bytes, `Audio fixed (${label}): ${key}`);
    const v = await markOverride(key);
    app.setOverride(key, v, bytes);
    status('Saved. Everyone hears the new sound after the site updates (about 1 minute).');
  };

  $('[data-gen]').onclick = async (e) => {
    const btn = e.currentTarget; btn.disabled = true;
    const nonce = Math.random().toString(36).slice(2, 10);
    try {
      await dispatch('clip.yml', { key, say_as: $('#sayAs').value.trim(), voice: $('#fxVoice').value.trim(), nonce });
    } catch (err) { status('Could not start the job: ' + err.message); btn.disabled = false; return; }
    const t0 = Date.now();
    const tick = async () => {
      if (closed) return;
      status(`Making 3 versions on GitHub… ${Math.round((Date.now() - t0) / 1000)} s (usually 1–2 min)`);
      let info = null;
      try { const f = await getFile(`docs/candidates/${stem}.json`); if (f) info = JSON.parse(new TextDecoder().decode(f.bytes)); } catch (err) { /* keep polling */ }
      if (info && info.nonce === nonce) return showCands(info);
      if (Date.now() - t0 > 8 * 60e3) { status('No result after 8 minutes. Check the job on GitHub.'); btn.disabled = false; return; }
      setTimeout(tick, 6000);
    };
    tick();
    async function showCands(info) {
      btn.disabled = false;
      status(`Ready${info.sayAs !== info.text ? ` (read as “${info.sayAs}”)` : ''}. Listen and pick one.`);
      const files = await Promise.all(info.candidates.map(c => getFile(`docs/candidates/${c.file}`)));
      $('#cands').innerHTML = info.candidates.map((c, i) => `<div class="cand"><button class="pill" data-p="${i}">▶ Version ${i + 1}</button>
        <small>${c.soundError === 0 ? 'checker heard it exactly' : 'checker: ' + Math.round((1 - c.soundError) * 100) + '% match'}</small>
        <button class="btn" data-u="${i}">Use this</button></div>`).join('');
      $('#cands').querySelectorAll('[data-p]').forEach(b => b.onclick = () => playBytes(files[+b.dataset.p].bytes));
      $('#cands').querySelectorAll('[data-u]').forEach(b => b.onclick = async () => {
        $('#cands').querySelectorAll('button').forEach(x => x.disabled = true);
        try {
          await useBytes(files[+b.dataset.u].bytes, 'new take');
          for (const c of info.candidates) await deleteFile(`docs/candidates/${c.file}`, 'Remove used candidates');
          await deleteFile(`docs/candidates/${stem}.json`, 'Remove used candidates');
        } catch (err) { status('Saving failed: ' + err.message); $('#cands').querySelectorAll('button').forEach(x => x.disabled = false); }
      });
    }
  };

  $('[data-rec]').onclick = async (e) => {
    const btn = e.currentTarget;
    if (app.isRecording()) { app.stopRecording(); return; }
    btn.textContent = '■ Stop'; status('Recording… read it clearly.');
    try {
      const t = await app.record({ maxSecs: 15 });
      const clean = tidy(t.samples, t.sampleRate);
      take = { samples: clean, sampleRate: t.sampleRate };
      mp3 = await toMp3(clean, t.sampleRate);
      $('[data-play]').disabled = false; $('[data-save]').disabled = false;
      status(`Recorded ${(clean.length / t.sampleRate).toFixed(1)} s. Play it back, then save.`);
    } catch (err) { status('Recording failed: ' + err.message); }
    btn.textContent = '● Record again';
  };
  $('[data-play]').onclick = () => mp3 && playBytes(mp3);
  $('[data-save]').onclick = async (e) => {
    const sb = e.currentTarget; sb.disabled = true;
    try { await useBytes(mp3, 'recording'); } catch (err) { status('Saving failed: ' + err.message); sb.disabled = false; }
  };
}
