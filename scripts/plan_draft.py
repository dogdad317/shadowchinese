"""Draft the whole-course plan: which characters, words, sentence patterns and grammar points each lesson teaches.

  python3 scripts/plan_draft.py <metarial-folder>        ->  course/plan.json  (a draft to review and edit)

Rules (see course/DESIGN.md, "课程计划与学习目标" and "生字节奏"):
- Characters: 统编 1–3 年级识字表 (1908) + the L1 list + HSK 1 characters the PDF extraction missed.
  Lessons already written keep their characters. Then the L1 list order, then the rest by children's spoken frequency (CCLOOW).
- Pace: new characters per lesson rise then fall (a sine over the share of characters already known):
  few at the start, most in the middle (where radical / sound families speed reading up), few low-frequency ones at the end.
- In the middle stretch a lesson groups characters of one family: same radical, or the same sound as a character already known.
- Words: a word may be taught once all its characters are known; it is taught in the first lesson that brings one of its
  characters, preferring 统编 and HSK words, ordered by spoken frequency. More words per lesson as levels go up.
- Patterns and grammar: HSK 3.0 grammar outline levels 1–6, in order, once most characters of its examples are known.
  More per lesson as levels go up. "Pattern" = sentence types, fixed / spoken formats; the rest = grammar.
- Levels: by characters known, about 300 / 640 / 960 / 1280 / 1600 / all — a reference, not a limit.
"""
import csv, json, math, sys, collections, unicodedata, datetime
from pathlib import Path

