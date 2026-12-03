// Scene editor (admin mode): compose a lesson picture from the scene kit, drag things on the preview, save to the repo.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GROUND = 440;
const LABEL = { mia: 'Mia', leo: 'Leo', mom: 'Mom', dad: 'Dad' };

export function openSceneEditor({ view, lesson, renderScene, KIT, style, save, toast, back }) {
  const saved = JSON.stringify(lesson.scene || { bg: 'park', people: [], props: [], front: [] });
  let sc = JSON.parse(saved);
  sc.people ||= []; sc.props ||= []; sc.front ||= [];
  const sel = (name, list, value, labels = {}) => `<select data-k="${name}">${list.map(v => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(labels[v] || v)}</option>`).join('')}</select>`;
  const range = (name, min, max, step, value) => `<input type="range" data-k="${name}" min="${min}" max="${max}" step="${step}" value="${value}">`;

  function rowsHtml() {
    const people = sc.people.map((p, i) => `<div class="ed-row" data-list="people" data-i="${i}">
      ${sel('who', KIT.people, p.who, LABEL)}
      <button class="mini" data-act="flip" title="Turn around">${p.facing < 0 ? '◀ facing left' : 'facing right ▶'}</button>
      ${sel('pose', KIT.poses, p.pose || 'idle')} ${sel('mood', KIT.moods, p.mood || 'happy')}
      <label>Left ↔ right ${range('x', 40, 760, 5, p.x)}</label>
      <button class="iconx" data-act="del" aria-label="Remove">✕</button></div>`).join('');
    const propRow = (list) => (p, i) => `<div class="ed-row" data-list="${list}" data-i="${i}">
      ${sel('type', KIT.props, p.type)} ${sel('layer', ['props', 'front'], list, { props: 'behind people', front: 'in front' })}
      <label>Left ↔ right ${range('x', 20, 780, 5, p.x)}</label>
      <label>Up ↕ down ${range('y', 150, 495, 5, p.y)}</label>
      <label>Size ${range('size', 0.3, 2.5, 0.05, p.size || 1)}</label>
      <button class="iconx" data-act="del" aria-label="Remove">✕</button></div>`;
    return { people, props: sc.props.map(propRow('props')).join('') + sc.front.map(propRow('front')).join('') };
  }
  function render() {
    const r = rowsHtml();
    view.innerHTML = `<p class="kicker">Admin · Lesson ${esc(lesson.id)} · ${esc(lesson.title)}</p><h1 class="step-title">Edit the picture</h1>
      <p class="sub">Drag people and things on the picture, or use the controls below.</p>
      <div class="scene small ed-preview" id="edPrev">${renderScene(sc, style)}</div>
      <details class="ed-lines"><summary>Lesson text</summary>${lesson.lines.map(l => `<p><b>${esc(LABEL[l.s] || l.s)}</b> ${esc(l.zh)} <small>${esc(l.en)}</small></p>`).join('')}</details>
      <h2>Background</h2><div class="ed-bg">${KIT.backgrounds.map(b => `<button class="pill ${sc.bg === b ? 'on' : ''}" data-bg="${b}">${b}</button>`).join('')}</div>
      <h2>People</h2>${r.people || '<p class="sub">No people yet.</p>'}<button class="pill" data-add="people">+ Add a person</button>
      <h2>Things</h2>${r.props || '<p class="sub">No things yet.</p>'}<button class="pill" data-add="props">+ Add a thing</button>
      <p class="status" id="edStatus"></p>
      <div class="actionbar"><button class="btn wide big" id="edSave">Save picture</button>
        <span class="ed-sec"><button class="link" id="edReset">Undo all changes</button> · <button class="link" id="edBack">Back</button></span></div>`;
    bind();
  }
  const preview = () => { view.querySelector('#edPrev').innerHTML = renderScene(sc, style); };
  function bind() {
    view.querySelectorAll('[data-bg]').forEach(b => b.onclick = () => { sc.bg = b.dataset.bg; render(); });
    view.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
      if (b.dataset.add === 'people') sc.people.push({ who: 'mia', x: 400, facing: 1, pose: 'idle', mood: 'happy' });
      else sc.props.push({ type: 'ball', x: 400, y: 450, size: 1 });
      render();
    });
    view.querySelectorAll('.ed-row').forEach(row => {
      const list = row.dataset.list, i = +row.dataset.i, item = sc[list][i];
      row.querySelectorAll('[data-k]').forEach(inp => inp.addEventListener(inp.type === 'range' ? 'input' : 'change', () => {
        const k = inp.dataset.k;
        if (k === 'layer') { sc[list].splice(i, 1); sc[inp.value].push(item); render(); return; }
        item[k] = inp.type === 'range' ? +inp.value : inp.value;
        preview();
      }));
      row.querySelector('[data-act="flip"]')?.addEventListener('click', () => { item.facing = item.facing < 0 ? 1 : -1; render(); });
      row.querySelector('[data-act="del"]').onclick = () => { sc[list].splice(i, 1); render(); };
    });
    // drag on the picture: pick the nearest person / thing and move it
    const box = view.querySelector('#edPrev');
    let drag = null;
    const pt = e => { const r = box.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 800, y: (e.clientY - r.top) / r.height * 500 }; };
    box.onpointerdown = e => {
      const p = pt(e); let best = null;
      const consider = (list, i, cx, cy) => { const d = Math.hypot(p.x - cx, p.y - cy); if (d < 120 && (!best || d < best.d)) best = { list, i, d }; };
      sc.people.forEach((q, i) => consider('people', i, q.x, (q.y || GROUND) - 120));
      ['props', 'front'].forEach(l => sc[l].forEach((q, i) => consider(l, i, q.x, q.y - 20)));
      if (!best) return;
      drag = { ...best, x0: p.x, y0: p.y, item: sc[best.list][best.i], ox: sc[best.list][best.i].x, oy: sc[best.list][best.i].y };
      box.setPointerCapture(e.pointerId); e.preventDefault();
    };
    box.onpointermove = e => {
      if (!drag) return;
      const p = pt(e);
      drag.item.x = Math.round(Math.max(20, Math.min(780, drag.ox + p.x - drag.x0)));
      if (drag.list !== 'people') drag.item.y = Math.round(Math.max(150, Math.min(495, drag.oy + p.y - drag.y0)));
      preview();
    };
    box.onpointerup = () => { if (drag) { drag = null; render(); } };
    view.querySelector('#edReset').onclick = () => { sc = JSON.parse(saved); sc.people ||= []; sc.props ||= []; sc.front ||= []; render(); };
    view.querySelector('#edBack').onclick = back;
    view.querySelector('#edSave').onclick = async e => {
      const b = e.currentTarget; b.disabled = true; view.querySelector('#edStatus').textContent = 'Saving…';
      const clean = { bg: sc.bg, alt: sc.alt || lesson.en, props: sc.props, people: sc.people, front: sc.front };
      if (!clean.props.length) delete clean.props;
      if (!clean.front.length) delete clean.front;
      try { await save(clean); view.querySelector('#edStatus').textContent = 'Saved. Everyone sees the new picture after the site updates (about 1 minute).'; toast('Picture saved'); }
      catch (err) { view.querySelector('#edStatus').textContent = 'Saving failed: ' + err.message; }
      b.disabled = false;
    };
  }
  render();
}
