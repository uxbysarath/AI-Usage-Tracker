const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const run = (file, env) => vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),env,{filename:file});
const popup = { url: 'chrome-extension://test/popup/popup.html' };
const runtime = { getURL: name => 'chrome-extension://test/' + name };
const context = vm.createContext({ chrome: { runtime } });
run('lib/activity.js',context);
const api = context.GaugeActivity;
const day = '2026-12-30';
const start = new Date(2026,11,30,12).getTime();
const a = { origin:'https://claude.ai', tab:{id:1,active:true}, documentId:'one', frameId:0 };
const b = { ...a, origin:'https://chatgpt.com', tab:{id:2,active:true}, documentId:'two' };

function fixture(base = start) {
  const store = {};
  let now = base;
  const storage = {
    get: async k => ({[k]:structuredClone(store[k])}),
    set: async changes => Object.assign(store,structuredClone(changes))
  };
  let send = api.recorder(storage,()=>now);
  return {
    store,
    action(action,sender=popup,t=0) { now=base+t; return send({type:'activity',action},sender); },
    pulse(sender,t,from=t,lag=0) {
      now=base+t+lag;
      return send({type:'activity',action:'beat',at:base+t,from:base+from},sender);
    },
    restart() { send=api.recorder(storage,()=>now); }
  };
}

test('off by default, explicit pause/resume, serialized deletion and no revival by late beats',async()=>{
  const {store,action,pulse} = fixture();
  await pulse(a,0); await pulse(a,5000,0);
  assert.deepEqual(store,{});
  assert.equal(await action('enable',a),true);
  assert.deepEqual(store.activityMode,{enabled:true,since:day});
  await pulse(a,0); await pulse(a,5000,0);
  await action('pause',popup,6000);
  await pulse(a,10000,5000);
  await action('resume',popup,11000);
  await pulse(a,15000,10000);
  assert.equal(store.activityDays[day].claude,5000);
  await pulse(a,20000,15000);
  assert.equal(store.activityDays[day].claude,10000);
  await Promise.all([pulse(a,25000,20000),action('clear',popup,25001),pulse(a,30000,25000)]);
  assert.deepEqual(store,{activityMode:null,activityDays:{}});
});

test('overlap union survives concurrent writes, replay and late delivery in either order',async()=>{
  for (const late of [false,true]) {
    const {store,action,pulse} = fixture();
    await action('enable');
    await Promise.all([pulse(a,0),pulse(b,1000)]);
    const first=()=>pulse(a,5000,0,late?1200:0),second=()=>pulse(b,6000,1000);
    await Promise.all(late?[second(),first()]:[first(),second()]);
    await pulse(a,5000,0,1300);
    assert.deepEqual(store.activityDays[day],late?{chatgpt:5000,claude:1000}:{claude:5000,chatgpt:1000});
    await Promise.all([pulse(a,10000,5000),pulse(b,11000,6000)]);
    assert.equal(Object.values(store.activityDays[day]).reduce((x,y)=>x+y),11000);
  }
});

test('missing heartbeat, long delay, reload, tab switch and worker restart never fill gaps',async()=>{
  const {store,action,pulse,restart}=fixture();
  await action('enable');
  await pulse(a,0); await pulse(a,5000,0);
  restart();
  await pulse(a,10000,5000);
  await pulse(a,15000,10000);
  assert.equal(store.activityDays[day].claude,10000);
  assert.equal(await pulse(a,30000,15000),false);
  assert.equal(await pulse(a,35000,30000,3000),false);
  await pulse(a,40000,35000);
  await pulse({...a,documentId:'reloaded'},45000,40000);
  await pulse(b,46000); await pulse(b,51000,46000);
  assert.deepEqual(store.activityDays[day],{claude:10000,chatgpt:5000});
  for (const sender of [{...a,origin:'https://example.org'}, {...a,frameId:1}, {...a,tab:{active:false,id:1}},popup]) {
    assert.equal(await pulse(sender,52000),false);
  }
});

