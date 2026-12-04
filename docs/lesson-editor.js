// Lesson editor (admin mode): edit lines, pinyin, English, example words and the question.
// Checks mirror scripts/build_course.py; the GitHub job "Rebuild course after edit" checks again,
// rebuilds the course and records only the new/changed sentences.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HAN = /[一-鿿]/g;
const hanOf = s => s.match(HAN) || [];

export function openLessonEditor({ view, C, lessonId, overrides, adm, toast, back }) {
  const orig = C.lessons.find(L => L.id === lessonId);
  const clone = L => ({
    id: L.id, unit: L.unit, title: L.title, titlePinyin: L.titlePinyin || '', en: L.en || '',
    lines: L.lines.map(l => ({ s: l.s, zh: l.zh, py: l.py, en: l.en || '' })),
    words: Object.fromEntries(L.newChars.map(n => [n[0], n[1]])),
    question: { type: L.question.type === 'match' ? 'match' : 'choice', q: L.question.q,
      options: [...(L.question.options || ['', ''])], answer: L.question.answer ?? -1,
      pairs: (L.question.pairs || [['Mia', ''], ['Leo', '']]).map(p => [...p]) },
  });
  let ed = clone(orig);
  const citation = Object.fromEntries(C.chars.map(c => [c.c, c.py]));
  const readings = C.readings || {};
  const pinyinOf = ch => citation[ch] || (readings[ch] || [])[0] || '';
  const isPoly = ch => new Set(readings[ch] || []).size > 1 || '不一'.includes(ch);   // 不/一 change tone before other syllables
  const allowed = new Set(C.units.filter(u => u.n <= ed.unit).flatMap(u => u.chars));

  // first appearance of each character across the course, with this lesson's edits in place
  function newCharsByLesson() {
    const seen = new Set(), out = {};
    for (const L of C.lessons) {
      const lines = L.id === ed.id ? ed.lines : L.lines;
      const order = [];
      for (const l of lines) for (const c of hanOf(l.zh)) if (!seen.has(c) && !order.includes(c)) order.push(c);
      order.forEach(c => seen.add(c));
      out[L.id] = order;
    }
    return out;
  }
  const wordsOf = L => Object.fromEntries(L.newChars.map(n => [n[0], n[1]]));

  function check() {
    const errs = [], lineErr = {};
    const add = (i, m) => { (lineErr[i] ||= []).push(m); errs.push(i == null ? m : `Line ${i + 1}: ${m}`); };
    if (!ed.title.trim()) add(null, 'The title is empty.');
    if (hanOf(ed.title).length !== ed.titlePinyin.trim().split(/\s+/).filter(Boolean).length) add(null, 'Title pinyin: one syllable per character.');
    for (const c of hanOf(ed.title)) if (!allowed.has(c)) add(null, `Title uses ${c}, not taught by unit ${ed.unit}.`);
    if (!ed.lines.length) add(null, 'The lesson needs at least one line.');
    ed.lines.forEach((l, i) => {
      const h = hanOf(l.zh), p = l.py.trim().split(/\s+/).filter(Boolean);
      if (!h.length) add(i, 'no Chinese characters.');
      const bad = [...new Set(h.filter(c => !allowed.has(c)))];
      if (bad.length) add(i, `${bad.join('')} not taught by unit ${ed.unit}.`);
      if (h.length !== p.length) add(i, `${h.length} characters but ${p.length} pinyin syllables.`);
      if (!C.speakers[l.s]) add(i, 'choose who says it.');
    });
    const nc = newCharsByLesson();
    for (const c of nc[ed.id]) {
      const w = (ed.words[c] || '').trim();
      if (!w || w === c) add(null, `New character ${c} needs an example word.`);
      else if (!w.includes(c)) add(null, `Example word for ${c} must contain ${c}.`);
    }
    for (const L of C.lessons) if (L.id !== ed.id) {
      const have = wordsOf(L);
      for (const c of nc[L.id]) if (!have[c] || have[c] === c)
        add(null, `${c} would now first appear in lesson ${L.id}, which has no example word for it. Keep ${c} in this lesson, or add it to lesson ${L.id} first.`);
    }
    const q = ed.question;
    if (!q.q.trim()) add(null, 'The question is empty.');
    if (q.type === 'match') {
      if (q.pairs.length < 2 || q.pairs.some(p => !p[0].trim() || !p[1].trim())) add(null, 'The match question needs at least two filled-in pairs.');
      if (new Set(q.pairs.map(p => p[0].trim())).size !== q.pairs.length || new Set(q.pairs.map(p => p[1].trim())).size !== q.pairs.length) add(null, 'The match question has a repeated item.');
    } else {
      if (q.options.filter(o => o.trim()).length < 2 || q.options.some(o => !o.trim())) add(null, 'The question needs at least two filled-in answers.');
      if (!(q.answer >= 0 && q.answer < q.options.length)) add(null, 'Mark the right answer.');
    }
    const taught = new Set(C.lessons.slice(0, C.lessons.findIndex(L => L.id === ed.id) + 1).flatMap(L => nc[L.id] || []));
    const qText = q.type === 'match' ? q.pairs.flat().join('') : q.options.join('');
    const untaught = [...new Set(hanOf(qText).filter(c => !taught.has(c)))];
    if (untaught.length) add(null, `The question uses ${untaught.join(' ')}, not taught by the end of this lesson.`);
    return { errs, lineErr, newChars: nc[ed.id] };
  }

  function pyHint(zh) {
    return hanOf(zh).map(c => isPoly(c) ? `<b title="${'不一'.includes(c) ? 'tone changes (bù/bú, yī/yí/yì)' : 'more than one reading: ' + esc([...new Set(readings[c])].join(' / '))}">${esc(c)}</b>` : esc(c)).join('');
  }
  function render() {
    const { errs, lineErr, newChars } = check();
    const who = s => `<select data-f="s">${Object.entries(C.speakers).map(([k, v]) => `<option value="${k}" ${k === s ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>`;
    view.innerHTML = `<p class="kicker">Admin · Lesson ${esc(ed.id)}</p><h1 class="step-title">Edit the lesson</h1>
    <p class="sub">Characters allowed: units 1–${ed.unit}. Red marks a problem. Characters in <b class="poly">red-brown</b> have more than one reading or change tone (不, 一): check their pinyin.</p>
    <section class="card le-sec"><h2>Title</h2>
      <div class="le-grid"><label>Chinese <input data-t="title" value="${esc(ed.title)}"></label>
      <label>Pinyin <input data-t="titlePinyin" value="${esc(ed.titlePinyin)}"></label>
      <label>English <input data-t="en" value="${esc(ed.en)}"></label></div></section>
    <h2>Lines</h2>
    ${ed.lines.map((l, i) => `<section class="card le-line ${lineErr[i] ? 'bad' : ''}" data-i="${i}">
      <div class="le-top">${who(l.s)}<span class="le-n">Line ${i + 1}</span>
        <button class="mini" data-a="up" ${i ? '' : 'disabled'}>↑</button><button class="mini" data-a="down" ${i < ed.lines.length - 1 ? '' : 'disabled'}>↓</button><button class="iconx" data-a="del" aria-label="Delete line">✕</button></div>
      <label>Chinese <input data-f="zh" value="${esc(l.zh)}" lang="zh"></label>
      <div class="le-py"><label>Pinyin <span class="le-hint">${pyHint(l.zh)}</span><input data-f="py" value="${esc(l.py)}"></label><button class="pill" data-a="auto">Auto pinyin</button></div>
      <label>English <input data-f="en" value="${esc(l.en)}"></label>
      ${lineErr[i] ? `<p class="le-err">${lineErr[i].map(esc).join(' · ')}</p>` : ''}
    </section>`).join('')}
    <button class="pill" data-a="addline">+ Add a line</button>
    <section class="card le-sec"><h2>New characters and example words</h2>
      <p class="sub">Shown on “Meet the characters”; the card says e.g. “这，这个的这”.</p>
      <div class="le-words">${newChars.map(c => `<label><b class="le-c">${esc(c)}</b><input data-w="${esc(c)}" value="${esc(ed.words[c] || '')}" placeholder="word with ${esc(c)}"></label>`).join('') || '<p class="sub">No new characters.</p>'}</div></section>
    <section class="card le-sec"><h2>Question</h2>
      <div class="tabs"><button class="pill ${ed.question.type === 'choice' ? 'on' : ''}" data-qt="choice">Pick one</button><button class="pill ${ed.question.type === 'match' ? 'on' : ''}" data-qt="match">Match pairs</button></div>
      <label>Question (English) <input data-q="q" value="${esc(ed.question.q)}"></label>
      ${ed.question.type === 'match' ? `${ed.question.pairs.map((p, k) => `<div class="le-opt le-pair"><input data-pl="${k}" value="${esc(p[0])}" placeholder="Left ${k + 1}" list="leSpk"><span>↔</span>
        <input data-pr="${k}" value="${esc(p[1])}" placeholder="Right ${k + 1}"><button class="iconx" data-pdel="${k}" aria-label="Remove pair">✕</button></div>`).join('')}
      <datalist id="leSpk">${Object.values(C.speakers).map(v => `<option value="${esc(v.name)}">`).join('')}</datalist>
      <button class="pill" data-a="addpair">+ Add a pair</button><p class="note left">Each row is a right pair; the app mixes up the right side. Use this lesson's words. A speaker's name shows as their picture.</p>`
      : `${ed.question.options.map((o, k) => `<div class="le-opt"><input type="radio" name="ans" data-ans="${k}" ${ed.question.answer === k ? 'checked' : ''} aria-label="Right answer">
        <input data-o="${k}" value="${esc(o)}" placeholder="Answer ${k + 1}"><button class="iconx" data-odel="${k}" aria-label="Remove answer">✕</button></div>`).join('')}
      <button class="pill" data-a="addopt">+ Add an answer</button><p class="note left">Tick the right answer. Use this lesson's words. A speaker's name (Mia, Leo, Mom) shows as their picture.</p>`}</section>
    ${errs.length ? `<div class="le-errs"><b>Fix before saving:</b><ul>${errs.map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
    <p class="status" id="leStatus"></p><div id="leNew"></div>
    <div class="actionbar"><button class="btn wide big" id="leSave" ${errs.length ? 'disabled' : ''}>Save lesson</button>
      <span class="ed-sec"><button class="link" id="leUndo">Undo all changes</button> · <button class="link" id="leBack">Back</button></span></div>`;
    bind();
  }
  // keep typing smooth: update data on input, re-check (re-render) on change/blur
  function bind() {
    view.querySelectorAll('[data-t]').forEach(i => { i.oninput = () => { ed[i.dataset.t] = i.value; }; i.onchange = render; });
    view.querySelectorAll('.le-line').forEach(sec => {
      const l = ed.lines[+sec.dataset.i];
      sec.querySelectorAll('[data-f]').forEach(i => { i.oninput = () => { l[i.dataset.f] = i.value; }; i.onchange = render; });
      sec.querySelector('[data-a="auto"]').onclick = () => { l.py = hanOf(l.zh).map(pinyinOf).join(' '); render(); };
      sec.querySelector('[data-a="del"]').onclick = () => { ed.lines.splice(+sec.dataset.i, 1); render(); };
      sec.querySelector('[data-a="up"]').onclick = () => { const i = +sec.dataset.i; [ed.lines[i - 1], ed.lines[i]] = [ed.lines[i], ed.lines[i - 1]]; render(); };
      sec.querySelector('[data-a="down"]').onclick = () => { const i = +sec.dataset.i; [ed.lines[i + 1], ed.lines[i]] = [ed.lines[i], ed.lines[i + 1]]; render(); };
    });
    view.querySelector('[data-a="addline"]').onclick = () => { ed.lines.push({ s: ed.lines.at(-1)?.s || 'mia', zh: '', py: '', en: '' }); render(); };
    view.querySelectorAll('[data-w]').forEach(i => { i.oninput = () => { ed.words[i.dataset.w] = i.value.trim(); }; i.onchange = render; });
    view.querySelector('[data-q="q"]').oninput = e => { ed.question.q = e.target.value; };
    view.querySelector('[data-q="q"]').onchange = render;
    view.querySelectorAll('[data-o]').forEach(i => { i.oninput = () => { ed.question.options[+i.dataset.o] = i.value; }; i.onchange = render; });
    view.querySelectorAll('[data-ans]').forEach(i => i.onchange = () => { ed.question.answer = +i.dataset.ans; render(); });
    view.querySelectorAll('[data-odel]').forEach(b => b.onclick = () => {
      const k = +b.dataset.odel; ed.question.options.splice(k, 1);
      if (ed.question.answer === k) ed.question.answer = -1; else if (ed.question.answer > k) ed.question.answer--;
      render();
    });
    view.querySelector('[data-a="addopt"]')?.addEventListener('click', () => { ed.question.options.push(''); render(); });
    view.querySelectorAll('[data-qt]').forEach(b => b.onclick = () => { ed.question.type = b.dataset.qt; render(); });
    view.querySelectorAll('[data-pl],[data-pr]').forEach(i => { const k = +(i.dataset.pl ?? i.dataset.pr), j = i.dataset.pl != null ? 0 : 1;
      i.oninput = () => { ed.question.pairs[k][j] = i.value; }; i.onchange = render; });
    view.querySelectorAll('[data-pdel]').forEach(b => b.onclick = () => { ed.question.pairs.splice(+b.dataset.pdel, 1); render(); });
    view.querySelector('[data-a="addpair"]')?.addEventListener('click', () => { ed.question.pairs.push(['', '']); render(); });
    view.querySelector('#leUndo').onclick = () => { ed = clone(orig); render(); };
    view.querySelector('#leBack').onclick = back;
    view.querySelector('#leSave').onclick = save;
  }

  async function save() {
    const { errs, newChars } = check();
    if (errs.length) return render();
    const oldKeys = new Set(orig.lines.map(l => `${l.s}|${l.zh}`));
    const changed = ed.lines.filter(l => !C.audio[`${l.s}|${l.zh}`]);
    const lostFixes = [...oldKeys].filter(k => overrides[k] && !ed.lines.some(l => `${l.s}|${l.zh}` === k));
    if (changed.length || lostFixes.length) {
      const msg = (changed.length ? `These lines will get new recordings:\n${changed.map(l => '• ' + l.zh).join('\n')}\n` : '') +
        (lostFixes.length ? `\nYour hand-fixed recordings for these old lines will no longer be used:\n${lostFixes.map(k => '• ' + k.split('|')[1]).join('\n')}\n` : '');
      if (!await confirmSheet(msg)) return;
    }
    const lesson = {
      id: ed.id, unit: ed.unit, title: ed.title.trim(), titlePinyin: ed.titlePinyin.trim().replace(/\s+/g, ' '), en: ed.en.trim(),
      lines: ed.lines.map(l => ({ s: l.s, zh: l.zh.trim(), py: l.py.trim().replace(/\s+/g, ' '), en: l.en.trim() })),
      newChars: newChars.map(c => [c, ed.words[c].trim()]),
      question: ed.question.type === 'match'
        ? { type: 'match', q: ed.question.q.trim(), pairs: ed.question.pairs.map(p => [p[0].trim(), p[1].trim()]) }
        : { q: ed.question.q.trim(), options: ed.question.options.map(o => o.trim()), answer: ed.question.answer },
      scene: orig.scene,
    };
    const st = view.querySelector('#leStatus'), btn = view.querySelector('#leSave');
    btn.disabled = true; st.textContent = 'Saving…';
    try {
      const nonce = await adm.saveLessonAndRebuild(lesson);
      const t0 = Date.now();
      const res = await adm.waitRebuild(nonce, () => { st.textContent = `Checking and making recordings on GitHub… ${Math.round((Date.now() - t0) / 1000)} s (usually 1–3 min)`; });
      if (!res.ok) { st.textContent = 'The check on GitHub failed: ' + res.error; btn.disabled = false; return; }
      st.textContent = res.newClips.length ? 'Saved. New recordings are ready — listen below. The app shows the change after the site updates (about 1 minute).' : 'Saved. No new recordings were needed. The app shows the change after the site updates (about 1 minute).';
      toast('Lesson saved');
      const box = view.querySelector('#leNew');
      box.innerHTML = res.newClips.map((c, k) => `<div class="cand"><button class="pill" data-play="${k}">▶ Play</button><span><b>${esc(c.text)}</b> <small>${esc(C.speakers[c.role]?.name || 'narrator')}</small></span></div>`).join('');
      box.querySelectorAll('[data-play]').forEach(b => b.onclick = () => adm.playRepoAudio(res.newClips[+b.dataset.play].file));
    } catch (err) { st.textContent = 'Saving failed: ' + err.message; btn.disabled = false; }
  }
  function confirmSheet(text) {
    return new Promise(res => {
      const w = document.createElement('div'); w.className = 'sheet-wrap';
      w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><h2>Save these changes?</h2><pre class="le-confirm">${esc(text)}</pre>
        <div class="row"><button class="btn ghost" data-n>Cancel</button><button class="btn" data-y>Save</button></div></div>`;
      document.body.appendChild(w);
      w.querySelector('[data-y]').onclick = () => { w.remove(); res(true); };
      w.querySelector('[data-n]').onclick = () => { w.remove(); res(false); };
    });
  }
  render();
}
