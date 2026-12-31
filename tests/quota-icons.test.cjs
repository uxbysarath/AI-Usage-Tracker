// Each icon uses the exact remaining value already formatted by the model.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const env = vm.createContext({});
for (const file of ['lib/model.js','docs/paired.js','docs/compare.js','docs/status-bars.js','docs/icon-directions.js','docs/quota-symbols.js','docs/quota-icons.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),env);
}
const { GaugeModel: model, QuotaIcons: preview } = env;
const now = Date.UTC(2026,11,30,12);
function account(pct) {
  return model.service('chatgpt',{quotaAt:now,windows:[
    {id:'secondary',label:'Weekly',pct,lenMs:604800000}
  ]},{},now);
}

test('visual preview keeps scope, remaining label and icon fill consistent through exhaustion',()=>{
  for (const [pct,remaining] of [[1,'99%'],[48,'52%'],[92,'8%'],[99.6,'<1%'],[100,'0%']]) {
    const svc=account(pct);
    const result=preview.presentation(svc,svc.primary.label,svc.primary.value);
    assert.equal(result.scope,'Codex');
    assert.equal(result.number,remaining);
    assert.equal(result.empty,pct);
    assert.equal(result.low,pct>=90);
    assert.equal(result.tooltip,'Codex account · Weekly limit · '+remaining+' remaining');
  }
  const claude=model.service('claude',{updatedAt:now,windows:[
    {id:'five_hour',label:'Session',pct:92}
  ]},{},now);
  assert.equal(preview.presentation(claude,'Session','8% left').tooltip,'Session limit · 8% remaining');
});

test('visual preview respects suppressed native readings, stale state and local counts',()=>{
  const svc=account(1);
  assert.equal(preview.presentation(svc,undefined,undefined),null);
  assert.equal(preview.presentation({...svc,state:'stale'},svc.primary.label,svc.primary.value),null);
  const counts=model.service('gemini',{sends:[now]},{},now);
  assert.equal(preview.presentation(counts,counts.primary.label,counts.primary.value),null);
  assert.equal(preview.presentation(model.service('claude',null,{},now),'Usage',''),null);
});

test('visible values, tooltip and accessible disclosure use the original precision',()=>{
  for(const pct of [0,1,38,92,99.5,100]){
    const svc=account(pct);
    const view=preview.presentation(svc,svc.primary.label,svc.primary.value);
    assert(view.tooltip.includes(view.number+' remaining'));
    for(const dark of [false,true]){
      const output=preview.previous.map(d=>preview.previousIcon(d,view,dark));
      assert.equal(new Set(output).size,preview.previous.length);
      for(const [i,svg] of output.entries()){
        if(preview.previous[i]==='marks') assert.doesNotMatch(svg,/<text/);
        else assert(svg.includes('>'+view.number.replace('<','&lt;')));
        assert.doesNotMatch(svg,/undefined|NaN|Infinity/);
      }
    }
  }
});

test('all numbers share a baseline and allow space for longer readings',()=>{
  for(const design of preview.previous.filter(d=>d!=='marks')) {
    const width = [];
    for(const number of ['8%','62%','100%','62.5%']) {
      const svg=preview.previousIcon(design,{number,empty:38,low:false});
      assert.match(svg,/<text x="[0-9.]+" y="18.25"/);
      width.push(Number(svg.match(/width="(\d+)"/)[1]));
    }
    assert.equal(width[0],width[1]);
    assert(width[2]>width[1] && width[3]>width[2]);
  }
});

test('remaining fill is proportional and the disc handles full and empty endpoints',()=>{
  for(const design of ['underline','marks']){
    const svg=preview.previousIcon(design,{number:'62%',empty:38});
    const width=Number(svg.match(/width="([0-9.]+)"/)[1]);
    const fill=Number(svg.match(/<rect width="([0-9.]+)"/)[1]);
    assert.equal(fill,width*.62);
  }
  const disc=pct=>preview.previousIcon('disc',{number:(100-pct)+'%',empty:pct});
  assert.match(disc(0),/<circle .*fill="#232622"/);
  assert.match(disc(100),/<circle .*fill="#dfe3e0"/);
  assert.match(disc(38),/A7 7 0 1 1/);
  assert.match(disc(92),/A7 7 0 0 1/);
});

test('25 distinct concepts lead to ten unique designs with one documented rationale each',()=>{
  const {ideas,finalists}=env.QuotaDirections;
  assert.equal(ideas.length,25);
  assert.equal(new Set(ideas.map(v=>v.id)).size,25);
  assert.equal(new Set(ideas.map(v=>v.family)).size,5);
  assert(ideas.every(v=>v.name && v.concept && v.reason));
  assert.equal(finalists.length,10);
  assert.equal(new Set(finalists).size,10);
  assert(finalists.every(v=>ideas.includes(v)));
  assert.deepEqual(preview.designs,finalists.map(v=>v.id));
});

test('ten designs use the same provider window and exact original value across levels and themes',()=>{
  for(const pct of [0,1,38,47.5,92,99.6,100]){
    const svc=account(pct);
    const view=preview.presentation(svc,svc.primary.label,svc.primary.value);
    assert.equal(view.period,'Week');
    assert.equal(view.tooltip,'Codex account · Weekly limit · '+view.number+' remaining');
    for(const dark of [false,true]){
      const output=preview.designs.map(design=>{
        const svg=env.QuotaSymbols.render(design,view,dark,'sample-'+design);
        assert.match(svg,/^<svg .*height="28"/);
        assert.doesNotMatch(svg,/undefined|NaN|Infinity|<script|href=/);
        if(design==='weave') assert.doesNotMatch(svg,/<text/);
        else assert(svg.includes('>'+view.number.replace('<','&lt;')+'</text>'),design);
        for(const ref of svg.matchAll(/url\(#(.*?)\)/g)) assert(svg.includes('id="'+ref[1]+'"'));
        return svg;
      });
      assert.equal(new Set(output).size,10);
    }
  }
});

test('gallery scripts and controls work together with offline DOM fixtures',()=>{
  const dir=path.join(__dirname,'../docs');
  const html=fs.readFileSync(path.join(dir,'preview.html'),'utf8');
  class Node {
    constructor(label,value){
      this.textContent=label;
      this.value=value;
      this.children=[];
      this.attributes={};
      this.style={};this.dataset={};
      this.selectedIndex=0;
      const classes=new Set();
      this.classList={contains:c=>classes.has(c),toggle(c){if(classes.has(c)) {classes.delete(c);return false;} classes.add(c);return true;}};
    }
    get selectedOptions(){return this.children.filter(item=>item.value===this.value);}
    append(...children){this.children.push(...children);}
    prepend(...children){this.children.unshift(...children);}
    replaceChildren(...children){this.children=children;}
    addEventListener(){}
    focus(){}
    getAttribute(key){return this.attributes[key];}
    add(child){this.append(child);}
    setAttribute(name,value){this.attributes[name]=value;}
    showModal(){this.open=true;}
    close(){this.open=false;}
  }
  const nodes=Object.fromEntries(Array.from(html.matchAll(/ id="(.*?)"/g),m=>[m[1],new Node()]));
  nodes.pairedSite.value='claude';
  nodes.pairedState.value='both';
  nodes.firstAmount.value='62';nodes.weekAmount.value='38';
  nodes.inlineQuota.setAttribute('aria-controls','pairedDetails');
  nodes.inlineClock.setAttribute('aria-controls','inlineActivity');
  nodes.inlineQuota.matches=()=>false;
  nodes.pairedClock.innerHTML='<svg aria-hidden="true"></svg>';
  nodes.pairedQuota.setAttribute('aria-controls','pairedDetails');
  nodes.pairedClock.setAttribute('aria-controls','pairedActivity');
  nodes.site.value='chatgpt';
  nodes.amount.value='62';
  nodes.state.value='Fresh';
  nodes.state.options=[{},{}];
  const frame=new Node();
  const document={body:new Node(),getElementById:id=>nodes[id],querySelector:()=>frame,
    querySelectorAll:()=>[],createElement:tag=>Object.assign(new Node(),{tag})};
    document.createElementNS=(_ns,tag)=>document.createElement(tag);
  document.addEventListener=()=>{};
  const ctx=vm.createContext({document,Option:Node,URLSearchParams,setInterval(){},structuredClone});
  ctx.window=ctx;
  for(const [,src] of html.matchAll(/<script src="(.*?)"/g)){
    vm.runInContext(fs.readFileSync(path.join(dir,src),'utf8'),ctx,{filename:src});
  }
  assert.equal(nodes.paired.hidden,false);
  assert.equal(nodes.barStudy.hidden,false);
  assert(document.body.classList.contains('dark'));
  const bars=nodes.barExamples.children;
  assert.equal(bars.length,6);
  const visible=()=>bars.filter(b=>!b.hidden);
  const strip=b=>b.dataset.position==='Inside'?b.children[1].children[2]:b.children[2];
  const reading=b=>strip(b).children[0];
  assert.deepEqual(visible().map(b=>b.dataset.kind),['minimal','progress','compact']);
  assert(visible().every(b=>b.dataset.position==='Inside'));
  nodes.barBelow.onclick();
  assert.equal(visible().length,3);
  assert(visible().every(b=>b.dataset.position==='Below'));
  nodes.barBoth.onclick();
  assert.equal(visible().length,6);
  const circles=nodes.circleChoices.children;
  assert.equal(circles.length,10);
  assert.equal(nodes.circleName.textContent,'Bold ring');
  assert.equal(circles[2].getAttribute('aria-pressed'),'true');
  for(const card of bars.slice(0,2)){
    assert.equal(reading(card).dataset.circle,'Bold ring');
    assert.equal(reading(card).children[0].children[0].innerHTML,ctx.StatusBars.circle('Bold ring',62));
    assert.equal(reading(card).children[1].children[0].innerHTML,ctx.StatusBars.circle('Bold ring',38));
  }
  const preserved=reading(bars[2]).children[0];
  for(const choice of circles){
    choice.onclick();
    const style=choice.getAttribute('aria-label');
    assert.equal(nodes.circleName.textContent,style);
    assert.equal(circles.filter(b=>b.getAttribute('aria-pressed')==='true').length,1);
    for(const card of bars.slice(0,2)){
      const button=reading(card);
      assert.equal(button.dataset.circle,style);
      for(const [i,pct] of [62,38].entries()){
        const window=button.children[i];
        assert.equal(window.children[0].innerHTML,ctx.StatusBars.circle(style,pct));
        assert.equal(window.children[1].textContent,pct+'%');
      }
    }
    assert.equal(reading(bars[2]).children[0],preserved);
  }
  const draft=bars[0].children[1].children[0];
  draft.value='Sample draft';draft.oninput();
  for(const b of visible()){
    assert.equal(b.children[1].children[0].value,'Sample draft');
    const btn=reading(b), clock=strip(b).children[1];
    assert.match(btn.getAttribute('aria-label'),/62% left.*1h 20m.*38% left.*3d 6h/);
    assert.equal(clock.innerHTML,nodes.pairedClock.innerHTML);
    btn.matches=()=>false;
    if(b.dataset.kind==='minimal'){
      assert.equal(btn.onpointerenter,undefined);
      assert.equal(btn.children[1].children[3].dataset.week,'true');
      assert.equal(btn.children[1].children[3].children[0].textContent,'3d 6h');
      btn.onclick();
    }else btn.onpointerenter({pointerType:'mouse'});
    assert.equal(b.children.at(-2).hidden,false);
    if(b.dataset.kind==='minimal')btn.onclick();
    else btn.onpointerleave();
    assert.equal(b.children.at(-2).hidden,true);
    clock.onclick();
    assert.equal(b.children.at(-1).hidden,false);
    clock.onclick();
    assert.equal(b.children.at(-1).hidden,true);
  }
  assert.equal(reading(bars[0]).children[0].children[3].children[0].textContent,'1h 20m');
  assert.equal(reading(bars[2]).children[1].children[2].children[0].style.width,'38%');
  assert.match(reading(bars[4]).children[0].innerHTML,/62 100.*38 100/);
  nodes.weekAmount.value='0';nodes.weekAmount.oninput();
  assert.equal(reading(bars[1]).children[1].dataset.level,'critical');
  assert.equal(reading(bars[1]).children[1].children[0].innerHTML,ctx.StatusBars.circle('Counter',0));
  assert.equal(reading(bars[3]).children[1].dataset.level,'critical');
  assert.equal(reading(bars[3]).children[1].children[2].children[0].style.width,'0%');
  nodes.weekAmount.value='38';nodes.weekAmount.oninput();
  nodes.pairedState.value='weekly';nodes.pairedState.oninput();
  for(const b of bars)assert.doesNotMatch(reading(b).getAttribute('aria-label'),/Session/);
  nodes.pairedState.value='both';nodes.pairedState.oninput();
  nodes.pairedDark.onclick();
  nodes.inline.onclick();
  assert.equal(nodes.barStudy.hidden,true);
  assert.equal(nodes.baseline.dataset.layout,'inline');
  const [session,week]=nodes.inlineQuota.children;
  assert.deepEqual(session.children.slice(1,3).map(c=>c.textContent),['62%','Session']);
  assert.match(session.children[0].style.background,/62%/);
  assert.equal(session.children[3].children[0].textContent,'1h 20m');
  assert.deepEqual(week.children.slice(1).map(c=>c.textContent),['38%','Week']);
  assert.match(week.children[0].style.background,/38%/);
  assert.equal(nodes.inlineClock.innerHTML,nodes.pairedClock.innerHTML);
  assert.doesNotMatch(nodes.inlineClock.innerHTML,/2h 14m/);
  const choices=nodes.ringChoices.children;
  assert.equal(choices.length,6);
  for(const choice of choices.slice(1)){
    choice.onclick();
    assert.equal(choice.getAttribute('aria-pressed'),'true');
    assert.match(nodes.inlineQuota.innerHTML,/<text/);
    assert.equal(nodes.inlineQuota.innerHTML,choice.children[0].innerHTML);
    assert.doesNotMatch(nodes.inlineQuota.innerHTML,/2h 14m/);
  }
  choices[2].onclick();
  assert.match(nodes.inlineQuota.innerHTML,/38%<.*Week/);
  nodes.firstAmount.value='7';nodes.firstAmount.oninput();
  assert.match(nodes.inlineQuota.innerHTML,/7%<.*5h/);
  nodes.firstAmount.value='62';nodes.firstAmount.oninput();
  nodes.ringColor.onclick();
  assert(nodes.baseline.classList.contains('color-rings'));
  choices[0].onclick();
  nodes.inlineQuota.onpointerenter({pointerType:'mouse'});
  assert.equal(nodes.pairedDetails.hidden,false);
  assert.match(nodes.pairedDetails.children[2].textContent,/Resets in 3d 6h/);
  nodes.inlineQuota.onpointerleave();
  assert.equal(nodes.pairedDetails.hidden,true);
  nodes.inlineClock.onclick();
  assert.equal(nodes.inlineActivity.hidden,false);
  nodes.inlineClock.onclick();
  nodes.compare.onclick();
  assert.equal(nodes.baseline.hidden,true);
  const studies=nodes.studies.children;
  const shown=()=>studies.filter(card=>!card.hidden);
  assert.equal(studies.length,20);
  assert.equal(shown().length,4);
  const heart=card=>card.children[0].children[3];
  const indicator=card=>card.children[1].children[1].children[1];
  const panel=card=>card.children[1].children[2];
  const hybrid=studies[3];
  assert.equal(hybrid.children[1].dataset.design,'smart-ring');
  indicator(hybrid).onpointerenter({pointerType:'mouse'});
  assert.equal(panel(hybrid).hidden,false);
  const [details,more]=panel(hybrid).children;
  assert.equal(more.hidden,true);
  assert.deepEqual(details.children.map(line=>line.children.map(c=>c.textContent)),[
    ['5h','62% left','Resets in 1h 20m'],['Week','38% left','Resets in 3d 6h']
  ]);
  indicator(hybrid).onclick();
  assert.equal(more.hidden,false);
  indicator(hybrid).onclick();
  assert.equal(panel(hybrid).hidden,true);
  heart(studies[0]).onclick();
  nodes.collections.children[2].onclick();
  assert.equal(shown()[0],studies[8]);
  heart(studies[8]).onclick();
  nodes.shortlist.onclick();
  assert.deepEqual(shown(),[studies[0],studies[8]]);
  studies[0].children[0].children[2].onclick();
  assert.deepEqual(shown(),[studies[0]]);
  indicator(studies[0]).onclick();
  assert.equal(panel(studies[0]).hidden,false);
  nodes.collections.children[0].onclick();
  assert.equal(panel(studies[0]).hidden,true);
  assert.equal(shown().length,4);
  nodes.pair.onclick();
  assert.equal(nodes.comparison.hidden,true);
  assert.equal(nodes.baseline.hidden,false);
  const quota=()=>nodes.pairedQuota.attributes['aria-label'];
  assert.match(quota(),/Session, 62% left, Resets in 1h 20m.*Weekly, 38% left, Resets in 3d 6h/);
  nodes.weekAmount.value='8';nodes.weekAmount.oninput();
  assert.match(quota(),/62% left.*8% left/);
  assert.equal(nodes.inlineQuota.children[1].dataset.level,'critical');
  assert.equal(nodes.inlineQuota.children[0].dataset.level,'normal');
  nodes.pairedState.value='native';nodes.pairedState.oninput();
  assert.equal(nodes.pairedQuota.children.filter(c=>c.className==='native-value').length,2);
  assert.equal(nodes.pairedQuota.children.length,6);
  nodes.pairedState.value='stale';nodes.pairedState.oninput();
  assert.doesNotMatch(quota(),/left|Resets in/);
  assert.equal(nodes.ringPicker.hidden,true);
  assert.equal(nodes.circlePicker.hidden,true);
  for(const card of studies)assert.equal(indicator(card).innerHTML,'Quota stale');
  for(const b of bars)assert.equal(reading(b).children[0].textContent,'Quota stale');
  nodes.pairedState.value='missing';nodes.pairedState.oninput();
  for(const card of studies)assert.equal(indicator(card).innerHTML,'Quota unavailable');
  nodes.pairedSite.value='gemini';nodes.pairedSite.oninput();
  for(const card of studies)assert.match(indicator(card).innerHTML,/6 sent/);
  nodes.pairedSite.value='claude';
  nodes.pairedState.value='both';nodes.pairedState.oninput();
  nodes.pairedQuota.onclick();
  assert.equal(nodes.pairedDetails.hidden,false);
  nodes.pairedQuota.onclick();
  assert.equal(nodes.pairedDetails.hidden,true);
  nodes.all.onclick();
  assert(nodes.paired.hidden);
  const cards=nodes.gallery.children;
  assert.equal(cards.length,10);
  assert.equal(nodes.ideas.children.filter(n=>n.className==='idea').length,25);
  nodes.amount.value='8';nodes.amount.oninput();
  nodes.theme.onclick();nodes.size.onclick();
  assert(document.body.classList.contains('dark'));
  assert(document.body.classList.contains('compact'));
  for(const [i,card] of cards.entries()){
    const composer=card.children[1];
    const [input,actions]=composer.children;
    assert.equal(input.tag,'textarea');
    assert.equal(input.placeholder,'Ask anything');
    assert.equal(composer.className,'composer');
    assert.deepEqual(actions.children.map(el=>el.className),['attach','demo','clock','send']);
    const button=actions.children[1];
    assert.match(button.attributes['aria-label'],/8% remaining/);
    button.onclick();
    assert(nodes.detail.open);
    assert(frame.src.includes('design='+preview.designs[i]+'&'));
    assert(frame.src.includes('dark=true'));
    assert.equal(frame.style.maxWidth,'340px');
    assert(frame.src.includes('panel=reading'));
    nodes.close.onclick();
    actions.children[2].onclick();
    assert(frame.src.includes('panel=clock'));
    nodes.close.onclick();
  }
  const prompt=cards[1].children[1].children[0];
  prompt.value='fixture text';
  nodes.amount.value='99';nodes.amount.oninput();
  assert.equal(prompt.value,'fixture text');
  cards[1].children[0].children[1].children[0].onclick();
  nodes.saved.onclick();
  assert.deepEqual(cards.filter(c=>!c.hidden),[cards[1]]);
  nodes.index.onclick();
  assert.equal(nodes.ideas.hidden,false);
});

test('paired readings preserve the two independent countdowns, scope and missing data',()=>{
  const {sample,windows}=env.QuotaPair;
  const base=(site='claude',state='both',elapsed=0)=>sample(site,62,38,state,now,now+elapsed);
  const normal=windows(base());
  assert.deepEqual(Array.from(normal,r=>[r.label,r.value,r.reset]),[
    ['Session','62% left','1h 20m'],['Weekly','38% left','3d 6h']]);
  assert.equal(windows(base('claude','both',60000))[0].reset,'1h 19m');
  assert.equal(windows(base('claude','both',80*60000))[0].label,'Weekly');
  assert.equal(windows(base('claude','weekly')).length,1);
  assert.equal(windows(base('claude','unknown'))[1].resetLabel,'Reset not reported');
  for(const state of ['stale','missing']) assert.equal(windows(base('claude',state)).length,0);
  assert.deepEqual(Array.from(windows(base('chatgpt')),r=>r.label),['Codex 5h','Codex week']);
  assert.equal(windows(base('gemini')).length,0);
  const partial=windows(base(),{five_hour:{value:true},seven_day:{value:true,reset:true}});
  assert.equal(partial.length,1);
  assert.equal(partial[0].value,null);
  assert.equal(partial[0].fill,null);
  assert.equal(partial[0].reset,'1h 20m');
  const raw=base();
  raw.rows.push({...raw.rows[0],id:'seven_day_sonnet'});
  assert.equal(windows(raw).length,2);
});

test('all 20 paired designs render at the limits and with only a weekly window',()=>{
  const {groups,indicator,priority}=env.QuotaCompare;
  const ids=groups.flatMap(([,designs])=>designs.map(([id])=>id));
  assert.equal(new Set(ids).size,20);
  for(const site of ['claude','chatgpt']){
    const sample=(first,week,state)=>env.QuotaPair.sample(site,first,week,state,now,now).rows;
    const normal=sample(62,38,'both');
    // Three designs position the same two bars differently using CSS.
    const css=fs.readFileSync(path.join(__dirname,'../docs/compare.css'),'utf8');
    const markup=ids.map(id=>indicator(id,normal));
    for(const [i,html] of markup.entries()){
      if(markup.indexOf(html)!==markup.lastIndexOf(html)){
        assert(css.includes('[data-design='+ids[i]+'] .level'));
      }
    }
    for(const mode of ['both','unknown','weekly']){
      for(const fill of [0,1,50,99,100]){
        const rows=sample(fill,100-fill,mode);
        for(const id of ids){
          const html=indicator(id,rows);
          assert(html.length>0);
          assert.doesNotMatch(html,/NaN|undefined|Infinity|<script/);
        }
      }
    }
    assert.equal(priority(normal).fill,38);
    assert.equal(priority(sample(18,12,'both')).fill,18); // session runs out sooner
    assert.match(indicator('quiet',sample(0,20,'both')),/0% left/);
    assert.match(indicator('quiet',normal),/class="dot"/);
    assert.match(indicator('pace',sample(100,100,'unknown')),/Pace unknown/);
  }
});

test('smart ring shows one labeled priority and alerts independently at 20% and 10%',()=>{
  const draw=(session,week,state='both')=>env.QuotaCompare.indicator('smart-ring',
    env.QuotaPair.sample('claude',session,week,state,now,now).rows);
  const neutral=draw(62,38);
  assert.deepEqual(neutral.match(/stroke-dasharray="\d+ 100"/g),['stroke-dasharray="62 100"','stroke-dasharray="38 100"']);
  assert.deepEqual(neutral.match(/>[^<>]+</g),['>Week<','>38%<']);
  assert.doesNotMatch(neutral,/--(session|week|caution|critical)/);
  assert.doesNotMatch(draw(21,40),/--(caution|critical)/);
  assert.match(draw(20,40),/--caution/);
  assert.match(draw(10,40),/--critical/);
  const both=draw(18,10);
  assert.match(both,/stroke="var\(--caution\)"/);
  assert.match(both,/stroke="var\(--critical\)"/);
  assert.deepEqual(both.match(/>[^<>]+</g),['>5h<','>18%<']);
  assert.deepEqual(draw(65,0).match(/>[^<>]+</g),['>Week<','>0%<']);
  assert.equal(draw(50,45,'weekly').match(/stroke-dasharray/g).length,1);
});

test('numbered rings preserve both window values and handle one missing window',()=>{
  for(const site of ['claude','chatgpt']){
    for(const fill of [0,1,20,62,100]){
      const rows=env.QuotaPair.sample(site,fill,100-fill,'both',now,now).rows;
      for(const id of ['twins','timed','double','stacked','split']){
        const output=env.QuotaCompare.numberedRings(id,rows);
        assert.doesNotMatch(output,/NaN|undefined|Infinity|2h 14m/);
        assert.equal(output.includes('1h 20m'),id==='timed');
        const numbers=Array.from(output.matchAll(/<text [^>]*>(\d+)%?<\/text>/g),m=>Number(m[1]));
        assert.deepEqual(numbers,id==='double'?[env.QuotaCompare.priority(rows).fill]:[fill,100-fill]);
        const single=env.QuotaCompare.numberedRings(id,[rows[1]]);
        assert.match(single,/Week/);
        assert.doesNotMatch(single,/Session|5h/);
      }
    }
  }
});

test('the ten Option A marks render distinct, bounded SVGs at all quota levels',()=>{
  const {circle,styles}=env.StatusBars;
  assert.equal(new Set(styles.map(s=>circle(s,62))).size,10);
  for(const style of styles){
    assert.notEqual(circle(style,0),circle(style,100));
    for(let fill=0;fill<=100;fill++){
      const svg=circle(style,fill);
      assert.match(svg,/^<svg aria-hidden="true" width="(16|26)" height="\1".*<\/svg>$/);
      assert.doesNotMatch(svg,/NaN|undefined|Infinity|<script|href=/);
    }
  }
});
