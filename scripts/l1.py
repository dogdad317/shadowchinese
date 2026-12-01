from pypinyin import pinyin, Style  # most common reading of a single character
exec(open('freq.py').read())
EXCL=set('哦哎哈啦丁汪哇嘛咕阿欧克德佩呃嗯嘿呜咪迪莱罗乔呦斯')
MUST=set('一二三四五六七八九十百月日年中文字姐妹弟哥学校')
r=[c for c in sorted(pool,key=lambda c:-cf[c]) if c not in EXCL]
FORCE={2:'二三四五六七八九十',3:'日月年',4:'姐妹弟哥',5:'学校中文字百'}
forced=set(''.join(FORCE.values()))
rest=[c for c in r if c not in forced][:300-len(forced)]
L1=[];extra=[]
it=iter(rest)
for u in range(1,11):
    f=list(FORCE.get(u,''))
    L1+=f+[next(it) for _ in range(30-len(f))]

print(len(L1),'added:',''.join(extra))
units=[L1[i:i+30] for i in range(0,300,30)]
import csv
base={}
for line in open('/home/claude/ext/chinese-dictionary/character/char_base.json',encoding='utf8'):
    line=line.strip().rstrip(',')
    if line.startswith('{'):
        d=json.loads(line); base.setdefault(d['char'],d)
with open('/mnt/user-data/outputs/L1_chars.csv','w',newline='',encoding='utf-8-sig') as f:
    w=csv.writer(f); w.writerow(['unit','order','char','pinyin','all_readings','strokes','radical','child_freq','textbook_term','hsk_level'])
    for u,cs in enumerate(units,1):
        for i,c in enumerate(cs,1):
            b=base.get(c,{})
            w.writerow([u,i,c,pinyin(c,style=Style.TONE)[0][0],'/'.join(b.get('pinyin',[])),b.get('strokes',''),b.get('radicals',''),cf[c],tb.get(c,''),hsk.get(c,'')])
for u,cs in enumerate(units,1): print(u,''.join(cs))
tot=sum(cf.values()); print('coverage %.3f'%(sum(cf[c] for c in L1)/tot))
import collections; print(collections.Counter(tb.get(c,'none') for c in L1))
json.dump(units,open('units.json','w'),ensure_ascii=False)
