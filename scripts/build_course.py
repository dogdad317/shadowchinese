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

# The course plan (course/plan.json, reviewed in the admin Course plan page) replaces the sample lessons once lessons
# are published there: a lesson is published when its text's fingerprint matches the one recorded at publishing.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from text_hash import text_hash
plan_mode = False
if os.path.exists(f'{R}/course/plan.json'):
    PLAN = json.load(open(f'{R}/course/plan.json', encoding='utf-8'))
    pub = [L for L in PLAN['lessons'] if L.get('text') and (L['text'].get('published') or {}).get('hash') == text_hash(L['text'])]
    # only a run of published lessons from the very first one: a gap would leave characters untaught
    run = []
    for L in PLAN['lessons']:
        if L in pub: run.append(L)
        else: break
    pub = run
    if pub:
        plan_mode = True
        HZ = re.compile(r'[一-鿿]')
        # warm-up (course/DESIGN.md 复现规则): characters whose recurrence window closes and no part of the lesson brings back
        WIN, WARM = [(1, 2), (3, 5), (6, 10)], 6
        at_ = {}
        for i, L in enumerate(pub):
            for g in L['chars']: at_.setdefault(g['c'], i)
        back = {}
        for i, L in enumerate(pub):
            part = ''.join(l['zh'] for l in L['text']['lines']) + ''.join(w['w'] for w in L['words']) + \
                   ''.join(''.join(e.get('targets') or []) + json.dumps(e.get('qs') or [], ensure_ascii=False) for e in L.get('exercises') or [])
            for c in set(HZ.findall(part)): back.setdefault(c, []).append(i)
        warm = [[] for _ in pub]
        for i in range(len(pub)):
            cand = []
            for c, f in at_.items():
                if f >= i: continue
                k = i - f; w = next((w for w in WIN if w[0] <= k <= w[1]), None)
                if w and not any(f + w[0] <= j <= i for j in back.get(c, [])): cand.append((f + w[1], c))
            for end, c in sorted(cand, key=lambda x: x[0])[:WARM]:
                warm[i].append(c); back.setdefault(c, []).append(i)
        seen_sp = set(); lessons = []
        def er_split(zh, py):
            # erhua: 哪儿 is written nǎr over two characters; the app needs one syllable per character, so nǎ + r
            hz, sy, out, i = HZ.findall(zh), re.sub(r'[,.!?;:，。！？]', ' ', py).split(), [], 0   # the app shows one syllable per character, no punctuation
            need = len(hz) - len(sy)
            for t in sy:
                if need > 0 and i + 1 < len(hz) and hz[i + 1] == '儿' and hz[i] != '儿' and t.endswith('r') and t[:-1] not in ('e', 'é', 'è', 'ě', 'ē'):
                    out += [t[:-1], 'r']; i += 2; need -= 1
                else:
                    out.append(t); i += 1
            return ' '.join(out)
        units = {}; chars = []
        for i, L in enumerate(pub):
            T = L['text']; u = int(L['id'].split('-')[0])
            used = {}                                   # the reading a new character has in its own text (的 de, not dí)
            for ln in T['lines']:
                for c, y in zip(HZ.findall(ln['zh']), er_split(ln['zh'], ln['py']).split()): used.setdefault(c, y)
            for g in L['chars']:
                y = used.get(g['c'], g['py'].split('/')[0])
                if y == 'r': y = g['py'].split('/')[0]
                units.setdefault(u, []).append(g['c']); chars.append({'c': g['c'], 'u': u, 'py': y})
            def cue_word(c):
                ws = [w['w'] for w in L['words'] if c in w['w'] and len(w['w']) > 1]
                return ws[0] if ws else c
            q = next((e for e in L.get('exercises') or [] if e['type'] == 'question' and e.get('qs')), None)
            sp = [ln['s'] for ln in T['lines'] if ln['s'] not in seen_sp and ln['s'] not in ('leo', 'mia', 'mom', 'narrator')]
            seen_sp.update(ln['s'] for ln in T['lines'])
            lessons.append({'id': L['id'], 'unit': u, 'level': L['level'], 'title': T['title'], 'titlePinyin': T['titlePinyin'], 'en': T['en'],
                            'lines': [{**{k: ln[k] for k in ('s', 'zh', 'py', 'en')}, 'py': er_split(ln['zh'], ln['py'])} for ln in T['lines']],
                            'newChars': [[g['c'], cue_word(g['c'])] for g in L['chars']],
                            'question': {'type': 'choice', 'q': q['qs'][0]['q'], 'options': q['qs'][0]['options'], 'answer': q['qs'][0]['answer'] - 1} if q else None,
                            'scene': T.get('scene'), 'preview': T.get('preview') or [], 'warm': warm[i], 'newPeople': list(dict.fromkeys(sp))})
        src = {**src, 'lessons': lessons}
