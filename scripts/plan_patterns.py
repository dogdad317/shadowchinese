"""Place the sentence patterns and grammar points again in the SAVED plan (course/plan.json), keeping every other edit.
  python3 scripts/plan_patterns.py <metarial-folder>
Characters, words, pinyin and English stay exactly as they are; exercises are worked out again from the new patterns."""
import json, sys, datetime
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import plan_lib
M = Path(sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads/shadowchinese/metarial')
ROOT = Path(__file__).resolve().parent.parent
P = json.load(open(ROOT / 'course/plan.json'))
pool = {g['c'] for L in P['lessons'] for g in L['chars']}
plan_lib.place_grammar(P['lessons'], plan_lib.load_grammar(M), pool, P['config']['grammar'])
for L in P['lessons']: L['exercises'] = plan_lib.merge_exercises(L.get('exercises'), plan_lib.exercises(L))
stats = {}
for L in P['lessons']:
    v = stats.setdefault(str(L['level']), {'lessons': 0, 'chars': 0, 'words': 0, 'patterns': 0, 'grammar': 0})
    v['lessons'] += 1; v['chars'] += len(L['chars']); v['words'] += len(L['words'])
    v['patterns'] += len([p for p in L['patterns'] if not p.get('review')]); v['grammar'] += len(L['grammar'])
P['stats'] = stats; P['savedAt'] = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
json.dump(P, open(ROOT / 'course/plan.json', 'w'), ensure_ascii=False, indent=1)
json.dump(P, open(ROOT / 'docs/data/plan.json', 'w'), ensure_ascii=False, separators=(',', ':'))
Ls = P['lessons']
print('no new pattern', sum(1 for L in Ls if not any(not p.get('review') for p in L['patterns'])), '| review only', sum(1 for L in Ls if L['patterns'] and all(p.get('review') for p in L['patterns'])),
      '| no pattern at all', sum(1 for L in Ls if not L['patterns']), '/', len(Ls))
for k, v in sorted(stats.items()): print('L' + k, v)
print(''.join('P' if any(not p.get('review') for p in L['patterns']) else ('r' if L['patterns'] else '.') for L in Ls))
print(''.join('G' if L['grammar'] else '.' for L in Ls))
