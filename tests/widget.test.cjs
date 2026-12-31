const enabled = {signal:new AbortController().signal, onEnable(fn){fn(this.signal)}, ready:Promise.resolve()};
// Exercise the production mount and mutation callbacks with a synthetic composer.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

async function fixture(site = 'claude') {
  const listeners = [], docEvents = {}, changes = [], pending = [], downloads = [];
  let focused;
  const attr = (el, name) => el.getAttribute(name);

  class Element {
    constructor(tag, text) {
      this.tag = tag;
      this.textContent = text || '';
      this.attributes = {};
      this.events = {};
      this.offsetWidth = 280;
      this.offsetHeight = 32;
      this.children = [];
      this.style = {setProperty(k,v){this[k]=v;}};
      this.classList = {toggle() {}};
    }
    get textContent() { return this.text + this.children.map(c=>c.textContent).join(''); }
    set textContent(v) { this.text = v; }
    get isConnected() { return this === html || !!this.parentElement?.isConnected; }
    get nextSibling() { return this.parentElement?.children[this.parentElement.children.indexOf(this)+1]; }
    get previousElementSibling() { return this.parentElement?.children[this.parentElement.children.indexOf(this)-1]; }
    remove() {
      if (this.parentElement) this.parentElement.children.splice(this.parentElement.children.indexOf(this),1);
      this.parentElement = null;
    }
    insertBefore(node, before) {
      node.remove();
      this.children.splice(before ? this.children.indexOf(before) : this.children.length,0,node);
      node.parentElement = this;
    }
    append(...nodes) { nodes.forEach(n=>this.insertBefore(n)); }
    replaceChildren(...nodes) { this.children.slice().forEach(n=>n.remove()); this.append(...nodes); }
    attachShadow() { return this.shadowRoot = new Element('shadow'); }
    getBoundingClientRect() {
      if (this.compact || this.parentElement?.compact) {
        const shell=this.compact?this:this.parentElement;
        const grows=shell.style.flexWrap==='wrap' && shell.style.height==='auto' &&
          shell.children.some(n=>n.id==='gauge-ext-host');
        const top=this.id==='gauge-ext-host'?444:400;
        const height=this.id==='gauge-ext-host'?32:this.compact&&grows?76:44;
        return {width:600,height,left:16,right:616,top,bottom:top+height};
      }
      const top=this.id==='gauge-ext-host'?470:400;
      const height=this.id==='gauge-ext-host'?26:this.tag==='form'&&!this.clipped?110:60;
      return {width:600,height,left:16,right:616,top,bottom:top+height};
    }
    querySelectorAll() { return this.children.filter(n=>n.tag==='button'); }
    hasAttribute(k) { return k in this.attributes; }
    matches() { return false; }
    closest() { return null; }
    checkVisibility() { return !this.hidden; }
    focus() { focused=this; }
    showPopover() { this.showing=true; }
    hidePopover() { this.showing=false; }
    addEventListener(name, fn) { this.events[name]=fn; }
    click() {
      if (this.tag==='a') {downloads.push({href:this.href,filename:this.download});return;}
      if (!this.disabled) this.events.click({detail:1});
    }
    getContext() {
      if(this.tag!=='canvas') return null;
      return {beginPath(){},roundRect(){},fill(){},save(){},restore(){},clip(){},fillRect(){},fillText(){},measureText(v){return {width:v.length*15};}};
    }
    toBlob(cb,type) { cb({type}); }
    setAttribute(k,v) { this.attributes[k]=v; }
    getAttribute(k) { return this.attributes[k]; }
  }
  const html = new Element('html'), body = new Element('body');
  html.append(body);
  const descendants = n => [n,...n.children.flatMap(descendants)];
  let input, panel, changed;
  function replaceComposer() {
    panel?.remove();
    panel = new Element('section');
    const form = new Element('form');
    input = new Element('textarea');
    body.append(panel);panel.append(form);form.append(input);
  }
  replaceComposer();

  const doc = {body,documentElement:html,createElement:t=>new Element(t),createElementNS:(_ns,t)=>new Element(t),querySelectorAll:q=>q.startsWith('[contenteditable')?[input]:[],addEventListener:(k,fn)=>docEvents[k]=fn,
    getElementById:id=>descendants(html).find(n=>n.id===id)};
  const now = Date.now(), h = 3600000;
  const data = {claude:{updatedAt:now,windows:[
    {id:'five_hour',label:'Session',pct:80,lenMs:5*h,resetsAt:now+2*h},
    {id:'seven_day',label:'Weekly',pct:40,lenMs:168*h,resetsAt:now+72*h}
  ]}};
  function update(patch) {
    Object.assign(data,patch);
    const c=Object.fromEntries(Object.keys(patch).map(k=>[k,{newValue:patch[k]}]));
    listeners.forEach(listener=>listener(c,'local'));
  }
  const env = vm.createContext({
    document:doc, chrome:{runtime:{sendMessage:async msg=>{changes.push(msg.action);return true}},
      storage:{local:{get:async()=>data},onChanged:{addListener:fn=>listeners.push(fn)}}},
    ResizeObserver:class {observe(){} disconnect(){}},
    MutationObserver:class {constructor(fn){this.fn=fn} observe(_,opts){if(opts.childList)changed=this.fn}},
    getComputedStyle:node=>({display:node.display||'block',flexDirection:'row',backgroundColor:'rgb(255,255,255)',
      paddingBottom:node.style.paddingBottom,borderTopLeftRadius:node.compact?'12px':node.tag==='form'?'18px':'0px'}),
    URL:{createObjectURL:blob=>'blob:test-'+blob.type,revokeObjectURL(){}},
    setTimeout:fn=>pending.push(fn),setInterval(){},addEventListener(){},innerHeight:800,innerWidth:900
  });
  for(const file of ['lib/model.js','lib/activity.js','content/clock.js','content/widget.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),env,{filename:file});
  }
  env.GaugeWidget.mount({site});
  await new Promise(resolve=>setImmediate(resolve));
  const host = doc.getElementById('gauge-ext-host');
  const find = cls => descendants(host.shadowRoot).find(n=>n.className===cls);
  const button = label => descendants(host.shadowRoot).find(n=>n.tag==='button' && n.textContent===label);
  function flush(){changed();pending.splice(0).forEach(fn=>fn());}
  const native = label => {
    const node=new Element('button');
    node.setAttribute('aria-label',label);
    input.parentElement.append(node);
    flush();
    return node;
  };
  return {env,host,find,button,native,update,changes,downloads,flush,descendants,html,replaceComposer,
    parent:()=>panel,form:()=>input.parentElement,focus:()=>focused,docEvents,attr};
}

test('mounts once, groups remaining/reset values and reattaches after a composer replacement', async () => {
  const {env,host,descendants,html,replaceComposer,form,flush,find}=await fixture();
  assert.equal(host.parentElement,form());
  assert.match(find('pill').textContent,/20%Session.*2h.*60%Week/);
  assert.match(find('window week').textContent,/60%Week.*3d/);
  assert.match(find('pill').getAttribute('aria-label'),/Session, 20% left, Resets in 2h.*Weekly.*60% left, Resets in 3d/);
  assert.equal(find('card').hidden,true);
  find('pill').click();
  assert.equal(find('card').showing,true);
  const groups = descendants(host.shadowRoot).filter(n=>n.className?.startsWith('metric '));
  assert.equal(groups.length,2);
  for(const [i,value,reset] of [[0,'20% left','Resets in 2h'],[1,'60% left','Resets in 3d']]){
    const items=descendants(groups[i]);
    assert(items.some(n=>n.textContent===value));
    assert(items.some(n=>n.textContent===reset));
    assert.equal(items.find(n=>n.tag==='i').style.width,value.split(' ')[0]);
  }
  assert.match(groups[0].title,/Estimated limit in 45m/);
  replaceComposer();flush();
  env.GaugeWidget.mount({site:'claude'});
  assert.equal(host.parentElement,form());
  assert.equal(descendants(html).filter(n=>n.id==='gauge-ext-host').length,1);
});

test('only equivalent visible native indicators suppress the corresponding compact readings',async()=>{
  const {find,native,flush,update}=await fixture();
  native('Context remaining: 50%');
  native('Weekly Opus 70% used');
  const pill=find('pill');
  assert.match(pill.textContent,/Session/);
  const session=native('Session 80% used');
  assert.match(pill.textContent,/60%Week/);
  assert.doesNotMatch(pill.textContent,/Session|2h/);
  native('Weekly usage: 40% used');
  assert.equal(pill.textContent,'Usage');
  session.hidden=true;flush();
  assert.match(pill.textContent,/Session/);
  update({claude:{updatedAt:Date.now(),windows:[{id:'seven_day_opus',label:'Weekly · Opus',pct:5}]}});
  assert.equal(pill.textContent,'Usage');
  assert.match(find('card').textContent,/Opus/);
  update({claude:{updatedAt:Date.now()-300000,windows:[{id:'five_hour',label:'Session',pct:80}]}});
  assert.equal(pill.textContent,'Quota stale');
  assert.doesNotMatch(find('card').textContent,/% left/);
});

test('account windows, individual features and local counts stay distinct',async()=>{
  const chat=await fixture('chatgpt');
  const now=Date.now();
  chat.update({chatgpt:{quotaAt:now,windows:[{id:'primary',label:'Limit',pct:60,lenMs:18000000}],
    featuresAt:now,limits:[{label:'Images',remaining:3}]}});
  assert.match(chat.find('pill').textContent,/40%5h/);
  assert.doesNotMatch(chat.find('pill').textContent,/Codex/);
  assert.doesNotMatch(chat.find('pill').textContent,/Images/);
  assert.match(chat.find('card').textContent,/Images3 left.*may differ from this chat model/);
  chat.native('Current model 5h 40% left');
  assert.match(chat.find('pill').getAttribute('aria-label'),/Codex account · 5h/);
  chat.native('Codex account 5h 40% left');
  assert.equal(chat.find('pill').textContent,'Usage');
  const gem=await fixture('gemini');
  assert.equal(gem.find('pill').textContent,'No sends detected yet');
  assert.match(gem.find('card').textContent,/No sends detected in this browser/);
  gem.update({gemini:{sends:[now]}});
  assert.equal(gem.find('pill').textContent,'1 message · Last 5h');
  assert.match(gem.find('pill').getAttribute('aria-label'),/This browser/);
  gem.update({settings:{caps:{gemini:10}}});
  assert.equal(gem.find('pill').textContent,'1/10 messages · Last 5h');
  assert.match(gem.find('card').textContent,/This browser · 1 of 10/);
});

test('Gemini shows a remaining ring only for personal targets and keeps actual sends above target',async()=>{
  const {find,update,descendants}=await fixture('gemini');
  const rings=()=>descendants(find('pill')).filter(e=>e.getAttribute('class')==='ring');
  const now=Date.now();
  const sends=n=>({sends:[now-6*3600000,...Array(n).fill(now)]});
  update({gemini:sends(12)});
  assert.equal(find('pill').textContent,'12 messages · Last 5h');
  assert.equal(rings().length,0);
  update({settings:{caps:{gemini:50}}});
  assert.equal(find('pill').textContent,'12/50 messages · Last 5h');
  assert.match(find('pill').getAttribute('aria-label'),/Personal target.*This browser.*12 of 50/);
  assert.equal(rings().length,1);
  const dash=Number(rings()[0].children[1].getAttribute('stroke-dasharray').split(' ')[0]);
  assert(Math.abs(dash-(2*Math.PI*7.4*.76-4.6))<1e-6);
  update({gemini:sends(51)});
  assert.equal(find('pill').textContent,'51/50 messages · Last 5h');
  assert.equal(rings()[0].children[0].getAttribute('stroke'),'var(--track)');
  update({settings:{caps:{gemini:0}},gemini:sends(0)});
  assert.equal(find('pill').textContent,'0 messages · Last 5h');
  assert.equal(rings().length,0);
});

test('Gemini XHR and fetch sends reach local storage once and update the five-hour reading', async () => {
  const location = new URL('https://gemini.google.com/app');
  const endpoint = '/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate';
  const {find,update,env} = await fixture('gemini');
  const posts = [];
  const run = (file,context) => vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context,{filename:file});
  assert.equal(find('pill').textContent,'No sends detected yet');
  find('pill').click();
  let receive, queue = Promise.resolve();
  class XHR {
    handlers = new Map();
    open(...args) { this.args = args; }
    get responseText() { throw Error('response read'); }
    get response() { throw Error('response read'); }
    addEventListener(name, fn, options) { this.handlers.set(fn, {name, once:options.once}); }
    removeEventListener(name, fn) { if (this.handlers.get(fn)?.name === name) this.handlers.delete(fn); }
    finish(name, status) {
      this.status = status;
      for (const [fn, info] of this.handlers) {
        if (name !== info.name) continue;
        if (info.once) this.handlers.delete(fn);
        fn.call(this, {isTrusted:true});
      }
    }
  }
  const window = {
    dispatchEvent:()=>false, XMLHttpRequest:XHR, fetch:async () => ({ok:true}),
    addEventListener(name, fn) { if (name === 'message') receive = fn; },
    postMessage(data, origin) {
      posts.push(data);
      receive({source:window,origin,data});
    }
  };
  const local = env.chrome.storage.local;
  local.set = async patch=>update(patch);
  const locks = {request:(_,fn)=>queue=queue.then(fn)};
  run('content/observations.js', vm.createContext({window,location,navigator:{locks},GaugeConsent:enabled,chrome:{runtime:{sendMessage:async()=>{}},storage:{local}}}));
  const main = vm.createContext({window,location,URL,crypto,AbortController,Event});
  run('content/hook.js',main);
  run('content/hook.js',main);
  const xhr = new XHR();
  for (const [method,url,event,status] of [
    ['POST',endpoint,'load',429], ['POST',endpoint,'error',0], ['POST',endpoint,'abort',0],
    ['GET',endpoint,'load',200], ['POST','/unrelated','load',200],
    ['POST','https://example.org'+endpoint,'load',200], ['POST',endpoint+'Extra','load',200]
  ]) {
    xhr.open(method,url);
    xhr.finish(event,status);
  }
  assert.equal(posts.length,0);
  const args = ['post',endpoint+'?request=1',true];
  xhr.open(...args);
  assert.deepEqual(xhr.args,args);
  xhr.finish('load',200);
  xhr.finish('loadend',200);
  await queue;
  assert.equal(find('pill').textContent,'1 message · Last 5h');
  assert.match(find('card').textContent,/This browser · 5h1 sent/);
  assert.doesNotMatch(find('card').textContent,/No sends detected/);
  const data = await local.get('gemini');
  assert.deepEqual(Object.keys(data.gemini.sends[0]).sort(),['id','t']);
  assert.deepEqual(Object.keys(posts[0]).sort(),['gauge','id','site','startedAt','t','type']);
  xhr.open('POST',endpoint);
  xhr.finish('load',200);
  await window.fetch(endpoint+'/',{method:'POST',get body(){throw Error('body read')}});
  await queue;
  assert.equal(find('pill').textContent,'3 messages · Last 5h');
  assert.equal(posts.length,3);
});

