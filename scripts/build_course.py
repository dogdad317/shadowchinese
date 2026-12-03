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
ap.add_argument('--dict', required=True)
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

# Everything the app says aloud. Clip file name = first 12 hex chars of sha1(text) + .mp3
def cue(c, w): return c if w == c else f'{c}，{w}的{c}'
texts = []
for L in src['lessons']:
    texts += [ln['zh'] for ln in L['lines']]
    texts += [cue(c, w) for c, w in L['newChars']]
texts += [ch['c'] for ch in chars] + ['你好']
texts = list(dict.fromkeys(texts))
clip = lambda t: hashlib.sha1(t.encode('utf-8')).hexdigest()[:12] + '.mp3'
json.dump([{'text': t, 'file': clip(t)} for t in texts], open(f'{R}/course/speech_texts.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
audio = {t: clip(t) for t in texts if os.path.exists(f'{R}/docs/audio/{clip(t)}')}

out = {
    'level': 1,
    'speakers': src['speakers'],
    'units': [{'n': u, 'chars': units[u]} for u in sorted(units)],
    'chars': chars,
    'lessons': src['lessons'],
    'readings': readings,
    'audio': audio,
}
if os.path.exists(f'{R}/course/voice.json'):                 # which voice made docs/audio (see make_tts.py)
    v = json.load(open(f'{R}/course/voice.json', encoding='utf-8'))
    out['audioVersion'] = v['version']; out['voice'] = v['speaker']
json.dump(out, open(f'{R}/docs/data/course.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('ok:', len(src['lessons']), 'lessons;', len(readings), 'readings;', f'{len(audio)}/{len(texts)} clips;',
      {L['id']: ''.join(c for c, _ in L['newChars']) for L in src['lessons']})
