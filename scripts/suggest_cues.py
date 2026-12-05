"""Suggest an example word for each character reading (for the "大，大小的大" cue).
Picks the most frequent 2-character word (jieba's word list) in which the character has the wanted reading,
strongly preferring words made only of L1 characters (simpler for children). Lesson-authored words win.
Usage: python3 scripts/suggest_cues.py   ->  course/cue_words.json   (needs: pip install jieba pypinyin)"""
import csv, json, os, unicodedata, jieba
from pypinyin import pinyin, Style
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
jieba.initialize()
words = []
for line in open(os.path.join(os.path.dirname(jieba.__file__), 'dict.txt'), encoding='utf-8'):
    w, f, pos = line.split()
    if len(w) == 2 and pos not in ('nr', 'ns', 'nt', 'nz', 'nrt', 'nrfg') and all('一' <= ch <= '鿿' for ch in w):
        words.append((w, int(f)))
rows = list(csv.DictReader(open(f'{R}/course/L1_chars.csv', encoding='utf-8-sig')))
L1 = {r['char'] for r in rows}
src = json.load(open(f'{R}/course/L1_lessons.json', encoding='utf-8'))
lesson_w = {c: w for L in src['lessons'] for c, w, *_ in L['newChars']}
old = json.load(open(f'{R}/course/cue_words.json', encoding='utf-8')) if os.path.exists(f'{R}/course/cue_words.json') else {}
out = {}
for r in rows:
    c, p = r['char'], r['pinyin']
    if c in lesson_w: out[c] = lesson_w[c]; continue
    best = None
    for w, f in words:
        if c not in w or pinyin(w, style=Style.TONE)[w.index(c)][0] != p: continue
        score = f * (20 if all(ch in L1 for ch in w) else 1)
        if not best or score > best[1]: best = (w, score)
    out[c] = best[0] if best else c
json.dump(out, open(f'{R}/course/cue_words.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(' '.join(f'{c}:{w}' for c, w in out.items()))