test('ChatGPT uses short labels with the weekly reset beside Week and account scope in details',async()=>{
  const {find,update}=await fixture('chatgpt');
  const now=Date.now(), hour=3600000;
  const week={id:'primary',label:'Limit',pct:62,lenMs:168*hour,resetsAt:now+72*hour};
  const session={id:'secondary',label:'Limit',pct:38,lenMs:5*hour,resetsAt:now+hour};
  update({chatgpt:{quotaAt:now,windows:[week]}});
  assert.match(find('pill').textContent,/38%Week.*3d/);
  assert.doesNotMatch(find('pill').textContent,/Codex/);
  assert.match(find('pill').getAttribute('aria-label'),/Codex account · Weekly, 38% left, Resets in 3d/);
  assert.match(find('card').textContent,/Codex account · Weekly38% leftResets in 3d/);
  update({chatgpt:{quotaAt:now,windows:[week,session]}});
  assert.match(find('pill').textContent,/62%5h.*1h.*38%Week.*3d/);
});

test('widget activation stays inside the composer controls while Tab remains available',async()=>{
  const {find}=await fixture();
  const events=find('root').events;
  const stopped=[];
  for (const key of ['Enter',' ','Tab']) {
    events.keydown({key,stopPropagation(){stopped.push(key)}});
  }
  events.click({stopPropagation(){stopped.push('click')}});
  assert.deepEqual(stopped,['Enter',' ','click']);
});

