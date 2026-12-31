// In-memory controls for the offline study. No provider, storage or sender access.
(function(){
  const $=id=>document.getElementById(id);
  const started=Date.now();
  const listeners=[];
  const memory={};
  window.chrome ??= {};
  chrome.storage={local:{get:async()=>structuredClone(memory),set:async patch=>{
    Object.assign(memory,patch);
    const changes=Object.fromEntries(Object.entries(patch).map(([k,v])=>[k,{newValue:v}]));
    for(const cb of listeners) cb(changes,'local');
  }},onChanged:{addListener:fn=>listeners.push(fn)}};
  chrome.runtime={getURL:name=>'fixture/'+name};
  const send=GaugeActivity.recorder(chrome.storage.local);
  chrome.runtime.sendMessage=msg=>send(msg,{url:'fixture/popup/popup.html'});
  const compare=QuotaCompare.mount();
  const clock=GaugeClock.mount($('pairedActivity'));
  const inline=$('inlineQuota');
  $('inlineClock').innerHTML=$('pairedClock').innerHTML;
  const panels=new Map();
  let opened=null, previewing=false;
  function close(restore=false){
    if(!opened) return;
    opened.setAttribute('aria-expanded','false');
    panels.get(opened).hidden=true;
    clock.close();
    if(restore) opened.focus({preventScroll:true});
    opened=null;
    previewing=false;
  }
  function show(button,preview=false){
    if(preview && opened)return;
    const same=button===opened&&!previewing;
    close();
    if(same) return;
    opened=button;
    previewing=preview;
    button.setAttribute('aria-expanded','true');
    const card=panels.get(button);
    card.hidden=false;
    if(button===$('pairedClock')) clock.open();
    if(!preview)card.focus({preventScroll:true});
  }
  function bind(button,panel,hover=false){
    panels.set(button,panel);
    button.onclick=()=>show(button);
    if(!hover)return;
    button.onpointerenter=e=>{if(e.pointerType==='mouse')show(button,true);};
    button.onfocus=()=>{if(button.matches(':focus-visible'))show(button,true);};
    button.onpointerleave=()=>{
      if(opened===button&&previewing&&!button.matches(':focus-visible'))close();
    };
  }
  bind(inline,$('pairedDetails'),true);
  bind($('inlineClock'),$('inlineActivity'));
  bind($('pairedQuota'),$('pairedDetails'));
  bind($('pairedClock'),$('pairedActivity'));
  $('paired').addEventListener('keydown',event=>{
    if(event.key==='Escape' && opened) {event.preventDefault();close(true);}
  });
  for (const event of ['pointerdown','focusin']) {
    document.addEventListener(event,e=>{
      if(opened && !opened.contains(e.target) && !panels.get(opened).contains(e.target)) close();
    });
  }
  function el(tag,cls,value){
    const node=document.createElement(tag);
    node.className=cls;
    if(value!=null) node.textContent=value;
    return node;
  }
  function inlineWindow(row,mark){
    const week=row.id==='seven_day'||row.id==='secondary';
    const group=el('span','inline-window');
    const dot=el('span',mark?'quota-mark':'quota-disc');
    dot.setAttribute('aria-hidden','true');
    if(mark)dot.innerHTML=mark;
    else dot.style.background='conic-gradient(currentColor '+row.fill+'%, transparent 0)';
    const value=el('strong','',row.fill+'%');
    group.dataset.level=row.fill<=10?'critical':row.fill<=20?'low':'normal';
    group.append(dot,value,el('span','window-label',week?'Week':mark&&row.id==='primary'?'5h':'Session'));
    if(row.reset && (!week || mark)){
      const reset=el('span','inline-reset');
      if(week)reset.dataset.week='true';
      reset.innerHTML='<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M12.6 5.7a5.25 5.25 0 1 0 .36 3.8M12.6 2.6v3.5H9.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      reset.append(el('span','',row.reset));
      group.append(reset);
    }
    return group;
  }
  const designs=[
    ['original','Side by side','The arrow shows the session reset. The clock opens today’s activity.'],
    ['twins','Twin dials','Each circle shows the percentage left in its window.'],
    ['double','Double ring','Session outside, week inside. The center shows the limit most likely to run out first.'],
    ['stacked','Stacked center','Session is the top number and outer ring. Week is the bottom number and inner ring.'],
    ['split','Split circle','Session uses the left arc and top percentage. Week uses the right arc and bottom percentage.'],
    ['timed','Twin dials + reset','The session countdown stays next to its dial when there’s room.']
  ];
  let selected='original';
  const options=designs.map(([id,name,hint])=>{
    const button=el('button','ring-choice');
    const sample=el('span','ring-sample');
    sample.setAttribute('aria-hidden','true');
    button.append(sample,el('span','choice-name',name));
    button.onclick=()=>{selected=id;render();};
    $('ringChoices').append(button);
    return {id,button,sample,hint};
  });
  $('ringColor').onclick=()=>{
    const on=$('baseline').classList.toggle('color-rings');
    $('ringColor').setAttribute('aria-pressed',String(on));
  };
  function renderChoices(svc,windows,description){
    $('ringPicker').hidden=!windows.length;
    if(!windows.length){
      inline.replaceChildren(el('span','single',description));
      return;
    }
    const providerRows=svc.rows.filter(r=>windows.some(w=>w.id===r.id));
    for(const {id,button,sample,hint} of options){
      const active=selected===id;
      button.setAttribute('aria-pressed',String(active));
      button.title=description;
      const markup=id==='original'?null:QuotaCompare.numberedRings(id,providerRows);
      for(const target of active?[sample,inline]:[sample]){
        if(markup)target.innerHTML=markup;
        else target.replaceChildren(...windows.map(row=>inlineWindow(row)));
      }
      if(active){
        $('ringHint').textContent=windows.length===1?'Only one window is available.':hint;
        if(id==='double'){
          const first=QuotaCompare.priority(providerRows);
          inline.setAttribute('aria-label',first.label+' in center. '+description);
        }
      }
    }
  }
  const bars=StatusBars.mount({el,inlineWindow,bind,close});
  function render(){
    const site=$('pairedSite').value, mode=$('pairedState').value;
    const now=Date.now(), first=Number($('firstAmount').value), week=Number($('weekAmount').value);
    const svc=QuotaPair.sample(site,first,week,mode,started,now);
    const local=site==='gemini';
    const native=mode==='native' && svc.state==='fresh' && !local;
    const present=native?Object.fromEntries(svc.rows.map(r=>[r.id,{value:true}])):{};
    const rows=QuotaPair.windows(svc,present);
    $('pairedState').disabled=local;
    $('firstAmount').disabled=local || ['stale','missing','weekly'].includes(mode);
    $('weekAmount').disabled=local || ['stale','missing'].includes(mode);
    $('firstLabel').textContent=site==='chatgpt'?'Codex 5h left':'Session left';
    $('weekLabel').textContent=site==='chatgpt'?'Codex week left':'Weekly left';
    $('firstValue').textContent=$('firstAmount').disabled?'—':first+'%';
    $('weekValue').textContent=$('weekAmount').disabled?'—':week+'%';
    $('pairedPrompt').placeholder={claude:'Reply…',chatgpt:'Ask anything',gemini:'Ask Gemini'}[site];
    compare.render(svc,native);
    $('pairedComposer').dataset.provider=site;
    const button=$('pairedQuota');
    const names=[];
    button.replaceChildren();
    button.classList.toggle('with-native',native);
    for(const row of rows){
      const label=el('span','period',row.label);
      if(row.fill!=null) {
        const meter=el('span','mini');
        meter.setAttribute('aria-hidden','true');
        const fill=el('span',row.fill<=10?'low':row.fill<=25?'warn':'');
        fill.style.width=row.fill+'%';
        meter.append(fill);
        label.prepend(meter);
      }
      // In this fixture the site's sample labels replace our percentage cells.
      const value=row.value ?? svc.rows.find(r=>r.id===row.id).value;
      const reading=el('strong',native?'native-value':'',value);
      const countdown=el('span','countdown',row.reset || '—');
      countdown.title=row.resetLabel;
      const refresh=document.createElementNS('http://www.w3.org/2000/svg','svg');
      refresh.setAttribute('viewBox','0 0 16 16');
      refresh.setAttribute('aria-hidden','true');
      refresh.innerHTML='<path d="M3.4 5.7a5.25 5.25 0 1 1-.36 3.8M3.4 2.6v3.5h3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
      countdown.prepend(refresh);
      button.append(label,reading,countdown);
      names.push([row.label,value,row.resetLabel].join(', '));
    }
    if(!rows.length){
      const msg=local && svc.primary ? svc.primary.label+' · '+svc.primary.value :
        svc.state==='stale'?'Quota stale':'Quota unavailable';
      button.append(el('span','single',msg));
      names.push(msg);
    }
    button.setAttribute('aria-label',names.join('. ')+'. Usage details');
    inline.setAttribute('aria-label',button.getAttribute('aria-label'));
    const windows=QuotaPair.windows(svc);
    bars.render(svc,windows,names[0]);
    renderChoices(svc,windows,windows.length?button.getAttribute('aria-label'):names[0]);
    $('pairedNote').textContent=local?'Only sends observed in this browser are available on Gemini.':
      native?'The shaded values represent native readings. Only the missing countdowns are added.':
      mode==='unknown'?'A dash means the provider did not report a reset.':
      site==='chatgpt'?'Codex account windows may differ from the current chat model.':
      'Percentages show what’s left. The circular arrow marks time until reset.';
    const detail=$('pairedDetails');
    detail.replaceChildren(el('strong','',svc.name+' usage'));
    for(const r of svc.rows){
      const parts=[r.label,r.value,r.sub || (r.source==='provider'?'Reset not reported':'')];
      detail.append(el('p','',parts.filter(Boolean).join(' · ')));
    }
    if(svc.message || svc.note) detail.append(el('p','',svc.message || svc.note));
  }
  for(const id of ['firstAmount','weekAmount','pairedSite','pairedState']) $(id).oninput=render;
  $('pairedSmall').onclick=()=>{
    const narrow=$('pairedStage').classList.toggle('small');
    $('comparison').classList.toggle('small',narrow);
    $('barStudy').classList.toggle('small',narrow);
    $('pairedSmall').setAttribute('aria-pressed',String(narrow));
  };
  setInterval(render,20000);
  render();
})();