test('local midnight and year split, Monday weeks, missing periods and export whitelist',async()=>{
  const {store,action,pulse}=fixture(new Date(2026,11,31,23,59,58).getTime());
  await action('enable');
  await pulse(a,0); await pulse(a,5000,0);
  const days=store.activityDays;
  assert.deepEqual(days,{'2026-12-31':{claude:2000},'2027-01-01':{claude:3000}});
  days['2026-12-27']={gemini:99000};
  days['2027-01-02']={chatgpt:5000};
  days['2027-02-01']={gemini:10000};
  const now=new Date(2027,0,3);
  for(const [key,total] of Object.entries({day:0,week:10000,month:8000,year:8000})) {
    assert.equal(api.recap(days,key,now).total,total);
  }
  assert.equal(api.recap(days,'week',new Date(2027,0,4)).total,0);
  assert.equal(api.recap(days,'year',new Date(2027,1,1)).total,18000);
  days['2027-01-02'].title='discard';
  const json=JSON.stringify(api.exportData('2026-12-31',days));
  assert.doesNotMatch(json,/title|discard|token|tabId|documentId|https:/);
  assert.match(json,/Browser activity estimate/);
  assert.equal(JSON.parse(json).dailyMs['2027-01-02'].chatgpt,5000);
});

test('five-second heartbeats span both daylight-saving transitions without shifting days',async()=>{
  const old=process.env.TZ;
  try {
    process.env.TZ='America/New_York';
    for (const [date,utc,before,after] of [
      ['2026-03-08','2026-03-08T06:59:58Z',300,240],
      ['2026-11-01','2026-11-01T05:59:58Z',240,300]
    ]) {
      const base=Date.parse(utc);
      const end=new Date(base+5000);
      assert.equal(new Date(base).getTimezoneOffset(),before);
      assert.equal(end.getTimezoneOffset(),after);

      const {store,action,pulse}=fixture(base);
      await action('enable');
      await pulse(a,0);
      assert.equal(await pulse(a,5000,0),true);
      const expected={[date]:{claude:5000}};
      assert.deepEqual(store.activityDays,expected);
      for (const period of ['day','week']) {
        const recap=api.recap(store.activityDays,period,end);
        assert.equal(recap.to,date);
        assert.equal(recap.total,5000);
        assert.equal(recap.totals.claude,5000);
      }
      const exported=JSON.parse(JSON.stringify(api.exportData(store.activityMode.since,store.activityDays)));
      assert.deepEqual(exported.dailyMs,expected);
    }
  } finally {
    if(old===undefined) delete process.env.TZ; else process.env.TZ=old;
  }
});

test('timezone changes keep recorded dates fixed and bucket new samples by local date',async()=>{
  const old=process.env.TZ;
  try {
    process.env.TZ='America/New_York';
    const {store,action,pulse}=fixture(Date.UTC(2026,11,30,3));
    await action('enable'); await pulse(a,0); await pulse(a,5000,0);
    process.env.TZ='Asia/Tokyo';
    await pulse(a,10000,5000);
    assert.deepEqual(store.activityDays,{'2026-12-29':{claude:5000},'2026-12-30':{claude:5000}});
  } finally {
    if(old===undefined) delete process.env.TZ; else process.env.TZ=old;
  }
});

