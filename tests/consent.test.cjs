const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const manifest = require('../manifest.json');
const flush = () => new Promise(resolve => setImmediate(resolve));
function run(file, env) {
  vm.runInContext(fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8'), env, {filename:file});
}
function channel() {
  const listeners = new Set();
  return {
    addListener: fn => listeners.add(fn),
    removeListener: fn => listeners.delete(fn),
    emit(...args) { for (const fn of [...listeners]) fn(...args); }
  };
}
function storage(data) {
  const onChanged = channel();
  const reads = [];
  return {onChanged, reads, local:{
    async get(keys) {
      reads.push(...[keys].flat());
      return structuredClone(Object.fromEntries([keys].flat().map(k=>[k,data[k]])));
    },
    async set(patch) {
      const changes = {};
      for (const [k,newValue] of Object.entries(patch)) {
        changes[k] = {oldValue:data[k],newValue};
        data[k] = newValue;
      }
      onChanged.emit(changes,'local');
    }
  }};
}

test('manifest has no static MAIN hook, broad site grants or extra permissions', () => {
  assert.deepEqual(manifest.host_permissions,['https://claude.ai/*','https://chatgpt.com/*','https://gemini.google.com/*']);
  for (const script of manifest.content_scripts) {
    assert.deepEqual(script.matches,manifest.host_permissions);
    assert.notEqual(script.world,'MAIN');
    assert(!script.js.includes('content/hook.js'));
  }
  assert.equal(manifest.content_scripts[0].js[0],'lib/consent.js');
});

function worker(data) {
  const log = [];
  const chrome = {
    storage:storage(data),
    runtime:{onInstalled:channel(),onMessage:channel(),getURL:path=>'chrome-extension://test/'+path},
    alarms:{onAlarm:channel(),clear:()=>log.push('clear'),get:(_,cb)=>cb(null),create:()=>log.push('create')},
    tabs:{create:()=>log.push('setup'),query:async()=>{log.push('query');return []}},
    scripting:{executeScript:async options=>log.push(options.target.documentIds[0])},
    action:{setTitle(){}}
  };
  const env=vm.createContext({AbortController,chrome,importScripts:(...files)=>files.forEach(file=>run(file,env)),
    fetch:async()=>{log.push('fetch');return {ok:true,json:async()=>[]}}});
  run('background.js',env);
  const sender = {origin:'https://gemini.google.com',frameId:0,tab:{id:1,active:true},documentId:'doc'};
  return {chrome,log,ready:env.GaugeConsent.ready,
    send:(type,meta=sender)=>new Promise(resolve=>chrome.runtime.onMessage.emit({type,action:'enable'},meta,resolve))};
}
test('upgrade with existing records, decline, grant, revoke and worker restart gate alarms, messages and injection', async()=>{
  const data={activityMode:{enabled:true},claudeOrg:'legacy'};
  const w=worker(data);
  async function off(w) {
    await w.ready;
    w.chrome.alarms.onAlarm.emit({name:'refresh'});
    for (const type of ['start-hook','refresh-claude','activity']) assert.equal(await w.send(type),false);
    await flush();
    assert(!w.log.some(x=>['query','fetch','create','doc'].includes(x)));
    assert(w.chrome.storage.reads.every(k=>k==='usageConsent'));
  }
  w.chrome.runtime.onInstalled.emit({reason:'update'});
  await off(w);
  assert(w.log.includes('setup') && w.log.includes('clear'));
  await w.chrome.storage.local.set({usageConsent:false});
  await off(w);
  await w.chrome.storage.local.set({usageConsent:true,activityMode:null});
  assert(w.log.includes('create'));
  assert.equal(await w.send('start-hook',{origin:'https://other.example'}),false);
  assert.equal(await w.send('start-hook'),true);
  assert(w.log.includes('doc'));
  assert.equal(await w.send('refresh-claude'),true);
  assert(w.log.includes('fetch'));
  assert.equal(data.activityMode,null);
  assert.equal(await w.send('activity'),true);
  assert(data.activityMode.enabled);
  w.log.length=w.chrome.storage.reads.length=0;
  await w.chrome.storage.local.set({usageConsent:false,activityMode:{enabled:false}});
  await off(w);
  const restarted=worker(data);
  restarted.chrome.runtime.onInstalled.emit({reason:'update'});
  await off(restarted);
  assert(!restarted.log.includes('setup'));
});

for(const hostname of ['chatgpt.com','claude.ai','gemini.google.com']) {
  test(hostname+' stays dormant, starts and tears down in a live tab',async()=>{
    const data={activityMode:{enabled:true}};
    const calls=[];
    const window=new EventTarget(), document=new EventTarget(), timers=new Set();
    document.visibilityState='visible';
    const location=new URL('https://'+hostname+'/');
    class XHR extends EventTarget {open() {}}
    const open=XHR.prototype.open;
    let finish;
    const fetch=()=>new Promise(resolve=>finish=resolve);
    Object.assign(window,{XMLHttpRequest:XHR,fetch,postMessage:()=>calls.push('posted')});
    const chrome={storage:storage(data),runtime:{onMessage:channel(),sendMessage:async msg=>{
      calls.push(msg.type);
      if(msg.type==='start-hook')run('content/hook.js',env);
    }}};
    const env=vm.createContext({location,window,document,Event,chrome,crypto,AbortController,URL,
      GaugeWidget:{mount:()=>calls.push('mount')},GaugeActivity:{},
      GaugeChatgpt:{refreshChatgpt:()=>calls.push('chatgpt')},GaugeClaude:{refreshClaude:()=>calls.push('claude')},
      clearTimeout(){},setInterval:fn=>timers.add(fn)&&fn,clearInterval:fn=>timers.delete(fn)});
    for (const file of ['lib/consent.js','content/observations.js','content/activity.js','content/main.js']) run(file,env);
    const trigger=()=>{
      document.dispatchEvent(new Event('visibilitychange'));
      window.dispatchEvent(new Event('gauge-refresh'));
      chrome.runtime.onMessage.emit({type:'read-claude'},null,()=>{});
      for (const tick of timers) tick();
    };
    await env.GaugeConsent.ready;
    trigger();
    await chrome.storage.local.set({usageConsent:false});
    trigger();
    assert.deepEqual(calls,[]);
    assert.deepEqual(chrome.storage.reads,['usageConsent']);
    assert.equal(window.fetch,fetch);
    assert.equal(XHR.prototype.open,open);
    await chrome.storage.local.set({usageConsent:true,activityMode:null});
    trigger();
    assert(calls.includes('mount'));
    if(hostname==='claude.ai')assert(calls.includes('claude')&&calls.includes('refresh-claude'));
    else {
      assert.notEqual(window.fetch,fetch);
      if(hostname==='gemini.google.com')assert.notEqual(XHR.prototype.open,open);
      else assert.equal(calls.filter(c=>c==='chatgpt').length,4);
      window.fetch(hostname==='chatgpt.com'?'/backend-api/conversation/init':'/StreamGenerate',{method:'POST'});
    }
    calls.length=0;
    await chrome.storage.local.set({usageConsent:false});
    finish?.({ok:true,clone(){calls.push('clone');}});
    trigger();
    await flush();
    assert.deepEqual(calls,[]);
    assert.equal(timers.size,0);
    assert.equal(window.fetch,fetch);
    assert.equal(XHR.prototype.open,open);
    await chrome.storage.local.set({usageConsent:true});
    window.dispatchEvent(new Event('pagehide'));
    assert.equal(window.fetch,fetch);
    assert.equal(timers.size,0);
    await chrome.storage.local.set({usageConsent:false});
    window.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
    await flush();
    assert.equal(env.GaugeConsent.signal,undefined);
  });
}

test('revocation during session lookup prevents cookie access, quota request, error and history writes',async()=>{
  const data={usageConsent:true};
  let finish,signal;
  const calls=[];
  const env=vm.createContext({AbortController,chrome:{storage:storage(data)},
    document:{get cookie(){calls.push('cookie');return ''}},
    fetch:(url,options)=>new Promise(resolve=>{calls.push(url);signal=options.signal;finish=resolve})});
  for (const file of ['lib/consent.js','lib/provider.js','lib/chatgpt-usage.js','lib/claude-usage.js']) run(file,env);
  await env.GaugeConsent.ready;
  const reading=env.GaugeChatgpt.refreshChatgpt();
  await flush();
  await env.chrome.storage.local.set({usageConsent:false});
  assert(signal.aborted);
  finish({ok:true,json:async()=>({accessToken:'fixture'})});
  await reading;
  await env.GaugeClaude.refreshClaude();
  await env.GaugeChatgpt.refreshChatgpt();
  await assert.rejects(env.GaugeProvider.json('/usage'));
  assert.deepEqual(calls,['/api/auth/session']);
  assert.deepEqual(data,{usageConsent:false});
});

test('stale startup reads, invalid stored values and storage failure cannot override a refusal',async()=>{
  for (const cached of [true,'true',1,{},null,undefined]) {
    const onChanged=channel();
    let resolve;
    const chrome={storage:{onChanged,local:{get:()=>new Promise(done=>resolve=done)}}};
    const env=vm.createContext({chrome,AbortController});
    run('lib/consent.js',env);
    let starts=0;
    env.GaugeConsent.onEnable(()=>starts++);
    if (cached===true) onChanged.emit({usageConsent:{newValue:false}},'local');
    resolve({usageConsent:cached});
    await env.GaugeConsent.ready;
    assert.equal(starts,0);
    assert.equal(env.GaugeConsent.signal,undefined);
  }
  const chrome={storage:{onChanged:channel(),local:{get:async()=>{throw Error('unavailable')}}}};
  const env=vm.createContext({chrome,AbortController});
  run('lib/consent.js',env);
  await env.GaugeConsent.ready;
  assert.equal(env.GaugeConsent.signal,undefined);
});

test('late MAIN injection is inert and retained wrappers do not observe sends after revocation',async()=>{
  const window=new EventTarget(), location=new URL('https://gemini.google.com/');
  let observed=0;
  const fetch=window.fetch=async()=>({ok:true});
  class XHR extends EventTarget { open(){} }
  window.XMLHttpRequest=XHR;
  window.postMessage=()=>observed++;
  const env=vm.createContext({window,location,URL,AbortController,Event,crypto});
  run('content/hook.js',env);
  assert.equal(window.fetch,fetch);
  window.addEventListener('gauge-hook-ready',e=>e.preventDefault(),{once:true});
  run('content/hook.js',env);
  const cachedFetch=window.fetch, cachedOpen=XHR.prototype.open;
  const xhr=new XHR();
  xhr.open('POST','/StreamGenerate');
  window.dispatchEvent(new Event('gauge-stop'));
  const input={get url(){observed++;return '/StreamGenerate'},toString(){observed++;return '/StreamGenerate'}};
  await cachedFetch(input,{method:'POST'});
  cachedOpen.call(xhr,'POST',input);
  assert.equal(observed,0);
  assert.equal(window.fetch,fetch);
  assert.notEqual(XHR.prototype.open,cachedOpen);
});
