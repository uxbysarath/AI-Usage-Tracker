const enabled = {signal:new AbortController().signal, onEnable(fn){fn(this.signal)}, ready:Promise.resolve()};
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function run(file, context) {
  const code = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  vm.runInContext(code, context, { filename: file });
}
const context = vm.createContext({});
for (const file of ['lib/model.js', 'lib/chatgpt-usage.js', 'lib/claude-usage.js']) run(file, context);
const { GaugeModel: model, GaugeChatgpt: chat, GaugeClaude: claude } = context;
const now = Date.now(), hour = 3600000;
const win = { id: 'five_hour', label: 'Session', pct: 80, resetsAt: now + 2 * hour, lenMs: 5 * hour };
const service = (key, data, caps = {}) => model.service(key, data, { caps }, now);

test('remaining value, bar, severity and 45-minute pace agree', () => {
  for (const [used, left, tone] of [[0,100,'ok'],[80,20,'warn'],[100,0,'crit']]) {
    const row = service('claude', {updatedAt:now, windows:[{...win, pct:used}]}).primary;
    assert.equal(row.value, left+'% left');
    assert.equal(row.fill, left);
    assert.equal(row.tone, tone);
    assert.equal(row.source, 'provider');
    assert.equal(row.pace.forecastMs, used === 80 ? 45 * 60000 : null);
  }
});
test('invalid, absent, expired and stale readings never show current capacity', () => {
  for (const pct of [null, -1, 101, Infinity, NaN, '0']) {
    assert.equal(service('claude',{updatedAt:now,windows:[{...win,pct}]}).primary, undefined);
  }
  for (const resetsAt of [now, now-1, -2, Infinity, 'tomorrow']) {
    assert.equal(service('claude',{updatedAt:now,windows:[{...win,resetsAt}]}).primary, undefined);
  }
  assert.equal(service('claude',{}).state,'unavailable');
  assert.equal(service('claude',{updatedAt:now-4*60000,windows:[win]}).state,'stale');
  assert.equal(service('chatgpt',{updatedAt:now,countAt:now,windows:[win]}).primary,undefined);
  assert.equal(service('chatgpt',{error:'Network error'}).state,'error');
  assert.equal(service('claude',{error:'Sign in',windows:[win],updatedAt:now}).state,'signed-out');
  const renewed = service('claude',{updatedAt:now,windows:[{...win,pct:0,resetsAt:now+5*hour}]});
  assert.equal(renewed.primary.value,'100% left');
  assert.equal(renewed.primary.pace,null);
});
test('parsers preserve zero, order, model scope and missing reset; discard malformed quotas', () => {
  const rows=claude.parseClaudeUsage({seven_day:{utilization:30},five_hour:{utilization:0},bad:{utilization:Infinity},
    broken:{utilization:5,resets_at:'never'},extra_usage:{is_enabled:true,utilization:-1}});
  assert.equal(rows.map(w=>w.id).join(','),'five_hour,seven_day');
  assert.equal(rows[0].resetsAt,null);
  const raw={rate_limit:{primary_window:{used_percent:80,limit_window_seconds:18000,reset_after_seconds:7200},
    secondary_window:{used_percent:5,limit_window_seconds:604800}},additional_rate_limits:[null]};
  const windows=chat.parseWham(raw,now);
  assert.equal(windows[0].resetsAt,win.resetsAt);
  const account=service('chatgpt',{quotaAt:now,windows});
  assert.equal(account.rows[0].label,'Codex account · 5h');
  assert.equal(account.rows[1].label,'Codex account · Weekly');
  for(const patch of [{reset_at:'123'}, {reset_after_seconds:-1},{used_percent:101},{limit_window_seconds:0}]) {
    assert.equal(chat.parseWham({rate_limit:{primary:{used_percent:0,...patch}},additional_rate_limits:{}},now).length,0);
  }
});
test('feature-only reports need their own fresh timestamp and explicit count', () => {
  const limits=[{label:'Image generations',remaining:0},{label:'Old',remaining:1,resetsAt:now-1},
    {label:'Invalid',remaining:-1},{label:'Unknown',remaining:null}];
  const data={quotaAt:now,featuresAt:now,limits};
  assert.equal(service('chatgpt',data).primary.value,'0 left');
  assert.equal(service('chatgpt',{...data,featuresAt:now-hour}).primary,undefined);
  assert.equal(service('chatgpt',{...data,status:'signed-out',error:'Sign in'}).primary,undefined);
  assert.equal(service('chatgpt',{...data,windows:[win]}).extras.length,1);
});
test('personal targets and local counts include legacy timestamps and expire individually',()=>{
  const sends=[now-5*hour,now-hour,{t:now},'invalid',now+1];
  const local=service('gemini',{sends});
  assert.equal(local.primary.source,'local');
  assert.equal(local.primary.value,'2 sent');
  const target=service('gemini',{sends},{gemini:10}).primary;
  assert.equal(target.source,'target');
  assert.equal(target.value,'8 prompts to target');
  assert.equal(target.fill,80);
  assert.match(target.sub,/This browser/);
  assert.equal(service('gemini',{sends:[now-8*24*hour]}).primary.value,'0 sent');
  assert.equal(service('gemini',{sends:[]}).primary,undefined);
});
test('observations merge concurrent tabs, ignore duplicate and foreign events', async()=>{
  const data={}; let queue=Promise.resolve();
  const locks={request:(_,cb)=>queue=queue.then(cb)};
  const storage={get:async key=>({[key]:data[key]}),set:async patch=>Object.assign(data,patch)};
  function tab() {
    let listener;
    const window={addEventListener:(name,cb)=>{if(name==='message')listener=cb}};
    const origin='https://gemini.google.com';
    run('content/observations.js',vm.createContext({window,location:{origin,hostname:'gemini.google.com'},navigator:{locks},GaugeConsent:enabled,chrome:{runtime:{sendMessage:async()=>{}},storage:{local:storage}}}));
    return (id,from=origin)=>listener({source:window,origin:from,data:{gauge:1,site:'gemini',type:'send',id,t:Date.now()}});
  }
  const a=tab(), b=tab();
  const id1=crypto.randomUUID(),id2=crypto.randomUUID();
  a(id1);b(id2);a(id1);a(crypto.randomUUID(),'https://example.org');b('malformed');
  await queue;
  assert.deepEqual(Array.from(data.gemini.sends,e=>e.id),[id1,id2]);
});
test('fetch hook returns original promise; counts successful retries and strips feature payload', async()=>{
  const calls=[], posts=[];
  const location=new URL('https://chatgpt.com/');
  let promise;
  const window={addEventListener(){},dispatchEvent:()=>false,fetch(...args){calls.push(args);return promise},postMessage:m=>posts.push(m)};
  const env=vm.createContext({window,location,URL,crypto,AbortController,Event});
  run('content/hook.js',env);run('content/hook.js',env);
  const options={method:'POST',get body(){throw Error('body accessed')}};
  for(const [url,response] of [['/backend-api/conversation',{ok:false}],['/backend-api/conversation',{ok:true}],
    ['https://example.org/backend-api/conversation',{ok:true}],
    ['/backend-api/conversation/init',{ok:true,clone:()=>({json:async()=>({limits_progress:[
      {feature_name:'image_generation',remaining:3,unrelated:'discard'},{remaining:-1}]})})}]]) {
    promise=Promise.resolve(response); assert.equal(window.fetch(url,options),promise);
    await new Promise(resolve=>setImmediate(resolve));
  }
  promise=Promise.reject(Error('offline'));
  assert.equal(window.fetch('/backend-api/conversation',options),promise);
  await assert.rejects(promise,/offline/);
  assert.equal(calls.length,5); assert.equal(posts.length,2);
  assert.equal(posts[0].type,'send');assert.equal(posts[1].limits.length,1);
  assert.deepEqual(Object.keys(posts[1].limits[0]).sort(),['label','remaining','resetsAt']);
});

