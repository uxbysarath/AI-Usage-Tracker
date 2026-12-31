// Offline paired-window studies. All examples share the same sample and clock.
(function(g){
  const $=id=>document.getElementById(id);
  const groups=[
    ['Original four',[
      ['rings','Double ring','Session on the outside, week on the inside.'],
      ['smart','Smart percentage','Shows the limit likely to run out first.'],
      ['battery','Stacked battery','Session above, week below.'],
      ['smart-ring','Smart ring','5h outside, week inside. The number follows the tighter limit.']
    ]],
    ['Numbers',[
      ['pair','Duet','Both percentages, always in the same order.'],
      ['hybrid','Underlined','Session in digits, week in the line below.'],
      ['labels','Time labels','Each percentage sits beside its window.'],
      ['dial','Number dial','Session in the center, week around it.']
    ]],
    ['Built in',[
      ['halo','Send halo','One arc on each side of the send button.'],
      ['tabs','Bookmarks','Two tabs hang from the top edge.'],
      ['plus','Around the plus','The attachment icon doubles as a gauge.'],
      ['rails','Side rails','Two slim meters in the right margin.']
    ]],
    ['Playful',[
      ['moons','Moon phases','Two moons wane as you use your quota.'],
      ['leaves','Sprout','Two leaves lose color from the tips down.'],
      ['cups','Water glasses','Watch the levels fall in two small glasses.'],
      ['skyline','Skyline','Each group of five bars shows one limit.']
    ]],
    ['Contextual',[
      ['pace','At this pace','Estimated time until a limit, if before reset.'],
      ['quiet','Only when low','A quiet dot becomes a number at 20% left.'],
      ['reset','Next reset','A countdown with a ring for remaining quota.'],
      ['peek','While typing','Focus the prompt to reveal both values.']
    ]]
  ];
  const isWeek=r=>r.id==='seven_day'||r.id==='secondary';
  const color=r=>isWeek(r)?'var(--week)':'var(--session)';
  const label=r=>isWeek(r)?'Weekly':'Session';
  const eta=r=>r.fill===0?0:r.pace?.forecastMs??Infinity;
  function priority(rows){
    return [...rows].sort((a,b)=>eta(a)-eta(b)||a.fill-b.fill)[0];
  }
  const svg=(w,h,body)=>`<svg aria-hidden="true" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none">${body}</svg>`;
  const track='var(--track)';
  function ring(r,c,radius,width,stroke=color(r)){
    const base=`<circle cx="${c}" cy="${c}" r="${radius}" stroke-width="${width}" pathLength="100"`;
    return base+` stroke="${track}"/>`+(r.fill?base+` stroke="${stroke}" stroke-dasharray="${r.fill} 100" transform="rotate(-90 ${c} ${c})" stroke-linecap="round"/>`:'');
  }
  const windowName=r=>isWeek(r)?'Week':'5h';
  const alertColor=r=>r.fill<=10?'var(--critical)':r.fill<=20?'var(--caution)':null;
  function smartRing(rows,main){
    const circles=each(rows,r=>ring(r,12,rows.length===1||!isWeek(r)?10.25:6.25,2.5,
      alertColor(r)||'var(--muted)'));
    return svg(24,24,circles)+
      `<span class="window">${windowName(main)}</span><strong style="color:${alertColor(main)||'var(--ink)'}">${main.fill}%</strong>`;
  }
  // The live picker uses real provider rows so its center follows the same
  // forecast as Smart ring. The outer ring always represents the session.
  function numberedRings(id,rows){
    const tint=r=>alertColor(r)||(isWeek(r)?'var(--week-ring)':'var(--session-ring)');
    const digits=(r,x,y,size,percent=true)=>
      `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" fill="${alertColor(r)||'var(--ink)'}" font-size="${r.fill===100?size-1.5:size}" font-weight="650">${r.fill}${percent?'%':''}</text>`;
    const dial=r=>svg(36,36,ring(r,18,16,2.8,tint(r))+digits(r,18,18,10.5));
    const word=text=>`<span class="dial-label">${text}</span>`;
    if(rows.length===1)return dial(rows[0])+word(isWeek(rows[0])?'Week':'Session');
    const session=rows.find(r=>!isWeek(r)), week=rows.find(isWeek);
    if(id==='twins'||id==='timed'){
      return [session,week].map(r=>{
        const reset=id==='timed'&&r===session&&r.reset?
          `<span class="inline-reset">↻ ${r.reset}</span>`:'';
        return `<span class="inline-window">${dial(r)}${word(isWeek(r)?'Week':'Session')}${reset}</span>`;
      }).join('');
    }
    if(id==='split'){
      // Separate halves, both draining down from twelve o'clock.
      const half=(r,right)=>{
        const path='<path d="M20 2A18 18 0 0 0 20 38" stroke-width="3" stroke-linecap="round" pathLength="100"';
        return `<g${right?' transform="translate(44 0) scale(-1 1)"':''}>`+
          path+` stroke="${track}"/>`+(r.fill?path+` stroke="${tint(r)}" stroke-dasharray="${r.fill} 100"/>`:'')+'</g>';
      };
      return svg(44,40,half(session,false)+half(week,true)+
        digits(session,22,13,10.5)+digits(week,22,26,10.5));
    }
    const main=priority(rows);
    const arcs=ring(session,22,20,3,tint(session))+ring(week,22,15.7,3,tint(week));
    if(id==='stacked'){
      return svg(44,44,arcs+digits(session,22,16,10.5,false)+digits(week,22,28,10.5,false));
    }
    return svg(44,44,arcs+digits(main,22,22,10.5))+word(windowName(main));
  }
  const meter=r=>`<span class="level" style="--fill:${r.fill}%;--tint:${color(r)}"></span>`;
  const number=r=>`<span style="color:${color(r)}">${r.fill}%</span>`;
  const each=(rows,draw)=>rows.map(draw).join('');
  function illustration(id,r,i){
    const key=id+i, tint=color(r), fraction=r.fill/100;
    if(id==='moons'){
      const curve=9*Math.abs(1-2*fraction);
      const face=`M10 1A9 9 0 0 0 10 19A${curve} 9 0 0 ${fraction>.5?0:1} 10 1Z`;
      return svg(20,20,`<circle cx="10" cy="10" r="9" fill="${track}"/><path fill="${tint}" d="${face}"/>`);
    }
    if(id==='skyline'){
      return svg(19,20,Array.from({length:5},(_,j)=>{
        const h=6+3*j, lit=h*Math.min(1,Math.max(0,5*fraction-j));
        return `<rect x="${4*j}" y="${19-h}" width="3" height="${h}" rx="1" fill="${track}"/><rect x="${4*j}" y="${19-lit}" width="3" height="${lit}" rx="1" fill="${tint}"/>`;
      }).join(''));
    }
    const leaf=id==='leaves';
    const path=leaf?'M1 2Q18 2 17 23Q0 22 1 2Z':'M2 3H18L16 22Q16 24 14 24H6Q4 24 4 22Z';
    const y=leaf?23-21*fraction:24-21*fraction;
    const fluid=leaf||fraction===0||fraction===1?`M0 ${y}H20V26H0Z`:`M0 ${y}q5 -3 10 0t10 0V26H0Z`;
    return svg(20,26,`<clipPath id="${key}"><path d="${path}"/></clipPath>
      <path d="${path}" fill="${track}"/><path d="${fluid}" clip-path="url(#${key})" fill="${tint}"/>
      <path d="${leaf?'M6 10L19 26':path}" stroke="${leaf?'var(--muted)':tint}" stroke-width="1.25"/>`);
  }

  function indicator(id,rows){
    const main=priority(rows), week=rows.find(isWeek), session=rows.find(r=>!isWeek(r));
    const pair=each(rows,number);
    switch(id){
      case 'rings':
        return svg(30,30,each(rows,r=>ring(r,15,isWeek(r)?7.5:12.5,3.3)));
      case 'smart':return svg(18,18,ring(main,9,7,2.5))+number(main);
      case 'smart-ring':return smartRing(rows,main);
      case 'battery':case 'rails':case 'tabs':return each(rows,meter);
      case 'pair':return pair;
      case 'hybrid':return session&&week?number(session)+meter(week):pair;
      case 'labels':return each(rows,r=>`<span>${isWeek(r)?'7d':'5h'} ${number(r)}</span>`);
      case 'dial':return week?svg(36,36,ring(week,18,16,2.5))+(session?number(session):''):pair;
      case 'halo':case 'plus':{
        const size=id==='halo'?46:36, c=size/2, radius=c-2;
        return svg(size,size,each(rows,r=>{
          const d=`M${c-3} 2.5A${radius} ${radius} 0 0 0 ${c-3} ${size-2.5}`;
          return `<g transform="${isWeek(r)?'translate('+size+' 0) scale(-1 1)':''}" stroke-width="2.5" stroke-linecap="round"><path d="${d}" stroke="${track}"/>`+
            (r.fill?`<path d="${d}" pathLength="100" stroke="${color(r)}" stroke-dasharray="${r.fill} 100"/>`:'')+'</g>';
        }));
      }
      case 'moons':case 'cups':case 'skyline':case 'leaves':
        return each(rows,(r,i)=>illustration(id,r,i));
      case 'pace':{
        const time=eta(main);
        const message=time===0?'Limit reached':Number.isFinite(time)?'≈ '+GaugeModel.duration(time)+' left':
          rows.every(r=>r.pace)?'On pace':'Pace unknown';
        return `<span class="status" style="--tint:${color(main)}">${message}</span>`;
      }
      case 'quiet':{
        const low=[...rows].sort((a,b)=>a.fill-b.fill)[0];
        return low.fill<=20?`<span class="warning">${isWeek(low)?'7d':'5h'} · ${low.fill}% left</span>`:'<span class="dot"></span>';
      }
      case 'reset':{
        const next=rows.filter(r=>r.reset).sort((a,b)=>a.resetsAt-b.resetsAt)[0];
        return next?svg(18,18,ring(next,9,7,2.5))+next.reset:'Reset unknown';
      }
      case 'peek':return `<span class="dot"></span><span class="peek-values">${pair}</span>`;
    }
  }

  function el(tag,cls,text){
    const node=document.createElement(tag);
    node.className=cls;
    if(text!=null)node.textContent=text;
    return node;
  }
  const press=(button,on)=>button.setAttribute('aria-pressed',String(on));
  function mount(){
    const collection=$('collections'), grid=$('studies'), shortlist=$('shortlist');
    const items=[], filters=[], picks=new Set();
    const activity=GaugeClock.mount($('studyClock'));
    let group=0, expanded=null, current=null, pinned=false;
    function close(){
      if(!current)return;
      current.panel.hidden=true;
      current.button.setAttribute('aria-expanded','false');
      current=null;
      pinned=false;
    }
    function show(item,lock=false){
      if(pinned&&!lock)return;
      close();
      current=item;
      pinned=lock;
      item.more.hidden=item.id==='smart-ring'&&!lock;
      item.panel.hidden=false;
      item.button.setAttribute('aria-expanded','true');
    }
    function filter(){
      close();
      filters.forEach((btn,i)=>press(btn,i===group));
      press(shortlist,group===-1);
      shortlist.textContent='Favorites · '+picks.size;
      $('noPicks').hidden=group!==-1||picks.size>0;
      grid.classList.toggle('solo',!!expanded);
      for(const item of items){
        const {id,card,expand,name}=item;
        card.hidden=expanded?expanded!==id:group===-1?!picks.has(id):item.group!==group;
        expand.textContent=expanded===id?'Show group':'Expand ↗';
        expand.setAttribute('aria-label',expanded===id?'Show group':'Expand '+name);
      }
    }
    function choose(i){group=i;expanded=null;filter();}
    shortlist.onclick=()=>choose(-1);
    function openActivity(){
      close();
      $('studyActivity').showModal();
      activity.open();
    }
    $('dismissActivity').onclick=()=>$('studyActivity').close();
    $('studyActivity').onclose=()=>activity.close();
    $('showClock').onclick=()=>press($('showClock'),grid.classList.toggle('show-clock'));
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&current){
        const back=current.button;
        back.focus({preventScroll:true});
        close();
      }
    });
    for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
      if(current&&!current.button.contains(e.target)&&!current.panel.contains(e.target))close();
    });
    for(const [i,[title,designs]] of groups.entries()){
      const filterButton=el('button','',title);
      filterButton.onclick=()=>choose(i);
      filters.push(filterButton);
      collection.append(filterButton);
      for(const [id,name,caption] of designs){
        const card=el('article','study'), head=el('div','study-name');
        const expand=el('button','expand'), heart=el('button','heart');
        heart.innerHTML=svg(17,17,'<path d="M8.5 14.6 2.2 8.3C-1.2 4.5 4.1-.8 8.5 3.7 12.9-.8 18.2 4.5 14.8 8.3Z" stroke="currentColor" stroke-width="1.4"/>');
        heart.setAttribute('aria-label','Favorite '+name);
        press(heart,false);
        heart.onclick=()=>{
          if(picks.has(id))picks.delete(id);else picks.add(id);
          press(heart,picks.has(id));
          if(group===-1)expanded=null;
          filter();
        };
        expand.onclick=()=>{expanded=expanded?null:id;filter();};
        head.append(el('span','num',String(items.length+1).padStart(2,'0')),el('h3','',name),expand,heart);
        const box=el('div','composer'), input=el('textarea',''), actions=el('div','study-actions');
        input.setAttribute('aria-label',name+' sample prompt');
        input.spellcheck=false;
        input.autocomplete='off';
        const attach=el('span','attach'), send=el('span','send'), clock=el('button','study-clock');
        attach.innerHTML=svg(22,22,'<path d="M3 11H19M11 3V19" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>');
        send.innerHTML=svg(22,22,'<path d="M11 18V4M5 10L11 4L17 10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>');
        clock.innerHTML=$('pairedClock').innerHTML;
        clock.setAttribute('aria-label',name+' activity');
        clock.onclick=openActivity;
        const button=el('button','indicator'), panel=el('div','study-pop'), readings=el('div','readout');
        const more=el('button','more','AI activity →'), note=el('p','caption',caption);
        more.onclick=openActivity;
        panel.id='info-'+id;
        panel.hidden=true;
        button.setAttribute('aria-controls',panel.id);
        button.setAttribute('aria-expanded','false');
        panel.append(readings,more);
        const item={id,name,caption,card,box,button,panel,readings,input,expand,note,group:i,more};
        button.onpointerenter=e=>{if(e.pointerType==='mouse')show(item);};
        button.onpointerleave=()=>{if(!pinned&&current===item&&!button.matches(':focus-visible'))close();};
        button.onfocus=()=>{
          if(button.matches(':focus-visible')&&current!==item){ close();show(item); }
        };
        button.onclick=()=>pinned&&current===item?close():show(item,true);
        actions.append(attach,button,clock,send);
        box.append(input,actions,panel);
        card.append(head,box,note);
        items.push(item);
        grid.append(card);
      }
    }
    filter();
    function render(svc,native){
      const rows=svc.rows.filter(r=>r.source==='provider');
      const fallback=svc.counted?svc.primary.value+' · 5h':svc.state==='stale'?'Quota stale':'Quota unavailable';
      const summary=svc.rows.map(r=>[r.label,r.value,r.sub||(r.source==='provider'?'Reset not reported':'')].filter(Boolean).join(', ')).join('. ');
      for(const {id,name,box,button,input,readings,note,caption} of items){
        box.dataset.provider=svc.key;
        input.placeholder=$('pairedPrompt').placeholder;
        const visual=rows.length&&!native;
        box.dataset.design=visual?id:'';
        button.innerHTML=visual?indicator(id,rows):native?each(rows,r=>label(r)+' '+r.fill+'% '):fallback;
        const hybrid=visual&&id==='smart-ring';
        const attention=hybrid?windowName(priority(rows))+' first. ':'';
        button.setAttribute('aria-label',name+' · '+attention+(summary||fallback)+'. Usage details');
        note.textContent=native?'The provider already shows both percentages.':
          svc.counted?'This browser only. Provider quota unknown.':
          !rows.length?svc.message:rows.length===1?'Only the '+label(rows[0]).toLowerCase()+' limit is available.':caption;
        readings.replaceChildren();
        for(const r of svc.rows){
          const line=el('div','reading');
          const heading=el('strong','',r.counted?r.label:hybrid?windowName(r):label(r));
          if(!r.counted)heading.style.color=hybrid?alertColor(r)||'var(--muted)':color(r);
          line.append(heading,el('b','',r.value),el('span','',r.sub||(r.counted?'':'Reset not reported')));
          readings.append(line);
        }
        if(id==='smart'&&visual){
          const r=priority(rows);
          readings.append(el('p','',label(r)+(eta(r)===0?' limit reached':Number.isFinite(eta(r))?' may run out first at this pace.':' has the lowest remaining percentage.')));
        }
        if(svc.note||svc.message)readings.append(el('p','',svc.note||svc.message));
      }
    }
    return {render};
  }
  g.QuotaCompare={mount,groups,priority,indicator,numberedRings};
})(globalThis);