test('clock disclosure, truthful opt-in, recap, pause, clear confirmation, outside and Escape dismissal',async()=>{
  const {find,button,changes,update,focus,attr,docEvents}=await fixture();
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  const clock=find('clock'),card=find('card');
  assert.equal(attr(clock,'aria-label'),'AI activity');
  assert.equal(attr(clock,'aria-expanded'),'false');
  clock.click();await tick();
  assert.equal(focus(),card);
  assert.equal(attr(clock,'aria-expanded'),'true');
  assert.match(find('activity').textContent,/30 seconds.*No chat content.*other apps/);
  assert.doesNotMatch(find('activity').textContent,/Today|This week|tokens/);
  assert.equal(changes.length,0);
  button('Enable activity').click();
  const today=new Date().toLocaleDateString('sv-SE');
  update({activityMode:{enabled:true,since:today},activityDays:{[today]:{claude:65000,gemini:5000}}});
  await tick();
  assert.match(find('activity').textContent,/Browser activity estimate.*TodayThis week.*1m 10s.*Claude.*Gemini.*Tracking since/);
  button('Pause').click();
  update({activityMode:{enabled:false,since:today}});
  await tick();button('Resume').click();
  button('View recap').click();button('Year').click();
  assert.match(find('activity').textContent,/This year/);
  assert(button('Export JSON'));
  button('Clear history').click();button('Cancel').click();
  assert.deepEqual(changes,['enable','pause','resume']);
  button('Clear history').click();button('Delete and turn off').click();
  assert.equal(changes.at(-1),'clear');
  find('root').events.keydown({key:'Escape',preventDefault(){},stopPropagation(){}});
  assert.equal(focus(),clock);
  assert.equal(card.hidden,true);
  clock.click();
  docEvents.pointerdown({target:{}});
  assert.equal(attr(clock,'aria-expanded'),'false');
});

