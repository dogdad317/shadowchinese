// Scene kit: every lesson picture is composed from the same parts, so Mia, Leo and Mom always look the same.
// renderScene(spec, style) -> SVG string (viewBox 800 x 500).
// spec = { bg, weather?: 'grey', props: [{ type, x, y, size, facing? }], people: [{ who, x, y?, facing: 1|-1, pose, mood, dirty? }], front: [...props drawn over people] }
// style = 'flat' | 'outline' | 'soft'
const INK = '#2b1b3d', SKIN = '#ffd9c2', CHEEK = '#ff9a8a';
const GROUND = 440;
const KID = 1.12;                          // people are drawn a little larger than the base drawing

const PEOPLE = {
  mia: { hair: INK, tie: '#ffc21a', top: '#e8503a', bottom: '#e8503a', dress: true, legs: SKIN, sock: '#ffffff', shoe: INK, h: 1 },
  leo: { hair: '#6b3b1e', cap: '#ffc21a', brim: '#e39400', top: '#17946a', bottom: '#2f6fe4', legs: SKIN, sock: '#ffffff', shoe: '#e8503a', h: 1 },
  mom: { hair: '#5a2e1a', top: '#8a4fd8', bottom: '#8a4fd8', dress: true, long: true, legs: SKIN, shoe: '#5a2e1a', ear: '#ffc21a', h: 1.22, adult: true },
  dad: { hair: INK, top: '#3d6fb6', bottom: '#4a4a68', legs: '#4a4a68', shoe: INK, h: 1.3, adult: true, glasses: true },
  teacher: { hair: '#3b2a20', top: '#2fa6a0', bottom: '#2fa6a0', dress: true, long: true, legs: SKIN, shoe: '#3b2a20', h: 1.22, adult: true },
};