default_py = {ch['c']: ch['py'] for ch in chars}
TONED = set('āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ')
def bare(p): return ''.join(ch for ch in unicodedata.normalize('NFD', p) if unicodedata.category(ch) != 'Mn').replace('ü', 'v')
def neutral(p): return not (set(p) & TONED)
def norm_reading(c, p):
    """The dictionary reading behind a reading in running text: 不要 bú → bù, 一个 yí → yī, 这个 ge → gè (light tone in context)."""
    if c == '一' and p in ('yí', 'yì'): return 'yī'
    if c == '不' and p == 'bú': return 'bù'
    d = default_py.get(c)
    if d and neutral(p) and bare(p) == bare(d): return d
    return p
human = json.load(open(f'{R}/docs/data/human-audio.json', encoding='utf-8')) if os.path.exists(f'{R}/docs/data/human-audio.json') else {}
cue_words = json.load(open(f'{R}/course/cue_words.json', encoding='utf-8')) if os.path.exists(f'{R}/course/cue_words.json') else {}
taught = {}            # char -> readings taught so far (in lesson order)
new_readings = []      # readings met in a lesson before they were taught
errors = []
seen = set()
cum = set()
for L in src['lessons']:
    allowed = set(c for u in range(1, L['unit'] + 1) for c in units[u]) | set(L.get('preview') or [])
    cues = {c: w for c, w in L.get('newChars', [])}
    order = []
    if plan_mode: cum.update(c for c, w in L['newChars'])
    for ln in L['lines']:
        hz = HAN.findall(ln['zh'])
        py = ln['py'].split()
        if len(hz) != len(py):
            errors.append(f"{L['id']} pinyin count {len(py)} != {len(hz)}: {ln['zh']}")
        for c, p in zip(hz, py):
            r = norm_reading(c, p)
            if c in taught and r not in taught[c] and r != default_py.get(c):
                new_readings.append(f"{L['id']}: {c} read {p} in {ln['zh']} (taught so far: {'/'.join(sorted(taught[c]))})")
        for c in hz:
            if c not in allowed:
                errors.append(f"{L['id']} uses {c} (not taught by unit {L['unit']})")
            if c not in seen and c not in order and c not in (L.get('preview') or []) and not plan_mode:
                order.append(c)
    if plan_mode: order = [c for c, w in L['newChars']]       # the plan's own new characters, in the plan's order
    seen.update(order)
    for c in order: taught.setdefault(c, set()).add(default_py.get(c, ''))
    for c, w, *rest in L.get('newChars', []):              # an explicit reading: ["还", "还书", "huán"] teaches a new reading
        if rest and rest[0]: taught.setdefault(c, set()).add(rest[0])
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
        if plan_mode: continue                              # plan lessons: a character without a lesson word uses cue_words.json
        if c not in cues or cues[c] == c:
            errors.append(f"{L['id']}: new character {c} needs an example word in newChars (e.g. [\"{c}\", \"...{c}...\"])")
    readings_given = {c: rest[0] for c, w, *rest in L.get('newChars', []) if rest and rest[0]}
    L['newChars'] = [[c, cues.get(c, c)] + ([readings_given[c]] if c in readings_given else []) for c in order] + \
                    [[c, cues[c], readings_given[c]] for c in readings_given if c not in order]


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
def cue(c, w, py=None):                 # spoken hint: "这，这个的这" (的 itself: "的，我的", never "我的的的")
    if w == c: return c
    return f'{c}，{w}' if c == '的' else f'{c}，{w}的{c}'