test('bold rings match the preview, preserve remaining precision and never color the clock',async()=>{
  const {find,update,descendants}=await fixture();
  const rings=()=>descendants(find('pill')).filter(e=>e.getAttribute('class')==='ring');
  assert.equal(rings().length,2);
  assert.equal(rings()[0].getAttribute('width'),'16');
  assert.equal(rings()[0].children[1].getAttribute('stroke-width'),'4.6');
  const dash=r=>Number(r.children[1].getAttribute('stroke-dasharray').split(' ')[0]);
  assert(Math.abs(dash(rings()[0])-(2*Math.PI*7.4*.2-4.6))<1e-6);
  assert(find('window low'));
  const values=(first,week)=>update({claude:{updatedAt:Date.now(),windows:[
    {id:'seven_day',label:'Weekly',pct:week},{id:'five_hour',label:'Session',pct:first}
  ]}});
  values(100,0);
  assert.equal(rings()[0].children.length,1);
  assert.equal(rings()[0].children[0].getAttribute('stroke'),'var(--track)');
  assert.equal(rings()[1].children[0].getAttribute('stroke'),'currentColor');
  assert(find('window critical'));
  assert.match(find('pill').textContent,/0%Session.*100%Week/);
  values(99.7,58.5);
  assert.match(find('pill').textContent,/<1%Session.*41.5%Week/);
  assert.equal(find('clock').textContent,'');
  assert.equal(find('reset'),undefined);
});

