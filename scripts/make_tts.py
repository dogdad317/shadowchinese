"""Generate docs/audio/*.mp3 for every text in course/speech_texts.json with the open-source
VITS voice csukuangfj/vits-zh-hf-fanchen-C (speaker 114, chosen as the clearest of 32 by ASR round-trip).
Multi-character texts: best of 3 takes, judged by the app's own recognizer (pronunciation distance).
Usage: python3 scripts/make_tts.py <path-to-vits-zh-hf-fanchen-C>   (needs: pip install sherpa-onnx pypinyin; ffmpeg)
Real recordings replace a clip by saving an mp3 with the same file name."""
import sherpa_onnx, numpy as np, json, re
import sys, os
D=sys.argv[1].rstrip('/')+'/'
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/'
M=ROOT+'docs/model/'
def make_tts():
    cfg=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(vits=sherpa_onnx.OfflineTtsVitsModelConfig(
        model=D+'vits-zh-hf-fanchen-C.onnx',lexicon=D+'lexicon.txt',tokens=D+'tokens.txt',dict_dir=D+'dict'),num_threads=4),
        rule_fsts=','.join(D+f for f in ['phone.fst','date.fst','number.fst','new_heteronym.fst']))
    return sherpa_onnx.OfflineTts(cfg)
def make_asr():
    return sherpa_onnx.OnlineRecognizer.from_zipformer2_ctc(tokens=M+'tokens.txt',model=M+'model.int8.onnx',num_threads=4)
def recog(asr,samples,sr):
    s=asr.create_stream(); s.accept_waveform(sr,samples); s.accept_waveform(sr,np.zeros(int(sr*0.6),dtype=np.float32)); s.input_finished()
    while asr.is_ready(s): asr.decode_stream(s)
    return asr.get_result(s)
HAN=re.compile(r'[一-鿿]')
def cer(ref,hyp):
    r=HAN.findall(ref); h=HAN.findall(hyp.replace('10','十'))
    d=list(range(len(h)+1))
    for i,a in enumerate(r,1):
        p=d[:]; d[0]=i
        for j,b in enumerate(h,1): d[j]=min(p[j]+1,d[j-1]+1,p[j-1]+(a!=b))
    return d[-1]/max(1,len(r))

from pypinyin import lazy_pinyin
import subprocess
SID = 114
def pe(a, b):
    A = lazy_pinyin(''.join(HAN.findall(a))); B = lazy_pinyin(''.join(HAN.findall(b.replace('10', '十'))))
    d = list(range(len(B) + 1))
    for i, x in enumerate(A, 1):
        p = d[:]; d[0] = i
        for j, y in enumerate(B, 1): d[j] = min(p[j] + 1, d[j - 1] + 1, p[j - 1] + (x != y))
    return d[-1] / max(1, len(A))
if __name__ == '__main__':
    items = json.load(open(ROOT + 'course/speech_texts.json', encoding='utf-8'))
    os.makedirs(ROOT + 'docs/audio', exist_ok=True)
    tts = make_tts(); asr = make_asr()
    for it in items:
        multi = len(HAN.findall(it['text'])) > 1
        best = None
        for _ in range(3 if multi else 1):
            a = tts.generate(it['text'], sid=SID, speed=1.0); x = np.array(a.samples, dtype=np.float32)
            e = pe(it['text'], recog(asr, np.concatenate([np.zeros(int(0.3 * a.sample_rate), np.float32), x]), a.sample_rate)) if multi else 0
            if best is None or e < best[0]: best = (e, x, a.sample_rate)
            if e == 0: break
        e, x, sr = best
        nz = np.where(np.abs(x) > 0.01)[0]; x = x[:nz[-1] + int(0.15 * sr)]   # trim the tail only
        pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-',
                        '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '22050', '-b:a', '48k', ROOT + 'docs/audio/' + it['file']], input=pcm, check=True)
        print(f"{e:.2f} {it['text']}")
