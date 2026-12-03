"""Generate docs/audio/*.mp3 with open-source VITS voices (see tts_core.py).

  python3 scripts/make_tts.py <model-dir> [--voices leo=183,mia=185,mom=184,narrator=185] [--lesson 1-2]

Roles: lesson lines are spoken by their character (mia / leo / mom); character cues and single
characters by the narrator. Roles left out keep the voice saved in course/voice.json.
--lesson limits the work to the clips used by one lesson (its lines and character cues).
Every clip must be audible; sentences get the best of 3 takes judged by the app's recognizer;
weak clips retry with "！"/"。" and fall back to voice 114 (logged).
Writes course/voice.json and bumps "audioVersion" in docs/data/course.json so browsers fetch new clips.
"""
import argparse, json, time
import tts_core as T

ap = argparse.ArgumentParser()
ap.add_argument('model_dir')
ap.add_argument('--voices', default='')
ap.add_argument('--lesson', default='')
ap.add_argument('--takes', type=int, default=3)
a = ap.parse_args()
T.A.takes = a.takes
voices = T.parse_voices(a.voices, T.saved_voices())
print('voices:', voices, 'lesson:', a.lesson or 'all', flush=True)
T.init(a.model_dir)
ROOT = T.ROOT
all_items = json.load(open(ROOT + 'course/speech_texts.json', encoding='utf-8'))
items = [i for i in all_items if not a.lesson or a.lesson in i.get('lessons', [])]
if a.lesson and not items: raise SystemExit(f'No clips belong to lesson {a.lesson}')
errs, fallbacks = [], []
for it in items:
    sid = voices[it['role']]
    got = T.synth(it['text'], sid)
    if got is None or (got[0] >= 1.0 and sid != T.FALLBACK_VOICE):
        alt = T.synth(it['text'], T.FALLBACK_VOICE)
        if alt is not None and (got is None or alt[0] < got[0]):
            got = alt; fallbacks.append(f"{it['text']} ({it['role']} {sid} → {T.FALLBACK_VOICE})")
    if got is None: raise SystemExit(f"No voice could say: {it['text']}")
    e, x, sr = got
    if len(T.HAN.findall(it['text'])) > 1: errs.append(e)
    T.encode(x, sr, ROOT + 'docs/audio/' + it['file'])
    print(f"{e:.2f} {it['role']}:{sid} {it['text']}", flush=True)

version = 'v' + str(int(time.time()))
avg = round(sum(errs) / max(1, len(errs)), 3)
json.dump({'model': 'vits-zh-hf-fanchen-C', 'voices': voices, 'version': version, 'avgSoundError': avg, 'fallbacks': fallbacks,
           'lastRun': a.lesson or 'all'},
          open(ROOT + 'course/voice.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
cp = ROOT + 'docs/data/course.json'
C = json.load(open(cp, encoding='utf-8'))
C['audioVersion'] = version; C['voices'] = voices; C.pop('voice', None)
C['audio'] = {i['key']: i['file'] for i in all_items}
json.dump(C, open(cp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('done. clips', len(items), 'voices', voices, 'avg sound error', avg, 'fallbacks', fallbacks or 'none')