test('reset times stay in the row, click opens full details and Escape restores focus',async()=>{
  const {find,focus}=await fixture();
  const pill=find('pill'),card=find('card');
  assert.equal(pill.getAttribute('aria-expanded'),'false');
  assert.equal(find('window week').children.at(-1).textContent,'3d');
  assert.equal(find('window low').children.at(-1).textContent,'2h');
  assert(card.hidden);
  pill.click();
  assert.equal(focus(),card);
  assert.match(card.textContent,/Estimated limit/);
  find('root').events.keydown({key:'Escape',preventDefault(){},stopPropagation(){}});
  assert(card.hidden);
  assert.equal(focus(),pill);
});

test('compact Claude replies keep the row inside, above the disclaimer, and restore the original layout',async()=>{
  const {env,host,form,flush,update,replaceComposer}=await fixture();
  const outer=form(), input=outer.children[0];
  const shell=env.document.createElement('div'), disclaimer=env.document.createElement('footer');
  shell.compact=true;
  shell.display='flex';
  shell.style.flexWrap='nowrap';
  shell.style.height='44px';
  shell.append(input);
  outer.append(shell,disclaimer);
  flush();
  assert.equal(host.parentElement,shell);
  assert.equal(shell.nextSibling,disclaimer);
  assert.equal(shell.style.flexWrap,'wrap');
  assert.equal(shell.style.height,'auto');
  assert.equal(host.style.flex,'0 0 100%');
  assert.equal(host.style.paddingBottom,'6px');
  update({settings:{display:'below'}});
  assert.equal(host.parentElement,outer);
  assert.equal(host.nextSibling,disclaimer);
  assert.equal(host.style.paddingBottom,'');
  assert.equal(shell.style.flexWrap,'nowrap');
  assert.equal(shell.style.height,'44px');
  update({settings:{display:'inline'}});
  assert.equal(host.parentElement,shell);
  replaceComposer();flush();
  assert.equal(shell.style.flexWrap,'nowrap');
  assert.equal(shell.style.height,'44px');
  assert.equal(host.parentElement,form());
});