// arm end points relative to the shoulder, for a character facing right (+x); mirrored when facing left
const POSES = {
  idle:  { front: [[6, 34], [10, 70]],   back: [[-6, 34], [-10, 70]] },
  point: { front: [[34, 16], [72, 8]],   back: [[-6, 34], [-10, 70]] },
  reach: { front: [[34, 10], [70, -4]],  back: [[-8, 32], [-14, 66]] },
  hips:  { front: [[26, 26], [8, 58]],   back: [[-26, 26], [-8, 58]] },
  wave:  { front: [[30, -18], [42, -58]], back: [[-6, 34], [-10, 70]] },
  cheer: { front: [[22, -30], [34, -68]], back: [[-22, -30], [-34, -68]] },
  hold:  { front: [[22, 30], [44, 44]],  back: [[18, 32], [40, 46]] },
  cover: { front: [[34, -10], [-8, -50]], back: [[-34, -10], [8, -50]], over: true },   // hands over the eyes (hide and seek)
  ear:   { front: [[40, 0], [22, -40]],   back: [[-6, 34], [-10, 70]], over: true },     // hand cupped at the ear
  head:  { front: [[42, -30], [-6, -86]], back: [[-6, 34], [-10, 70]], over: true },     // hand on the head (ouch)
  show:  { front: [[28, 20], [54, 6]],    back: [[40, 24], [44, 12]] },                 // both hands held out in front                  // both hands held out, palms up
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
function bgPark(P, spec) {
  if (spec?.weather === 'grey') return bgPark(P).replace(/#bfe7ff/g, '#b9c3cf').replace(/#ffd34d/g, '#b9c3cf').replace(/#9ad66b/g, '#8fbf72').replace(/#7cc95a/g, '#79b25a');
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
function bgGarden(P, spec) {               // the park without the picnic mat: a lawn to plant flowers in
  return bgPark(P, spec).replace(/<path d="M250 [^>]*#ff8f7a[^>]*\/>/, '').replace(/<path d="M300 [^>]*opacity=".55"\/>/, '');
}
function bgHome(P) {
  return P.shape('rect', 'width="800" height="500"', '#dceaf5') +   // pale blue wall: clearly different from skin (2026-12-10)
    P.detail(`<path d="M0 60H800M0 140H800M0 220H800" stroke="#c9dcec" stroke-width="3" opacity=".8"/>`) +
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
  return P.shape('rect', 'width="800" height="500"', '#e6f0dc') +   // pale green wall, not skin-coloured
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
function sky(P, spec, top, bottom) {        // spec.weather: 'grey' turns any outdoor sky dull before rain
  const g = spec?.weather === 'grey';
  return P.shape('rect', 'width="800" height="500"', g ? '#b9c3cf' : top) +
    (bottom ? P.detail(`<rect y="200" width="800" height="300" fill="${g ? '#c9d1da' : bottom}" opacity=".6"/>`) : '');
}
function bgMountain(P, spec) {             // a big mountain with a path and tiny walkers
  const g = spec?.weather === 'grey';
  return sky(P, spec, '#bfe7ff', '#e3f6ff') +
    (g ? '' : P.shape('circle', 'cx="270" cy="62" r="34"', '#ffd34d')) +
    P.shape('path', 'd="M330 330L560 70L800 330z"', g ? '#7c9a86' : '#6fb07a') +
    P.shape('path', 'd="M520 115L560 70L604 118L585 112L566 126L548 110z"', '#ffffff') +
    P.shape('path', 'd="M180 340L360 170L520 340z"', g ? '#8fae96' : '#86c48c') +
    P.detail('<path d="M560 80C540 150 610 170 575 230S500 280 540 330" stroke="#f4e3c3" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="1 14"/>') +
    [[566, 132], [588, 196], [548, 268]].map(([x, y]) => P.detail(`<g fill="${INK}"><circle cx="${x}" cy="${y - 9}" r="3"/><rect x="${x - 2.5}" y="${y - 6}" width="5" height="9" rx="2"/></g>`)).join('') +
    P.shape('path', `d="M0 ${GROUND - 100}C200 ${GROUND - 130} 420 ${GROUND - 80} 800 ${GROUND - 110}V500H0z"`, g ? '#8fbf72' : '#9ad66b') +
    P.shape('rect', `x="0" y="${GROUND - 60}" width="800" height="${500 - GROUND + 60}"`, g ? '#79b25a' : '#7cc95a');
}
function bgNight(P) {                      // night sky with a big bright moon
  let s = P.shape('rect', 'width="800" height="500"', '#1c2350') +
    P.detail('<circle cx="610" cy="120" r="92" fill="#fff6c8" opacity=".18"/>') +
    P.shape('circle', 'cx="610" cy="120" r="66"', '#fff3b0') +
    P.detail('<circle cx="588" cy="104" r="11" fill="#efe09a"/><circle cx="628" cy="140" r="8" fill="#efe09a"/><circle cx="634" cy="98" r="5" fill="#efe09a"/>');
  for (const [x, y, r] of [[80, 60, 3], [160, 130, 2], [250, 50, 2.5], [330, 110, 2], [420, 40, 3], [480, 170, 2], [740, 60, 2.5], [720, 220, 2], [60, 200, 2]])
    s += P.detail(`<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff"/>`);
  return s + P.shape('path', `d="M0 ${GROUND - 90}C200 ${GROUND - 120} 420 ${GROUND - 70} 800 ${GROUND - 100}V500H0z"`, '#2e5a3e') +
    P.shape('rect', `x="0" y="${GROUND - 50}" width="800" height="${500 - GROUND + 50}"`, '#356b47') +
    P.shape('rect', `x="70" y="${GROUND - 200}" width="22" height="140" rx="8"`, '#4a3426') + P.shape('circle', `cx="81" cy="${GROUND - 220}" r="62"`, '#244a33');
}
function bgFarm(P, spec) {                 // a red barn, hills and a path
  return sky(P, spec, '#bfe7ff', '#e3f6ff') +
    P.shape('circle', 'cx="700" cy="70" r="36"', '#ffd34d') +
    P.shape('path', `d="M0 ${GROUND - 140}C240 ${GROUND - 190} 520 ${GROUND - 120} 800 ${GROUND - 160}V500H0z"`, '#a9dc78') +
    P.shape('rect', `x="560" y="${GROUND - 250}" width="170" height="140"`, '#d8453a') +
    P.shape('path', `d="M545 ${GROUND - 250}L645 ${GROUND - 320}L745 ${GROUND - 250}z"`, '#9b2f27') +
    P.shape('rect', `x="615" y="${GROUND - 190}" width="60" height="80"`, '#7a2420') +
    P.detail(`<path d="M615 ${GROUND - 190}l60 80M675 ${GROUND - 190}l-60 80" stroke="#fff" stroke-width="5" opacity=".8"/>`) +
    P.shape('rect', `x="0" y="${GROUND - 110}" width="800" height="${500 - GROUND + 110}"`, '#8fd16a');
}
const BACKGROUNDS = { park: bgPark, home: bgHome, school: bgSchool, kitchen: bgKitchen, street: bgStreet, mountain: bgMountain, night: bgNight, farm: bgFarm, garden: bgGarden, beach: bgBeach, field: bgField, winter: bgWinter };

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
function cup(P, { x, y, size = 1 }) {        // a glass of water (y = bottom)
  const k = size;
  return P.shape('path', `d="M${x - 16 * k} ${y - 46 * k}L${x + 16 * k} ${y - 46 * k}L${x + 12 * k} ${y}L${x - 12 * k} ${y}z"`, '#e8f6ff') +
    P.shape('path', `d="M${x - 14 * k} ${y - 32 * k}L${x + 14 * k} ${y - 32 * k}L${x + 12 * k} ${y}L${x - 12 * k} ${y}z"`, '#7cc8f2') +
    P.detail(`<path d="M${x - 16 * k} ${y - 46 * k}L${x - 12 * k} ${y}L${x + 12 * k} ${y}L${x + 16 * k} ${y - 46 * k}" stroke="#5aa9d6" stroke-width="${2.5 * k}" fill="none"/>`);
}
function snack(P, { x, y, size = 1 }) {      // a bag of crackers (y = bottom)
  const k = size;
  return P.shape('path', `d="M${x - 22 * k} ${y}L${x - 20 * k} ${y - 54 * k}L${x + 20 * k} ${y - 54 * k}L${x + 22 * k} ${y}z"`, '#ffb020') +
    P.detail(`<path d="M${x - 20 * k} ${y - 54 * k}l5 -5 5 5 5 -5 5 5 5 -5 5 5 5 -5 5 5" stroke="#e39400" stroke-width="${3 * k}" fill="none"/>`) +
    P.shape('circle', `cx="${x}" cy="${y - 28 * k}" r="${11 * k}"`, '#ffffff') +
    P.shape('circle', `cx="${x}" cy="${y - 28 * k}" r="${7 * k}"`, '#d9822b');
}
function candy(P, { x, y, size = 1, color = '#ff6b8b' }) {   // a wrapped sweet
  const k = size;
  return P.shape('path', `d="M${x - 11 * k} ${y}l-10 -8v16zM${x + 11 * k} ${y}l10 -8v16z"`, color) +
    P.shape('ellipse', `cx="${x}" cy="${y}" rx="${12 * k}" ry="${9 * k}"`, color) +
    P.detail(`<path d="M${x - 5 * k} ${y - 4 * k}q5 -3 10 0" stroke="#fff" stroke-width="${2 * k}" fill="none" opacity=".8"/>`);
}
function bush(P, { x, y, size = 1 }) {       // a round bush to hide behind (y = ground)
  const k = size;
  return [[-60, -46, 48], [0, -70, 58], [60, -46, 48], [-30, -30, 44], [34, -28, 44]].map(([dx, dy, r]) =>
    P.shape('circle', `cx="${x + dx * k}" cy="${y + dy * k}" r="${r * k}"`, dy < -60 ? '#4cb866' : '#3fa45a')).join('') +
    P.detail(`<circle cx="${x - 20 * k}" cy="${y - 80 * k}" r="${5 * k}" fill="#ff6b8b"/><circle cx="${x + 38 * k}" cy="${y - 60 * k}" r="${5 * k}" fill="#ff6b8b"/>`);
}
function rain(P, { x, y, w = 170, h = 130 }) {  // grey sky and rain inside a window (x, y = top left)
  let s = P.shape('rect', `x="${x}" y="${y}" width="${w}" height="${h}" rx="10"`, '#9fb0c2');
  for (let i = 0; i < 14; i++) { const dx = (i * 37) % w, dy = (i * 53) % (h - 24); s += P.detail(`<path d="M${x + dx + 8} ${y + dy + 4}l-6 16" stroke="#e8f6ff" stroke-width="3" stroke-linecap="round"/>`); }
  return s + P.detail(`<path d="M${x + w / 2} ${y}V${y + h}M${x} ${y + h / 2}H${x + w}" stroke="#fff" stroke-width="8"/>`);
}
function bowl(P, { x, y, size = 1 }) {       // a bowl of rice (y = bottom)
  const k = size;
  return P.shape('ellipse', `cx="${x}" cy="${y - 26 * k}" rx="${24 * k}" ry="${12 * k}"`, '#ffffff') +
    P.shape('path', `d="M${x - 28 * k} ${y - 22 * k}H${x + 28 * k}Q${x + 26 * k} ${y} ${x} ${y}Q${x - 26 * k} ${y} ${x - 28 * k} ${y - 22 * k}z"`, '#2f6fe4') +
    P.detail(`<path d="M${x - 20 * k} ${y - 12 * k}h${40 * k}" stroke="#fff" stroke-width="${3 * k}" opacity=".7"/>`);
}
function fish(P, { x, y, size = 1 }) {       // a whole fish on a plate (y = plate)
  const k = size;
  return P.shape('ellipse', `cx="${x}" cy="${y}" rx="${84 * k}" ry="${18 * k}"`, '#ffffff') +
    P.detail(`<ellipse cx="${x}" cy="${y}" rx="${84 * k}" ry="${18 * k}" fill="none" stroke="#c9d6e3" stroke-width="${3 * k}"/>`) +
    P.shape('ellipse', `cx="${x - 6 * k}" cy="${y - 10 * k}" rx="${52 * k}" ry="${20 * k}"`, '#f08a3c') +
    P.shape('path', `d="M${x + 42 * k} ${y - 10 * k}l${30 * k} ${-18 * k}v${36 * k}z"`, '#e0702a') +
    P.detail(`<circle cx="${x - 40 * k}" cy="${y - 14 * k}" r="${4 * k}" fill="${INK}"/><path d="M${x - 14 * k} ${y - 24 * k}q8 14 0 28M${x + 4 * k} ${y - 26 * k}q8 16 0 32" stroke="#d65f20" stroke-width="${3 * k}" fill="none"/>`);
}
function lantern(P, { x, y, size = 1 }) {    // a red lantern hanging from y
  const k = size;
  return P.detail(`<path d="M${x} ${y}v${20 * k}" stroke="${INK}" stroke-width="3"/>`) +
    P.shape('rect', `x="${x - 14 * k}" y="${y + 18 * k}" width="${28 * k}" height="${8 * k}" rx="2"`, '#ffc21a') +
    P.shape('ellipse', `cx="${x}" cy="${y + 52 * k}" rx="${38 * k}" ry="${28 * k}"`, '#e8302a') +
    P.detail(`<path d="M${x} ${y + 24 * k}v56M${x - 18 * k} ${y + 28 * k}q-10 24 0 48M${x + 18 * k} ${y + 28 * k}q10 24 0 48" stroke="#ff7b55" stroke-width="2.5" fill="none" opacity=".8"/>`) +
    P.shape('rect', `x="${x - 14 * k}" y="${y + 78 * k}" width="${28 * k}" height="${8 * k}" rx="2"`, '#ffc21a') +
    P.detail(`<path d="M${x} ${y + 86 * k}v${22 * k}" stroke="#ffc21a" stroke-width="${4 * k}"/>`);
}
function grass(P, { x, y, size = 1 }) {      // a tuft of grass (y = ground)
  const k = size;
  return P.detail(`<path d="M${x - 14 * k} ${y}q2 -22 -8 -34M${x - 5 * k} ${y}q0 -30 4 -42M${x + 4 * k} ${y}q2 -26 12 -36M${x + 12 * k} ${y}q4 -16 14 -22" stroke="#2f8a45" stroke-width="${5 * k}" fill="none" stroke-linecap="round"/>`);
}
function can(P, { x, y, size = 1 }) {        // a watering can (y = bottom)
  const k = size;
  return P.shape('path', `d="M${x - 22 * k} ${y - 40 * k}l${-36 * k} ${-26 * k}l${-4 * k} ${6 * k}l${36 * k} ${30 * k}z"`, '#2fa6a0') +
    P.shape('rect', `x="${x - 26 * k}" y="${y - 50 * k}" width="${52 * k}" height="${50 * k}" rx="${8 * k}"`, '#36c1b9') +
    P.detail(`<path d="M${x - 10 * k} ${y - 50 * k}q10 -26 30 0" stroke="#2fa6a0" stroke-width="${6 * k}" fill="none"/><path d="M${x - 66 * k} ${y - 62 * k}l-8 10M${x - 70 * k} ${y - 56 * k}l-10 6" stroke="#7cc8f2" stroke-width="3" stroke-linecap="round"/>`);
}
function fence(P, { x = 0, y, size = 1, w = 800 }) {   // a wooden fence from x, w wide (y = ground)
  const k = size; let s = '';
  for (let px = x + 10; px < x + w; px += 70 * k) s += P.shape('rect', `x="${px}" y="${y - 90 * k}" width="${16 * k}" height="${90 * k}" rx="4"`, '#b8733f');
  return P.shape('rect', `x="${x}" y="${y - 72 * k}" width="${w}" height="${12 * k}" rx="4"`, '#c98d5c') +
    P.shape('rect', `x="${x}" y="${y - 36 * k}" width="${w}" height="${12 * k}" rx="4"`, '#c98d5c') + s;
}
function horse(P, { x, y, size = 1, facing = 1 }) {   // a brown horse (y = ground)
  const k = size, f = facing >= 0 ? 1 : -1, X = d => x + d * k * f;
  let s = '';
  for (const dx of [-46, -30, 30, 46]) s += P.shape('rect', `x="${X(dx) - 7 * k}" y="${y - 78 * k}" width="${14 * k}" height="${78 * k}" rx="5"`, dx === -30 || dx === 30 ? '#8a5530' : '#a8683b');
  s += P.limb(`M${X(-62)} ${y - 110 * k}q${-24 * k * f} ${10 * k} ${-20 * k * f} ${50 * k}`, '#5a3518', 12 * k);
  s += P.shape('ellipse', `cx="${x}" cy="${y - 100 * k}" rx="${70 * k}" ry="${32 * k}"`, '#a8683b');
  s += P.shape('path', `d="M${X(40)} ${y - 118 * k}L${X(78)} ${y - 178 * k}L${X(100)} ${y - 160 * k}L${X(70)} ${y - 100 * k}z"`, '#a8683b');
  s += P.shape('ellipse', `cx="${X(96)}" cy="${y - 170 * k}" rx="${32 * k}" ry="${17 * k}"`, '#a8683b');
  s += P.shape('path', `d="M${X(72)} ${y - 192 * k}l${4 * k * f} ${-14 * k}l${8 * k * f} ${12 * k}z"`, '#a8683b');
  s += P.limb(`M${X(80)} ${y - 186 * k}L${X(46)} ${y - 124 * k}`, '#5a3518', 10 * k);
  return s + P.detail(`<circle cx="${X(96)}" cy="${y - 176 * k}" r="${3.5 * k}" fill="${INK}"/><circle cx="${X(122)}" cy="${y - 166 * k}" r="${2.5 * k}" fill="${INK}" opacity=".6"/>`);
}
function cow(P, { x, y, size = 1, facing = 1 }) {     // a black-and-white cow (y = ground)
  const k = size, f = facing >= 0 ? 1 : -1, X = d => x + d * k * f;
  let s = '';
  for (const dx of [-50, -32, 32, 50]) s += P.shape('rect', `x="${X(dx) - 8 * k}" y="${y - 66 * k}" width="${16 * k}" height="${66 * k}" rx="5"`, '#f4f4f4');
  s += P.limb(`M${X(-74)} ${y - 100 * k}q${-14 * k * f} ${20 * k} ${-8 * k * f} ${46 * k}`, '#f4f4f4', 6 * k);
  s += P.shape('rect', `x="${x - 78 * k}" y="${y - 126 * k}" width="${156 * k}" height="${70 * k}" rx="${30 * k}"`, '#ffffff');
  s += P.detail(`<path d="M${X(-40)} ${y - 124 * k}q20 10 10 34q-24 4 -30 -16zM${X(20)} ${y - 80 * k}q20 -10 34 8q-10 18 -30 12z" fill="${INK}"/>`);
  s += P.shape('ellipse', `cx="${X(92)}" cy="${y - 128 * k}" rx="${30 * k}" ry="${26 * k}"`, '#ffffff');
  s += P.shape('ellipse', `cx="${X(108)}" cy="${y - 116 * k}" rx="${20 * k}" ry="${14 * k}"`, '#ffb3c0');
  s += P.detail(`<path d="M${X(76)} ${y - 150 * k}q-6 -14 -16 -16M${X(100)} ${y - 152 * k}q4 -14 14 -16" stroke="#e6d3a8" stroke-width="${6 * k}" fill="none" stroke-linecap="round"/>`);
  return s + P.detail(`<circle cx="${X(86)}" cy="${y - 136 * k}" r="${3.5 * k}" fill="${INK}"/><circle cx="${X(104)}" cy="${y - 116 * k}" r="${2 * k}" fill="${INK}"/><circle cx="${X(114)}" cy="${y - 116 * k}" r="${2 * k}" fill="${INK}"/>`);
}
function bird(P, { x, y, size = 1, facing = 1, color = '#2f6fe4' }) {    // a small bird sitting at (x, y)
  const k = size, f = facing >= 0 ? 1 : -1;
  return P.shape('ellipse', `cx="${x}" cy="${y - 10 * k}" rx="${14 * k}" ry="${10 * k}"`, color) +
    P.shape('circle', `cx="${x + 11 * k * f}" cy="${y - 20 * k}" r="${7 * k}"`, color) +
    P.shape('path', `d="M${x + 17 * k * f} ${y - 21 * k}l${8 * k * f} ${2 * k}l${-8 * k * f} ${3 * k}z"`, '#ffc21a') +
    P.shape('path', `d="M${x - 4 * k * f} ${y - 12 * k}q${-10 * k * f} ${-8 * k} ${-18 * k * f} ${2 * k}q${10 * k * f} ${6 * k} ${18 * k * f} ${-2 * k}z"`, shade(color, -0.25)) +
    P.detail(`<circle cx="${x + 13 * k * f}" cy="${y - 22 * k}" r="${1.8 * k}" fill="${INK}"/>`);
}
function darkcloud(P, { x, y, size = 1 }) {  // a heavy grey cloud
  const k = size;
  return [[-40, 6, 30], [0, -10, 40], [42, 4, 30], [-10, 14, 30], [22, 16, 28]].map(([dx, dy, r]) =>
    P.shape('circle', `cx="${x + dx * k}" cy="${y + dy * k}" r="${r * k}"`, dy < 0 ? '#6f7b8a' : '#5d6878')).join('');
}
function wind(P, { x, y, size = 1 }) {       // three gusts of wind
  const k = size;
  return P.detail(`<g stroke="#ffffff" stroke-width="${5 * k}" fill="none" stroke-linecap="round" opacity=".9"><path d="M${x} ${y}h${90 * k}q24 0 20 -18q-6 -14 -20 -4"/><path d="M${x + 30 * k} ${y + 26 * k}h${110 * k}q20 2 16 18q-6 12 -18 4"/><path d="M${x - 20 * k} ${y + 52 * k}h${70 * k}"/></g>`);
}

const K = (k, d) => d * k;
function fire(P, { x, y, size = 1 }) {        // a campfire: logs, stones and flames (y = ground)
  const k = size;
  return [-46, -24, 0, 24, 46].map(d => P.shape('ellipse', `cx="${x + d * k}" cy="${y - 6 * k}" rx="${13 * k}" ry="${9 * k}"`, '#9aa5b1')).join('') +
    P.limb(`M${x - 40 * k} ${y - 14 * k}L${x + 40 * k} ${y - 30 * k}`, '#8a5530', 12 * k) + P.limb(`M${x - 40 * k} ${y - 30 * k}L${x + 40 * k} ${y - 14 * k}`, '#7a4b2a', 12 * k) +
    P.shape('path', `d="M${x - 34 * k} ${y - 24 * k}Q${x - 30 * k} ${y - 80 * k} ${x - 6 * k} ${y - 120 * k}Q${x} ${y - 80 * k} ${x + 10 * k} ${y - 96 * k}Q${x + 36 * k} ${y - 60 * k} ${x + 34 * k} ${y - 24 * k}z"`, '#ff7a1a') +
    P.shape('path', `d="M${x - 18 * k} ${y - 24 * k}Q${x - 14 * k} ${y - 60 * k} ${x} ${y - 78 * k}Q${x + 20 * k} ${y - 50 * k} ${x + 18 * k} ${y - 24 * k}z"`, '#ffd34d');
}
function coat(P, { x, y, size = 1, color = '#e8503a' }) {   // a coat on a hook (y = hook)
  const k = size;
  return P.detail(`<circle cx="${x}" cy="${y}" r="${5 * k}" fill="#7a4b2a"/>`) +
    P.shape('path', `d="M${x - 20 * k} ${y + 8 * k}H${x + 20 * k}L${x + 34 * k} ${y + 110 * k}H${x - 34 * k}z"`, color) +
    P.detail(`<path d="M${x} ${y + 10 * k}V${y + 108 * k}" stroke="${INK}" stroke-width="${2 * k}" opacity=".35"/><circle cx="${x - 6 * k}" cy="${y + 40 * k}" r="${3 * k}" fill="#fff"/><circle cx="${x - 6 * k}" cy="${y + 66 * k}" r="${3 * k}" fill="#fff"/>`);
}
function doll(P, { x, y, size = 1, color = '#ff6b8b', boy = false }) {   // a small doll (y = bottom)
  const k = size;
  return P.shape('path', `d="M${x - 14 * k} ${y}L${x - 10 * k} ${y - 34 * k}H${x + 10 * k}L${x + 14 * k} ${y}z"`, color) +
    P.shape('circle', `cx="${x}" cy="${y - 46 * k}" r="${13 * k}"`, SKIN) +
    P.shape('path', boy ? `d="M${x - 13 * k} ${y - 48 * k}a13 13 0 0 1 ${26 * k} 0z"` : `d="M${x - 15 * k} ${y - 40 * k}V${y - 50 * k}a15 15 0 0 1 ${30 * k} 0V${y - 40 * k}z"`, boy ? '#6b3b1e' : INK) +
    P.detail(`<circle cx="${x - 4 * k}" cy="${y - 44 * k}" r="${1.6 * k}" fill="${INK}"/><circle cx="${x + 4 * k}" cy="${y - 44 * k}" r="${1.6 * k}" fill="${INK}"/>`);
}
function photo(P, { x, y, size = 1 }) {      // a framed photo of a baby (x, y = centre)
  const k = size;
  return P.shape('rect', `x="${x - 52 * k}" y="${y - 40 * k}" width="${104 * k}" height="${80 * k}" rx="${6 * k}"`, '#c98d5c') +
    P.shape('rect', `x="${x - 42 * k}" y="${y - 30 * k}" width="${84 * k}" height="${60 * k}"`, '#dff1ff') +
    P.shape('circle', `cx="${x}" cy="${y - 2 * k}" r="${18 * k}"`, SKIN) +
    P.detail(`<path d="M${x - 10 * k} ${y - 14 * k}q10 -10 20 0" stroke="#6b3b1e" stroke-width="${3 * k}" fill="none"/><circle cx="${x - 6 * k}" cy="${y - 2 * k}" r="${2 * k}" fill="${INK}"/><circle cx="${x + 6 * k}" cy="${y - 2 * k}" r="${2 * k}" fill="${INK}"/><path d="M${x - 5 * k} ${y + 7 * k}q5 4 10 0" stroke="${INK}" stroke-width="${2 * k}" fill="none"/>`);
}
function toycar(P, { x, y, size = 1, color = '#e8503a' }) {   // a toy car (y = bottom)
  const k = size;
  return P.shape('rect', `x="${x - 40 * k}" y="${y - 30 * k}" width="${80 * k}" height="${22 * k}" rx="${8 * k}"`, color) +
    P.shape('path', `d="M${x - 22 * k} ${y - 30 * k}l${8 * k} ${-16 * k}h${26 * k}l${10 * k} ${16 * k}z"`, color) +
    P.shape('path', `d="M${x - 16 * k} ${y - 30 * k}l${5 * k} ${-11 * k}h${9 * k}v${11 * k}zM${x + 4 * k} ${y - 30 * k}v${-11 * k}h${9 * k}l${7 * k} ${11 * k}z"`, '#cfeaff') +
    [-24, 24].map(d => P.shape('circle', `cx="${x + d * k}" cy="${y - 8 * k}" r="${9 * k}"`, INK)).join('');
}
function plane(P, { x, y, size = 1 }) {      // a toy plane (x, y = centre)
  const k = size;
  return P.shape('path', `d="M${x - 50 * k} ${y}Q${x - 40 * k} ${y - 10 * k} ${x + 40 * k} ${y - 6 * k}Q${x + 54 * k} ${y} ${x + 40 * k} ${y + 6 * k}Q${x - 40 * k} ${y + 10 * k} ${x - 50 * k} ${y}z"`, '#ffffff') +
    P.shape('path', `d="M${x - 6 * k} ${y - 2 * k}l${-14 * k} ${-34 * k}h${14 * k}l${22 * k} ${34 * k}zM${x - 6 * k} ${y + 2 * k}l${-14 * k} ${30 * k}h${14 * k}l${22 * k} ${-30 * k}z"`, '#2f6fe4') +
    P.shape('path', `d="M${x - 46 * k} ${y - 2 * k}l${-6 * k} ${-18 * k}h${10 * k}l${10 * k} ${16 * k}z"`, '#e8503a');
}
function blanket(P, { x, y, size = 1 }) {    // a small folded blanket (y = bottom)
  const k = size;
  return P.shape('rect', `x="${x - 34 * k}" y="${y - 40 * k}" width="${68 * k}" height="${40 * k}" rx="${10 * k}"`, '#ff9ab0') +
    P.detail(`<path d="M${x - 34 * k} ${y - 20 * k}H${x + 34 * k}" stroke="#fff" stroke-width="${3 * k}" opacity=".7"/><circle cx="${x - 14 * k}" cy="${y - 30 * k}" r="${3 * k}" fill="#fff"/><circle cx="${x + 14 * k}" cy="${y - 10 * k}" r="${3 * k}" fill="#fff"/>`);
}
function bag(P, { x, y, size = 1, color = '#2fa6a0' }) {  // a bag (y = bottom)
  const k = size;
  return P.detail(`<path d="M${x - 16 * k} ${y - 50 * k}q16 -26 32 0" stroke="${shade(color, -0.25)}" stroke-width="${6 * k}" fill="none"/>`) +
    P.shape('rect', `x="${x - 32 * k}" y="${y - 52 * k}" width="${64 * k}" height="${52 * k}" rx="${10 * k}"`, color) +
    P.shape('rect', `x="${x - 22 * k}" y="${y - 34 * k}" width="${44 * k}" height="${18 * k}" rx="${5 * k}"`, shade(color, -0.15));
}
function crown(P, { x, y, size = 1 }) {      // a paper crown (y = bottom)
  const k = size;
  return P.shape('path', `d="M${x - 30 * k} ${y}V${y - 22 * k}l${15 * k} ${12 * k}l${15 * k} ${-22 * k}l${15 * k} ${22 * k}l${15 * k} ${-12 * k}V${y}z"`, '#ffc21a') +
    P.detail(`<circle cx="${x}" cy="${y - 10 * k}" r="${4 * k}" fill="#e8503a"/>`);
}
function egg(P, { x, y, size = 1, color = '#fff4e0' }) {   // an egg (y = bottom)
  const k = size;
  return P.shape('ellipse', `cx="${x}" cy="${y - 13 * k}" rx="${10 * k}" ry="${13 * k}"`, color) +
    P.detail(`<ellipse cx="${x - 3 * k}" cy="${y - 17 * k}" rx="${2.5 * k}" ry="${4 * k}" fill="#fff" opacity=".6"/>`);
}
function dragon(P, { x, y, size = 1 }) {     // a New Year dragon dance: a long body on poles (x = head, y = ground)
  const k = size; let s = '';
  for (let i = 5; i >= 0; i--) {
    const cx = x - (40 + i * 64) * k, cy = y - (150 + (i % 2 ? 26 : -6)) * k;
    s += P.limb(`M${cx} ${cy + 26 * k}V${y - 10 * k}`, '#8a5530', 5 * k);
    s += P.shape('ellipse', `cx="${cx}" cy="${cy}" rx="${40 * k}" ry="${30 * k}"`, i % 2 ? '#e8302a' : '#d8242a');
    s += P.detail(`<path d="M${cx - 20 * k} ${cy - 20 * k}l8 -14 8 14 8 -14 8 14" stroke="#ffc21a" stroke-width="${4 * k}" fill="none"/>`);
  }
  s += P.shape('ellipse', `cx="${x}" cy="${y - 158 * k}" rx="${48 * k}" ry="${36 * k}"`, '#e8302a');
  s += P.detail(`<circle cx="${x + 10 * k}" cy="${y - 170 * k}" r="${10 * k}" fill="#fff"/><circle cx="${x + 13 * k}" cy="${y - 170 * k}" r="${5 * k}" fill="${INK}"/><path d="M${x + 20 * k} ${y - 140 * k}q20 4 30 -8M${x - 20 * k} ${y - 192 * k}q-6 -26 14 -34M${x + 4 * k} ${y - 194 * k}q4 -24 24 -26" stroke="#ffc21a" stroke-width="${5 * k}" fill="none" stroke-linecap="round"/>`);
  return s + P.limb(`M${x} ${y - 126 * k}V${y - 10 * k}`, '#8a5530', 5 * k);
}
function caterpillar(P, { x, y, size = 1 }) {   // a fuzzy caterpillar (y = ground)
  const k = size; let s = '';
  for (let i = 4; i >= 0; i--) s += P.shape('circle', `cx="${x - i * 12 * k}" cy="${y - 9 * k - (i % 2 ? 4 * k : 0)}" r="${9 * k}"`, '#57b947');
  return s + P.detail(`<circle cx="${x + 3 * k}" cy="${y - 12 * k}" r="${1.8 * k}" fill="${INK}"/><path d="M${x - 50 * k} ${y - 20 * k}h52" stroke="#2f8a45" stroke-width="${1.5 * k}" stroke-dasharray="2 4"/>`);
}
function sheep(P, { x, y, size = 1, facing = 1 }) {   // a woolly sheep (y = ground)
  const k = size, f = facing >= 0 ? 1 : -1;
  let s = [-26, 26].map(d => P.shape('rect', `x="${x + d * k - 5 * k}" y="${y - 36 * k}" width="${10 * k}" height="${36 * k}" rx="4"`, INK)).join('');
  s += [[-30, -50, 22], [0, -58, 26], [30, -50, 22], [-16, -40, 22], [16, -40, 22]].map(([dx, dy, r]) => P.shape('circle', `cx="${x + dx * k}" cy="${y + dy * k}" r="${r * k}"`, '#ffffff')).join('');
  return s + P.shape('ellipse', `cx="${x + 50 * k * f}" cy="${y - 58 * k}" rx="${14 * k}" ry="${18 * k}"`, '#3a3a48') +
    P.detail(`<circle cx="${x + 54 * k * f}" cy="${y - 62 * k}" r="${2.5 * k}" fill="#fff"/>`);
}
function stall(P, { x, y, size = 1 }) {      // a little fruit stall with a sign (y = ground)
  const k = size;
  return P.shape('rect', `x="${x - 90 * k}" y="${y - 74 * k}" width="${180 * k}" height="${16 * k}" rx="5"`, '#c98d5c') +
    P.shape('rect', `x="${x - 80 * k}" y="${y - 58 * k}" width="${12 * k}" height="${58 * k}"`, '#8a5a3c') + P.shape('rect', `x="${x + 68 * k}" y="${y - 58 * k}" width="${12 * k}" height="${58 * k}"`, '#8a5a3c') +
    P.shape('rect', `x="${x - 70 * k}" y="${y - 58 * k}" width="${140 * k}" height="${40 * k}"`, '#ffe9a8') +
    P.detail(`<path d="M${x - 70 * k} ${y - 38 * k}H${x + 70 * k}" stroke="#e8b84a" stroke-width="3"/>`);
}
function coin(P, { x, y, size = 1 }) {
  const k = size;
  return P.shape('circle', `cx="${x}" cy="${y - 8 * k}" r="${8 * k}"`, '#ffc21a') + P.detail(`<circle cx="${x}" cy="${y - 8 * k}" r="${5 * k}" fill="none" stroke="#e39400" stroke-width="1.5"/>`);
}
function teddy(P, { x, y, size = 1 }) {      // a teddy bear (y = bottom)
  const k = size, B = '#b8733f';
  return P.shape('ellipse', `cx="${x}" cy="${y - 20 * k}" rx="${20 * k}" ry="${20 * k}"`, B) +
    [-14, 14].map(d => P.shape('circle', `cx="${x + d * k}" cy="${y - 64 * k}" r="${8 * k}"`, B)).join('') +
    P.shape('circle', `cx="${x}" cy="${y - 50 * k}" r="${16 * k}"`, B) +
    P.shape('ellipse', `cx="${x}" cy="${y - 44 * k}" rx="${7 * k}" ry="${5 * k}"`, '#f1d1a8') +
    P.detail(`<circle cx="${x - 6 * k}" cy="${y - 54 * k}" r="${2 * k}" fill="${INK}"/><circle cx="${x + 6 * k}" cy="${y - 54 * k}" r="${2 * k}" fill="${INK}"/><circle cx="${x}" cy="${y - 46 * k}" r="${2 * k}" fill="${INK}"/>`);
}
function easel(P, { x, y, size = 1 }) {      // a picture on an easel: a boat on water, trees and light (y = ground)
  const k = size;
  return P.limb(`M${x - 50 * k} ${y}L${x - 30 * k} ${y - 150 * k}M${x + 50 * k} ${y}L${x + 30 * k} ${y - 150 * k}`, '#8a5530', 8 * k) +
    P.shape('rect', `x="${x - 70 * k}" y="${y - 200 * k}" width="${140 * k}" height="${110 * k}" rx="4"`, '#ffffff') +
    P.shape('rect', `x="${x - 64 * k}" y="${y - 140 * k}" width="${128 * k}" height="${44 * k}"`, '#7cc8f2') +
    P.shape('path', `d="M${x - 30 * k} ${y - 140 * k}h${56 * k}l${-10 * k} ${14 * k}h${-36 * k}z"`, '#e8503a') +
    P.shape('path', `d="M${x - 2 * k} ${y - 140 * k}v${-34 * k}l${22 * k} ${30 * k}z"`, '#ffc21a') +
    P.shape('circle', `cx="${x + 44 * k}" cy="${y - 166 * k}" r="${16 * k}"`, '#4cb866') +
    P.detail(`<path d="M${x + 44 * k} ${y - 150 * k}v10M${x + 30 * k} ${y - 192 * k}l-6 -6M${x + 58 * k} ${y - 192 * k}l6 -6" stroke="#8a5530" stroke-width="3"/><path d="M${x - 50 * k} ${y - 118 * k}q6 -4 12 0" stroke="#fff" stroke-width="3" fill="none"/>`);
}
function pig(P, { x, y, size = 1 }) {        // a toy pig (y = bottom)
  const k = size, C = '#ffb3c6';
  return [-14, 14].map(d => P.shape('rect', `x="${x + d * k - 4 * k}" y="${y - 12 * k}" width="${8 * k}" height="${12 * k}" rx="3"`, C)).join('') +
    P.shape('ellipse', `cx="${x}" cy="${y - 22 * k}" rx="${26 * k}" ry="${18 * k}"`, C) +
    P.shape('ellipse', `cx="${x + 26 * k}" cy="${y - 24 * k}" rx="${7 * k}" ry="${8 * k}"`, '#ff8fab') +
    P.detail(`<circle cx="${x + 12 * k}" cy="${y - 30 * k}" r="${2 * k}" fill="${INK}"/><path d="M${x - 10 * k} ${y - 40 * k}l4 -8 5 8M${x - 26 * k} ${y - 24 * k}q-8 -2 -6 -8" stroke="#ff8fab" stroke-width="${3 * k}" fill="none"/>`);
}
function tank(P, { x, y, size = 1 }) {       // a fish tank at the market (y = bottom)
  const k = size;
  return P.shape('rect', `x="${x - 90 * k}" y="${y - 90 * k}" width="${180 * k}" height="${90 * k}" rx="6"`, '#bfe7ff') +
    P.shape('rect', `x="${x - 90 * k}" y="${y - 70 * k}" width="${180 * k}" height="${70 * k}"`, '#7cc8f2') +
    [[-40, -40, 0.6], [30, -26, 0.9]].map(([dx, dy, s2]) => P.shape('ellipse', `cx="${x + dx * k}" cy="${y + dy * k}" rx="${30 * s2 * k}" ry="${12 * s2 * k}"`, '#8a9bb0') +
      P.shape('path', `d="M${x + (dx + 28 * s2) * k} ${y + dy * k}l${14 * s2 * k} ${-10 * s2 * k}v${20 * s2 * k}z"`, '#8a9bb0')).join('') +
    P.detail(`<rect x="${x - 90 * k}" y="${y - 90 * k}" width="${180 * k}" height="${90 * k}" rx="6" fill="none" stroke="#5aa9d6" stroke-width="4"/>`);
}
function watch(P, { x, y, size = 1 }) {      // a wrist watch (x, y = centre)
  const k = size;
  return P.shape('rect', `x="${x - 6 * k}" y="${y - 22 * k}" width="${12 * k}" height="${44 * k}" rx="4"`, '#2f6fe4') +
    P.shape('circle', `cx="${x}" cy="${y}" r="${12 * k}"`, '#ffffff') +
    P.detail(`<circle cx="${x}" cy="${y}" r="${12 * k}" fill="none" stroke="${INK}" stroke-width="2"/><path d="M${x} ${y}v-7M${x} ${y}h5" stroke="${INK}" stroke-width="2"/>`);
}
function pond(P, { x, y, size = 1, w = 400 }) {   // a frozen pond (x, y = centre)
  const k = size;
  return P.shape('ellipse', `cx="${x}" cy="${y}" rx="${w / 2}" ry="${50 * k}"`, '#cfeeff') +
    P.detail(`<path d="M${x - 120} ${y - 10}l40 14 30 -10M${x + 40} ${y + 6}l50 -12 40 16" stroke="#ffffff" stroke-width="4" fill="none"/>`);
}
function dog(P, { x, y, size = 1, facing = 1 }) {   // a puppy (y = ground)
  const k = size, f = facing >= 0 ? 1 : -1, C = '#f0b66a';
  return [-20, -8, 10, 22].map(d => P.shape('rect', `x="${x + d * k * f - 4 * k}" y="${y - 26 * k}" width="${9 * k}" height="${26 * k}" rx="4"`, C)).join('') +
    P.limb(`M${x - 30 * k * f} ${y - 36 * k}q${-14 * k * f} ${-10 * k} ${-10 * k * f} ${-24 * k}`, C, 6 * k) +
    P.shape('ellipse', `cx="${x}" cy="${y - 34 * k}" rx="${32 * k}" ry="${15 * k}"`, C) +
    P.shape('circle', `cx="${x + 32 * k * f}" cy="${y - 50 * k}" r="${16 * k}"`, C) +
    P.shape('ellipse', `cx="${x + 24 * k * f}" cy="${y - 52 * k}" rx="${7 * k}" ry="${13 * k}"`, '#b8733f') +
    P.detail(`<circle cx="${x + 38 * k * f}" cy="${y - 54 * k}" r="${2.5 * k}" fill="${INK}"/><circle cx="${x + 47 * k * f}" cy="${y - 46 * k}" r="${3 * k}" fill="${INK}"/>`);
}
function bgBeach(P, spec) {                 // sand, sea and sky
  return sky(P, spec, '#bfe7ff', '#e3f6ff') + P.shape('circle', 'cx="680" cy="70" r="34"', '#ffd34d') +
    P.shape('rect', 'x="0" y="200" width="800" height="140"', '#4fb3e8') +
    P.detail('<path d="M0 240q40 -10 80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0t80 0" stroke="#fff" stroke-width="4" fill="none" opacity=".7"/>') +
    P.shape('path', `d="M0 330Q400 300 800 330V500H0z"`, '#f4d99a');
}
function bgField(P, spec) {                 // rice fields with water
  return sky(P, spec, '#bfe7ff', '#e3f6ff') + P.shape('circle', 'cx="120" cy="70" r="34"', '#ffd34d') +
    P.shape('path', `d="M0 ${GROUND - 170}C240 ${GROUND - 200} 520 ${GROUND - 150} 800 ${GROUND - 180}V500H0z"`, '#8fcf6a') +
    [0, 1, 2].map(r => P.shape('rect', `x="0" y="${GROUND - 140 + r * 40}" width="800" height="28"`, '#9fd8f2') +
      P.detail(`<path d="${Array.from({ length: 20 }, (_, i) => `M${20 + i * 40} ${GROUND - 136 + r * 40}v20`).join('')}" stroke="#3f9a45" stroke-width="4"/>`)).join('') +
    P.shape('rect', `x="0" y="${GROUND - 20}" width="800" height="${500 - GROUND + 20}"`, '#b9925f');
}
function bgWinter(P, spec) {                // a snowy park
  return P.shape('rect', 'width="800" height="500"', '#e7eef6') +
    P.shape('path', `d="M0 ${GROUND - 110}C200 ${GROUND - 140} 420 ${GROUND - 90} 800 ${GROUND - 120}V500H0z"`, '#ffffff') +
    P.shape('rect', `x="680" y="${GROUND - 220}" width="22" height="140" rx="8"`, '#6b4a33') +
    P.detail(`<path d="M691 ${GROUND - 200}l-40 -40M691 ${GROUND - 180}l44 -44" stroke="#6b4a33" stroke-width="8" stroke-linecap="round"/>`) +
    [[90, 60], [260, 120], [420, 40], [560, 150], [740, 90]].map(([x, y]) => P.detail(`<circle cx="${x}" cy="${y}" r="4" fill="#fff"/>`)).join('');
}

function bug(P, { x, y, size = 1 }) {        // a tiny beetle (y = ground)
  const k = size;
  return P.shape('ellipse', `cx="${x}" cy="${y - 5 * k}" rx="${7 * k}" ry="${5 * k}"`, '#3a3a48') + P.shape('circle', `cx="${x + 7 * k}" cy="${y - 6 * k}" r="${3 * k}"`, INK) +
    P.detail(`<path d="M${x - 4 * k} ${y}l-3 3M${x} ${y}v3M${x + 4 * k} ${y}l3 3" stroke="${INK}" stroke-width="1.5"/>`);
}
function bread(P, { x, y, size = 1 }) {      // a bun (y = bottom)
  const k = size;
  return P.shape('ellipse', `cx="${x}" cy="${y - 12 * k}" rx="${22 * k}" ry="${13 * k}"`, '#e6a25a') +
    P.detail(`<path d="M${x - 10 * k} ${y - 20 * k}l4 6M${x} ${y - 22 * k}l4 6M${x + 10 * k} ${y - 20 * k}l4 6" stroke="#c97c34" stroke-width="2"/>`);
}
function bamboo(P, { x, y, size = 1 }) {     // a clump of bamboo (y = ground)
  const k = size; let s = '';
  for (const [dx, h] of [[-30, 260], [0, 300], [30, 240], [56, 280]]) {
    s += P.shape('rect', `x="${x + dx * k - 7 * k}" y="${y - h * k}" width="${14 * k}" height="${h * k}" rx="5"`, '#58b04a');
    for (let j = 60; j < h; j += 60) s += P.detail(`<path d="M${x + dx * k - 7 * k} ${y - j * k}h${14 * k}" stroke="#3f8a35" stroke-width="3"/><path d="M${x + dx * k + 7 * k} ${y - j * k}q20 -10 34 -4q-16 10 -34 4z" fill="#6cc45a"/>`);
  }
  return s;
}
function rabbit(P, { x, y, size = 1, facing = 1 }) {   // a white rabbit (y = ground)
  const k = size, f = facing >= 0 ? 1 : -1;
  return P.shape('ellipse', `cx="${x}" cy="${y - 18 * k}" rx="${24 * k}" ry="${18 * k}"`, '#ffffff') +
    P.shape('circle', `cx="${x + 20 * k * f}" cy="${y - 34 * k}" r="${13 * k}"`, '#ffffff') +
    P.shape('ellipse', `cx="${x + 16 * k * f}" cy="${y - 62 * k}" rx="${5 * k}" ry="${16 * k}"`, '#ffffff') + P.shape('ellipse', `cx="${x + 26 * k * f}" cy="${y - 60 * k}" rx="${5 * k}" ry="${16 * k}"`, '#ffffff') +
    P.detail(`<ellipse cx="${x + 16 * k * f}" cy="${y - 62 * k}" rx="${2 * k}" ry="${10 * k}" fill="#ffc0cb"/><circle cx="${x + 25 * k * f}" cy="${y - 36 * k}" r="${2 * k}" fill="${INK}"/><circle cx="${x - 22 * k * f}" cy="${y - 20 * k}" r="${6 * k}" fill="#f2f2f2"/>`);
}

const PROPS = { bug, bread, bamboo, rabbit, fire, coat, doll, photo, toycar, plane, blanket, bag, crown, egg, dragon, caterpillar, sheep, stall, coin, teddy, easel, pig, tank, watch, pond, dog, watermelon, apple, phone, heart, ball, book, cake, flower, table, cat, cup, snack, candy, bush, rain, bowl, fish, lantern, grass, can, fence, horse, cow, bird, darkcloud, wind };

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

function person(P, { who, x, y = GROUND, facing = 1, pose = 'idle', mood = 'happy', dirty = false }) {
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
    return P.limb(d, SKIN, 13) + P.shape('circle', `cx="${sx + hx * f}" cy="${sh.y + hy2}" r="8"`, SKIN) +
      (dirty ? P.detail(`<circle cx="${sx + hx * f - 3}" cy="${sh.y + hy2 - 2}" r="3.2" fill="#7a4b2a"/><circle cx="${sx + hx * f + 3}" cy="${sh.y + hy2 + 3}" r="2.6" fill="#7a4b2a"/>`) : '');
  };
  const over = POSES[pose]?.over;           // hands at the head: both arms are drawn after the face
  // back arm behind the body
  // people face the viewer, so the "back" arm is simply the other arm: both are drawn over the body (2026-12-10),
  // poses with a hand at the head draw both arms after the face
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
  if (!over) s += arm('back') + arm('front');
  // sleeves
  for (const side of [-1, 1]) s += P.shape('circle', `cx="${x + side * 24}" cy="${sh.y}" r="12"`, c.top);
  // neck
  s += P.shape('rect', `x="${x - 8}" y="${hy + R - 8}" width="16" height="16" rx="5"`, SKIN);
  // hair behind
  if (who === 'mia') {
    s += P.shape('circle', `cx="${x - 40}" cy="${hy - 34}" r="20"`, c.hair) + P.shape('circle', `cx="${x + 40}" cy="${hy - 34}" r="20"`, c.hair);
    s += P.limb(`M${x - 50} ${hy - 50}l12 10`, c.tie, 6) + P.limb(`M${x + 50} ${hy - 50}l-12 10`, c.tie, 6);
    s += P.shape('circle', `cx="${x}" cy="${hy - 4}" r="${R + 3}"`, c.hair);
  } else if (who === 'teacher') {             // a short bob
    s += P.shape('path', `d="M${x - R - 6} ${hy + 26}V${hy - 6}a${R + 6} ${R + 6} 0 0 1 ${2 * R + 12} 0V${hy + 26}z"`, c.hair);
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
  } else if (who === 'teacher') {
    s += P.shape('path', `d="M${x - R + 2} ${hy + 4}c2-24 18-34 ${R} -34s${R - 4} 10 ${R - 2} 34c-12-10-24-14-${R - 2}-14s-${R - 14} 4-${R} 14z"`, c.hair);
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
  if (over) s += arm('back') + arm('front');
  if (c.glasses) s += P.detail(`<g fill="none" stroke="${INK}" stroke-width="2.6"><circle cx="${x - 14 + f * 4}" cy="${hy + 8}" r="9"/><circle cx="${x + 14 + f * 4}" cy="${hy + 8}" r="9"/><path d="M${x - 5 + f * 4} ${hy + 8}h10"/></g>`);
  s += '</g>';
  return s;
}

export function renderScene(spec, style = 'flat') {
  const P = makePainter(style);
  const bg = (BACKGROUNDS[spec.bg] || bgPark)(P, spec);
  const props = (spec.props || []).map(p => (PROPS[p.type] || (() => ''))(P, p)).join('');
  const people = [...(spec.people || [])].sort((a, b) => (a.y || GROUND) - (b.y || GROUND)).map(p => person(P, p)).join('');
  const front = (spec.front || []).map(p => (PROPS[p.type] || (() => ''))(P, p)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" role="img" aria-label="${spec.alt || 'Lesson picture'}">` +
    `<defs>${P.defs()}</defs>${bg}${props}${people}${front}</svg>`;
}
export const KIT = { people: Object.keys(PEOPLE), poses: Object.keys(POSES), moods: ['happy', 'grin', 'pout', 'surprise', 'think'], backgrounds: Object.keys(BACKGROUNDS), props: Object.keys(PROPS) };
