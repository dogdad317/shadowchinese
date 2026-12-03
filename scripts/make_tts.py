"""Generate docs/audio/*.mp3 for every text in course/speech_texts.json with an open-source VITS voice.

  python3 scripts/make_tts.py <model-dir> --sid 114
  (needs: pip install sherpa-onnx pypinyin numpy; ffmpeg)

Model: csukuangfj/vits-zh-hf-fanchen-C (187 voices). Multi-character texts get the best of 3 takes,
judged by the app's own recognizer (pronunciation distance). Writes course/voice.json and bumps
"audioVersion" in docs/data/course.json so browsers fetch the new clips.
Real recordings replace a clip by saving an mp3 with the same file name.
"""
import argparse, json, os, re, subprocess, time
import numpy as np
import sherpa_onnx
from pypinyin import lazy_pinyin

ap = argparse.ArgumentParser()
ap.add_argument('model_dir')
ap.add_argument('--sid', type=int, required=True)
ap.add_argument('--takes', type=int, default=3)
a = ap.parse_args()
D = a.model_dir.rstrip('/') + '/'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
M = ROOT + 'docs/model/'
HAN = re.compile(r'[一-鿿]')

tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
    model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(
        model=D + 'vits-zh-hf-fanchen-C.onnx', lexicon=D + 'lexicon.txt', tokens=D + 'tokens.txt', dict_dir=D + 'dict'),
        num_threads=os.cpu_count() or 2),
    rule_fsts=','.join(D + f for f in ['phone.fst', 'date.fst', 'number.fst', 'new_heteronym.fst'])))
asr = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(tokens=M + 'tokens.txt', model=M + 'model.int8.onnx', num_threads=os.cpu_count() or 2)

def recog(x, sr):
    s = asr.create_stream()
    s.accept_waveform(sr, np.concatenate([np.zeros(int(0.3 * sr), np.float32), x, np.zeros(int(0.6 * sr), np.float32)]))
    s.input_finished()
    while asr.is_ready(s): asr.decode_stream(s)
    return asr.get_result(s)

def sound_err(ref, hyp):
    A = lazy_pinyin(''.join(HAN.findall(ref))); B = lazy_pinyin(''.join(HAN.findall(hyp.replace('10', '十'))))
    d = list(range(len(B) + 1))
    for i, x in enumerate(A, 1):
        p = d[:]; d[0] = i
        for j, y in enumerate(B, 1): d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (x != y))
    return d[-1] / max(1, len(A))

items = json.load(open(ROOT + 'course/speech_texts.json', encoding='utf-8'))
os.makedirs(ROOT + 'docs/audio', exist_ok=True)
errs = []
for it in items:
    multi = len(HAN.findall(it['text'])) > 1
    best = None
    for _ in range(a.takes if multi else 1):
        g = tts.generate(it['text'], sid=a.sid, speed=1.0); x = np.array(g.samples, dtype=np.float32)
        e = sound_err(it['text'], recog(x, g.sample_rate)) if multi else 0.0
        if best is None or e < best[0]: best = (e, x, g.sample_rate)
        if e == 0: break
    e, x, sr = best
    if multi: errs.append(e)
    nz = np.where(np.abs(x) > 0.01)[0]
    if len(nz): x = x[:nz[-1] + int(0.15 * sr)]                       # trim the tail only
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-',
                    '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '22050', '-b:a', '48k', ROOT + 'docs/audio/' + it['file']], input=pcm, check=True)
    print(f"{e:.2f} {it['text']}", flush=True)

version = f"{a.sid}-{int(time.time())}"
json.dump({'model': 'vits-zh-hf-fanchen-C', 'speaker': a.sid, 'version': version,
           'avgSoundError': round(sum(errs) / max(1, len(errs)), 3)},
          open(ROOT + 'course/voice.json', 'w', encoding='utf-8'), indent=1)
cp = ROOT + 'docs/data/course.json'
C = json.load(open(cp, encoding='utf-8')); C['audioVersion'] = version; C['voice'] = a.sid
json.dump(C, open(cp, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('voice', a.sid, 'version', version, 'avg sound error', round(sum(errs) / max(1, len(errs)), 3))