test('the inline footer tops up existing bottom padding without stacking it',async()=>{
  const {form,host,flush,update}=await fixture('chatgpt');
  assert.equal(host.style.paddingBottom,'6px');
  form().style.paddingBottom='2px';flush();
  assert.equal(host.style.paddingBottom,'4px');
  form().style.paddingBottom='10px';flush();
  assert.equal(host.style.paddingBottom,'0px');
  update({settings:{display:'float'}});
  assert.equal(host.style.paddingBottom,'');
});

test('inside placement, below fallback, explicit placement and hidden mode retain a single host',async()=>{
  const {form,host,parent,update,flush,html,descendants,replaceComposer}=await fixture();
  assert.equal(host.parentElement,form());
  const display=display=>update({settings:{display}});
  display('below');assert.equal(host.parentElement,parent());
  display('inline');assert.equal(host.parentElement,form());
  form().display='flex';flush();assert.equal(host.parentElement,form());
  form().display='block';form().clipped=true;flush();
  assert.equal(host.parentElement,parent());
  replaceComposer();flush();assert.equal(host.parentElement,form());
  display('float');assert.equal(host.parentElement,html);
  display('off');assert.equal(host.style.display,'none');
  display('inline');assert.equal(host.parentElement,form());
  assert.equal(descendants(html).filter(e=>e.id==='gauge-ext-host').length,1);
});

