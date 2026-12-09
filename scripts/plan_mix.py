"""Re-mix the characters of L0–L1 in the SAVED plan: about half everyday high-frequency characters (for sentences), half
pictographic / concrete characters (人 大 小 山 水 日 月 口 手 鱼 …). Numbers 一–十 in two neighbouring lessons.
Lesson sizes stay; characters pulled forward swap places with the high-frequency ones they push out. Then words are picked
again for the whole course (recurrence windows), and patterns / grammar placed again.
  python3 scripts/plan_mix.py <metarial-folder>"""
import json, sys, datetime, collections
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import plan_lib as PL
M = Path(sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads/shadowchinese/metarial')
ROOT = Path(__file__).resolve().parent.parent
P = json.load(open(ROOT / 'course/plan.json')); Ls = P['lessons']
PICT = '人大小山水上下天日月火口手目耳头田土石雨云风木花草果米鱼鸟马牛羊虫车门刀衣子儿女男父王白中高面包飞电兔竹书'
# The first lessons are planned around real everyday scenes (course/DESIGN.md 课文写作规则): the characters come from the talk.
FIXED = {'1-1': '我你的是大小',      # 大的是我的！ two slices of watermelon
         '1-2': '妈要水好给谢',      # 妈妈，我要水！ thirsty after playing
         '1-3': '有吃吗不了',        # 你有吃的吗？ sharing a snack
         '1-4': '书在哪儿那这',      # 你的书在哪儿？ getting ready for school
         '2-1': '一二三四五个',      # 我有五个 counting sweets
         '2-2': '六七八九十看到来',  # 六，七，八，九，十！我来了！ hide and seek
         '2-3': '下雨去明天们',      # 下雨了，我们不去了 rain
         '2-4': '饭手洗没吧'}        # 吃饭了！去洗手吧 dinner
NUM = set('一二三四五六七八九十')
early = [L for L in Ls if L['level'] <= 1]
_total = sum(len(L['chars']) for L in early)
_rest = early[len(FIXED):]; _left = _total - len(''.join(FIXED.values()))
_w = [6 + 5 * k / max(1, len(_rest) - 1) for k in range(len(_rest))]          # the other L0–L1 lessons: 6 → 11 new characters
SIZE = {L['id']: max(4, round(w * _left / sum(_w))) for L, w in zip(_rest, _w)}
_diff = _left - sum(SIZE.values()); SIZE[_rest[-1]['id']] += _diff
pool = {g['c']: g for L in Ls for g in L['chars']}
home = {g['c']: L['id'] for L in Ls for g in L['chars']}
inside = {g['c'] for L in early for g in L['chars']}
fixed_chars = set(''.join(FIXED.values()))
pq = [c for c in PICT if c in pool and c not in fixed_chars]
fq = [g['c'] for L in early for g in L['chars'] if g['c'] not in set(PICT) | fixed_chars | NUM]
taken_out = []                                        # pictographic characters pulled in from later lessons
new_chars = {}
for L in early:
    got = list(FIXED.get(L['id'], ''))
    n = len(got) if L['id'] in FIXED else SIZE[L['id']]
    n = max(n, len(got))
    while len(got) < n and (pq or fq):
        want_p = n // 2 - sum(c in set(PICT) for c in got)
        if want_p > 0 and pq: c = pq.pop(0)
        elif fq: c = fq.pop(0)
        else: c = pq.pop(0)
        got.append(c)
    for c in got:
        if c not in inside: taken_out.append(c)
    new_chars[L['id']] = got
displaced = fq + [c for c in pq if c in inside]       # high-frequency (and unused pictographic) characters pushed out of L0–L1
by = {L['id']: L for L in Ls}
used_early = {c for v in new_chars.values() for c in v}
for L in Ls:
    if L['id'] in new_chars:
        L['chars'] = [{k: v for k, v in pool[c].items() if k != 'family'} for c in new_chars[L['id']]]
    else:
        L['chars'] = [g for g in L['chars'] if g['c'] not in used_early]
# displaced characters fill the places the pulled-forward characters left (same lesson sizes), extras to the first L2 lesson
for c in taken_out:
    if not displaced: break
    d = displaced.pop(0); by[home[c]]['chars'].append({k: v for k, v in pool[d].items() if k != 'family'})
first_l2 = next(L for L in Ls if L['level'] == 2)
for d in displaced: first_l2['chars'].insert(0, {k: v for k, v in pool[d].items() if k != 'family'})
allc = [g['c'] for L in Ls for g in L['chars']]
assert len(allc) == len(set(allc)) == len(pool), (len(allc), len(set(allc)), len(pool))
for L in Ls:
    for k in ('text', 'notes'):
        if k in L and L['level'] <= 1 and L['id'] in ('1-1', '1-2', '1-3', '1-4'): L.pop(k)   # these four texts get rewritten
D = PL.Dicts(M)
PL.pick_words(Ls, D, P['config']['words'])
PL.place_grammar(Ls, PL.load_grammar(M), set(pool), P['config']['grammar'])
for L in Ls: L['exercises'] = PL.merge_exercises(L.get('exercises'), PL.exercises(L))
stats = {}
for L in Ls:
    v = stats.setdefault(str(L['level']), {'lessons': 0, 'chars': 0, 'words': 0, 'patterns': 0, 'grammar': 0})
    v['lessons'] += 1; v['chars'] += len(L['chars']); v['words'] += len(L['words'])
    v['patterns'] += len([p for p in L['patterns'] if not p.get('review')]); v['grammar'] += len(L['grammar'])
P['stats'] = stats; P['savedAt'] = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
json.dump(P, open(ROOT / 'course/plan.json', 'w'), ensure_ascii=False, indent=1)
json.dump(P, open(ROOT / 'docs/data/plan.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for L in early[:24]: print(L['id'], ''.join(g['c'] for g in L['chars']), '|', ' '.join(w['w'] for w in L['words']), '|', [p['name'][:16] for p in L['patterns']])
print('moved forward:', ''.join(taken_out)); print('pushed to later lessons:', ''.join(c for c in fq))
