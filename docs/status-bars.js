// Offline placement study. Keep each status line attached to its own example,
// so a disclosure never moves the composer or changes a neighboring sample.
(function(g){
  const $=id=>document.getElementById(id);
  const designs=[
    ['A','Minimal status','minimal'],
    ['B','Integrated progress','progress'],
    ['C','Ultra minimal','compact']
  ];
  const placements=['Inside','Below','Both'];
  const week=r=>r.id==='secondary'||r.id==='seven_day';
  const period=r=>week(r)?'Week':'Session';
  const level=r=>r.fill<=10?'critical':r.fill<=20?'low':'normal';
  const icon=path=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" aria-hidden="true"><path d="${path}"/></svg>`;
  const plus=icon('M4 12H20M12 4V20');
  const mic=icon('M8 6a4 4 0 0 1 8 0v6a4 4 0 0 1-8 0ZM4.5 11a7.5 7.5 0 0 0 15 0M12 18.5V22');
  const voice=icon('M3 11v2M7.5 8v8M12 3v18M16.5 8v8M21 11v2');
  const send=icon('M12 19V5M5 12l7-7 7 7');

  const styles=['Disc','Thin ring','Bold ring','Segments','Dots','Orbit','Moon','Level','Core','Counter'];
  function circle(style,fill){
    const fraction=fill/100, angle=2*Math.PI*fraction;
    const track='var(--track)', ink='currentColor';
    const point=(radius,a)=>[10+radius*Math.sin(a),10-radius*Math.cos(a)];
    const disk=(r,color=ink)=>`<circle cx="10" cy="10" r="${r}" fill="${color}"/>`;
    const outline='<circle cx="10" cy="10" r="9" stroke="currentColor" stroke-width="1.4"/>';
    function arc(radius,width){
      const base=`<circle cx="10" cy="10" r="${radius}" stroke-width="${width}"`;
      if(fill===100)return base+` stroke="${ink}"/>`;
      const background=base+` stroke="${track}"/>`;
      if(!fill)return background;
      // Both round caps together occupy one stroke width. Keep twelve
      // o'clock as the origin and leave room for the unfilled portion.
      const length=2*Math.PI*radius;
      const dash=Math.max(.01,length*fraction-width);
      const start=-90+Math.min(angle,width/radius)*90/Math.PI;
      return background+base+` stroke="${ink}" stroke-dasharray="${dash} ${length}" transform="rotate(${start} 10 10)" stroke-linecap="round"/>`;
    }
    let shape;
    switch(style){
      case 'Disc':
        shape=outline+(fill===100?disk(9):fill?
          `<path d="M10 10V1A9 9 0 ${fill>50?1:0} 1 ${point(9,angle)}Z" fill="${ink}"/>`:'');
        break;
      case 'Thin ring':shape=arc(8.6,2);break;
      case 'Bold ring':shape=arc(7.4,4.6);break;
      case 'Segments':
      case 'Dots':
        shape=Array.from({length:10},(_,i)=>{
          const lit=Math.max(0,Math.min(1,10*fraction-i));
          const part=style==='Dots'?'<circle cx="10" cy="2" r="1.5"':'<rect x="8.5" y=".4" width="3" height="5" rx="1"';
          return `<g transform="rotate(${i*36} 10 10)">${part} fill="${track}"/>${part} fill="${ink}" opacity="${lit}"/></g>`;
        }).join('');
        break;
      case 'Orbit':{
        const [x,y]=point(7.3,angle);
        shape=arc(7.3,1.5)+(fill?`<circle cx="${x}" cy="${y}" r="2.6" fill="${ink}"/>`:'');
        break;
      }
      case 'Moon':
        shape=disk(9,track)+(fill===100?disk(9):fill?
          `<path d="M10 1A9 9 0 0 0 10 19A${9*Math.abs(1-2*fraction)} 9 0 0 ${fill>50?0:1} 10 1Z" fill="${ink}"/>`:'');
        break;
      case 'Level':{
        const y=9-18*fraction, x=Math.sqrt(81-y*y);
        shape=outline+(fill===100?disk(9):fill?
          `<path d="M${10-x} ${10+y}a9 9 0 ${fill>50?1:0} 0 ${2*x} 0Z" fill="${ink}"/>`:'');
        break;
      }
      case 'Core':shape=outline+disk(8*Math.sqrt(fraction));break;
      case 'Counter':shape=arc(9,1.6);break;
    }
    const size=style==='Counter'?26:16;
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 20 20" fill="none">${shape}</svg>`;
  }

  function mount({el,inlineWindow,bind,close}){
    const grid=$('barExamples'), items=[];
    let selected='Bold ring', currentRows=[];
    function paintCircles(){
      $('circlePicker').hidden=!currentRows.length;
      $('circleName').textContent=selected;
      for(const {button,style} of choices)button.setAttribute('aria-pressed',String(style===selected));
      if(!currentRows.length)return;
      for(const {kind,quota} of items){
        if(kind!=='minimal')continue;
        quota.dataset.circle=selected;
        quota.replaceChildren(...currentRows.map(row=>inlineWindow(row,circle(selected,row.fill))));
      }
    }
    const choices=styles.map(style=>{
      const button=el('button','circle-choice');
      button.title=style;
      button.setAttribute('aria-label',style);
      // Fixed samples remain distinguishable even when both sliders are at 0 or 100.
      button.innerHTML=circle(style,62)+(style==='Counter'?'<strong>62%</strong>':'');
      button.onclick=()=>{close();selected=style;paintCircles();};
      $('circleChoices').append(button);
      return {button,style};
    });
    function choose(placement){
      close();
      grid.dataset.placement=placement;
      for(const name of placements)$('bar'+name).setAttribute('aria-pressed',String(name===placement));
      for(const item of items){
        item.card.hidden=placement!=='Both'&&item.placement!==placement;
        item.location.hidden=placement!=='Both';
      }
    }
    for(const name of placements)$('bar'+name).onclick=()=>choose(name);

    function disclosure(button,id,label,hover=false){
      const panel=el('div','bar-popup');
      panel.id=id;
      panel.tabIndex=-1;
      panel.hidden=true;
      panel.setAttribute('role','region');
      panel.setAttribute('aria-label',label);
      button.setAttribute('aria-controls',id);
      button.setAttribute('aria-expanded','false');
      bind(button,panel,hover);
      return panel;
    }
    for(const [letter,name,kind] of designs){
      for(const placement of ['Inside','Below']){
        const card=el('article','bar-example'), box=el('div','bar-box');
        card.dataset.kind=kind;
        card.dataset.position=placement;
        const heading=el('h3','bar-heading'), location=el('span','bar-location',placement);
        heading.append(el('span','num',letter),el('span','',name),location);
        const prompt=el('textarea','bar-prompt');
        prompt.setAttribute('aria-label',name+' · '+placement+' sample prompt');
        prompt.autocomplete='off';
        prompt.spellcheck=false;
        prompt.oninput=()=>{
          for(const item of items)if(item.prompt!==prompt)item.prompt.value=prompt.value;
        };
        const actions=el('div','bar-actions');
        actions.setAttribute('aria-hidden','true');
        actions.innerHTML=plus+mic+voice+'<span class="send">'+send+'</span>';
        const strip=el('div','bar-strip'), quota=el('button','bar-quota'), clock=el('button','bar-clock');
        clock.innerHTML=$('pairedClock').innerHTML;
        clock.title='Today’s AI activity';
        clock.setAttribute('aria-label',name+' · '+placement+' · Today’s AI activity');
        strip.append(quota,clock);
        const prefix='bar-'+kind+'-'+placement;
        const details=disclosure(quota,prefix+'-limits','Quota details',kind!=='minimal');
        const activity=disclosure(clock,prefix+'-activity','Sample activity today');
        activity.innerHTML=$('inlineActivity').innerHTML;
        box.append(prompt,actions);
        card.append(heading,box);
        (placement==='Inside'?box:card).append(strip);
        card.append(details,activity);
        grid.append(card);
        items.push({kind,name,placement,location,card,prompt,quota,details});
      }
    }
    choose('Inside');

    function meter(row){
      const group=el('span','bar-window');
      group.dataset.level=level(row);
      const track=el('span','bar-meter'), fill=el('span','');
      fill.style.width=row.fill+'%';
      track.setAttribute('aria-hidden','true');
      track.append(fill);
      group.append(el('span','',period(row)),el('strong','',row.fill+'%'),track);
      return group;
    }
    function compact(rows){
      const symbol=el('span','bar-symbol');
      symbol.setAttribute('aria-hidden','true');
      symbol.innerHTML='<svg width="18" height="18" viewBox="0 0 18 18" fill="none">'+rows.map(r=>{
        const base='<circle cx="9" cy="9" r="'+(week(r)&&rows.length===2?4.4:7.5)+'" stroke-width="2" pathLength="100"';
        return base+' stroke="var(--track)"/>'+(r.fill?base+' data-level="'+level(r)+'" stroke="currentColor" stroke-linecap="round" stroke-dasharray="'+r.fill+' 100" transform="rotate(-90 9 9)"/>':'');
      }).join('')+'</svg>';
      return [symbol,...rows.map(r=>{
        const group=el('span','bar-window');
        group.dataset.level=level(r);
        group.append(el('strong','',r.fill+'%'),el('span','',period(r)));
        return group;
      })];
    }
    function render(service,rows,fallback){
      currentRows=rows;
      paintCircles();
      const description=rows.map(r=>[r.label,r.value,r.resetLabel].join(', ')).join('. ')||fallback;
      for(const {kind,name,placement,card,prompt,quota,details} of items){
        card.dataset.provider=service.key;
        prompt.placeholder=service.key==='claude'?'How can I help you today?':$('pairedPrompt').placeholder;
        quota.setAttribute('aria-label',[name,placement,description,'Usage details'].join('. '));
        if(kind==='minimal' && service.key==='gemini' && service.counted){
          const r=service.primary, count=el('span','');
          count.append(el('strong','',String(r.count)),el('span','',(r.count===1?' message':' messages')+' · Last '+r.short));
          quota.replaceChildren(count);
        }
        else if(!rows.length)quota.replaceChildren(el('span','',fallback));
        else if(kind==='compact')quota.replaceChildren(...compact(rows));
        else if(kind==='progress')quota.replaceChildren(...rows.map(meter));
        details.replaceChildren(el('strong','',service.name+' usage'));
        for(const r of service.rows){
          const line=el('div','bar-detail');
          line.append(el('span','',r.label),el('strong','',r.value),
            el('span','',r.sub||(r.counted?'':'Reset not reported')));
          details.append(line);
        }
        if(service.note||service.message)details.append(el('p','',service.note||service.message));
      }
    }
    return {render};
  }
  g.StatusBars={mount,styles,circle};
})(globalThis);