test('Claude explains a full session without inventing a reset, then uses the reported timer',async()=>{
  const {find,update}=await fixture();
  const now=Date.now();
  const sample=(pct,resetsAt)=>update({claude:{updatedAt:now,windows:[
    {id:'five_hour',label:'Session',pct,resetsAt},
    {id:'seven_day',label:'Weekly',pct:0,resetsAt:now+134*3600000}
  ]}});
  sample(0,null);
  assert.match(find('pill').textContent,/5h from first message.*100%Week.*5d 14h/);
  assert.match(find('pill').getAttribute('aria-label'),/Resets 5h after the first message/);
  assert.match(find('card').textContent,/Resets 5h after the first message/);
  sample(20,null);
  assert.equal(find('session-hint').textContent,'Reset unavailable');
  sample(0,now+80*60000);
  assert.equal(find('session-hint'),undefined);
  assert.equal(find('reset').textContent,'1h 20m');
});

test('Gemini can place a padded row inside a rounded horizontal composer',async()=>{
  const {host,form,flush,update}=await fixture('gemini');
  form().display='flex';
  flush();
  assert.equal(host.parentElement,form());
  assert.equal(host.style.paddingTop,'4px');
  assert.equal(host.style.paddingBottom,'6px');
  update({settings:{display:'below'}});
  assert.equal(host.style.paddingTop,'');
  assert.equal(host.style.paddingBottom,'');
  assert.equal(form().style.flexWrap,undefined);
});

async function geminiConversation(){
  const {find,update,env}=await fixture('gemini');
  let now=Date.now()-120000, queue=Promise.resolve(), pending, busy=false;
  const location=new URL('https://gemini.google.com/app');
  const handlers={}, window={addEventListener:(name,fn)=>handlers[name]=fn};
  const local=env.chrome.storage.local;
  local.set=async patch=>update(patch);
  const locks={request:(_,fn)=>queue=queue.then(fn)};
  const control=kind=>({
    closest:selector=>selector.includes(kind),
    get textContent(){throw Error('read chat content')},
    get value(){throw Error('read composer')},
    querySelector:selector=>selector.includes('message-content')?{}:null
  });
  const questions=[control('user-query')], responses=[control('model-response')], actions=[control('message-actions')];
  const document={
    querySelector:selector=>selector.includes('stop-button')&&{checkVisibility:()=>busy},
    querySelectorAll:selector=>selector.includes('user-query')?questions:selector.includes('model-response')?responses:actions
  };
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../content/observations.js'),'utf8'),vm.createContext({
    window,document,location,crypto,navigator:{locks},GaugeConsent:enabled,chrome:{runtime:{sendMessage:async()=>{}},storage:{local}},Date:{now:()=>now},
    setTimeout:fn=>pending=fn,clearTimeout:()=>pending=null
  }));
  return {
    key:options=>handlers.keydown({key:'Enter',isTrusted:true,target:control('rich-textarea'),...options}),
    click:kind=>handlers.click({target:control(kind),isTrusted:true}),
    submit:()=>handlers.submit({isTrusted:true,target:{querySelector:()=>true}}),
    question:()=>questions.push(control('user-query')),
    reply:()=>responses.push(control('model-response')),
    actions:()=>actions.push(control('message-actions')),
    busy:value=>busy=value, navigate:()=>handlers.popstate(), time:()=>now,
    tick:async(ms=500)=>{now+=ms;pending?.();await queue;},
    network:async startedAt=>{
      handlers.message({source:window,origin:location.origin,data:{
        gauge:1,site:'gemini',type:'send',id:crypto.randomUUID(),t:now,startedAt
      }});
      await queue;
    },
    sends:async()=>(await local.get('gemini')).gemini?.sends || [],
    reading:()=>find('pill').textContent
  };
}