test('HTTP throttling preserves the provider retry time', async () => {
  const env = vm.createContext({GaugeConsent:enabled,fetch: async () => ({ok:false,status:429,headers:{get:()=> '120'}})});
  run('lib/provider.js', env);
  await assert.rejects(env.GaugeProvider.json('/usage'), e => e.status === 429 && e.retryAt >= Date.now()+119000);
});

test('an unsuccessful ChatGPT refresh suppresses cached measurements; sign-out clears feature counts', async()=>{
  for(const status of [401,500]) {
    let record={quotaAt:now,windows:[win],featuresAt:now,limits:[{label:'Images',remaining:5}]};
    const env=vm.createContext({
      GaugeConsent:enabled,chrome:{runtime:{sendMessage:async()=>{}},storage:{local:{get:async()=>({chatgpt:record})}}},
      GaugeProvider:{json:async()=>{throw Object.assign(Error('unavailable'),{status})}},
      GaugeObservations:{update:async(_,apply)=>{record=apply(record)}}
    });
    run('lib/model.js',env);run('lib/chatgpt-usage.js',env);
    await env.GaugeChatgpt.refreshChatgpt();
    const result=service('chatgpt',record);
    assert.equal(result.state,status===401?'signed-out':'stale');
    assert.equal(result.primary,undefined);assert.equal(result.extras.length,0);
  }
});

