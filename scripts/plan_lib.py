"""Shared by plan_draft.py (whole new draft) and plan_patterns.py (re-place only patterns and grammar in a saved plan)."""
import csv, re

PAT = {'句子的类型', '固定格式', '口语格式', '句群', '特殊表达法', '强调的方法', '提问的方法'}   # HSK groups counted as sentence patterns
HAN = lambda s: [c for c in s if '\u4e00' <= c <= '\u9fff']

def load_grammar(M):                                   # HSK 3.0 grammar outline, levels 1–6, in order
    G = [r for r in csv.DictReader(open(M / 'hsk30-grammar.csv', encoding='utf-8-sig')) if r['Level'] in '123456']
    return sorted(G, key=lambda r: (int(r['Level']), int(r['No'])))

def item(r): return {'id': 'G' + r['No'], 'hsk': r['Level'], 'name': ' · '.join(x.strip() for x in (r['Category'], r['Details']) if x.strip()), 'ex': (r['Content'] or '').strip()[:80]}

def keys(r):                                           # the characters a pattern / grammar point is about: quoted ones (“是”字句, 用“吗”提问),
    t = (r['Category'] or '') + ' ' + (r['Details'] or '')   # or the fixed words of a format (还是……吧), else its listed examples
    q = HAN(''.join(re.findall(r'“([^”]*)”', t)))
    if q: return set(q)
    if r['Group'] in ('固定格式', '口语格式'): return set(HAN(r['Category'] or ''))
    return None

def ready(r, seen, pool, t=1.0):
    if int(r['Level']) > 1 + t * 6: return False         # HSK level not before its part of the course (HSK 1 from the start … HSK 6 near the end)
    k = keys(r)
    if k is not None: return all(c in seen or c not in pool for c in k)
    toks = [x for x in re.split(r'[、；;，,\s（）()…]+', r['Content'] or '') if HAN(x)]
    if toks: return any(all(c in seen or c not in pool for c in HAN(x)) for x in toks)   # characters outside the course don't block
    return t >= int(r['Level']) / 7                      # nothing to read (e.g. 钱数表示法): not before its HSK level's share of the course

def ramp(t, a, b, full): return a + (b - a) * min(1, t / full)

def place_grammar(lessons, G, pool, cfg):
    """Patterns and grammar points are each spread along the rising curve in proportion to how many there are (each list in
    HSK order), so both run through the whole course. Every lesson has at least one sentence pattern: a new one when its
    share comes up, otherwise the most recent earlier one practised again (marked review). The whole outline is placed."""
    n = len(lessons)
    wts = [ramp(i / max(1, n - 1), cfg['start'], cfg['end'], cfg['full']) for i in range(n)]
    pq = [r for r in G if r['Group'] in PAT]; gq = [r for r in G if r['Group'] not in PAT]
    sp, sg = len(pq) / sum(wts), len(gq) / sum(wts)
    seen, ap, ag, done_pats = set(), 0.0, 0.0, []
    for i, L in enumerate(lessons):
        seen |= {g['c'] for g in L['chars']}
        new, t = {g['c'] for g in L['chars']}, i / max(1, n - 1)
        def take(q):                                   # a ready one about this lesson's new characters first, else the next ready one in order
            rs = [r for r in q[:40] if ready(r, seen, pool, t)]
            return next((r for r in rs if (keys(r) or set()) & new), rs[0] if rs else next((r for r in q if ready(r, seen, pool, t)), None))
        L['patterns'], L['grammar'] = [], []
        ap = min(ap + wts[i] * sp, wts[i] * sp + 1) if ap >= 0 else ap + wts[i] * sp; ag = min(ag + wts[i] * sg, wts[i] * sg + 1)
        about = [r for r in pq if (keys(r) or set()) & new and ready(r, seen, pool, t)][:1]   # a pattern built on a character met right now
        for r in about: pq.remove(r); ap -= 1; L['patterns'].append(item(r)); done_pats.append(item(r))
        while ap >= 1 and (r := take(pq)): pq.remove(r); ap -= 1; L['patterns'].append(item(r)); done_pats.append(item(r))
        while ag >= 1 and (r := take(gq)): gq.remove(r); ag -= 1; L['grammar'].append(item(r))
        if not L['patterns'] and done_pats: L['patterns'].append({**done_pats[-1], 'review': True})
        elif not L['patterns'] and (r := take(pq)): pq.remove(r); ap -= 1; L['patterns'].append(item(r)); done_pats.append(item(r))
    for L in lessons[::-1]:                                 # anything left (examples never readable): the last lessons
        if not (pq or gq): break
        r = (pq or gq).pop(0); (L['patterns'] if r['Group'] in PAT else L['grammar']).append(item(r))

