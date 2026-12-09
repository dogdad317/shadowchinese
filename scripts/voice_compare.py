"""Voice comparison: the same lesson lines in Azure neural voices with speaking styles.
Run by .github/workflows/voice-compare.yml (the key stays in GitHub Secrets). Writes docs/audio/compare/az-*.mp3 and
docs/data/voice-compare.json; the page docs/voice-compare.html plays them next to the current open-source voice (vits-*.mp3)."""
import json, os, sys, urllib.request, urllib.error
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs/audio/compare'
LINES = [('mia', '是我的！是我的！'), ('leo', '这是你的？'), ('mom', '你们要不要？'), ('leo', '要！我要！'), ('mia', '这么好！'), ('mom', '这是你的。')]
# (id, label, voice, style, role) — role: which character it would speak for
VOICES = [
    ('xx-cheerful', 'Xiaoxiao · cheerful', 'zh-CN-XiaoxiaoNeural', 'cheerful', None),
    ('xx-gentle', 'Xiaoxiao · gentle', 'zh-CN-XiaoxiaoNeural', 'gentle', None),
    ('xiaoyou', 'Xiaoyou (child girl)', 'zh-CN-XiaoyouNeural', None, None),
    ('yunxia', 'Yunxia (child boy)', 'zh-CN-YunxiaNeural', None, None),
    ('yunxi-cheerful', 'Yunxi · cheerful', 'zh-CN-YunxiNeural', 'cheerful', None),
    ('xiaomo', 'Xiaomo', 'zh-CN-XiaomoNeural', None, None),
]
key, region = os.environ['AZURE_SPEECH_KEY'], os.environ['AZURE_SPEECH_REGION']
def tts(voice, style, text):
    inner = f'<mstts:express-as style="{style}">{text}</mstts:express-as>' if style else text
    ssml = (f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="zh-CN">'
            f'<voice name="{voice}">{inner}</voice></speak>')
    req = urllib.request.Request(f'https://{region}.tts.speech.microsoft.com/cognitiveservices/v1', data=ssml.encode('utf8'), method='POST', headers={
        'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3', 'User-Agent': 'shadowchinese'})
    with urllib.request.urlopen(req, timeout=30) as r: return r.read()
res = {'lines': [{'s': s, 'zh': z} for s, z in LINES], 'voices': [], 'errors': []}
for vid, label, voice, style, _ in VOICES:
    ok = True
    for i, (_, text) in enumerate(LINES):
        try: (OUT / f'az-{vid}-{i}.mp3').write_bytes(tts(voice, style, text))
        except urllib.error.HTTPError as e: res['errors'].append(f'{label}: HTTP {e.code} {e.read()[:200]!r}'); ok = False; break
        except Exception as e: res['errors'].append(f'{label}: {e}'); ok = False; break
    if ok: res['voices'].append({'id': 'az-' + vid, 'label': label})
json.dump(res, open(ROOT / 'docs/data/voice-compare.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(res, ensure_ascii=False, indent=1))
if not res['voices']: sys.exit('No Azure voice worked — check the key and region.')
