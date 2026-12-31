const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const context=vm.createContext({});
for (const file of ['lib/activity.js','content/clock.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
}
const {shareSummary,paintShareCard}=context.GaugeClock;
const now=new Date(2026,11,30,12), h=3600000, m=60000;
const days={
  '2026-12-20':{claude:5*h},
  '2026-12-28':{claude:2*h,chatgpt:h,gemini:15*m,accountId:'private',tokens:999999},
  '2026-12-29':{claude:24*m,chatgpt:2*h,gemini:52*m},
  '2026-12-30':{claude:30*m,chatgpt:5*m,gemini:20*m},
  '2026-12-31':{claude:10*h},
};
test('share card uses selected period only and only three provider aggregates',()=>{
  const data=shareSummary(days,'week','2026-12-28',now);
  assert.equal(data.total, (2*60+60+15+24+120+52+30+5+20)*m);
  assert.equal(data.duration,'7h 26m');
  assert.equal(data.title,'My AI week');
  assert.equal(data.from,'2026-12-28');
  assert.equal(data.to,'2026-12-30');
  assert.equal(data.range,'Dec 28 – Dec 30, 2026');
  assert.equal(data.rows.map(p=>p.name).join(','),'Claude,ChatGPT,Gemini');
  assert.equal(data.rows[0].duration,'2h 54m');
  assert.equal(data.rows[1].duration,'3h 5m');
  assert.equal(data.rows[2].duration,'1h 27m');
  assert.doesNotMatch(JSON.stringify(data), /accountId|private|tokens|999999|2026-12-20/);
  assert.equal(shareSummary(days,'day','2026-12-28',now).duration,'55m');
  assert.equal(shareSummary(days,'month','2026-12-20',now).duration,'12h 26m');
  assert.equal(shareSummary(days,'year','2026-12-29',now).from,'2026-12-29');
});
test('empty, invalid, and short data are explicit; no invented time or quota',()=>{
  assert.equal(shareSummary({},'week','2026-12-28',now),null);
  assert.equal(shareSummary(days,'unknown','2026-12-28',now),null);
  assert.equal(shareSummary({'2026-12-30':{claude:-1,chatgpt:Infinity,gemini:'1000'}},'day','2026-12-30',now),null);
  assert.equal(shareSummary({'2026-12-30':{claude:5000}},'day','2026-12-30',now).duration,'<1m');
  assert.equal(shareSummary(days,'week','2026-12-31',now),null);
  const year=shareSummary(days,'year','2026-12-28',now);
  assert.equal(year.from,'2026-12-28');
  assert.equal(year.total,shareSummary(days,'week','2026-12-28',now).total);
});
test('exports a square, self-contained card with clear scope and all provider labels',()=>{
  const texts=[],rects=[];
  const c={beginPath(){},roundRect(){},fill(){},save(){},restore(){},clip(){},
    fillRect(x,y,w,h){rects.push([x,y,w,h]);},
    measureText(v){return {width:v.length*16};},fillText(v,x,y){texts.push([v,x,y]);}};
  const canvas={getContext(t){assert.equal(t,'2d');return c;}};
  const data=shareSummary(days,'week','2026-12-28',now);
  assert.equal(paintShareCard(canvas,data),true);
  assert.equal(canvas.width,1080);assert.equal(canvas.height,1080);
  assert(texts.some(([v])=>v==='My AI week'));
  assert(texts.some(([v])=>v==='7h 26m'));
  assert(texts.some(([v])=>v==='Only active time tracked in this browser.'));
  assert(texts.some(([v])=>v==='github.com/uxbysarath/AI-Usage-Tracker'));
  for(const p of data.rows){
    assert(texts.some(([v])=>v===p.name));
    assert(texts.some(([v])=>v===p.duration));
  }
  assert.doesNotMatch(texts.map(v=>v[0]).join(' '),/tokens|accountId|private/);
  const segments=rects.filter(r=>r[1]===578);
  assert.equal(segments.length,3);
  assert(Math.abs(segments.reduce((sum,r)=>sum+r[2],0)-936)<0.0001);
  assert.equal(paintShareCard({getContext(){return null;}},data),false);
});