test('sampler ignores synthetic, hidden and unfocused activity and never inspects input',async()=>{
  const events={}, sent=[];
  let focus=true, now=start, changed, timer;
  const window={addEventListener:(name,cb)=>events[name]=cb,removeEventListener:name=>delete events[name]};
  const document={...window,visibilityState:'visible',hasFocus:()=>focus};
  const env=vm.createContext({window,document,GaugeConsent:{onEnable:fn=>fn(new AbortController().signal)},GaugeActivity:api,Date:{now:()=>now},
    setTimeout:(cb,delay)=>{assert.equal(delay,5000);timer=cb;return 1},clearTimeout:()=>timer=null,
    chrome:{storage:{local:{get:async()=>({})},onChanged:{addListener:cb=>changed=cb}},
      runtime:{sendMessage:async msg=>sent.push(msg)}}});
  run('content/activity.js',env);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(events.keydown,undefined);
  const enable=enabled=>changed({activityMode:{newValue:{enabled}}},'local');
  enable(true);
  const key={isTrusted:true,get key(){throw Error('key accessed')},get target(){throw Error('target accessed')}};
  events.keydown({isTrusted:false});
  focus=false; events.keydown(key); focus=true;
  document.visibilityState='hidden';events.wheel(key);document.visibilityState='visible';
  assert.equal(sent.length,0);
  events.keydown(key);
  const tick=(ms=5000)=>{now+=ms;timer()};
  for(let i=0;i<7;i++) tick();
  assert.equal(sent.length,7);
  assert.equal(sent.at(-1).at,start+30000);
  assert.equal(timer,null);
  events.pointerdown(key); tick(60000);
  assert.equal(timer,null);
  events.keydown(key);events.blur();
  assert.equal(timer,null);
  events.touchstart(key);document.visibilityState='hidden';events.visibilitychange();
  assert.equal(timer,null);
  document.visibilityState='visible';events.keydown(key);focus=false;tick();
  assert.equal(timer,null);
  focus=true;events.keydown(key);events.pagehide();
  assert.equal(timer,null);
  events.keydown(key);enable(false);
  assert.equal(timer,null);
  assert.equal(events.keydown,undefined);
  for(const message of sent) assert.deepEqual(Object.keys(message).sort(),['action','at','from','type']);
});

test('manifest worker handles opt-in and measurement without triggering provider requests or quota writes',async()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'..','manifest.json')));
  assert.deepEqual(manifest.permissions,['storage','alarms','notifications','scripting']);
  const store={usageConsent:true,settings:{alerts:false},claude:{updatedAt:start}};
  const events={addListener(){}};
  let handle,now=start;
  const chrome={
    runtime:{...runtime,onInstalled:events,onMessage:{addListener:cb=>handle=cb}},
    alarms:{get(){},onAlarm:events},action:{setTitle(){}},
    storage:{local:{get:async()=>structuredClone(store),set:async data=>Object.assign(store,structuredClone(data))},onChanged:events}
  };
  const env=vm.createContext({AbortController,chrome,importScripts:(...scripts)=>scripts.forEach(file=>run(file,env))});
  vm.runInContext('Date.now = () => clock()',env);
  env.clock=()=>now;
  run(manifest.background.service_worker,env);
  const send=(msg,sender)=>new Promise(resolve=>{
    assert.equal(handle({type:'activity',...msg},sender,resolve),true);
  });
  assert.equal(await send({action:'enable'},popup),true);
  assert.equal(await send({action:'beat',at:now,from:now},a),true);
  now+=5000;
  assert.equal(await send({action:'beat',at:now,from:start},a),true);
  assert.deepEqual(store.activityDays,{[day]:{claude:5000}});
  await send({action:'clear'},a);
  assert.deepEqual(store,{usageConsent:true,settings:{alerts:false},claude:{updatedAt:start},activityMode:null,activityDays:{}});
});

test('a failed storage write breaks credit for that interval without blocking later controls',async()=>{
  let now=start;
  const store={activityMode:{enabled:true,since:day}};
  let fail=true;
  const record=api.recorder({get:async()=>structuredClone(store),set:async patch=>{
    if(fail) throw Error('write failed');
    Object.assign(store,structuredClone(patch));
  }},()=>now);
  await record({action:'beat',at:start,from:start},a);
  now+=5000;
  assert.equal(await record({action:'beat',at:now,from:start},a),false);
  fail=false;
  now+=5000;
  assert.equal(await record({action:'beat',at:now,from:now-5000},a),true);
  assert.deepEqual(store.activityDays,{[day]:{claude:5000}});
  assert.equal(await record({action:'pause'},popup),true);
});
