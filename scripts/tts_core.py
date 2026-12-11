"""Shared voice engine for make_tts.py (whole course / one lesson) and make_clip.py (one clip, several takes).
Model: csukuangfj/vits-zh-hf-fanchen-C (voices 0–186). The app's own recognizer judges each take."""
import json, os, re, subprocess
import numpy as np
import sherpa_onnx
from pypinyin import lazy_pinyin

FALLBACK_VOICE = 114
ROLES = ('mia', 'leo', 'mom', 'dad', 'teacher', 'narrator')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
M = ROOT + 'docs/model/'
HAN = re.compile(r'[\u4e00-\u9fff]')

class A:  # settings shared with the engine functions
    takes = 3

def saved_voices():
    saved = {}
    if os.path.exists(ROOT + 'course/voice.json'):
        v = json.load(open(ROOT + 'course/voice.json', encoding='utf-8'))
        saved = v.get('voices') or {r: v['speaker'] for r in ROLES if 'speaker' in v}
    return {r: saved.get(r, FALLBACK_VOICE) for r in ROLES}

def parse_voices(spec, voices):
    for part in filter(None, (p.strip() for p in (spec or '').split(','))):
        role, _, num = part.partition('=')
        role = role.strip().lower()
        if not num.strip(): continue                                         # blank = keep saved voice
        if role not in ROLES or not num.strip().isdigit() or not 0 <= int(num) <= 186:
            raise SystemExit(f'Bad voice setting "{part}": use role=number, role in {ROLES}, number 0-186')
        voices[role] = int(num)
    return voices

tts = asr = None
def init(model_dir):
    global tts, asr
    D = model_dir.rstrip('/') + '/'
    threads = os.cpu_count() or 2
    tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
        model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(
            model=D + 'vits-zh-hf-fanchen-C.onnx', lexicon=D + 'lexicon.txt', tokens=D + 'tokens.txt', dict_dir=D + 'dict'),
            num_threads=threads),
        rule_fsts=','.join(D + f for f in ['phone.fst', 'date.fst', 'number.fst', 'new_heteronym.fst'])))
    asr = sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(tokens=M + 'tokens.txt', model=M + 'model.int8.onnx', num_threads=threads)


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

def audible(x, sr, n_han):
    return len(x) >= sr * min(0.25 * n_han, 0.6) and float(np.max(np.abs(x))) >= 0.05

def synth(text, sid):
    """Best take for this voice, or None if the voice cannot say it.
    Single characters are often clipped or near-silent ("爱" → 0.1 s); "爱！" comes out clearly."""
    multi = len(HAN.findall(text)) > 1
    best, loudest = None, None
    for variant in (text, text + '！', text + '。'):
        for _ in range(A.takes if multi else 3):
            g = tts.generate(variant, sid=sid, speed=1.0)
            x = np.nan_to_num(np.array(g.samples, dtype=np.float32)); sr = g.sample_rate
            peak = float(np.max(np.abs(x))) if len(x) else 0.0
            if len(x) >= 0.15 * sr and (loudest is None or peak > loudest[0]): loudest = (peak, x, sr)
            if not audible(x, sr, len(HAN.findall(text))): continue
            e = sound_err(text, recog(x, sr)) if multi else 0.0
            if best is None or e < best[0]: best = (e, x, sr)
            if e == 0: return best
        if best: return best
    if loudest and loudest[0] >= 0.02: return (1.0, loudest[1], loudest[2])   # usable but weak: logged as error 1.0
    return None

def encode(x, sr, path):
    nz = np.where(np.abs(x) > 0.01)[0]
    if len(nz): x = x[:nz[-1] + int(0.15 * sr)]                              # trim the tail only
    x = np.concatenate([np.zeros(int(0.05 * sr), np.float32), x, np.zeros(int(0.1 * sr), np.float32)])
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    base = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-']
    tail = ['-ar', '22050', '-b:a', '48k', path]
    if subprocess.run(base + ['-af', 'loudnorm=I=-16:TP=-1.5'] + tail, input=pcm).returncode != 0:
        subprocess.run(base + tail, input=pcm, check=True)                     # retry without loudness filter

