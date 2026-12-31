(function(){
  const $=id=>document.getElementById(id);
  const {ideas,finalists}=QuotaDirections;
  const frame=document.querySelector('iframe');
  const pins=new Set(), tiles=[];
  let tab='bars';
  const sections=['bars','inline','compare','pair','all','saved','index'];
  const num=i=>String(i+1).padStart(2,'0');
  function el(tag,content,cls){
    const item=document.createElement(tag);
    if(content) item.textContent=content;
    if(cls) item.className=cls;
    return item;
  }
  const press=(button,on)=>button.setAttribute('aria-pressed',String(on));
  function filter(){
    for(const key of sections) press($(key),tab===key);
    $('saved').textContent='Pinned · '+pins.size;
    const compare=tab==='compare';
    const inline=tab==='inline';
    const bars=tab==='bars';
    $('barStudy').hidden=!bars;
    $('paired').hidden=!bars && !inline && !compare && tab!=='pair';
    $('baseline').dataset.layout=inline?'inline':'rows';
    $('comparison').hidden=$('showClock').hidden=!compare;
    $('baseline').hidden=!inline && tab!=='pair';
    $('studyTitle').textContent=bars?'Status bars':inline?'Side by side':compare?'Quota indicators':'Two rows';
    $('guide').textContent=inline||bars?'Hover over the percentages for both reset times. Select the clock for today’s activity.':compare?'Hover or focus an indicator for reset times. Click to keep details open.':
      tab==='pair'?'Select the reading for details or the clock for activity.':'Pins last until reload.';
    $('controls').hidden=$('gallery').hidden=tab!=='all' && tab!=='saved';
    $('ideas').hidden=tab!=='index';
    $('empty').hidden=tab!=='saved'||pins.size>0;
    for(const {card,id} of tiles) card.hidden=tab==='saved'&&!pins.has(id);
  }
  for(const key of sections) $(key).onclick=()=>{tab=key;$('archive').open=false;filter();};

  function show(recap=false,panel=''){
    const design=$('choice').value, site=$('site').value;
    $('name').textContent=$('choice').selectedOptions[0].textContent;
    $('native').disabled=site==='gemini';
    $('state').options[1].disabled=site==='gemini';
    if(site==='gemini' && $('state').value==='Stale') $('state').value='Fresh';
    $('level').hidden=site==='gemini';
    $('level').disabled=$('state').value!=='Fresh';
    if(recap) $('enabled').checked=true;
    frame.style.maxWidth=$('narrow').checked?'340px':'100%';
    const params={site,design,level:$('level').value,state:$('state').value,native:$('native').checked,
      enabled:$('enabled').checked,dark:$('dark').checked,recap,panel};
    frame.src='preview-case.html?'+new URLSearchParams(params);
    $('hint').textContent=site==='gemini'?'Gemini keeps its observed browser count. The designs apply only to fresh provider percentages.':
      'Hover or focus for the limit. Select the reading for resets and details. Select the clock for activity. Changing a control resets the sample.';
  }
  function open(id,panel=''){
    if(panel){
      $('site').value='chatgpt';
      $('state').value='Fresh';
      $('native').checked=false;
    }
    $('narrow').checked=document.body.classList.contains('compact');
    $('choice').value=id;
    $('custom').value=$('amount').value;
    $('custom').textContent=$('amount').value+'% left · gallery';
    $('level').selectedIndex=0;
    $('dark').checked=document.body.classList.contains('dark');
    $('detail').showModal();
    show(false,panel);
  }
  $('original').onclick=()=>{ $('archive').open=false; open('row'); };
  $('close').onclick=()=>$('detail').close();
  $('detail').onclose=()=>frame.removeAttribute('src');
  $('detail').onchange=()=>show();
  $('recap').onclick=()=>show(true);
  function step(delta){
    const n=finalists.length, index=$('choice').selectedIndex;
    $('choice').selectedIndex=index<n?(index+n+delta)%n:delta===1?0:n-1;
    show();
  }
  $('prev').onclick=()=>step(-1);
  $('next').onclick=()=>step(1);
  const clock='<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">'+
    '<circle cx="8" cy="8" r="7"/><path d="M8 4.2V8L11 9.5"/></svg>';
  function decoration(cls,path){
    const mark=el('span',null,cls);
    mark.setAttribute('aria-hidden','true');
    mark.innerHTML='<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    return mark;
  }
  for(const [i,idea] of finalists.entries()){
    const {id,name}=idea;
    const card=el('article'), title=el('div',null,'row'), group=el('div',null,'tools');
    const pin=el('button','Pin','pin'), demo=el('button',null,'demo'), sample=el('span',null,'sample');
    const tip=el('span',null,'tip');
    const link=el('button','Expand ↗','open');
    link.setAttribute('aria-label','Try '+name+' in composer');
    group.append(el('span',num(i),'num'),el('h3',name));
    pin.setAttribute('aria-label','Pin '+name);
    press(pin,false);
    pin.onclick=()=>{
      if(pins.has(id)) pins.delete(id); else pins.add(id);
      press(pin,pins.has(id));
      pin.textContent=pins.has(id)?'Pinned ✓':'Pin';
      filter();
    };
    const options=el('div',null,'tools');
    options.append(pin,link);
    title.append(group,options);
    const composer=el('div',null,'composer');
    const input=el('textarea'),actions=el('div',null,'actions');
    input.setAttribute('aria-label',name+' sample prompt');
    input.placeholder='Ask anything';
    input.spellcheck=false;
    input.autocomplete='off';
    const activity=el('button',null,'clock');
    activity.innerHTML=clock;
    activity.setAttribute('aria-label',name+' · AI activity');
    activity.title='AI activity';
    demo.append(sample,tip);
    actions.append(decoration('attach','M3 11H19 M11 3V19'),demo,activity,
      decoration('send','M11 18V4 M5 10L11 4L17 10'));
    composer.append(input,actions);
    link.onclick=()=>open(id);
    demo.onclick=()=>open(id,'reading');
    activity.onclick=()=>open(id,'clock');
    card.append(title,composer);
    $('gallery').append(card);
    tiles.push({card,id,sample,tip,demo,name});
    $('choice').add(new Option(num(i)+' · '+name,id));
  }
  $('choice').add(new Option('Current row','row'));
  const previous=el('optgroup');previous.label='Earlier studies';
  for(const id of QuotaIcons.previous) previous.append(new Option(id[0].toUpperCase()+id.slice(1),id));
  $('choice').append(previous);
  function paint(){
    const level=Number($('amount').value),dark=document.body.classList.contains('dark');
    $('value').textContent=level+'%';
    const stamp=Date.now();
    const service=GaugeModel.service('chatgpt',{quotaAt:stamp,windows:[
      {id:'secondary',label:'Weekly',pct:100-level,lenMs:604800000}
    ]},{},stamp);
    const view=QuotaIcons.presentation(service,service.primary.label,service.primary.value);
    for(const {id,sample,tip,demo,name} of tiles){
      sample.innerHTML=view.scope+QuotaSymbols.render(id,view,dark,'tile-'+id);
      tip.textContent=view.tooltip;
      demo.setAttribute('aria-label',name+' · '+view.tooltip+' · Open usage details');
    }
  }
  $('amount').oninput=paint;
  for(const btn of document.querySelectorAll('[data-level]')) btn.onclick=()=>{$('amount').value=btn.dataset.level;paint();};
  $('theme').onclick=$('pairedDark').onclick=()=>{
    const dark=document.body.classList.toggle('dark');
    press($('theme'),dark);press($('pairedDark'),dark);paint();
  };
  $('size').onclick=()=>press($('size'),document.body.classList.toggle('compact'));
  let family;
  for(const [i,idea] of ideas.entries()){
    if(idea.family!==family){
      family=idea.family;
      $('ideas').append(el('h2',family));
    }
    const row=el('div',null,'idea'),title=el('strong');
    const finalist=finalists.indexOf(idea);
    title.append(el('span',num(i),'num'));
    if(finalist>=0){
      const btn=el('button',idea.name+' ↗');
      btn.title='Shortlist '+num(finalist);
      btn.onclick=()=>open(idea.id);
      title.append(btn);
    } else title.append(idea.name);
    row.append(title,el('span',idea.concept),el('p',idea.reason));
    $('ideas').append(row);
  }
  filter();
  // Match the dark composer reference when the preview first opens.
  $('pairedDark').onclick();
})();
