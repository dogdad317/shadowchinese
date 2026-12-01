import fs from 'fs';
const src=fs.readFileSync(new URL('../docs/app.js', import.meta.url),'utf8');
const C=JSON.parse(fs.readFileSync(new URL('../docs/data/course.json', import.meta.url),'utf8'));
const HAN=/[一-鿿]/;
const grab=(name)=>src.slice(src.indexOf(name), src.indexOf('\n}\n', src.indexOf(name))+2);
const score=new Function('C','HAN',src.match(/const DIG = .*\n/)[0].replace('const','var')+src.match(/const toneless = .*\n/)[0].replace('const','var')+grab('function cost(')+grab('function score(')+'return score;')(C,HAN);
const ln=C.lessons[2].lines;
const tok=l=>{const py=l.py.split(' ');let k=0;return [...l.zh].map(c=>HAN.test(c)?{c,py:py[k++]}:{c})};
const cases=[[C.lessons[0].lines[0],'这是我的'],[C.lessons[0].lines[0],'这是我得'],[C.lessons[0].lines[0],'这是'],[C.lessons[0].lines[2],'这个大的是我的'],[ln[3],'12345678910'],[ln[3],'一二三四五六七八九十'],[C.lessons[3].lines[1],'她还没来'],[C.lessons[0].lines[0],'']];
for(const [l,t] of cases){const r=score(tok(l),t);console.log(l.zh,'|',t,'=>',r.pct,r.stars,r.marks.join(','))}
// unrelated long sentence must score low; one extra word only costs a little
for (const t of ['对我做了介绍那么我想说的是呢大家如果对我的研究感兴趣呢', '嗯这是我的']) { const r = score(tok(C.lessons[0].lines[0]), t); console.log('这是我的。 |', t, '=>', r.pct, r.stars); }
