// Scene kit: every lesson picture is composed from the same parts, so Mia, Leo and Mom always look the same.
// renderScene(spec, style) -> SVG string (viewBox 800 x 500).
// spec = { bg: 'park' | 'home', props: [{ type, x, y, size }], people: [{ who, x, y?, facing: 1|-1, pose, mood }] }
// style = 'flat' | 'outline' | 'soft'
const INK = '#2b1b3d', SKIN = '#ffd9c2', CHEEK = '#ff9a8a';
const GROUND = 440;
const KID = 1.12;                          // people are drawn a little larger than the base drawing

const PEOPLE = {
  mia: { hair: INK, tie: '#ffc21a', top: '#e8503a', bottom: '#e8503a', dress: true, legs: SKIN, sock: '#ffffff', shoe: INK, h: 1 },
  leo: { hair: '#6b3b1e', cap: '#ffc21a', brim: '#e39400', top: '#17946a', bottom: '#2f6fe4', legs: SKIN, sock: '#ffffff', shoe: '#e8503a', h: 1 },
  mom: { hair: '#5a2e1a', top: '#8a4fd8', bottom: '#8a4fd8', dress: true, long: true, legs: SKIN, shoe: '#5a2e1a', ear: '#ffc21a', h: 1.22, adult: true },
  dad: { hair: INK, top: '#3d6fb6', bottom: '#4a4a68', legs: '#4a4a68', shoe: INK, h: 1.3, adult: true, glasses: true },
};

// arm end points relative to the shoulder, for a character facing right (+x); mirrored when facing left
const POSES = {
  idle:  { front: [[6, 34], [10, 70]],   back: [[-6, 34], [-10, 70]] },
  point: { front: [[34, 16], [72, 8]],   back: [[-6, 34], [-10, 70]] },
  reach: { front: [[34, 10], [70, -4]],  back: [[30, 18], [64, 8]] },
  hips:  { front: [[26, 26], [8, 58]],   back: [[-26, 26], [-8, 58]] },
  wave:  { front: [[30, -18], [42, -58]], back: [[-6, 34], [-10, 70]] },
  cheer: { front: [[22, -30], [34, -68]], back: [[-22, -30], [-34, -68]] },
  hold:  { front: [[22, 30], [44, 44]],  back: [[18, 32], [40, 46]] },
};

