"""Build docs/data/course.json from course/ sources.

Inputs:
  course/L1_chars.csv      300 L1 characters, 10 units (made by scripts/l1.py)
  course/L1_lessons.json   authored lessons (zh text + per-character pinyin)
  --dict PATH              chinese-dictionary char_common_base.json (pinyin readings
                           used to judge homophones when scoring speech)
Checks: every lesson character is taught in its unit or earlier; pinyin count matches.
"""
import csv, json, re, sys, argparse, unicodedata, hashlib, os

ap = argparse.ArgumentParser()
ap.add_argument('--dict', default='course/char_common_base.json', help='chinese-dictionary char_common_base.json (MIT)')
ap.add_argument('--root', default='.')
a = ap.parse_args()
R = a.root

HAN = re.compile(r'[一-鿿]')
units = {}
chars = []
for row in csv.DictReader(open(f'{R}/course/L1_chars.csv', encoding='utf-8-sig')):
    u = int(row['unit'])
    units.setdefault(u, []).append(row['char'])
    chars.append({'c': row['char'], 'u': u, 'py': row['pinyin'].split('/')[0]})

src = json.load(open(f'{R}/course/L1_lessons.json', encoding='utf-8'))
errors = []
seen = set()
for L in src['lessons']:
    allowed = set(c for u in range(1, L['unit'] + 1) for c in units[u])
    cues = {c: w for c, w in L.get('newChars', [])}
    order = []
    for ln in L['lines']:
        hz = HAN.findall(ln['zh'])
        py = ln['py'].split()
        if len(hz) != len(py):
            errors.append(f"{L['id']} pinyin count {len(py)} != {len(hz)}: {ln['zh']}")
        for c in hz:
            if c not in allowed:
                errors.append(f"{L['id']} uses {c} (not taught by unit {L['unit']})")
            if c not in seen and c not in order:
                order.append(c)
    seen.update(order)
    q = L.get('question') or {}
    qtext = q.get('options', []) + [x for pr in q.get('pairs', []) for x in pr]
    for c in HAN.findall(''.join(qtext)):
        if c not in seen:
            errors.append(f"{L['id']} question uses {c}, which is not taught by the end of this lesson")
    if q.get('type') == 'match':
        prs = q.get('pairs', [])
        if len(prs) < 2 or any(len(pr) != 2 or not pr[0].strip() or not pr[1].strip() for pr in prs):
            errors.append(f"{L['id']} match question needs at least two filled-in pairs")
        if len({pr[0] for pr in prs}) != len(prs) or len({pr[1] for pr in prs}) != len(prs):
            errors.append(f"{L['id']} match question has a repeated item")
    for c in order:
        if c not in cues or cues[c] == c:
            errors.append(f"{L['id']}: new character {c} needs an example word in newChars (e.g. [\"{c}\", \"...{c}...\"])")
    L['newChars'] = [[c, cues.get(c, c)] for c in order]


def strip_tone(p):
    return ''.join(ch for ch in unicodedata.normalize('NFD', p) if unicodedata.category(ch) != 'Mn').replace('ü', 'v')

readings = {}
for line in open(a.dict, encoding='utf-8'):
    line = line.strip().rstrip(',')
    if line.startswith('{'):
        d = json.loads(line)
        readings[d['char']] = [p.replace('\u0261', 'g') for p in d['pinyin']]  # data uses U+0261 'ɡ' for g
for ch in chars:
    readings.setdefault(ch['c'], [ch['py']])

if errors:
    print('\n'.join(errors)); sys.exit(1)

# Everything the app says aloud. Lesson lines are spoken by their character (role = mia/leo/mom, key "role|text");
# character cues and single characters by the narrator (key = text). Clip file = sha1(key)[:12] + .mp3
def cue(c, w):                          # spoken hint on the Meet card: "这，这个的这"; 的 itself would sound silly
    return c if w == c else (f'{c}，{w}' if c == '的' else f'{c}，{w}的{c}')
items, used_in = [], {}
for L in src['lessons']:
    L['newChars'] = [[c, w, cue(c, w)] for c, w, *_ in L['newChars']]
    for k in [(ln['s'], f"{ln['s']}|{ln['zh']}", ln['zh']) for ln in L['lines']] + [('narrator', h, h) for c, w, h in L['newChars']]:
        items.append(k); used_in.setdefault(k[1], []).append(L['id'])
items += [('narrator', ch['c'], ch['c']) for ch in chars] + [('narrator', '你好', '你好')]
items = list({k: (r, k, t) for r, k, t in items}.values())
clip = lambda k: hashlib.sha1(k.encode('utf-8')).hexdigest()[:12] + '.mp3'
json.dump([{'role': r, 'key': k, 'text': t, 'file': clip(k), 'lessons': sorted(set(used_in.get(k, [])))} for r, k, t in items],
          open(f'{R}/course/speech_texts.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
texts = [k for _, k, _ in items]
audio = {t: clip(t) for t in texts if os.path.exists(f'{R}/docs/audio/{clip(t)}')}

out = {
    'level': 1,
    'speakers': src['speakers'],
    'units': [{'n': u, 'chars': units[u]} for u in sorted(units)],
    'chars': chars,
    'lessons': src['lessons'],
    'readings': readings,
    'audio': audio,
    'artStyle': src.get('artStyle', 'flat'),   # A flat (chosen 2026-12-04) · outline · soft
}
if os.path.exists(f'{R}/course/voice.json'):                 # which voice made docs/audio (see make_tts.py)
    v = json.load(open(f'{R}/course/voice.json', encoding='utf-8'))
    out['audioVersion'] = v['version']; out['voices'] = v.get('voices') or {r: v.get('speaker') for r in ('mia', 'leo', 'mom', 'narrator')}
json.dump(out, open(f'{R}/docs/data/course.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('ok:', len(src['lessons']), 'lessons;', len(readings), 'readings;', f'{len(audio)}/{len(texts)} clips;',
      {L['id']: ''.join(n[0] for n in L['newChars']) for L in src['lessons']})
