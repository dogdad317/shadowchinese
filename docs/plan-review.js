// Admin "Course plan": review the whole course plan (course/plan.json, made by scripts/plan_draft.py).
// Version 1 is read-only: plan table by level, one lesson's targets and checks, search for any character, word or grammar point.
const tag = g => `${g.hsk ? `<i class="pr-hsk">HSK ${esc(g.hsk)}</i>` : ''}${g.tb ? `<i class="pr-tb">统编${esc(g.tb)}</i>` : ''}`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let PLAN = null, filter = 'all', query = '';

export async function planPage(view, app, sub) {
  if (!PLAN) PLAN = await fetch('data/plan.json', { cache: 'no-cache' }).then(r => r.json());
  const Ls = PLAN.lessons, C = app.course();
  const written = Object.fromEntries(C.lessons.map(L => [L.id, L]));
  // where each target is first taught
  const at = {}, known = [];
  const seen = new Set();
  Ls.forEach((L, i) => {
    L.chars.forEach(g => { at[g.c] ??= i; seen.add(g.c); });
    L.words.forEach(w => { at['w:' + w.w] ??= i; });
    [...L.patterns, ...L.grammar].forEach(g => { at['g:' + g.id] ??= i; });
    known.push(new Set(seen));
  });
  const checks = (L, i) => {
    const out = [];
    if (i < 10 && L.chars.length > 10) out.push(['bad', `${L.chars.length} new characters (first 10 lessons: at most 10)`]);
    const late = L.words.filter(w => [...w.w].some(c => !known[i].has(c)));
    if (late.length) out.push(['bad', `Words with characters not taught yet: ${late.map(w => w.w).join(' ')}`]);
    const T = written[L.id];
    if (T) {
      const used = new Set(T.lines.flatMap(ln => ln.tokens.filter(t => t.py).map(t => t.c)));
      const notYet = [...used].filter(c => !known[i].has(c));
      out.push(['warn', 'This lesson has a text written before this plan: rewrite it to the plan.']);
      if (notYet.length) out.push(['bad', `The current text uses characters not taught by here: ${notYet.join('')}`]);
    }
    return out;
  };
  const allChecks = Ls.map(checks);
  const levels = [...new Set(Ls.map(L => L.level))];
  const st = PLAN.stats;
  const row = (L, i) => {
    const ck = allChecks[i], bad = ck.filter(c => c[0] === 'bad').length, warn = ck.filter(c => c[0] === 'warn').length;
    return `<button class="pr-row ${sub === L.id ? 'on' : ''}" data-id="${esc(L.id)}">
      <b class="pr-id">${esc(L.id)}</b><span class="pr-lv">L${L.level}</span>
      <span class="pr-chars zh">${esc(L.chars.map(g => g.c).join(''))}</span>
      <span class="pr-n" title="new characters / words / patterns + grammar">${L.chars.length}·${L.words.length}·${L.patterns.length + L.grammar.length}</span>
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
    for (const c of new Set([...q].filter(c => /[一-鿿]/.test(c)))) {
      const i = at[c];
      parts.push(i == null ? `<b class="zh">${esc(c)}</b> is not in the course` :
        `<b class="zh">${esc(c)}</b> taught in <a href="#plan/${Ls[i].id}">${Ls[i].id}</a> (L${Ls[i].level}); in words of ${Ls.filter(L => L.words.some(w => w.w.includes(c))).length} lessons`);
    }
    if (q.length > 1 && at['w:' + q] != null) parts.push(`word <b class="zh">${esc(q)}</b> taught in <a href="#plan/${Ls[at['w:' + q]].id}">${Ls[at['w:' + q]].id}</a>`);
    return parts.length ? `<p class="pr-find">${parts.join(' · ')}</p>` : '';
  };
  const detail = id => {
    const i = Ls.findIndex(L => L.id === id); if (i < 0) return '<p class="sub">Choose a lesson on the left.</p>';
    const L = Ls[i], T = written[L.id], prev = Ls[i - 1], next = Ls[i + 1];
    const items = arr => arr.map(g => `<li><b>${esc(g.name)}</b> <small>HSK ${esc(g.hsk)} · ${esc(g.id)}</small>${g.ex ? `<div class="zh pr-ex">${esc(g.ex)}</div>` : ''}</li>`).join('');
    return `<div class="pr-dh"><h2>${esc(L.id)} <small>Level L${L.level} · Unit ${L.unit}</small></h2>
        <span class="pr-nav">${prev ? `<a href="#plan/${prev.id}" aria-label="Previous lesson">‹</a>` : ''}${next ? `<a href="#plan/${next.id}" aria-label="Next lesson">›</a>` : ''}</span></div>
      ${allChecks[i].length ? `<ul class="pr-checks">${allChecks[i].map(([k, t]) => `<li class="${k}">${esc(t)}</li>`).join('')}</ul>` : '<p class="pr-ok">✓ No problems found</p>'}
      <h3>New characters <small>${L.chars.length}</small></h3>
      <div class="pr-chargrid">${L.chars.map(g => `<button class="pr-c" data-say="${esc(g.c)}"><span class="zh">${esc(g.c)}</span><small>${esc(g.py || app.charPy(g.c))}</small>${g.en ? `<span class="pr-en">${esc(g.en)}</span>` : ''}${g.family ? `<em>${esc(g.family)}</em>` : ''}<span class="pr-tags">${tag(g)}</span></button>`).join('')}</div>
      <h3>New words <small>${L.words.length}</small></h3>
      <div class="pr-words">${L.words.map(w => `<button data-say="${esc(w.w)}"><span class="zh">${esc(w.w)}</span><small>${esc(w.py || '')}</small>${w.en ? `<span class="pr-en">${esc(w.en)}</span>` : ''}<span class="pr-tags">${tag(w)}</span></button>`).join('') || '<span class="sub">—</span>'}</div>
      <h3>Sentence patterns <small>${L.patterns.length}</small></h3><ul class="pr-g">${items(L.patterns) || '<li class="sub">—</li>'}</ul>
      <h3>Grammar points <small>${L.grammar.length}</small></h3><ul class="pr-g">${items(L.grammar) || '<li class="sub">—</li>'}</ul>
      <h3>Exercises <small>${(L.exercises || []).length} · forms change with the level</small></h3>
      <ol class="pr-ex-list">${(L.exercises || []).map(e => `<li class="${e.built ? '' : 'todo'}"><b>${esc(e.zh)}</b> <small>${esc(e.en)}</small>
        ${e.built ? '' : '<i class="pr-todo">not in the app yet</i>'}<div class="pr-ex-items">${e.items.map(x => `<span class="${/[\u4e00-\u9fff]/.test(x) && x.length < 6 ? 'zh' : ''}">${esc(x)}</span>`).join('')}</div></li>`).join('')}</ol>
      <h3>Text, picture and question</h3>
      ${T ? `<p class="sub">Written before this plan (to be rewritten):</p>
        <div class="pr-text"><div class="pr-scene">${app.sceneSvg(T)}</div>
        <ol class="pr-lines">${T.lines.map(ln => `<li>${app.who(ln.s)}<div><span class="zh">${esc(ln.zh)}</span><small>${esc(ln.py || '')}</small><small>${esc(ln.en)}</small></div></li>`).join('')}</ol>
        <div class="pr-q"><b>Question:</b> ${esc(T.question.q)}${T.question.type === 'match'
          ? `<ul>${T.question.pairs.map(([a, b]) => `<li>${esc(a)} ⟷ <span class="zh">${esc(b)}</span></li>`).join('')}</ul><small>Match pairs (all pairs are the answer).</small>`
          : `<ol>${T.question.options.map((o, k) => `<li class="${k === T.question.answer ? 'ans' : ''}"><span class="zh">${esc(o)}</span>${k === T.question.answer ? ' ✓' : ''}</li>`).join('')}</ol>`}</div></div>`
        : '<p class="sub">Not written yet.</p>'}`;
  };
  view.innerHTML = `<div class="pr"><div class="pr-head"><h1>Course plan <span class="badge">${PLAN.draft ? 'Draft' : 'Published'}</span></h1>
      <input id="prQ" type="search" placeholder="Find a character, word or grammar point" value="${esc(query)}"></div>
    <div class="pr-levels">
      <button class="pr-lvb ${filter === 'all' ? 'on' : ''}" data-lv="all"><b>All</b><small>${Ls.length} lessons</small></button>
      ${levels.map(l => { const s = st[l] || {}; return `<button class="pr-lvb ${filter === String(l) ? 'on' : ''}" data-lv="${l}"><b>L${l}</b>
        <small>${s.lessons} lessons · ${s.chars} 字 · ${s.words} 词 · ${s.patterns + s.grammar} 句/语法</small></button>`; }).join('')}</div>
    <p class="sub pr-src">${esc(PLAN.sources.chars)} · generated ${esc(PLAN.generated)} · columns: new characters · words · patterns + grammar</p>
    ${findInfo()}
    <div class="pr-duo"><div class="pr-list" id="prL">${list()}</div><aside class="pr-detail card" id="prD">${detail(sub)}</aside></div></div>`;
  const D = view.querySelector('#prD');
  view.querySelectorAll('.pr-row').forEach(b => b.onclick = () => { location.hash = '#plan/' + b.dataset.id; });
  view.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { filter = b.dataset.lv; planPage(view, app, sub); });
  view.querySelectorAll('[data-say]').forEach(b => b.onclick = () => app.speakText(b.dataset.say));
  const q = view.querySelector('#prQ');
  let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { query = q.value; planPage(view, app, sub).then(() => { const n = view.querySelector('#prQ'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }); }, 300); };
  if (sub) { const on = view.querySelector('.pr-row.on'); on?.scrollIntoView({ block: 'nearest' }); if (matchMedia('(orientation: portrait)').matches) D.scrollIntoView({ block: 'start' }); }
}