def rec_key(c, py): return c if py == default_py.get(c) else f'{c}|{py}'
def word_for(c, py, lesson_word=None):    # a person's recording > the lesson's word > suggested word
    h = human.get(rec_key(c, py))
    return (h or {}).get('word') or lesson_word or cue_words.get(c if py == default_py.get(c) else f'{c}|{py}') or c
items, used_in = [], {}
for L in src['lessons']:
    L['newChars'] = [[c, word_for(c, rest[0] if rest else default_py.get(c), w if w != c else None), cue(c, word_for(c, rest[0] if rest else default_py.get(c), w if w != c else None), rest[0] if rest else None)] + ([rest[0]] if rest else [])
                     for c, w, *rest in L['newChars']]
    for k in [(ln['s'], f"{ln['s']}|{ln['zh']}", ln['zh']) for ln in L['lines']] + [('narrator', h, h) for c, w, h in L['newChars']]:
        items.append(k); used_in.setdefault(k[1], []).append(L['id'])
# what a person can record: every character's main reading, plus other readings taught in lessons
record = [{'key': ch['c'], 'c': ch['c'], 'py': ch['py'], 'unit': ch['u']} for ch in chars]
for L in src['lessons']:
    for n in L['newChars']:
        if len(n) > 3 and n[3] != default_py.get(n[0]):
            record.append({'key': rec_key(n[0], n[3]), 'c': n[0], 'py': n[3], 'unit': L['unit'], 'lesson': L['id']})
for r in record:
    r['neutral'] = neutral(r['py']); r['word'] = word_for(r['c'], r['py']); r['cue'] = cue(r['c'], r['word'], r['py'])
for ch in chars: ch['cue'] = next(r['cue'] for r in record if r['key'] == ch['c']); ch['neutral'] = neutral(ch['py'])
items += [('narrator', r['cue'], r['cue']) for r in record]
items += [('narrator', ch['c'], ch['c']) for ch in chars] + [('narrator', '你好', '你好')]
# Meet the family / new-character cards: each character says its own introduction (course/characters.json)
people = {k: v for k, v in json.load(open(f'{R}/course/characters.json', encoding='utf-8')).items() if not k.startswith('_')}
for k, v in people.items():
    if k in src['speakers']:                            # every character with a voice introduces themself
        key = f"{k}|{v['intro']['zh']}"; items.append((k, key, v['intro']['zh'])); used_in.setdefault(key, []).append('people')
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
    'record': record,
    'newReadings': new_readings,
    'artStyle': src.get('artStyle', 'flat'),
    'people': people,   # A flat (chosen 2026-12-04) · outline · soft
}
if os.path.exists(f'{R}/course/voice.json'):                 # which voice made docs/audio (see make_tts.py)
    v = json.load(open(f'{R}/course/voice.json', encoding='utf-8'))
    out['audioVersion'] = v['version']; out['voices'] = v.get('voices') or {r: v.get('speaker') for r in ('mia', 'leo', 'mom', 'narrator')}
json.dump(out, open(f'{R}/docs/data/course.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
if new_readings: print('NOTE readings used before they are taught (add ["char", "word", "reading"] to newChars):\n  ' + '\n  '.join(new_readings))
print('ok:', 'course plan' if plan_mode else 'sample lessons', len(src['lessons']), 'lessons;', len(readings), 'readings;', f'{len(audio)}/{len(texts)} clips;',
      {L['id']: ''.join(n[0] for n in L['newChars']) for L in src['lessons']})
