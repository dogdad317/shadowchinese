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
- Levels: L1–L6 get equal shares of the learning load (characters, words, patterns, grammar weighted); L1, being long
  (small steps), is split in two: the starter level L0 + L1.
"""
import csv, json, math, sys, collections, unicodedata, datetime
from pathlib import Path

args = [a for a in sys.argv[1:] if not a.startswith('--')]
M = Path(args[0] if args else '/mnt/user-data/uploads/shadowchinese/metarial')
ROOT = Path(__file__).resolve().parent.parent
_old = ROOT / 'course/plan.json'
if _old.exists() and json.load(open(_old)).get('savedAt') and '--force' not in sys.argv:
    sys.exit('course/plan.json has edits saved on the Course plan page; a new draft would throw them away. Use --force to do it anyway.')
HAN = lambda s: [c for c in s if '一' <= c <= '鿿']
CFG = {
    'pace': {'start': 4, 'peak': 15, 'end': 10},           # new characters per lesson: first lesson, highest, last lesson
    'firstLessonsMax': 10,                               # the first 10 lessons: at most this many new characters
    'familyStretch': [0.15, 0.85],                       # share of characters known where families are grouped
    'words': {'start': 3, 'end': 12, 'full': 0.6},       # target words per lesson; reaches `end` at this place in the course
    'grammar': {'start': 0.5, 'end': 4, 'full': 0.5},    # patterns + grammar points per lesson (whole HSK 1–6 outline placed)
    'load': {'char': 1, 'word': 0.5, 'grammar': 2},      # how heavy each target is; levels get equal shares of the total load
    'lessonsPerUnit': 4,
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
# Every lesson is planned again (the 4 written ones too: their texts will be rewritten to the new plan).
written = src['lessons']
order = list(L1) + sorted((pool - set(L1)), key=lambda c: (c in EXCL, -cf[c], c))
P = CFG['pace']
def pace_at(t, A):                       # t = place in the course (0 first lesson … 1 last): rises, then settles lower
    return P['start'] + (P['end'] - P['start']) * t + A * math.sin(math.pi * t)
A = 0.0                                  # amplitude so that the highest point is about P['peak']
while max(pace_at(i / 200, A) for i in range(201)) < P['peak']: A += 0.05
N = 10
while sum(max(2, round(pace_at(i / (N - 1), A))) for i in range(N)) < T: N += 1
q = list(order); known = set()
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
for i in range(N):
    if not q: break
    t = i / (N - 1)
    n = max(2, round(pace_at(t, A)))
    if i < 10: n = min(n, CFG['firstLessonsMax'])
    if i == N - 1: n = len(q)
    got = take(n, len(known) / T)
    known |= {g['c'] for g in got}
    plan_lessons.append({'t': round(t, 3), 'written': False, 'chars': got})
N = len(plan_lessons)
for i, L in enumerate(plan_lessons): L['t'] = round(i / (N - 1), 3)
def ramp(t, a, b, full):                 # from a at the start to b at `full`, then flat: higher-level content comes down earlier
    return a + (b - a) * min(1, t / full)

# ---------- words ----------
def wscore(w): return math.log1p(wf.get(w, 0)) + (2 if w in tbw else 0) + (1 if w in hskw and hskw[w] in '1234' else 0)
cands = {w for w in {w for w in wf if wf[w] >= 30} | set(tbw) | {w for w, l in hskw.items() if l in ('1', '2', '3', '4', '5', '6')}
         if 2 <= len(w) <= 4 and len(HAN(w)) == len(w)}
cands = sorted(cands, key=lambda w: -wscore(w))
first = {}
for i, L in enumerate(plan_lessons):
    for g in L['chars']: first.setdefault(g['c'], i)
used = set(); seen = set()
for i, L in enumerate(plan_lessons):
    seen |= {g['c'] for g in L['chars']}
    want = round(ramp(L['t'], CFG['words']['start'], CFG['words']['end'], CFG['words']['full']))
    new = {g['c'] for g in L['chars']}
    ok = [w for w in cands if w not in used and all(c in seen for c in w)]
    ws = [w for w in ok if any(c in new for c in w)][:want]
    if len(ws) < want and L['t'] > 0.2: ws += [w for w in ok if w not in ws][:want - len(ws)]   # later: words of old characters too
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
wts = [ramp(L['t'], CFG['grammar']['start'], CFG['grammar']['end'], CFG['grammar']['full']) for L in plan_lessons]
scale = len(G) / sum(wts)   # spread the whole outline over the course
gq = list(G); seen = set(); acc = 0.0
for i, L in enumerate(plan_lessons):
    seen |= {g['c'] for g in L['chars']}
    L['patterns'], L['grammar'] = [], []
    acc = min(acc + wts[i] * scale, wts[i] * scale + 1)  # no saving up: at most one extra
    while acc >= 1 and gq:
        pick = next((r for r in gq if ready(r, seen)), None)
        if not pick: break
        gq.remove(pick); acc -= 1
        item = {'id': 'G' + pick['No'], 'hsk': pick['Level'], 'name': ' · '.join(x for x in (pick['Category'], pick['Details']) if x),
                'ex': (pick['Content'] or '')[:80]}
        (L['patterns'] if pick['Group'] in PAT else L['grammar']).append(item)

from pypinyin import pinyin as _py, Style as _St
# English meanings (and word readings, light tones included) from CC-CEDICT, CC BY-SA 4.0, https://www.mdbg.net/chinese/dictionary?page=cedict
ced = collections.defaultdict(list)
_cz = M / 'cedict_1_0_ts_utf-8_mdbg.zip'
if _cz.exists():
    for line in zipfile.ZipFile(_cz).read('cedict_ts.u8').decode('utf8').splitlines():
        m = re.match(r'(\S+) (\S+) \[([^\]]+)\] /(.*)/$', line)
        if m: ced[m.group(2)].append((m.group(3), m.group(4).split('/')))
MARK = {'a': 'āáǎàa', 'e': 'ēéěèe', 'i': 'īíǐìi', 'o': 'ōóǒòo', 'u': 'ūúǔùu', 'ü': 'ǖǘǚǜü'}
def num2mark(syl):                                     # "dao5" -> "dao", "lu:4" -> "lǜ"
    syl = syl.replace('u:', 'ü').replace('v', 'ü'); t = syl[-1]
    if not t.isdigit(): return syl
    syl, t = syl[:-1], int(t) - 1
    for v in ('a', 'e', 'ou') if 'ou' in syl else ('a', 'e'):
        if v[0] in syl: i = syl.index(v[0]); return syl[:i] + MARK[v[0]][t] + syl[i + 1:]
    for i in range(len(syl) - 1, -1, -1):
        if syl[i] in MARK: return syl[:i] + MARK[syl[i]][t] + syl[i + 1:]
    return syl
def bare_num(p): return re.sub(r'\d', '', p.lower().replace('u:', 'ü'))
def english(word, py=None):                           # the entry whose reading matches ours, its first senses (no "surname", "variant of", "see")
    es = [e for e in ced.get(word, []) if not e[0][:1].isupper()] or ced.get(word, [])
    if py:
        want = toneless(py).replace(' ', '').lower()
        es = sorted(es, key=lambda e: bare_num(e[0]).replace(' ', '') != want)
    for p, senses in es:
        good = [x for x in senses if x and not re.match(r'(surname|variant of|see |old variant|CL:|abbr\. for|used in)', x)
                and not re.search(r'slang|vulgar|prostitut|sex|offensive|derog', x, re.I)]   # meanings children shouldn't see
        good = [re.sub(r'\s*\(CL:[^)]*\)', '', x) for x in good]
        if good: return p, '; '.join(good[:3])[:80]
    return (es[0][0], '') if es else (None, '')
# Exercises in each lesson: the forms change with the level (course/DESIGN.md "分级差异"). built = the app can do it today.
def exercises(L):
    lv, ch, wd = L['level'], [g['c'] for g in L['chars']], [w if isinstance(w, str) else w['w'] for w in L['words']]
    pt, gr = [p['name'] for p in L['patterns']], [g['name'] for g in L['grammar']]
    E = lambda t, zh, en, items, built=False: {'type': t, 'zh': zh, 'en': en, 'items': items, 'built': built}
    out = []
    if lv <= 2:
        out += [E('meet', '认识生字 + 找字', 'Meet the characters + Find it', ch, True),
                E('check', '听音选字 / 看字选读音', 'Character check (hear → pick / see → pick sound)', ch, True)]
        if lv == 2 and wd: out += [E('wordRead', '词语认读', 'Read the new words', wd), E('wordMatch', '词语配对（词 ↔ 图 / 意思）', 'Match words to pictures or meanings', wd)]
        out += [E('shadow', '影子跟读（逐句）', 'Shadow every line', ['课文'], True), E('question', '理解题（配对 / 单选）', 'Comprehension (match / pick)', ['课文'], True)]
    elif lv <= 4:
        out += [E('meet', '认识生字 + 找字', 'Meet the characters + Find it', ch, True),
                E('wordBuild', '看字说词（组词）', 'See a character, say a word with it', ch),
                E('fillWord', '选词填空', 'Pick the word for the gap', wd), E('wordMatch', '词语连线', 'Match words', wd),
                E('shadow', '短段落跟读', 'Shadow a short passage', ['课文'], True), E('question', '理解题', 'Comprehension', ['课文'], True)]
        if pt: out.append(E('reorder', '连词成句', 'Put the words in order', pt))
    else:
        out += [E('check', '生字快速认读', 'Quick character check', ch, True), E('fillWord', '选词填空', 'Pick the word for the gap', wd)]
        if pt: out += [E('reorder', '连词成句', 'Put the words in order', pt), E('makeSentence', '造句', 'Make a sentence with the pattern', pt)]
        if any('复句' in p for p in pt): out.append(E('connector', '选关联词', 'Pick the linking words', [p for p in pt if '复句' in p]))
        if gr: out.append(E('fixError', '改错', 'Find and fix the mistake', gr))
        out += [E('sentenceOrder', '句子排序', 'Put the sentences of the passage in order', ['课文']),
                E('shadow', '段落跟读 / 复述', 'Shadow and retell the passage', ['课文'], True),
                E('reading', '段落阅读理解', 'Reading comprehension', ['课文']), E('freeTalk', '根据主题自由表达', 'Talk freely about the topic', ['话题'])]
    return out
TBN = {'1a': '一上', '1b': '一下', '2a': '二上', '2b': '二下', '3a': '三上', '3b': '三下'}
for L in plan_lessons:                                    # pinyin, HSK level and 统编 book for every target
    for g in L['chars']:
        g['py'] = (base.get(g['c'], {}).get('pinyin') or [''])[0].replace('ɡ', 'g')
        g['en'] = english(g['c'], g['py'])[1]
        if g['c'] in hskc: g['hsk'] = hskc[g['c']]
        if g['c'] in tb: g['tb'] = TBN[tb[g['c']]]
    def wordinfo(w):
        guess = ' '.join(x[0] for x in _py(w, style=_St.TONE))
        p, en = english(w, guess)
        py = ' '.join(num2mark(x) for x in p.split()) if p else guess      # the dictionary's reading has the light tones
        return {'w': w, 'py': py, 'en': en, **({'hsk': hskw[w]} if w in hskw else {}), **({'tb': TBN[tbw[w]]} if w in tbw else {})}
    L['words'] = [wordinfo(w) for w in L['words']]
# ---------- levels and units ----------
W = CFG['load']
for L in plan_lessons:
    L['load'] = round(len(L['chars']) * W['char'] + len(L['words']) * W['word'] + (len(L['patterns']) + len(L['grammar'])) * W['grammar'], 1)
total = sum(L['load'] for L in plan_lessons); acc = 0
for L in plan_lessons:
    L['level'] = min(6, 1 + int(acc / total * 6)); acc += L['load']
first = [L for L in plan_lessons if L['level'] == 1]       # the first level is long (small steps): its first half is the starter level L0
for L in first[:len(first) // 2]: L['level'] = 0
u = 0; old_ids = {L['id'] for L in written}
for lv in range(0, 7):
    ls = [L for L in plan_lessons if L['level'] == lv]
    per = CFG['lessonsPerUnit']
    k = 0
    for j, L in enumerate(ls):
        if j % per == 0 and not (len(ls) - j < per / 2 and j): u += 1; k = 0   # a short tail joins the unit before
        k += 1; L['unit'] = u; L['id'] = f'{u}-{k}'
        if L['id'] in old_ids: L['oldText'] = True         # an old text with this id exists: it no longer matches the plan
for L in plan_lessons: L['exercises'] = exercises(L)
plan_lessons = [{'id': L['id'], 'level': L['level'], 'unit': L['unit'], **{k: v for k, v in L.items() if k not in ('id', 'level', 'unit', 'written')}} for L in plan_lessons]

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
json.dump(out, open(ROOT / 'docs/data/plan.json', 'w'), ensure_ascii=False, separators=(',', ':'))   # for the admin Course plan page
print(out['sources'])
for k, v in sorted(levels.items()): print(f'L{k}', v)
print('lessons', len(plan_lessons), 'units', u, '| grammar not placed', len(gq))
print('pace', [len(L['chars']) for L in plan_lessons])