# Exercises in each lesson: the forms change with the level (course/DESIGN.md "分级差异"). built = the app can do it today.
def exercises(L):
    lv, ch, wd = L['level'], [g['c'] for g in L['chars']], [w if isinstance(w, str) else w['w'] for w in L['words']]
    pt, gr = [p['name'] for p in L['patterns']], [g['name'] for g in L['grammar']]
    E = lambda t, zh, en, items, built=False: {'type': t, 'targets': items, 'built': built, 'qs': []}   # names live in the page's type list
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

def merge_exercises(old, new):
    """Keep what was written or arranged on the Course plan page: an exercise of the same type keeps its questions and place;
    only its targets are refreshed. Types added on the page stay; types removed there stay removed (if the lesson was edited)."""
    if not old or not any(e.get('qs') for e in old): return new          # nothing written on the page yet
    by = {e['type']: e for e in new}
    out = []
    for e in old:
        e = dict(e); e.pop('items', None); e.pop('zh', None); e.pop('en', None)
        if e['type'] in by: e['targets'] = by[e['type']]['targets']
        e.setdefault('qs', []); out.append(e)
    return out


# ---------- dictionaries (shared) ----------
import collections, json as _json, math, unicodedata, zipfile
def toneless(p): return ''.join(ch for ch in unicodedata.normalize('NFD', p) if unicodedata.category(ch) != 'Mn')
MARK = {'a': 'āáǎàa', 'e': 'ēéěèe', 'i': 'īíǐìi', 'o': 'ōóǒòo', 'u': 'ūúǔùu', 'ü': 'ǖǘǚǜü'}
def num2mark(syl):
    syl = syl.replace('u:', 'ü').replace('v', 'ü'); t = syl[-1]
    if not t.isdigit(): return syl
    syl, t = syl[:-1], int(t) - 1
    for v in ('a', 'e', 'ou') if 'ou' in syl else ('a', 'e'):
        if v[0] in syl: i = syl.index(v[0]); return syl[:i] + MARK[v[0]][t] + syl[i + 1:]
    for i in range(len(syl) - 1, -1, -1):
        if syl[i] in MARK: return syl[:i] + MARK[syl[i]][t] + syl[i + 1:]
    return syl