function shade(hex, amt) {                 // amt -1..1: darken / lighten
  if (hex.length === 4) hex = '#' + [...hex.slice(1)].map(c => c + c).join('');
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
  return '#' + [f(r), f(g), f(b)].map(v => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('');
}

function makePainter(style) {
  const defs = new Map();
  const fill = (c) => {
    if (style !== 'soft' || c === 'none') return `fill="${c}"`;
    const id = 'g' + c.slice(1);
    if (!defs.has(id)) defs.set(id, `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(c, 0.22)}"/><stop offset="1" stop-color="${shade(c, -0.12)}"/></linearGradient>`);
    return `fill="url(#${id})"`;
  };
  const line = style === 'outline' ? ` stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"` : '';
  const P = {
    shape: (tag, attrs, c) => `<${tag} ${attrs} ${fill(c)}${line}/>`,
    // thick rounded stroke (arms, ties); the outline style draws a dark rim underneath
    limb: (d, c, w) => (style === 'outline' ? `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 7}" stroke-linecap="round" stroke-linejoin="round"/>` : '') +
      `<path d="${d}" fill="none" stroke="${style === 'soft' ? shade(c, 0.05) : c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
    detail: (s) => s,                       // eyes, mouths: same in every style
    defs: () => [...defs.values()].join(''),
    style,
  };
  return P;
}

/* ---------- backgrounds ---------- */
function bgPark(P) {
  const sky = P.style === 'soft'
    ? `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd3ff"/><stop offset="1" stop-color="#e3f6ff"/></linearGradient></defs><rect width="800" height="500" fill="url(#sky)"/>`
    : `<rect width="800" height="500" fill="#bfe7ff"/>`;
  return sky +
    P.shape('circle', 'cx="690" cy="80" r="42"', '#ffd34d') +
    P.shape('path', 'd="M90 120c0-22 30-30 44-14 10-20 46-16 48 8 22 0 26 26 6 30H96c-16 0-22-14-6-24z"', '#ffffff') +
    P.shape('path', 'd="M520 80c0-18 24-24 36-11 8-16 38-13 40 7 18 0 21 21 5 24h-75c-13 0-18-11-6-20z"', '#ffffff') +
    P.shape('path', `d="M0 ${GROUND - 110}C180 ${GROUND - 150} 330 ${GROUND - 90} 520 ${GROUND - 120}S760 ${GROUND - 140} 800 ${GROUND - 120}V500H0z"`, '#9ad66b') +
    P.shape('rect', `x="0" y="${GROUND - 70}" width="800" height="${500 - GROUND + 70}"`, '#7cc95a') +
    P.shape('rect', `x="96" y="${GROUND - 210}" width="26" height="150" rx="8"`, '#8a5a3c') +
    P.shape('circle', `cx="109" cy="${GROUND - 230}" r="70"`, '#3fa45a') +
    P.shape('circle', `cx="62" cy="${GROUND - 200}" r="44"`, '#4cb866') +
    P.shape('circle', `cx="156" cy="${GROUND - 196}" r="46"`, '#4cb866') +
    P.shape('path', `d="M250 ${GROUND - 10}L560 ${GROUND - 10}L610 ${GROUND + 40}L200 ${GROUND + 40}z"`, '#ff8f7a') +
    P.detail(`<path d="M300 ${GROUND - 10}L270 ${GROUND + 40}M380 ${GROUND - 10}L370 ${GROUND + 40}M460 ${GROUND - 10}L470 ${GROUND + 40}M540 ${GROUND - 10}L570 ${GROUND + 40}" stroke="#fff" stroke-width="7" opacity=".55"/>`);
}
function bgHome(P) {
  return P.shape('rect', 'width="800" height="500"', '#ffe9c7') +
    P.detail(`<path d="M0 60H800M0 140H800M0 220H800" stroke="#f6d9ad" stroke-width="3" opacity=".7"/>`) +
    P.shape('rect', `x="0" y="${GROUND - 40}" width="800" height="${500 - GROUND + 40}"`, '#c98d5c') +
    P.detail(`<path d="M0 ${GROUND + 5}H800M0 ${GROUND + 40}H800" stroke="#b37b4d" stroke-width="3"/>`) +
    P.shape('rect', 'x="560" y="70" width="170" height="130" rx="10"', '#8fd3ff') +
    P.detail('<path d="M645 70V200M560 135H730" stroke="#fff" stroke-width="8"/>') +
    P.shape('rect', `x="60" y="110" width="130" height="${GROUND - 150}" rx="8"`, '#9b5b3a') +
    P.shape('circle', `cx="168" cy="${(GROUND + 70) / 2 + 20}" r="8"`, '#ffc21a') +
    P.shape('rect', `x="600" y="${GROUND - 120}" width="170" height="90" rx="22"`, '#2f6fe4') +
    P.shape('rect', `x="590" y="${GROUND - 150}" width="190" height="50" rx="22"`, '#3b7df0');
}
function bgSchool(P) {
  return P.shape('rect', 'width="800" height="500"', '#fff3d6') +
    P.shape('rect', `x="0" y="${GROUND - 40}" width="800" height="${500 - GROUND + 40}"`, '#d9a066') +
    P.shape('rect', 'x="190" y="60" width="420" height="190" rx="10"', '#2f6b4f') +
    P.detail('<rect x="190" y="60" width="420" height="190" rx="10" fill="none" stroke="#a8743f" stroke-width="10"/>') +
    P.detail('<text x="400" y="180" text-anchor="middle" font-size="76" fill="#f4f4e8" font-family="KaiTi,STKaiti,serif" opacity=".9">中文</text>') +
    P.shape('rect', 'x="40" y="90" width="110" height="140" rx="8"', '#8fd3ff') +
    P.detail('<path d="M95 90V230M40 160H150" stroke="#fff" stroke-width="6"/>') +
    P.shape('rect', `x="660" y="${GROUND - 130}" width="120" height="16" rx="5"`, '#b8733f') +
    P.shape('rect', `x="672" y="${GROUND - 114}" width="12" height="78"`, '#8a5a3c') + P.shape('rect', `x="756" y="${GROUND - 114}" width="12" height="78"`, '#8a5a3c');
}
function bgKitchen(P) {
  return P.shape('rect', 'width="800" height="500"', '#e6f4ea') +
    P.detail('<path d="M0 0H800V230H0z" fill="#d6ecdc"/><path d="M0 115H800M0 172H800" stroke="#c5e2cd" stroke-width="3"/>') +
    P.shape('rect', `x="0" y="${GROUND - 40}" width="800" height="${500 - GROUND + 40}"`, '#c9b6a0') +
    P.shape('rect', `x="560" y="${GROUND - 150}" width="240" height="110"`, '#f2f2f2') +
    P.shape('rect', `x="550" y="${GROUND - 162}" width="250" height="16" rx="4"`, '#9aa5b1') +
    P.shape('rect', 'x="40" y="90" width="120" height="300" rx="14"', '#ffffff') +
    P.detail('<path d="M40 200H160M140 120v40M140 230v50" stroke="#9aa5b1" stroke-width="5" stroke-linecap="round"/>') +
    P.shape('rect', 'x="600" y="70" width="150" height="110" rx="10"', '#8fd3ff');
}
function bgStreet(P) {
  return P.shape('rect', 'width="800" height="500"', '#bfe7ff') +
    P.shape('rect', 'x="20" y="90" width="230" height="270"', '#ffb36b') + P.shape('rect', 'x="20" y="80" width="230" height="30"', '#e8503a') +
    P.shape('rect', 'x="60" y="200" width="70" height="160"', '#7a4b2a') + P.shape('rect', 'x="150" y="150" width="80" height="70"', '#8fd3ff') +
    P.shape('rect', 'x="560" y="60" width="230" height="300"', '#a5d6a7') + P.shape('rect', 'x="560" y="50" width="230" height="30"', '#2f6fe4') +
    P.shape('rect', 'x="590" y="120" width="70" height="60"', '#8fd3ff') + P.shape('rect', 'x="690" y="120" width="70" height="60"', '#8fd3ff') +
    P.shape('rect', `x="0" y="${GROUND - 80}" width="800" height="${500 - GROUND + 80}"`, '#c7c7d1') +
    P.detail(`<path d="M0 ${GROUND + 30}H800" stroke="#fff" stroke-width="6" stroke-dasharray="40 30"/>`);
}
const BACKGROUNDS = { park: bgPark, home: bgHome, school: bgSchool, kitchen: bgKitchen, street: bgStreet };

/* ---------- props ---------- */
function watermelon(P, { x, y, size = 1 }) {
  const r = 48 * size;
  let s = P.shape('path', `d="M${x - r} ${y}A${r} ${r} 0 0 0 ${x + r} ${y}z"`, '#2f9e4f') +
    P.shape('path', `d="M${x - r * 0.84} ${y}A${r * 0.84} ${r * 0.84} 0 0 0 ${x + r * 0.84} ${y}z"`, '#ff5a5f');
  for (const [dx, dy] of [[-0.45, 0.25], [0, 0.45], [0.45, 0.25], [-0.2, 0.62], [0.22, 0.62]])
    s += P.detail(`<ellipse cx="${x + dx * r}" cy="${y + dy * r}" rx="${2.6 * size + 1}" ry="${4 * size + 1}" fill="${INK}"/>`);
  return s;
}
function apple(P, { x, y, size = 1 }) {
  const r = 14 * size;
  return P.shape('circle', `cx="${x}" cy="${y}" r="${r}"`, '#ef4b3f') +
    P.detail(`<path d="M${x} ${y - r}q2 -8 7 -10" stroke="#6b3b1e" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="${x + 6}" cy="${y - r - 4}" rx="6" ry="3" fill="#3fa45a"/>`);
}
function phone(P, { x, y, size = 1 }) {
  return P.shape('rect', `x="${x - 13 * size}" y="${y - 22 * size}" width="${26 * size}" height="${44 * size}" rx="${5 * size}"`, INK) +
    P.detail(`<rect x="${x - 10 * size}" y="${y - 18 * size}" width="${20 * size}" height="${32 * size}" rx="3" fill="#8fd3ff"/>`);
}
function heart(P, { x, y, size = 1 }) {
  const s = 16 * size;
  return P.shape('path', `d="M${x} ${y + s}C${x - s * 2} ${y - s * 0.2} ${x - s} ${y - s * 1.6} ${x} ${y - s * 0.5}C${x + s} ${y - s * 1.6} ${x + s * 2} ${y - s * 0.2} ${x} ${y + s}z"`, '#ff6b8b');
}
function ball(P, { x, y, size = 1 }) {
  const r = 22 * size;
  return P.shape('circle', `cx="${x}" cy="${y - r}" r="${r}"`, '#ffc21a') +
    P.detail(`<path d="M${x - r} ${y - r}h${2 * r}M${x} ${y - 2 * r}v${2 * r}" stroke="#e8503a" stroke-width="${3 * size}"/>`);
}
function book(P, { x, y, size = 1 }) {
  return P.shape('rect', `x="${x - 26 * size}" y="${y - 34 * size}" width="${52 * size}" height="${34 * size}" rx="${3 * size}"`, '#2f6fe4') +
    P.detail(`<rect x="${x - 20 * size}" y="${y - 28 * size}" width="${40 * size}" height="${8 * size}" fill="#fff" opacity=".8"/>`);
}
function cake(P, { x, y, size = 1 }) {
  return P.shape('rect', `x="${x - 34 * size}" y="${y - 40 * size}" width="${68 * size}" height="${40 * size}" rx="${8 * size}"`, '#ffb3c7') +
    P.shape('rect', `x="${x - 34 * size}" y="${y - 44 * size}" width="${68 * size}" height="${12 * size}" rx="${6 * size}"`, '#ffffff') +
    P.shape('rect', `x="${x - 3 * size}" y="${y - 64 * size}" width="${6 * size}" height="${20 * size}"`, '#8fd3ff') +
    P.detail(`<ellipse cx="${x}" cy="${y - 68 * size}" rx="${4 * size}" ry="${6 * size}" fill="#ffc21a"/>`);
}
function flower(P, { x, y, size = 1 }) {
  let s = P.detail(`<path d="M${x} ${y}v${-40 * size}" stroke="#3fa45a" stroke-width="${4 * size}"/>`);
  for (let i = 0; i < 5; i++) { const a = i * 72 * Math.PI / 180; s += P.shape('circle', `cx="${x + Math.cos(a) * 10 * size}" cy="${y - 46 * size + Math.sin(a) * 10 * size}" r="${8 * size}"`, '#ff6b8b'); }
  return s + P.shape('circle', `cx="${x}" cy="${y - 46 * size}" r="${6 * size}"`, '#ffc21a');
}
function table(P, { x, y, size = 1 }) {
  return P.shape('rect', `x="${x - 90 * size}" y="${y - 70 * size}" width="${180 * size}" height="${14 * size}" rx="${5 * size}"`, '#b8733f') +
    P.shape('rect', `x="${x - 80 * size}" y="${y - 56 * size}" width="${12 * size}" height="${56 * size}"`, '#8a5a3c') +
    P.shape('rect', `x="${x + 68 * size}" y="${y - 56 * size}" width="${12 * size}" height="${56 * size}"`, '#8a5a3c');
}
function cat(P, { x, y, size = 1 }) {
  const k = size;
  return P.shape('ellipse', `cx="${x}" cy="${y - 18 * k}" rx="${30 * k}" ry="${18 * k}"`, '#f3a65a') +
    P.shape('circle', `cx="${x + 26 * k}" cy="${y - 38 * k}" r="${15 * k}"`, '#f3a65a') +
    P.shape('path', `d="M${x + 15 * k} ${y - 48 * k}l3 -14 9 9zM${x + 29 * k} ${y - 50 * k}l8 -12 4 13z"`, '#f3a65a') +
    P.detail(`<circle cx="${x + 22 * k}" cy="${y - 39 * k}" r="${2 * k}" fill="${INK}"/><circle cx="${x + 32 * k}" cy="${y - 39 * k}" r="${2 * k}" fill="${INK}"/>`) +
    P.limb(`M${x - 28 * k} ${y - 20 * k}q-22 -10 -14 -34`, '#f3a65a', 7 * k);
}
const PROPS = { watermelon, apple, phone, heart, ball, book, cake, flower, table, cat };

/* ---------- people ---------- */
function mouth(mood, cx, cy, f) {
  const mx = cx + f * 4;
  if (mood === 'pout') return `<path d="M${mx - 8} ${cy + 4}q8 -7 16 0" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
  if (mood === 'surprise') return `<ellipse cx="${mx}" cy="${cy + 2}" rx="5" ry="6.5" fill="${INK}"/>`;
  if (mood === 'grin') return `<path d="M${mx - 11} ${cy - 2}q11 14 22 0z" fill="${INK}"/><path d="M${mx - 6} ${cy + 4}q6 3 12 0" stroke="#ff7b7b" stroke-width="3" fill="none"/>`;
  if (mood === 'think') return `<path d="M${mx - 7} ${cy + 1}h14" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`;
  return `<path d="M${mx - 9} ${cy - 1}q9 9 18 0" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;   // happy
}
function eyes(mood, cx, cy, f) {
  const ex = cx + f * 4;
  if (mood === 'grin') return `<path d="M${ex - 20} ${cy + 1}q6 -7 12 0M${ex + 8} ${cy + 1}q6 -7 12 0" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`;
  const brow = mood === 'pout' ? `<path d="M${ex - 22} ${cy - 12}l12 4M${ex + 22} ${cy - 12}l-12 4" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` : '';
  return brow + `<circle cx="${ex - 14}" cy="${cy}" r="4.6" fill="${INK}"/><circle cx="${ex + 14}" cy="${cy}" r="4.6" fill="${INK}"/>` +
    `<circle cx="${ex - 12.5}" cy="${cy - 1.6}" r="1.4" fill="#fff"/><circle cx="${ex + 15.5}" cy="${cy - 1.6}" r="1.4" fill="#fff"/>`;
}

function person(P, { who, x, y = GROUND, facing = 1, pose = 'idle', mood = 'happy' }) {
  const c = PEOPLE[who]; if (!c) return '';
  const f = facing >= 0 ? 1 : -1;
  let s = '';
  // ground shadow
  s += `<ellipse cx="${x}" cy="${y + 2}" rx="${46 * c.h * KID}" ry="9" fill="${INK}" opacity=".12"/>`;
  s += `<g transform="translate(${x} ${y}) scale(${c.h * KID}) translate(${-x} ${-y})">`;
  const hy = c.adult ? y - 222 : y - 206;     // head centre
  const R = c.adult ? 38 : 44;
  // legs + shoes
  for (const dx of [-12, 12]) {
    s += P.shape('rect', `x="${x + dx - 7}" y="${y - 84}" width="14" height="74" rx="7"`, c.legs);
    if (c.sock) s += P.shape('rect', `x="${x + dx - 7}" y="${y - 30}" width="14" height="18" rx="4"`, c.sock);
    s += P.shape('ellipse', `cx="${x + dx + f * 4}" cy="${y - 8}" rx="14" ry="8"`, c.shoe);
  }
  const sh = { x: x, y: y - 160 };            // shoulder line
  const arm = (side) => {
    const [[ex, ey], [hx, hy2]] = POSES[pose]?.[side] || POSES.idle[side];
    const sx = x + (side === 'front' ? 24 : -24) * f;
    const d = `M${sx} ${sh.y}Q${sx + ex * f} ${sh.y + ey} ${sx + hx * f} ${sh.y + hy2}`;
    return P.limb(d, SKIN, 13) + P.shape('circle', `cx="${sx + hx * f}" cy="${sh.y + hy2}" r="8"`, SKIN);
  };
  // back arm behind the body
  s += arm('back');
  // body
  if (c.dress) {
    const hem = c.long ? y - 30 : y - 74;
    s += P.shape('path', `d="M${x - 28} ${y - 170}H${x + 28}L${x + (c.long ? 40 : 44)} ${hem}Q${x} ${hem + 8} ${x - (c.long ? 40 : 44)} ${hem}Z"`, c.top);
    if (!c.long) s += P.detail(`<path d="M${x - 12} ${y - 170}l12 12 12-12" fill="#fff"/>`);
  } else {
    s += P.shape('rect', `x="${x - 32}" y="${y - 112}" width="64" height="36" rx="8"`, c.bottom);
    s += P.shape('rect', `x="${x - 32}" y="${y - 172}" width="64" height="66" rx="18"`, c.top);
    s += P.detail(`<path d="M${x - 10} ${y - 172}q10 10 20 0" stroke="${shade(c.top, -0.25)}" stroke-width="4" fill="none"/>`);
  }
  s += arm('front');
  // sleeves
  for (const side of [-1, 1]) s += P.shape('circle', `cx="${x + side * 24}" cy="${sh.y}" r="12"`, c.top);
  // neck
  s += P.shape('rect', `x="${x - 8}" y="${hy + R - 8}" width="16" height="16" rx="5"`, SKIN);
  // hair behind
  if (who === 'mia') {
    s += P.shape('circle', `cx="${x - 40}" cy="${hy - 34}" r="20"`, c.hair) + P.shape('circle', `cx="${x + 40}" cy="${hy - 34}" r="20"`, c.hair);
    s += P.limb(`M${x - 50} ${hy - 50}l12 10`, c.tie, 6) + P.limb(`M${x + 50} ${hy - 50}l-12 10`, c.tie, 6);
    s += P.shape('circle', `cx="${x}" cy="${hy - 4}" r="${R + 3}"`, c.hair);
  } else if (who === 'mom') {
    s += P.shape('circle', `cx="${x}" cy="${hy - R - 6}" r="16"`, c.hair);
    s += P.shape('path', `d="M${x - R - 6} ${hy + 46}V${hy - 6}a${R + 6} ${R + 6} 0 0 1 ${2 * R + 12} 0V${hy + 46}z"`, c.hair);
  } else {
    s += P.shape('circle', `cx="${x}" cy="${hy - 2}" r="${R + 2}"`, c.hair);
  }
  // face
  s += P.shape('circle', `cx="${x}" cy="${hy + 4}" r="${R - 2}"`, SKIN);
  // front hair / cap
  if (who === 'mia') {
    s += P.shape('path', `d="M${x - R + 4} ${hy}c3-22 18-34 ${R - 4} -34s${R - 7} 12 ${R - 4} 34c-14-2-24-9-28-18-6 10-20 16-36 18z"`, c.hair);
  } else if (who === 'mom') {
    s += P.shape('path', `d="M${x - R + 2} ${hy + 2}c4-22 18-32 ${R} -32 18 0 30 8 ${R - 6} 26-14-1-28-6-36-14-5 9-14 16-${R - 18} 20z"`, c.hair);
    s += P.shape('circle', `cx="${x - R + 3}" cy="${hy + 22}" r="4.5"`, c.ear) + P.shape('circle', `cx="${x + R - 3}" cy="${hy + 22}" r="4.5"`, c.ear);
  } else if (who === 'dad') {
    s += P.shape('path', `d="M${x - R + 1} ${hy - 2}c2-20 16-30 ${R - 1} -30s${R - 3} 10 ${R - 1} 30c-10-8-22-12-${R - 1}-12s-${R - 11} 4-${R - 1} 12z"`, c.hair);
  } else {
    s += P.shape('path', `d="M${x - R - 2} ${hy - 6}a${R + 2} ${R + 4} 0 0 1 ${2 * R + 4} 0z"`, c.cap);
    s += P.shape('path', `d="M${x + f * (R - 10)} ${hy - 10}h${f * 40}a6 6 0 0 1 0 12h${-f * 40}z"`, c.brim);
    s += P.shape('circle', `cx="${x}" cy="${hy - R - 1}" r="5"`, c.brim);
  }
  // features
  s += P.detail(`<circle cx="${x - 26 + f * 3}" cy="${hy + 20}" r="7" fill="${CHEEK}" opacity=".55"/><circle cx="${x + 26 + f * 3}" cy="${hy + 20}" r="7" fill="${CHEEK}" opacity=".55"/>`);
  s += P.detail(eyes(mood, x, hy + 8, f)) + P.detail(mouth(mood, x, hy + 26, f));
  if (c.glasses) s += P.detail(`<g fill="none" stroke="${INK}" stroke-width="2.6"><circle cx="${x - 14 + f * 4}" cy="${hy + 8}" r="9"/><circle cx="${x + 14 + f * 4}" cy="${hy + 8}" r="9"/><path d="M${x - 5 + f * 4} ${hy + 8}h10"/></g>`);
  s += '</g>';
  return s;
}

export function renderScene(spec, style = 'flat') {
  const P = makePainter(style);
  const bg = (BACKGROUNDS[spec.bg] || bgPark)(P);
  const props = (spec.props || []).map(p => (PROPS[p.type] || (() => ''))(P, p)).join('');
  const people = [...(spec.people || [])].sort((a, b) => (a.y || GROUND) - (b.y || GROUND)).map(p => person(P, p)).join('');
  const front = (spec.front || []).map(p => (PROPS[p.type] || (() => ''))(P, p)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" role="img" aria-label="${spec.alt || 'Lesson picture'}">` +
    `<defs>${P.defs()}</defs>${bg}${props}${people}${front}</svg>`;
}
export const KIT = { people: Object.keys(PEOPLE), poses: Object.keys(POSES), moods: ['happy', 'grin', 'pout', 'surprise', 'think'], backgrounds: Object.keys(BACKGROUNDS), props: Object.keys(PROPS) };
