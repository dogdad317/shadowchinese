// Admin "Course plan": review and edit the whole course plan (course/plan.json, first made by scripts/plan_draft.py).
// Read: plan by level, one lesson's targets, exercises, text and checks; search any character, word or grammar point.
// Edit: change pinyin / English, remove, move or add characters, words, patterns and grammar points. Every change is kept
// in this browser until saved; "Review and save" shows what the changes do to the whole course before saving to GitHub.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tag = g => `${g.hsk ? `<i class="pr-hsk">HSK ${esc(g.hsk)}</i>` : ''}${g.tb ? `<i class="pr-tb">统编${esc(g.tb)}</i>` : ''}`;
const HANRE = /[一-鿿]/;
const DKEY = 'shadowchinese.planDraft';
// Exercise types. auto = made by the app from the lesson's characters / words / text (nothing to write);
// fields = what one question of this type needs. built = the app can show it today (others can be written now, used later).
export const TYPES = {
  meet:         { zh: '认识生字 + 找字', en: 'Meet the characters + Find it', built: true, auto: 'the lesson’s new characters' },
  check:        { zh: '听音选字 / 看字选读音', en: 'Character check', built: true, auto: 'the lesson’s new characters' },
  shadow:       { zh: '影子跟读', en: 'Shadow the text', built: true, auto: 'the lesson text' },
  wordRead:     { zh: '词语认读', en: 'Read the new words', auto: 'the lesson’s new words' },
  question:     { zh: '理解题（单选）', en: 'Comprehension: pick one', built: true, fields: [['q', 'Question (English)'], ['options', 'Options, one per line', 'list'], ['answer', 'Right option (number)', 'num']] },
  match:        { zh: '理解题（配对）', en: 'Comprehension: match pairs', built: true, fields: [['q', 'Question (English)'], ['pairs', 'Pairs, one per line: left = right', 'pairs']] },
  wordMatch:    { zh: '词语配对 / 连线', en: 'Match words (to meanings or words)', fields: [['pairs', 'Pairs, one per line: word = meaning', 'pairs']] },
  wordBuild:    { zh: '看字说词（组词）', en: 'See a character, say a word with it', fields: [['c', 'Character'], ['answers', 'Accepted words, one per line', 'list']] },
  fillWord:     { zh: '选词填空', en: 'Pick the word for the gap', fields: [['s', 'Sentence, gap as ＿'], ['options', 'Options, one per line', 'list'], ['answer', 'Right option (number)', 'num']] },
  reorder:      { zh: '连词成句', en: 'Put the words in order', fields: [['pieces', 'Words in the right order, one per line', 'list']] },
  connector:    { zh: '选关联词', en: 'Pick the linking words', fields: [['s', 'Sentence, gaps as ＿'], ['options', 'Options, one per line', 'list'], ['answer', 'Right option (number)', 'num']] },
  makeSentence: { zh: '造句', en: 'Make a sentence with the pattern', fields: [['pattern', 'Pattern, e.g. 因为……所以……'], ['prompt', 'Prompt for the child'], ['sample', 'A good answer']] },
  fixError:     { zh: '改错', en: 'Find and fix the mistake', fields: [['wrong', 'Sentence with a mistake'], ['right', 'Corrected sentence'], ['why', 'Why (short)']] },
  sentenceOrder:{ zh: '句子排序', en: 'Put the sentences in order', fields: [['sentences', 'Sentences in the right order, one per line', 'list']] },
  reading:      { zh: '段落阅读理解', en: 'Reading comprehension', fields: [['q', 'Question'], ['options', 'Options, one per line', 'list'], ['answer', 'Right option (number)', 'num']] },
  freeTalk:     { zh: '根据主题自由表达', en: 'Talk freely about the topic', fields: [['topic', 'Topic / prompt'], ['hints', 'Helpful words, one per line', 'list']] },
};
const qformHtml = (T, f) => `<div class="pr-qform card">${(T.fields || []).map(([k, label, kind]) => {
  const v = f.q[k]; const val = kind === 'list' ? (v || []).join('\n') : kind === 'pairs' ? (v || []).map(p => p.join(' = ')).join('\n') : (v ?? '');
  return `<label>${esc(label)}${kind === 'list' || kind === 'pairs' ? `<textarea data-f="${k}" data-kind="${kind}" rows="4">${esc(val)}</textarea>` : `<input data-f="${k}" data-kind="${kind || 'text'}" value="${esc(val)}">`}</label>`; }).join('')}
  <div class="row"><button class="btn ghost" id="qX">Cancel</button><button class="btn" id="qOk">Apply</button></div></div>`;