class Dicts:
    def __init__(self, M):
        self.wf = collections.Counter(); self.tbw = {}; self.hskw = {}; self.ced = collections.defaultdict(list)
        for r in csv.DictReader(open(M / 'CCLOOW.csv', encoding='utf-8-sig')):
            if r['POS'] != 'NR': self.wf[r['Word']] += int(float(r['rawFreq'] or 0))
        TBN = {'1a': '一上', '1b': '一下', '2a': '二上', '2b': '二下', '3a': '三上', '3b': '三下'}
        for g in TBN:
            for l in _json.load(open(M / f'getword-tongbian/grade{g}.json'))['lessons']:
                for w in l['words']: self.tbw.setdefault(w, TBN[g])
        for r in csv.DictReader(open(M / 'hsk30-expanded.csv', encoding='utf-8-sig')): self.hskw.setdefault(r['Simplified'], r['Level'])
        for line in zipfile.ZipFile(M / 'cedict_1_0_ts_utf-8_mdbg.zip').read('cedict_ts.u8').decode('utf8').splitlines():
            m = re.match(r'(\S+) (\S+) \[([^\]]+)\] /(.*)/$', line)
            if m: self.ced[m.group(2)].append((m.group(3), m.group(4).split('/')))
    def english(self, word, py=None):
        es = [e for e in self.ced.get(word, []) if not e[0][:1].isupper()] or self.ced.get(word, [])
        if py:
            want = toneless(py).replace(' ', '').lower()
            es = sorted(es, key=lambda e: re.sub(r'\d', '', e[0].lower().replace('u:', 'ü')).replace(' ', '') != want)
        for p, senses in es:
            good = [x for x in senses if x and not re.match(r'(surname|variant of|see |old variant|CL:|abbr\. for|used in)', x)
                    and not re.search(r'slang|vulgar|prostitut|sex|offensive|derog', x, re.I)]
            good = [re.sub(r'\s*\(CL:[^)]*\)', '', x) for x in good]
            if good: return p, '; '.join(good[:3])[:80]
        return (es[0][0], '') if es else (None, '')
    def word(self, w):
        from pypinyin import pinyin as _py, Style as _St
        guess = ' '.join(x[0] for x in _py(w, style=_St.TONE))
        p, en = self.english(w, guess)
        py = ' '.join(num2mark(x) for x in p.split()) if p else guess
        return {'w': w, 'py': py, 'en': en, **({'hsk': self.hskw[w]} if w in self.hskw else {}), **({'tb': self.tbw[w]} if w in self.tbw else {})}

WINDOWS = [(1, 2), (3, 5), (6, 10)]                     # recurrence windows in lessons after a character is taught (course/DESIGN.md 复现规则)

def pick_words(lessons, D, cfg):
    """Words for every lesson: at least one for each new character when possible, then words that bring back characters
    due in a recurrence window (taught 1–2, 3–5 or 6–10 lessons ago and not seen in that window yet)."""
    n = len(lessons); first = {}; seen_at = collections.defaultdict(list); used = set(); known = set()
    cands = sorted({w for w in {w for w in D.wf if D.wf[w] >= 30} | set(D.tbw) | {w for w, l in D.hskw.items() if l in '123456'}
                    if 2 <= len(w) <= 4 and len(HAN(w)) == len(w)}, key=lambda w: -(math.log1p(D.wf.get(w, 0)) + (2 if w in D.tbw else 0) + (1 if D.hskw.get(w, '9') in '1234' else 0)))
    for i, L in enumerate(lessons):
        new = [g['c'] for g in L['chars']]
        for c in new: first.setdefault(c, i)
        known |= set(new)
        t = i / max(1, n - 1); want = round(ramp(t, cfg['start'], cfg['end'], cfg['full']))
        def due(c):
            k = i - first[c]
            for a, b in WINDOWS:
                if a <= k <= b: return not any(first[c] + a <= j < i for j in seen_at[c])
            return False
        ok = [w for w in cands if w not in used and all(c in known for c in w) and not (len(set(w)) == 1 and w[0] in '啊呀吧呢吗了的么哦哈')
              and (t >= 0.3 or (len(w) <= 3 and (w in D.tbw or D.hskw.get(w, '9') in '123')))]   # early on: textbook / HSK 1–3 words, short
        ws = []
        for c in new:                                                  # one word for each new character
            if len(ws) >= want: break
            w = next((w for w in ok if c in w and w not in ws), None)
            if w: ws.append(w)
        rest = sorted((w for w in ok if w not in ws), key=lambda w: -sum(due(c) for c in set(w)))
        for w in rest:
            if len(ws) >= want: break
            if sum(due(c) for c in set(w)) == 0 and any(due(c) for c in known): 
                if len(ws) >= max(1, want // 2): continue
            ws.append(w)
        for w in ws:
            used.add(w)
            for c in w: seen_at[c].append(i)
        L['words'] = [D.word(w) for w in ws]