test('alerts ignore stale and personal readings and rearm for a new provider window', async () => {
  const notices=[], store={};
  const listener={addListener(){}};
  const env=vm.createContext({importScripts(){},GaugeConsent:enabled,GaugeModel:model,chrome:{
    alarms:{get(){},onAlarm:listener},runtime:{onInstalled:listener,onMessage:listener},storage:{onChanged:listener,local:{
      get:async()=>store,set:async patch=>Object.assign(store,patch)
    }},action:{setTitle(){},setIcon(){}},notifications:{create:id=>notices.push(id)}
  }});
  run('background.js',env);
  const check=async data=>env.notify(model.all(data,{caps:{gemini:1}},now),{});
  await check({claude:{windows:[win],updatedAt:now-hour},gemini:{sends:[now]}});
  assert.equal(notices.length,0);
  const data={claude:{windows:[win],updatedAt:now}};
  await check(data);await check(data);
  assert.equal(notices.length,1);
  await check({claude:{windows:[{...win,resetsAt:now+5*hour}],updatedAt:now}});
  assert.equal(notices.length,2);
});

test('unknown Claude scope stays provider-labelled and missing reset stays unknown at exhaustion', () => {
  const value = service('claude', {updatedAt:now,windows:[
    {id:'maple_sundial',label:'Maple sundial',pct:100,resetsAt:null}
  ]}).primary;
  assert.equal(value.label,'Additional limit · Maple sundial');
  assert.equal(value.value,'0% left');
  assert.equal(value.reset,null);
  assert.equal(value.pace,null);
});

test('toolbar reports labelled sources without ranking provider percentages', async () => {
  let title;
  const listener={addListener(){}};
  const env=vm.createContext({importScripts(){},GaugeConsent:enabled,GaugeModel:model,chrome:{
    alarms:{get(){},onAlarm:listener},runtime:{onInstalled:listener,onMessage:listener},
    storage:{onChanged:listener,local:{get:async()=>({}),set:async()=>{}}},
    action:{setTitle:options=>{title=options.title}}
  }});
  run('background.js',env);
  await new Promise(resolve=>setImmediate(resolve));
  env.updateIcon(model.all({claude:{windows:[win],updatedAt:now},
    chatgpt:{quotaAt:now,windows:[{...win,id:'primary'}]},gemini:{sends:[now]}},{},now));
  assert.match(title,/Claude · Session · 20% left/);
  assert.match(title,/ChatGPT · Codex account · 5h · 20% left/);
  assert.match(title,/Gemini · This browser · 5h · 1 sent/);
});
