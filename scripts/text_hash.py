"""Fingerprint of a lesson text: the same as textHash() in docs/plan-review.js (FNV-1a over UTF-8).
Used to record that a text passed independent review:  python3 scripts/text_hash.py reviewed 1-1 2-3 ..."""
import json, sys, datetime

def text_hash(T):
    s = '|'.join([T.get('title', ''), T.get('titlePinyin', ''), T.get('en', ''), ''.join(T.get('preview') or [])]) + '\n' + \
        '\n'.join('\t'.join([l['s'], l['zh'], l['py'], l['en']]) for l in T['lines'])
    h = 0x811c9dc5
    for b in s.encode('utf-8'):
        h = ((h ^ b) * 0x01000193) & 0xffffffff
    return f'{h:08x}'

if __name__ == '__main__' and len(sys.argv) > 2 and sys.argv[1] == 'reviewed':
    now = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
    for path in ('course/plan.json', 'docs/data/plan.json'):
        p = json.load(open(path, encoding='utf-8'))
        for L in p['lessons']:
            if L['id'] in sys.argv[2:] and L.get('text'):
                L['text']['reviewed'] = {'hash': text_hash(L['text']), 'at': now, 'by': 'text-reviewer'}
        json.dump(p, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('reviewed:', ' '.join(sys.argv[2:]))
