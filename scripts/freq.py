import json,pandas as pd,collections
M='/mnt/user-data/uploads/shadowchinese/metarial/'
S='/home/claude/ext/getword/data/sources/'
tb={}
for g in ['1a','1b','2a','2b','3a','3b']:
    d=json.load(open(S+f'grade{g}.json'))
    for l in d['lessons']:
        for c in l['write_chars']+l['recognize_chars']:
            tb.setdefault(c,g)
h=pd.read_csv(M+'hsk30-chars.csv'); hsk={r.Hanzi:str(r.Level) for r in h.itertuples()}
o=pd.read_csv(M+'CCLOOW.csv')
cf=collections.Counter()
for w,f in zip(o.Word,o.rawFreq):
    for c in str(w): cf[c]+=f
pool=set(tb)|{c for c,l in hsk.items() if l in('1','2','3')}