M = Path(sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads/shadowchinese/metarial')
ROOT = Path(__file__).resolve().parent.parent
HAN = lambda s: [c for c in s if '一' <= c <= '鿿']
CFG = {
    'pace': {'start': 10, 'peak': 20, 'end': 4},          # new characters per lesson at the start, in the middle, at the end
    'familyStretch': [0.15, 0.85],                       # share of characters known where families are grouped
    'levelCuts': [300, 640, 960, 1280, 1600],            # characters known at the end of L1..L5 (reference only)
    'lessonsPerUnit': {'1': 3, '2': 3, 'default': 4},
    'words': {'start': 3, 'end': 12},                    # target words per lesson
    'grammar': {'start': 0.6, 'end': 5.5},               # patterns + grammar points per lesson
}

# ---------- sources ----------
tb, tbw = {}, {}
for g in ['1a', '1b', '2a', '2b', '3a', '3b']:
    d = json.load(open(M / f'getword-tongbian/grade{g}.json'))
    for l in d['lessons']:
        for c in l['write_chars'] + l['recognize_chars']: tb.setdefault(c, g)
        for w in l['words']: tbw.setdefault(w, g)
hskc = {r['Hanzi']: r['Level'] for r in csv.DictReader(open(M / 'hsk30-chars.csv', encoding='utf-8-sig'))}
hskw = {}
for r in csv.DictReader(open(M / 'hsk30-expanded.csv', encoding='utf-8-sig')):
    hskw.setdefault(r['Simplified'], r['Level'])
wf = collections.Counter(); cf = collections.Counter()
for r in csv.DictReader(open(M / 'CCLOOW.csv', encoding='utf-8-sig')):
    w, f = r['Word'], int(float(r['rawFreq'] or 0))
    for c in w: cf[c] += f
    if r['POS'] not in ('NR',): wf[w] += f                   # no person names as target words
base = {}
for line in open(M / 'chinese-dictionary/char_base.json', encoding='utf8'):
    line = line.strip().rstrip(',')
    if line.startswith('{'):
        d = json.loads(line); base.setdefault(d['char'], d)
def toneless(p): return ''.join(ch for ch in unicodedata.normalize('NFD', p) if unicodedata.category(ch) != 'Mn')
rad = {c: base.get(c, {}).get('radicals', '') for c in base}
import zipfile, re
phon = {}                                                # 清 -> 青 (sound part), from the dictionary's notes "形声。从水，青声"
raw = zipfile.ZipFile(M / 'chinese-dictionary/char_detail.zip').read('character/char_detail.json').decode('utf8')
for part in re.split(r'\{\s*"char"\s*:\s*"', raw)[1:]:
    m = re.search(r'形声[^。]{0,30}。\s*(?:字)?从\s*“?(.{1,3}?)”?\s*[,，、]\s*“?(.)”?\s*声', part[:6000])
    if m: phon.setdefault(part[0], m.group(2))

src = json.load(open(ROOT / 'course/L1_lessons.json'))
L1 = [r['char'] for r in csv.DictReader(open(ROOT / 'course/L1_chars.csv', encoding='utf-8-sig'))]
EXCL = set('哦哎哈啦丁汪哇嘛咕阿欧克德佩呃嗯嘿呜咪迪莱罗乔呦斯')           # sounds and foreign-name characters: last
added = [c for c in hskc if hskc[c] == '1' and c not in tb and c not in L1]
pool = set(tb) | set(L1) | set(added)
T = len(pool)

# ---------- characters into lessons ----------
written = src['lessons']
taught = []                                             # [(lesson dict)]
known = set()
for L in written:
    cs = [n[0] for n in L['newChars']]
    known |= set(cs)
order = [c for c in L1 if c not in known] + sorted((pool - set(L1) - known), key=lambda c: (c in EXCL, -cf[c], c))

def pace(x):
    p = CFG['pace']; b = p['start'] + (p['end'] - p['start']) * x
    return max(2, round(b + (p['peak'] - (p['start'] + p['end']) / 2) * math.sin(math.pi * x)))

lessons = [{'id': L['id'], 'unit': L['unit'], 'written': True, 'title': L['title'],
            'chars': [{'c': n[0]} for n in L['newChars']]} for L in written]
known = set(c['c'] for L in lessons for c in L['chars'])
# finish the written units first (their L1 unit lists), then continue
unit_of_written = collections.defaultdict(list)
for L in lessons: unit_of_written[L['unit']].append(L)
q = list(order)
def take(n, x):
    global q
    lo, hi = CFG['familyStretch']
    if not (lo <= x <= hi) or len(q) <= n: got, q = q[:n], q[n:]; return [{'c': c} for c in got]
    win = q[:3 * n]; seed = win[0]; pick = [seed]; why = {}
    def fam(c):                                         # sound part shared with / taken from a known character first, then radical
        group = known | set(pick)
        ph = phon.get(c)
        if ph:
            if ph in group: return 2, '声旁 ' + ph
            mate = next((k for k in group if phon.get(k) == ph), None)
            if mate: return 2, f'声旁 {ph}（{mate}）'
        r = rad.get(c)
        if r and r != c and any(rad.get(p) == r for p in pick): return 1, '部首 ' + r
        return 0, ''
    while len(pick) < n:
        best = None
        for i, c in enumerate(win):
            if c in pick: continue
            w, f = fam(c); sc = (w, -i)
            if best is None or sc > best[0]: best = (sc, c, f)
        pick.append(best[1]); why[best[1]] = best[2]
    q = [c for c in q if c not in pick]
    return [{'c': c, **({'family': why[c]} if why.get(c) else {})} for c in pick]

plan_lessons = []
u = 1
while True:
    ws = unit_of_written.get(u, [])
    if not ws and not q: break
    level_known = len(known)
    lvl = 1 + sum(level_known >= cut for cut in CFG['levelCuts'])
    per = CFG['lessonsPerUnit'].get(str(lvl), CFG['lessonsPerUnit']['default'])
    ls = list(ws)
    k = len(ls)
    while k < per and q:
        x = len(known) / T
        n = pace(x)
        got = take(n, x)
        k += 1
        L = {'id': f'{u}-{k}', 'unit': u, 'written': False, 'chars': got}
        known |= {g['c'] for g in got}; ls.append(L)
    for L in ls: L['level'] = lvl
    plan_lessons += ls
    u += 1
    if u > 400: break

# ---------- words ----------
def wscore(w): return math.log1p(wf.get(w, 0)) + (2 if w in tbw else 0) + (1 if w in hskw and hskw[w] in '1234' else 0)
cands = {w for w in {w for w in wf if wf[w] >= 30} | set(tbw) | {w for w, l in hskw.items() if l in ('1', '2', '3', '4', '5', '6')}
         if 2 <= len(w) <= 4 and len(HAN(w)) == len(w)}
cands = sorted(cands, key=lambda w: -wscore(w))
first = {}
for i, L in enumerate(plan_lessons):
    for g in L['chars']: first.setdefault(g['c'], i)
used = set(); seen = set()
src_words = {L['id']: [n[1] for n in L['newChars']] for L in written}
N = len(plan_lessons)
for i, L in enumerate(plan_lessons):
    x = len(seen | {g['c'] for g in L['chars']}) / T
    seen |= {g['c'] for g in L['chars']}
    want = round(CFG['words']['start'] + (CFG['words']['end'] - CFG['words']['start']) * x)
    new = {g['c'] for g in L['chars']}
    if L['written']:
        ws = list(dict.fromkeys(w for w in src_words[L['id']] if len(w) > 1 and w not in used))
    else:
        ok = [w for w in cands if w not in used and all(c in seen for c in w)]
        ws = [w for w in ok if any(c in new for c in w)][:want]
        if len(ws) < want and x > 0.3: ws += [w for w in ok if w not in ws][:want - len(ws)]   # higher up: words of old characters too
    used |= set(ws)
    L['words'] = ws

# ---------- patterns and grammar ----------
PAT = {'句子的类型', '固定格式', '口语格式', '句群', '特殊表达法', '强调的方法', '提问的方法'}
 
G = [r for r in csv.DictReader(open(M / 'hsk30-grammar.csv', encoding='utf-8-sig')) if r['Level'] in '123456']
G.sort(key=lambda r: (int(r['Level']), r['Group'] not in PAT, int(r['No'])))
import re as _re
def ready(r, seen):                                     # one of its examples can be said with known characters
    toks = [t for t in _re.split(r'[、；;，,\s（）()…]+', r['Content'] or '') if HAN(t)]
    return not toks or any(all(c in seen or c not in pool for c in HAN(t)) for t in toks)   # characters outside the course don't block
seen = set(); xs = []
for L in plan_lessons: seen |= {g['c'] for g in L['chars']}; xs.append(len(seen) / T)
wts = [CFG['grammar']['start'] + (CFG['grammar']['end'] - CFG['grammar']['start']) * x for x in xs]
scale = len(G) / sum(w for w, L in zip(wts, plan_lessons) if not L['written'])   # spread the whole outline over the course
gq = list(G); seen = set(); acc = 0.0
for i, L in enumerate(plan_lessons):
    seen |= {g['c'] for g in L['chars']}
    L['patterns'], L['grammar'] = [], []
    if L['written']: continue                           # lessons already written: targets come from their own text (to review)
    acc = min(acc + wts[i] * scale, wts[i] * scale + 1)  # no saving up: at most one extra
    while acc >= 1 and gq:
        pick = next((r for r in gq if ready(r, seen)), None)
        if not pick: break
        gq.remove(pick); acc -= 1
        item = {'id': 'G' + pick['No'], 'hsk': pick['Level'], 'name': ' · '.join(x for x in (pick['Category'], pick['Details']) if x),
                'ex': (pick['Content'] or '')[:80]}
        (L['patterns'] if pick['Group'] in PAT else L['grammar']).append(item)

# ---------- write ----------
levels = collections.defaultdict(lambda: {'lessons': 0, 'chars': 0, 'words': 0, 'patterns': 0, 'grammar': 0})
for L in plan_lessons:
    v = levels[L['level']]; v['lessons'] += 1; v['chars'] += len(L['chars']); v['words'] += len(L['words'])
    v['patterns'] += len(L['patterns']); v['grammar'] += len(L['grammar'])
out = {'version': 1, 'draft': True, 'generated': datetime.date.today().isoformat(), 'config': CFG,
       'sources': {'chars': f'统编1–3 {len(tb)} + L1 {len([c for c in L1 if c not in tb])} + HSK1 补漏 {len(added)} = {T}',
                   'addedFromHSK1': ''.join(added)},
       'stats': {str(k): v for k, v in sorted(levels.items())},
       'lessons': plan_lessons, 'grammarLeft': len(gq)}
json.dump(out, open(ROOT / 'course/plan.json', 'w'), ensure_ascii=False, indent=1)
print(out['sources'])
for k, v in sorted(levels.items()): print(f'L{k}', v)
print('lessons', N, 'units', u - 1, '| grammar not placed', len(gq))
print('pace', [len(L['chars']) for L in plan_lessons])