const SPEAKERS = ['mia', 'leo', 'mom', 'dad', 'teacher', 'narrator'];
const textEditor = T => `<div class="pr-ted card">
  <div class="pr-tedh"><label>Title <input data-tt="title" value="${esc(T.title)}"></label><label>Pinyin <input data-tt="titlePinyin" value="${esc(T.titlePinyin)}"></label><label>English <input data-tt="en" value="${esc(T.en)}"></label><label>Preview characters (max 2) <input data-tt="preview" value="${esc((T.preview || []).join(''))}"></label></div>
  ${T.lines.map((ln, k) => `<div class="pr-tl" data-ln="${k}">
    <select data-lf="s">${SPEAKERS.map(x => `<option ${x === ln.s ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <input class="zh" data-lf="zh" value="${esc(ln.zh)}" placeholder="中文">
    <span class="pr-tlpy"><input data-lf="py" value="${esc(ln.py)}" placeholder="pinyin"><button class="pr-qbtn" data-lauto="${k}" title="Make pinyin from the Chinese">Auto</button></span>
    <input data-lf="en" value="${esc(ln.en)}" placeholder="English">
    <span class="pr-tlb"><button class="pr-qbtn" data-lmv="${k}:-1" aria-label="Up">↑</button><button class="pr-qbtn" data-lmv="${k}:1" aria-label="Down">↓</button><button class="pr-qbtn" data-ldel="${k}" aria-label="Remove line">✕</button></span></div>`).join('')}
  <div class="row"><button class="pill" id="lAdd">+ Line</button><span class="sub">Picture: ${esc(T.scene?.alt || '')}</span></div></div>`;
const typeOf = e => TYPES[e.type] || { zh: e.zh || e.type, en: e.en || '', fields: [] };
const qText = (T, q) => (T.fields || []).map(([k, , kind]) => { const v = q[k]; if (v == null || v === '') return '';
  return kind === 'list' ? v.join(' / ') : kind === 'pairs' ? v.map(p => p.join(' = ')).join(' · ') : kind === 'num' ? `✓ ${v}` : v; }).filter(Boolean).join(' — ');
let PLAN = null, DRAFT = null, CHANGES = [], filter = 'all', query = '', editing = false, sel = null, qform = null;   // qform = { ei, qi } (qi = -1: new)

const clone = o => JSON.parse(JSON.stringify(o));
// Text status (course/DESIGN.md 课文状态): a fingerprint of what the child sees; any edit changes it, so an edited text
// drops back to Draft by itself. Same function as scripts/text_hash.py.
export const textHash = T => {
  const s = [T.title, T.titlePinyin, T.en, (T.preview || []).join('')].join('|') + '\n' + T.lines.map(l => [l.s, l.zh, l.py, l.en].join('\t')).join('\n');
  let h = 0x811c9dc5; for (const b of new TextEncoder().encode(s)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, '0');
};
const ST = { draft: 'Draft', reviewed: 'Reviewed', confirmed: 'Confirmed', published: 'Published', changed: 'Changed since publishing' };
const textState = T => { if (!T) return null; const h = textHash(T);
  if (T.published?.hash === h) return 'published';
  if (T.confirmed?.hash === h) return T.published ? 'changed' : 'confirmed';
  if (T.reviewed?.hash === h) return T.published ? 'changed' : 'reviewed';
  return T.published ? 'changed' : 'draft'; };
const keep = () => { try { localStorage.setItem(DKEY, JSON.stringify({ base: PLAN.generated + '|' + (PLAN.savedAt || ''), plan: DRAFT, changes: CHANGES })); } catch (e) { /* full */ } };
const change = text => { CHANGES.push(text); keep(); };

// Everything worked out from a plan: where each target is first taught, what is known by each lesson, checks, level totals.
function derive(P, written, people = {}) {
  const Ls = P.lessons, at = {}, known = [], seen = new Set();
  Ls.forEach((L, i) => {
    L.chars.forEach(g => { at[g.c] ??= i; seen.add(g.c); });
    L.words.forEach(w => { at['w:' + w.w] ??= i; });
    [...L.patterns, ...L.grammar].filter(g => !g.review).forEach(g => { at['g:' + g.id] ??= i; });
    known.push(new Set(seen));
  });
  // where each character appears in lesson texts (recurrence, course/DESIGN.md 复现规则)
  const occ = {};
  Ls.forEach((L, i) => { if (L.text) for (const c of new Set(L.text.lines.flatMap(ln => [...ln.zh]))) if (HANRE.test(c)) (occ[c] ||= []).push(i); });
  const WIN = [[1, 2], [3, 5], [6, 10]];
  // a character is brought back by any part of a lesson: text, new words, exercises; what none of them brings back
  // before its window closes goes into that lesson's warm-up (at most WARM = 6), worked out in lesson order
  const WARM = 6, warm = Ls.map(() => []), back = {};
  const partChars = L => new Set([...(L.text?.lines || []).map(l => l.zh), ...L.words.map(w => w.w),
    ...(L.exercises || []).flatMap(e => [...(e.targets || []), JSON.stringify(e.qs || [])])].join('').match(/[一-鿿]/g) || []);
  Ls.forEach((L, i) => { for (const c of partChars(L)) (back[c] ||= []).push(i); });
  const covered = (c, f, i, w) => (back[c] || []).some(j => j >= f + w[0] && j <= i);
  const lateAt = Ls.map(() => []);
  Ls.forEach((L, i) => {                // fill the warm-up with the characters whose window closes soonest, so they do not pile up
    const cand = [];
    for (const [c, f] of Object.entries(at)) {
      if (c.includes(':') || f >= i) continue;
      const k = i - f, w = WIN.find(([a, b]) => a <= k && k <= b);
      if (w && !covered(c, f, i, w)) cand.push([f + w[1], c]);
    }
    cand.sort((x, y) => x[0] - y[0]);
    for (const [end, c] of cand) {
      if (warm[i].length < WARM) { warm[i].push(c); (back[c] ||= []).push(i); } else if (end === i) lateAt[i].push(c);
    }
  });
  const twice = {};
  Ls.forEach(L => L.chars.forEach(g => { twice[g.c] = (twice[g.c] || 0) + 1; }));
  // text length grows gradually (course/DESIGN.md 课文长度逐渐增加): target rises evenly inside each level
  const LEN = P.config?.textLen || { 0: [20, 60], 1: [60, 100], 2: [100, 140], 3: [140, 180], 4: [180, 220], 5: [220, 260], 6: [260, 300] };
  const byLv = {}; Ls.forEach(L => (byLv[L.level] ||= []).push(L.id));
  const hanN = L => L.text ? L.text.lines.reduce((n, ln) => n + [...ln.zh].filter(c => HANRE.test(c)).length, 0) : null;
  const target = L => { const ids = byLv[L.level], k = ids.indexOf(L.id), [a, b] = LEN[L.level] || [0, 0]; return Math.round(a + (b - a) * (ids.length > 1 ? k / (ids.length - 1) : 0)); };
  let prevN = null;
  const firstSeen = {};                     // where each character first speaks: a card introduces a later character there
  Ls.forEach((L, i) => (L.text?.lines || []).forEach(l => { firstSeen[l.s] ??= i; }));
  const checks = Ls.map((L, i) => {
    const out = [];
    if (i < 10 && L.chars.length > 10) out.push(['bad', `${L.chars.length} new characters (first 10 lessons: at most 10)`]);
    const dup = L.chars.filter(g => twice[g.c] > 1).map(g => g.c);
    if (dup.length) out.push(['bad', `Taught in more than one lesson: ${dup.join('')}`]);
    const late = L.words.filter(w => [...w.w].some(c => !known[i].has(c)));
    if (late.length) out.push(['bad', `Words with characters not taught yet: ${late.map(w => w.w).join(' ')}`]);
    const noPy = [...L.chars.filter(g => !g.py).map(g => g.c), ...L.words.filter(w => !w.py).map(w => w.w)];
    if (noPy.length) out.push(['warn', `No pinyin: ${noPy.join(' ')}`]);
    const noEn = [...L.chars.filter(g => !g.en).map(g => g.c), ...L.words.filter(w => !w.en).map(w => w.w)];
    if (noEn.length) out.push(['warn', `No English: ${noEn.join(' ')}`]);
    if (L.text) {
      const all = L.text.lines.flatMap(ln => [...ln.zh].filter(c => HANRE.test(c)));
      const inTitle = [...(L.text.title || '')].filter(c => HANRE.test(c) && !known[i].has(c) && !(L.text.preview || []).includes(c));
      if (inTitle.length) out.push(['bad', `The title uses characters not taught by here: ${inTitle.join('')}`]);
      const used = new Set(all), pre = new Set(L.text.preview || []);
      const notYet = [...used].filter(c => !known[i].has(c) && !pre.has(c));
      if (notYet.length) out.push(['bad', `The text uses characters not taught by here: ${notYet.join('')} (mark them as preview characters, at most 2)`]);
      if (pre.size > 2) out.push(['warn', `More than 2 preview characters: ${[...pre].join('')}`]);
      const never = [...pre].filter(c => at[c] == null || at[c] <= i);
      if (never.length) out.push(['bad', `Preview characters must be taught in a later lesson: ${never.join('')}`]);
      const once = L.chars.map(g => g.c).filter(c => all.filter(x => x === c).length === 1);
      if (once.length) out.push(['warn', `New characters only once in the text (at least 2): ${once.join('')}`]);
      if (L.level <= 1) {
        const marks = [...new Set(L.text.lines.flatMap(ln => [...ln.zh].filter(c => !HANRE.test(c) && !'，。！？'.includes(c))))];
        if (marks.length) out.push(['bad', `L0–L1 texts use only ，。！？ — found: ${marks.join(' ')}`]);
      }
      const due = [];
      for (const [c, f] of Object.entries(at)) {
        if (c.includes(':') || f >= i) continue;
        const k = i - f, w = WIN.find(([a, b]) => a <= k && k < b); if (!w) continue;
        if (!covered(c, f, i, w)) due.push(c);
      }
      if (lateAt[i].length) out.push(['warn', `Not brought back anywhere in their recurrence window (warm-up already full): ${lateAt[i].join('')}`]);
      if (warm[i].length) out.push(['info', `Warm-up before this lesson brings back: ${warm[i].join('')}`]);
      if (due.length) out.push(['info', `Good to bring back here: ${due.join('')}`]);
      const unused = L.chars.map(g => g.c).filter(c => !used.has(c));
      if (unused.length) out.push(['warn', `New characters not in the text: ${unused.join('')}`]);
      const n = hanN(L), tg = target(L);
      if (Math.abs(n - tg) > 8) out.push(['warn', `Text length ${n} characters; target for this lesson about ${tg} (±8)`]);
      if (prevN != null && Math.abs(n - prevN) > 10) out.push(['warn', `Text length jumps from ${prevN} to ${n} characters (keep within 10 of the previous text)`]);
      prevN = n;
      const unknown = [...new Set(L.text.lines.map(l => l.s))].filter(k => k !== 'narrator' && Object.keys(people).length && !people[k]);
      if (unknown.length) out.push(['bad', `Speaker not in course/characters.json: ${unknown.join(', ')}`]);
      for (const [k, f] of Object.entries(firstSeen)) if (f === i && people[k]?.later) out.push(['info', `New character: ${people[k].name} speaks here for the first time — a card introduces them before this lesson`]);
      if (L.text.lines.some(ln => !ln.zh || !ln.py || !ln.en)) out.push(['warn', 'A line is missing its Chinese, pinyin or English.']);
      const allText = L.text.lines.map(ln => ln.zh).join('');
      const wUnused = L.words.map(w => w.w).filter(w => !allText.includes(w));
      if (wUnused.length) out.push(['warn', `New words not in the text: ${wUnused.join(' ')}`]);
    }
    const T = L.text ? null : written[L.id];
    if (T) {
      const used = new Set(T.lines.flatMap(ln => ln.tokens.filter(t => t.py).map(t => t.c)));
      const notYet = [...used].filter(c => !known[i].has(c));
      out.push(['warn', 'This lesson has a text written before this plan: rewrite it to the plan.']);
      if (notYet.length) out.push(['bad', `The current text uses characters not taught by here: ${notYet.join('')}`]);
    }
    return out;
  });
  const stats = {};
  for (const L of Ls) {
    const v = stats[L.level] ||= { lessons: 0, chars: 0, words: 0, patterns: 0, grammar: 0 };
    v.lessons++; v.chars += L.chars.length; v.words += L.words.length; v.patterns += L.patterns.filter(p => !p.review).length; v.grammar += L.grammar.length;
  }
  return { at, known, checks, stats, occ, warm };
}

export async function planPage(view, app, sub, adm) {
  if (!PLAN) {
    PLAN = await fetch('data/plan.json', { cache: 'no-cache' }).then(r => r.json());
    try {                                                   // unsaved changes from before, if they were made on this same plan
      const d = JSON.parse(localStorage.getItem(DKEY) || 'null');
      if (d && d.base === PLAN.generated + '|' + (PLAN.savedAt || '')) { DRAFT = d.plan; CHANGES = d.changes || []; }
    } catch (e) { /* ignore */ }
    DRAFT ||= clone(PLAN);
  }
  const C = app.course(), written = Object.fromEntries(C.lessons.map(L => [L.id, L]));
  const P = DRAFT, Ls = P.lessons, PEOPLE = C.people || {}, D = derive(P, written, PEOPLE);
  const levels = [...new Set(Ls.map(L => L.level))];
  const idx = id => Ls.findIndex(L => L.id === id);
  const redraw = () => planPage(view, app, sub, adm);

  const row = (L, i) => {
    const ck = D.checks[i], bad = ck.filter(c => c[0] === 'bad').length, warn = ck.filter(c => c[0] === 'warn').length;
    return `<button class="pr-row ${sub === L.id ? 'on' : ''}" data-id="${esc(L.id)}">
      <b class="pr-id">${esc(L.id)}</b><span class="pr-lv">L${L.level}</span>
      <span class="pr-chars zh">${esc(L.chars.map(g => g.c).join(''))}</span>
      <span class="pr-n" title="new characters · words · patterns + grammar">${L.chars.length}·${L.words.length}·${L.patterns.length + L.grammar.length}</span>
      ${L.text ? `<span class="pr-st st-${textState(L.text)}" title="Text: ${ST[textState(L.text)]}">${ST[textState(L.text)].split(' ')[0]}</span>` : '<span></span>'}
      <span class="pr-flag">${bad ? `<i class="bad">${bad}</i>` : ''}${warn ? `<i class="warn">${warn}</i>` : ''}</span></button>`;
  };
  const list = () => {
    const q = query.trim();
    return Ls.map((L, i) => [L, i]).filter(([L]) => (q || filter === 'all' || String(L.level) === filter) &&
      (!q || L.id === q || L.chars.some(g => q.includes(g.c)) || L.words.some(w => w.w.includes(q)) || [...L.patterns, ...L.grammar].some(g => (g.name + g.ex).includes(q))))
      .map(([L, i]) => row(L, i)).join('') || '<p class="sub">Nothing found.</p>';
  };
  const findInfo = () => {
    const q = query.trim(); if (!q) return '';
    const parts = [];
    for (const c of new Set([...q].filter(c => HANRE.test(c)))) {
      const i = D.at[c];
      parts.push(i == null ? `<b class="zh">${esc(c)}</b> is not in the course` :
        `<b class="zh">${esc(c)}</b> taught in <a href="#plan/${Ls[i].id}">${Ls[i].id}</a> (L${Ls[i].level}); in texts of ${(D.occ[c] || []).map(j => `<a href="#plan/${Ls[j].id}">${Ls[j].id}</a>`).join(' ') || '—'}; in words of ${Ls.filter(L => L.words.some(w => w.w.includes(c))).length} lessons`);
    }
    if (q.length > 1 && D.at['w:' + q] != null) parts.push(`word <b class="zh">${esc(q)}</b> taught in <a href="#plan/${Ls[D.at['w:' + q]].id}">${Ls[D.at['w:' + q]].id}</a>`);
    return parts.length ? `<p class="pr-find">${parts.join(' · ')}</p>` : '';
  };

  // the small editor for one selected target (sel = { kind: 'chars'|'words'|'patterns'|'grammar', k: index })
  const editorFor = L => {
    if (!editing || !sel) return '';
    const it = L[sel.kind]?.[sel.k]; if (!it) return '';
    const label = sel.kind === 'chars' ? it.c : sel.kind === 'words' ? it.w : it.name;
    const lessonOpts = Ls.map(x => `<option value="${esc(x.id)}" ${x.id === L.id ? 'selected' : ''}>${esc(x.id)} (L${x.level})</option>`).join('');
    return `<div class="pr-edit card"><b class="${sel.kind === 'chars' || sel.kind === 'words' ? 'zh' : ''}">${esc(label)}</b>
      ${sel.kind === 'chars' || sel.kind === 'words' ? `<label>Pinyin <input id="eP" value="${esc(it.py)}"></label><label>English <input id="eE" value="${esc(it.en)}"></label>` : ''}
      <label>Move to lesson <select id="eM">${lessonOpts}</select></label>
      <div class="row"><button class="btn ghost" id="eDel">Remove</button><button class="btn ghost" id="eX">Close</button><button class="btn" id="eOk">Apply</button></div></div>`;
  };
  const detail = id => {
    const i = idx(id); if (i < 0) return '<p class="sub">Choose a lesson on the left.</p>';
    const L = Ls[i], T = L.text ? null : written[L.id], prev = Ls[i - 1], next = Ls[i + 1];
    const on = (kind, k) => sel && sel.kind === kind && sel.k === k ? 'sel' : '';
    const items = (arr, kind) => arr.map((g, k) => `<li class="${on(kind, k)}" data-pick="${kind}" data-k="${k}"><b>${esc(g.name)}</b>${g.review ? ' <i class="pr-rev">practised again</i>' : ''} <small>HSK ${esc(g.hsk)} · ${esc(g.id)}</small>${g.ex ? `<div class="zh pr-ex">${esc(g.ex)}</div>` : ''}</li>`).join('');
    const add = (kind, ph) => editing ? `<div class="pr-add"><input data-add="${kind}" placeholder="${ph}"><button class="pill" data-addgo="${kind}">Add</button></div>` : '';
    return `<div class="pr-dh"><h2>${esc(L.id)} <small>Level L${L.level} · Unit ${L.unit}</small></h2>
        <span class="pr-nav">${prev ? `<a href="#plan/${prev.id}" aria-label="Previous lesson">‹</a>` : ''}${next ? `<a href="#plan/${next.id}" aria-label="Next lesson">›</a>` : ''}</span></div>
      ${D.checks[i].length ? `<ul class="pr-checks">${D.checks[i].map(([k, t]) => `<li class="${k}">${esc(t)}</li>`).join('')}</ul>` : '<p class="pr-ok">✓ No problems found</p>'}
      ${editorFor(L)}
      <h3>New characters <small>${L.chars.length}</small></h3>
      <div class="pr-chargrid">${L.chars.map((g, k) => `<button class="pr-c ${on('chars', k)}" data-say="${esc(g.c)}" data-pick="chars" data-k="${k}"><span class="zh">${esc(g.c)}</span><small>${esc(g.py)}</small>${g.en ? `<span class="pr-en">${esc(g.en)}</span>` : ''}${g.family ? `<em>${esc(g.family)}</em>` : ''}<span class="pr-tags">${tag(g)}</span></button>`).join('')}</div>
      ${add('chars', 'Characters to add or move here, e.g. 青清')}
      <h3>New words <small>${L.words.length}</small></h3>
      <div class="pr-words">${L.words.map((w, k) => `<button class="${on('words', k)}" data-say="${esc(w.w)}" data-pick="words" data-k="${k}"><span class="zh">${esc(w.w)}</span><small>${esc(w.py)}</small>${w.en ? `<span class="pr-en">${esc(w.en)}</span>` : ''}<span class="pr-tags">${tag(w)}</span></button>`).join('') || '<span class="sub">—</span>'}</div>
      ${add('words', 'Words to add or move here, separated by spaces')}
      <h3>Sentence patterns <small>${L.patterns.length}</small></h3><ul class="pr-g">${items(L.patterns, 'patterns') || '<li class="sub">—</li>'}</ul>
      ${add('patterns', 'Find a pattern or grammar point to move here (name or example)')}
      <h3>Grammar points <small>${L.grammar.length}</small></h3><ul class="pr-g">${items(L.grammar, 'grammar') || '<li class="sub">—</li>'}</ul>
      <h3>Exercises <small>${(L.exercises || []).length} · forms change with the level</small></h3>
      <ol class="pr-ex-list">${(L.exercises || []).map((e, ei) => { const T = typeOf(e), qs = e.qs || []; let tg;
        return `<li class="${T.built ? '' : 'todo'}"><b>${esc(T.zh)}</b> <small>${esc(T.en)}</small>${T.built ? '' : '<i class="pr-todo">not in the app yet</i>'}
          ${editing ? `<span class="pr-exbtn"><button data-exmv="${ei}:-1" aria-label="Up">↑</button><button data-exmv="${ei}:1" aria-label="Down">↓</button><button data-exdel="${ei}" aria-label="Remove">✕</button></span>` : ''}
          ${(tg = ['meet', 'check', 'wordBuild'].includes(e.type) ? L.chars.map(g => g.c) : ['wordRead', 'wordMatch', 'fillWord'].includes(e.type) ? L.words.map(w => w.w) : (e.targets || e.items || [])).length ? `<div class="pr-ex-items">${tg.map(x => `<span class="${HANRE.test(x) && x.length < 6 ? 'zh' : ''}">${esc(x)}</span>`).join('')}</div>` : ''}
          ${T.auto ? `<div class="pr-auto">Made by the app from ${esc(T.auto)}.</div>` : `<ol class="pr-qs">${qs.map((q, qi) => `<li><span class="zh">${esc(qText(T, q))}</span>${editing ? ` <button class="pr-qbtn" data-qed="${ei}:${qi}">Edit</button><button class="pr-qbtn" data-qdel="${ei}:${qi}">✕</button>` : ''}</li>`).join('')}</ol>
            ${qs.length ? '' : '<div class="pr-auto">No questions written yet.</div>'}${editing ? `<button class="pill pr-qadd" data-qadd="${ei}">+ Question</button>` : ''}`}
          ${qform && qform.ei === ei ? qformHtml(T, qform) : ''}</li>`; }).join('')}</ol>
      ${editing ? `<div class="pr-add"><select id="exAddT">${Object.entries(TYPES).map(([k, T]) => `<option value="${k}">${esc(T.zh)} · ${esc(T.en)}${T.built ? '' : ' (not in the app yet)'}</option>`).join('')}</select><button class="pill" id="exAdd">Add exercise</button></div>` : ''}
      <h3>Text, picture and question</h3>
      ${L.text ? (() => { const st = textState(L.text), steps = ['draft', 'reviewed', 'confirmed', 'published'], at = st === 'changed' ? 0 : steps.indexOf(st);
        return `<div class="pr-status"><ol>${steps.map((k, j) => `<li class="${j < at ? 'done' : j === at ? 'now' : ''}">${ST[k]}</li>`).join('')}</ol>
          <p class="sub">${st === 'draft' ? 'Next: independent review (course/TEXT_REVIEW.md). Any edit sends a text back here.'
            : st === 'reviewed' ? `Reviewed ${esc((L.text.reviewed.at || '').slice(0, 10))}${L.text.reviewed.by ? ' by ' + esc(L.text.reviewed.by) : ''}. Read it, then confirm it.`
            : st === 'confirmed' ? 'Confirmed. Publishing to the app comes after the pictures are done.'
            : st === 'published' ? 'This is the version children see.'
            : 'Changed after publishing: children still see the published version until this one is reviewed, confirmed and published.'}</p>
          ${st === 'reviewed' && !editing ? '<button class="btn" id="txOk">Confirm this text</button>' : ''}</div>`; })() : ''}
      ${D.warm[i].length ? `<p class="sub">Warm-up before the lesson (characters whose recurrence window ends here and no part of the lesson brings back): <span class="zh">${esc(D.warm[i].join(''))}</span></p>` : ''}
      ${L.notes ? `<ul class="pr-notes">${L.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      ${L.text && editing ? textEditor(L.text) : L.text ? `<p class="sub">Draft text — <b class="zh">${esc(L.text.title)}</b> ${esc(L.text.titlePinyin)} · ${esc(L.text.en)}${(L.text.preview || []).length ? ` · preview characters: <span class="zh pr-pre">${esc(L.text.preview.join(''))}</span>` : ''}</p>
        <div class="pr-text"><div class="pr-scene">${app.sceneSvg({ scene: L.text.scene })}</div><p class="sub">${esc(L.text.scene.alt || '')}</p>
        <ol class="pr-lines">${L.text.lines.map(ln => `<li>${app.who(ln.s)}<div><span class="zh">${[...ln.zh].map(c => (L.text.preview || []).includes(c) ? `<i class="pr-pre">${esc(c)}</i>` : esc(c)).join('')}</span><small>${esc(ln.py)}</small><small>${esc(ln.en)}</small></div><button class="pr-say" data-say="${esc(ln.zh)}" aria-label="Hear">▶</button></li>`).join('')}</ol></div>`
      : T ? `<p class="sub">Written before this plan (to be rewritten):</p>
        <div class="pr-text"><div class="pr-scene">${app.sceneSvg(T)}</div>
        <ol class="pr-lines">${T.lines.map(ln => `<li>${app.who(ln.s)}<div><span class="zh">${esc(ln.zh)}</span><small>${esc(ln.py || '')}</small><small>${esc(ln.en)}</small></div></li>`).join('')}</ol>
        <div class="pr-q"><b>Question:</b> ${esc(T.question.q)}${T.question.type === 'match'
          ? `<ul>${T.question.pairs.map(([a, b]) => `<li>${esc(a)} ⟷ <span class="zh">${esc(b)}</span></li>`).join('')}</ul><small>Match pairs (all pairs are the answer).</small>`
          : `<ol>${T.question.options.map((o, k) => `<li class="${k === T.question.answer ? 'ans' : ''}"><span class="zh">${esc(o)}</span>${k === T.question.answer ? ' ✓' : ''}</li>`).join('')}</ol>`}</div></div>`
        : '<p class="sub">Not written yet.</p>'}`;
  };

  view.innerHTML = `<div class="pr ${editing ? 'editing' : ''}"><div class="pr-head"><h1>Course plan <span class="badge">${P.draft ? 'Draft' : 'Published'}</span></h1>
      <input id="prQ" type="search" placeholder="Find a character, word or grammar point" value="${esc(query)}">
      <button class="pill ${editing ? 'on' : ''}" id="prEdit">${editing ? 'Done editing' : 'Edit'}</button></div>
    <div class="pr-levels">
      <button class="pr-lvb ${filter === 'all' ? 'on' : ''}" data-lv="all"><b>All</b><small>${Ls.length} lessons</small></button>
      ${levels.map(l => { const s = D.stats[l]; return `<button class="pr-lvb ${filter === String(l) ? 'on' : ''}" data-lv="${l}"><b>L${l}</b>
        <small>${s.lessons} lessons · ${s.chars} 字 · ${s.words} 词 · ${s.patterns + s.grammar} 句/语法</small></button>`; }).join('')}</div>
    <p class="sub pr-src">${esc(P.sources.chars)} · English: CC-CEDICT (CC BY-SA 4.0) · generated ${esc(P.generated)}${P.savedAt ? ` · saved ${esc(P.savedAt.slice(0, 16).replace('T', ' '))}` : ''} · columns: new characters · words · patterns + grammar</p>
    ${findInfo()}
    <div class="pr-duo"><div class="pr-list" id="prL">${list()}</div><aside class="pr-detail card" id="prD">${detail(sub)}</aside></div>
    ${CHANGES.length ? `<div class="pr-bar"><b>${CHANGES.length} unsaved change${CHANGES.length > 1 ? 's' : ''}</b>
      <button class="btn ghost" id="prDiscard">Discard</button><button class="btn" id="prReview">Review and save</button></div>` : ''}</div>`;

  const L = Ls[idx(sub)];
  view.querySelectorAll('.pr-row').forEach(b => b.onclick = () => { sel = null; qform = null; location.hash = '#plan/' + b.dataset.id; });
  view.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { filter = b.dataset.lv; redraw(); });
  view.querySelector('#prEdit').onclick = () => { editing = !editing; sel = null; qform = null; redraw(); };
  view.querySelectorAll('[data-say]').forEach(b => b.addEventListener('click', () => { if (!editing) app.speakText(b.dataset.say); }));
  if (editing) view.querySelectorAll('[data-pick]').forEach(b => b.addEventListener('click', () => { sel = { kind: b.dataset.pick, k: +b.dataset.k }; redraw(); }));
  const q = view.querySelector('#prQ');
  let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { query = q.value; redraw().then(() => { const n = view.querySelector('#prQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 300); };

  // ----- editing a selected target -----
  if (editing && sel && L && L[sel.kind]?.[sel.k]) {
    const it = L[sel.kind][sel.k], name = it.c || it.w || it.name;
    view.querySelector('#eX').onclick = () => { sel = null; redraw(); };
    view.querySelector('#eDel').onclick = () => { L[sel.kind].splice(sel.k, 1); change(`${L.id}: removed ${name}`); sel = null; redraw(); };
    view.querySelector('#eOk').onclick = () => {
      const to = view.querySelector('#eM').value;
      const py = view.querySelector('#eP'), en = view.querySelector('#eE');
      if (py && py.value.trim() !== (it.py || '')) { change(`${L.id}: ${name} pinyin ${it.py || '—'} → ${py.value.trim()}`); it.py = py.value.trim(); }
      if (en && en.value.trim() !== (it.en || '')) { change(`${L.id}: ${name} English → ${en.value.trim()}`); it.en = en.value.trim(); }
      if (to !== L.id) { L[sel.kind].splice(sel.k, 1); Ls[idx(to)][sel.kind].push(it); change(`${name}: moved ${L.id} → ${to}`); }
      sel = null; redraw();
    };
  }
  // ----- adding (or moving here) -----
  view.querySelectorAll('[data-addgo]').forEach(b => b.onclick = () => {
    const kind = b.dataset.addgo, val = view.querySelector(`[data-add="${kind}"]`).value.trim(); if (!val || !L) return;
    if (kind === 'chars') {
      for (const c of new Set([...val].filter(c => HANRE.test(c)))) {
        const from = Ls.find(x => x.chars.some(g => g.c === c));
        if (from === L) continue;
        if (from) { const g = from.chars.splice(from.chars.findIndex(g => g.c === c), 1)[0]; L.chars.push(g); change(`${c}: moved ${from.id} → ${L.id}`); }
        else { L.chars.push({ c, py: app.charPy(c) || '', en: '' }); change(`${L.id}: added ${c} (new to the course)`); }
      }
    } else if (kind === 'words') {
      for (const w of val.split(/[\s,，、]+/).filter(Boolean)) {
        const from = Ls.find(x => x.words.some(y => y.w === w));
        if (from === L) continue;
        if (from) { const y = from.words.splice(from.words.findIndex(y => y.w === w), 1)[0]; L.words.push(y); change(`${w}: moved ${from.id} → ${L.id}`); }
        else { L.words.push({ w, py: '', en: '' }); change(`${L.id}: added word ${w}`); }
      }
    } else {
      const hits = Ls.flatMap(x => ['patterns', 'grammar'].flatMap(k => x[k].map((g, j) => ({ x, k, j, g })))).filter(h => h.x !== L && (h.g.name + h.g.ex + h.g.id).includes(val));
      if (!hits.length) return app.toast('No pattern or grammar point matches “' + val + '”.');
      const h = hits[0]; h.x[h.k].splice(h.j, 1); L[h.k].push(h.g); change(`${h.g.name}: moved ${h.x.id} → ${L.id}`);
    }
    redraw();
  });
  // ----- exercises -----
  if (editing && L) {
    const ex = L.exercises ||= [];
    view.querySelectorAll('[data-exmv]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.exmv.split(':').map(Number), j = i + d; if (j < 0 || j >= ex.length) return; [ex[i], ex[j]] = [ex[j], ex[i]]; change(`${L.id}: exercise ${typeOf(ex[j]).zh} moved ${d < 0 ? 'up' : 'down'}`); qform = null; redraw(); });
    view.querySelectorAll('[data-exdel]').forEach(b => b.onclick = () => { const e = ex.splice(+b.dataset.exdel, 1)[0]; change(`${L.id}: exercise ${typeOf(e).zh} removed`); qform = null; redraw(); });
    view.querySelector('#exAdd')?.addEventListener('click', () => { const t = view.querySelector('#exAddT').value; ex.push({ type: t, built: !!TYPES[t].built, qs: [] }); change(`${L.id}: exercise ${TYPES[t].zh} added`); redraw(); });
    view.querySelectorAll('[data-qadd]').forEach(b => b.onclick = () => { qform = { ei: +b.dataset.qadd, qi: -1, q: {} }; redraw(); });
    view.querySelectorAll('[data-qed]').forEach(b => b.onclick = () => { const [ei, qi] = b.dataset.qed.split(':').map(Number); qform = { ei, qi, q: clone(ex[ei].qs[qi]) }; redraw(); });
    view.querySelectorAll('[data-qdel]').forEach(b => b.onclick = () => { const [ei, qi] = b.dataset.qdel.split(':').map(Number); ex[ei].qs.splice(qi, 1); change(`${L.id}: ${typeOf(ex[ei]).zh} question ${qi + 1} removed`); qform = null; redraw(); });
    view.querySelector('#qX')?.addEventListener('click', () => { qform = null; redraw(); });
    view.querySelector('#qOk')?.addEventListener('click', () => {
      const q = {};
      view.querySelectorAll('.pr-qform [data-f]').forEach(f => {
        const v = f.value.trim(), kind = f.dataset.kind;
        q[f.dataset.f] = kind === 'list' ? v.split('\n').map(x => x.trim()).filter(Boolean)
          : kind === 'pairs' ? v.split('\n').map(x => x.split(/\s*[=＝]\s*/)).filter(p => p[0]).map(p => [p[0].trim(), (p[1] || '').trim()])
          : kind === 'num' ? (parseInt(v, 10) || null) : v;
      });
      const e = ex[qform.ei]; e.qs ||= [];
      if (qform.qi < 0) { e.qs.push(q); change(`${L.id}: ${typeOf(e).zh} question added`); } else { e.qs[qform.qi] = q; change(`${L.id}: ${typeOf(e).zh} question ${qform.qi + 1} edited`); }
      qform = null; redraw();
    });
  }
  // ----- text -----
  if (editing && L && L.text) {
    const T = L.text;
    view.querySelectorAll('[data-tt]').forEach(inp => inp.onchange = () => { const k = inp.dataset.tt; let v = inp.value.trim();
      if (k === 'preview') { v = [...new Set([...v].filter(c => HANRE.test(c)))]; if (v.join('') === (T.preview || []).join('')) return; }
      else if (v === T[k]) return;
      change(`${L.id}: text ${k} → ${Array.isArray(v) ? v.join('') : v}`); T[k] = v; redraw(); });
    view.querySelectorAll('.pr-tl [data-lf]').forEach(inp => inp.onchange = () => {
      const k = +inp.closest('.pr-tl').dataset.ln, f = inp.dataset.lf, v = inp.value.trim(), ln = T.lines[k];
      if (v === ln[f]) return; change(`${L.id}: line ${k + 1} ${f === 's' ? 'speaker' : f} → ${v}`); ln[f] = v; redraw();
    });
    view.querySelectorAll('[data-lauto]').forEach(b => b.onclick = async () => {
      const k = +b.dataset.lauto, ln = T.lines[k];
      const { pinyin } = await import('./vendor/pinyin-pro/index.mjs');
      const py = pinyin(ln.zh.replace(/[^\u4e00-\u9fff]/g, ''), { toneType: 'symbol' });
      if (py !== ln.py) { change(`${L.id}: line ${k + 1} pinyin → ${py}`); ln.py = py; redraw(); }
    });
    view.querySelectorAll('[data-lmv]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.lmv.split(':').map(Number), j = i + d; if (j < 0 || j >= T.lines.length) return; [T.lines[i], T.lines[j]] = [T.lines[j], T.lines[i]]; change(`${L.id}: line ${i + 1} moved ${d < 0 ? 'up' : 'down'}`); redraw(); });
    view.querySelectorAll('[data-ldel]').forEach(b => b.onclick = () => { const k = +b.dataset.ldel; change(`${L.id}: line ${k + 1} removed (${T.lines[k].zh})`); T.lines.splice(k, 1); redraw(); });
    view.querySelector('#lAdd').onclick = () => { T.lines.push({ s: T.lines.at(-1)?.s === 'mia' ? 'leo' : 'mia', zh: '', py: '', en: '' }); change(`${L.id}: line ${T.lines.length} added`); redraw(); };
  }
  view.querySelector('#txOk')?.addEventListener('click', () => { L.text.confirmed = { hash: textHash(L.text), at: new Date().toISOString() }; change(`${L.id}: text confirmed`); redraw(); });
  // ----- save / discard -----
  view.querySelector('#prDiscard')?.addEventListener('click', () => { if (!confirm('Discard all unsaved changes?')) return; DRAFT = clone(PLAN); CHANGES = []; localStorage.removeItem(DKEY); sel = null; redraw(); });
  view.querySelector('#prReview')?.addEventListener('click', () => review());
  function review() {
    const B = derive(PLAN, written, PEOPLE), Ls0 = PLAN.lessons;
    const status = ck => `${ck.filter(c => c[0] === 'bad').length}🔴 ${ck.filter(c => c[0] === 'warn').length}🟡`;
    const touched = Ls.map((L, i) => ({ L, i, j: Ls0.findIndex(x => x.id === L.id) }))
      .filter(({ L, i, j }) => JSON.stringify(L) !== JSON.stringify(Ls0[j]) || status(D.checks[i]) !== status(B.checks[j]));
    const w = document.createElement('div'); w.className = 'sheet-wrap mc-wrap';
    w.innerHTML = `<div class="sheet pr-review" role="dialog" aria-modal="true"><h2>Review changes</h2>
      <h3>${CHANGES.length} change${CHANGES.length > 1 ? 's' : ''}</h3><ol>${CHANGES.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
      <h3>Lessons affected <small>(checks: before → after)</small></h3><table><tr><th>Lesson</th><th>Before</th><th>After</th></tr>${touched.map(({ L, i, j }) =>
        `<tr><td><a href="#plan/${L.id}">${L.id}</a> L${L.level}</td><td>${status(B.checks[j])}</td><td>${status(D.checks[i])}</td></tr>`).join('')}</table>
      <h3>Levels</h3><table><tr><th></th>${levels.map(l => `<th>L${l}</th>`).join('')}</tr>${['chars', 'words', 'patterns', 'grammar'].map(k =>
        `<tr><td>${k}</td>${levels.map(l => { const a = B.stats[l]?.[k] ?? 0, b = D.stats[l][k]; return `<td class="${a !== b ? 'chg' : ''}">${b}${a !== b ? ` <small>(${b > a ? '+' : ''}${b - a})</small>` : ''}</td>`; }).join('')}</tr>`).join('')}</table>
      <h3>Voice to make again</h3>${(() => {
        const lines = Ls.flatMap(L => { const L0 = Ls0.find(x => x.id === L.id), old = new Map((L0?.text?.lines || []).map(l => [l.s + '|' + l.zh, 1]));
          return (L.text?.lines || []).filter(l => l.zh && !old.has(l.s + '|' + l.zh)).map(l => `${L.id} ${l.s}: ${l.zh}`); });
        const cs = Ls.flatMap(L => { const L0 = Ls0.find(x => x.id === L.id), had = new Set((L0?.chars || []).map(g => g.c)); return L.chars.filter(g => !had.has(g.c) && !Ls0.some(x => x.chars.some(h => h.c === g.c))).map(g => g.c); });
        return `<p class="sub">${lines.length ? `${lines.length} new or changed line${lines.length > 1 ? 's' : ''} need a voice clip: ${lines.slice(0, 12).map(esc).join(' · ')}${lines.length > 12 ? ' …' : ''}` : 'No lines changed.'}
          ${cs.length ? `<br>Characters new to the course need a recording (Record characters): <span class="zh">${esc(cs.join(''))}</span>` : ''}</p>`; })()}
      <h3>Children's progress</h3><p class="sub">${(() => { const live = new Set(app.course().lessons.map(L => L.id)); const hit = touched.filter(({ L }) => live.has(L.id) && L.text);
        return hit.length ? `These lessons have a live version in the app; when the plan is put into the app, children who finished them keep every character they collected: ${hit.map(({ L }) => L.id).join(' ')}` : 'The plan is not in the app yet: no child is affected.'; })()}</p>
      <p class="sub" id="rvMsg">Saving writes course/plan.json and docs/data/plan.json in one commit. Lessons already in the app do not change.</p>
      <div class="row"><button class="btn ghost" id="rvBack">Back to editing</button><button class="btn" id="rvSave">Save to GitHub</button></div></div>`;
    document.body.appendChild(w);
    w.querySelectorAll('a').forEach(a => a.addEventListener('click', () => w.remove()));
    w.querySelector('#rvBack').onclick = () => w.remove();
    w.querySelector('#rvSave').onclick = async e => {
      const btn = e.currentTarget, msg = w.querySelector('#rvMsg');
      btn.disabled = true; msg.textContent = 'Saving…';
      try {
        const out = clone(DRAFT); out.savedAt = new Date().toISOString();
        out.stats = Object.fromEntries(Object.entries(D.stats).map(([k, v]) => [String(k), v]));
        await adm.savePlan(out, `Course plan: ${CHANGES.length} change${CHANGES.length > 1 ? 's' : ''}\n\n${CHANGES.slice(0, 40).join('\n')}`);
        PLAN = out; DRAFT = clone(out); CHANGES = []; localStorage.removeItem(DKEY);
        w.remove(); app.toast('Saved. The plan on the site updates in about a minute.'); redraw();
      } catch (err) { btn.disabled = false; msg.textContent = 'Could not save: ' + (err.message || err); }
    };
  }
  if (sub) view.querySelector('.pr-row.on')?.scrollIntoView({ block: 'nearest' });
}