test('Gemini counts five new exchanges with no network hook and ignores old history',async()=>{
  const g=await geminiConversation();
  g.question();g.reply();g.actions();await g.tick();
  assert.equal((await g.sends()).length,0);
  for(let i=1;i<=5;i++){
    if(i%2)g.key();else g.click('send-button');
    g.submit();
    g.busy(true);g.question();await g.tick();
    assert.equal((await g.sends()).length,i-1);
    g.busy(false);
    if(i%2)g.reply();else g.actions();
    await g.tick();
    assert.equal(g.reading(),i+(i===1?' message':' messages')+' · Last 5h');
  }
  const sends=await g.sends();
  assert.equal(sends.length,5);
  assert.equal(new Set(sends.map(s=>s.id)).size,5);
  assert.deepEqual(Object.keys(sends[0]).sort(),['id','t']);
});

test('Gemini deduplicates UI and network observations even when a prior stream finishes late',async()=>{
  const g=await geminiConversation();
  const first=g.time();
  g.key();g.question();g.reply();await g.tick();
  assert.equal((await g.sends()).length,1);
  const second=g.time();
  g.click('send-button');await g.network(second);
  g.question();g.reply();g.actions();await g.tick();
  await g.network(first);
  assert.equal((await g.sends()).length,2);
  g.key();g.actions();await g.tick();
  assert.equal((await g.sends()).length,3);
});

test('Gemini ignores newlines, failed and cancelled sends, navigation and untrusted events',async()=>{
  const g=await geminiConversation();
  for(const options of [{shiftKey:true},{isComposing:true},{isTrusted:false},{key:'x'},{repeat:true}]){
    g.key(options);g.question();g.reply();g.actions();await g.tick();
  }
  g.key();await g.tick(14000);g.question();g.reply();await g.tick();
  g.click('send-button');g.busy(true);g.question();await g.tick();
  g.click('stop-button');g.busy(false);g.actions();await g.tick();
  g.key();g.navigate();g.question();g.reply();g.actions();await g.tick();
  assert.equal((await g.sends()).length,0);
});


test('recap share preview freezes selected data and downloads PNG only with explicit action',async()=>{
  const {find,button,update,downloads,descendants,host}=await fixture();
  const today = new Date().toLocaleDateString('en-CA');
  update({activityMode:{enabled:true,since:today},activityDays:{[today]:{claude:120000,chatgpt:60000}}});
  find('clock').click();
  await new Promise(resolve=>setImmediate(resolve));
  button('View recap').click();
  assert(button('Share card'));
  button('Share card').click();
  assert.match(find('activity').textContent,/Share activity.*Nothing is uploaded/);
  assert.equal(downloads.length,0);
  const canvas=descendants(host.shadowRoot).find(n=>n.tag==='canvas');
  assert.equal(canvas.width,1080);
  assert.match(canvas.getAttribute('aria-label'),/3m estimated active browser time.*Claude 2m.*ChatGPT 1m.*Gemini 0m/);
  update({activityDays:{[today]:{claude:240000,chatgpt:60000}}});
  assert.match(canvas.getAttribute('aria-label'),/3m estimated/);
  button('Download PNG').click();
  assert.deepEqual(downloads,[{href:'blob:test-image/png',filename:'ai-usage-week-'+today+'.png'}]);
  button('Back to recap').click();
  assert.match(find('activity').textContent,/5m/);
  button('Share card').click();
  assert.match(descendants(host.shadowRoot).find(n=>n.tag==='canvas').getAttribute('aria-label'),/5m estimated/);
  button('Back to recap').click();
  update({activityDays:{}});
  assert.equal(button('Share card').disabled,true);
});
