"""Shared by plan_draft.py (whole new draft) and plan_patterns.py (re-place only patterns and grammar in a saved plan)."""
import csv, re

PAT = {'句子的类型', '固定格式', '口语格式', '句群', '特殊表达法', '强调的方法', '提问的方法'}   # HSK groups counted as sentence patterns
HAN = lambda s: [c for c in s if '\u4e00' <= c <= '\u9fff']

def load_grammar(M):                                   # HSK 3.0 grammar outline, levels 1–6, in order
    G = [r for r in csv.DictReader(open(M / 'hsk30-grammar.csv', encoding='utf-8-sig')) if r['Level'] in '123456']
    return sorted(G, key=lambda r: (int(r['Level']), int(r['No'])))

def item(r): return {'id': 'G' + r['No'], 'hsk': r['Level'], 'name': ' · '.join(x for x in (r['Category'], r['Details']) if x), 'ex': (r['Content'] or '')[:80]}

def ready(r, seen, pool):                              # one of its examples can be said with known characters (others don't block)
    toks = [t for t in re.split(r'[、；;，,\s（）()…]+', r['Content'] or '') if HAN(t)]
    return not toks or any(all(c in seen or c not in pool for c in HAN(t)) for t in toks)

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
    take = lambda q: next((r for r in q if ready(r, seen, pool)), None)
    for i, L in enumerate(lessons):
        seen |= {g['c'] for g in L['chars']}
        L['patterns'], L['grammar'] = [], []
        ap = min(ap + wts[i] * sp, wts[i] * sp + 1); ag = min(ag + wts[i] * sg, wts[i] * sg + 1)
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
