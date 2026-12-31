// Design study for the synthetic composer only. The production button still
// decides which reading, if any, may appear. It also owns click and disclosure.
(function (g) {
  const css = `
.root:not(.floating) .strip{position:absolute;right:60px;bottom:11px;margin:0;gap:2px;max-width:calc(100% - 74px);container-type:normal}
.pill{gap:6px;min-height:32px}
.pill[data-scope]::after{display:none}
/* Keep scope and percentage on the same text metrics, independent of SVG geometry. */
.pill[data-scope]::before,.pill[data-scope] > span::after{font:500 12px/16px system-ui,sans-serif}
.pill[data-scope]::before{content:attr(data-scope)}
.pill[data-scope] > span{position:relative;display:grid;place-items:center}
.pill[data-scope] > span::after{content:attr(data-number);position:absolute;inset:0;display:grid;place-items:center;color:var(--fg);
  font-weight:650;letter-spacing:-.35px;font-variant-numeric:tabular-nums}
.pill[data-shape=disc] > span::after{margin-left:20px}
.pill[data-shape=type] > span::after{margin-left:10px;font-weight:500;content:attr(data-number) " left"}
.pill[data-shape=marks] > span::after{display:none}
.pill[data-shape=ticks] > span::after{margin-left:26px}
.pill svg{display:block}
.pill[data-previous] svg text{display:none}
.pill[data-scope]:not([data-previous]) > span::after{display:none}
.pill[data-scope] > span{flex:none}
.tip{position:fixed;inset:auto;margin:0;padding:8px 14px;max-width:calc(100vw - 16px);
  background:#1b1e20;color:white;border:0;border-radius:20px;font:500 13px/1.45 system-ui;
  text-align:center;box-shadow:0 5px 15px #0002;pointer-events:none}
.dark .tip{color:#202120;background:#faf9f5}
`;

  const previous = ['underline','disc','type','marks','ticks'];
  const designs = g.QuotaDirections.finalists.map(item=>item.id);
  // Keep the same text baseline, regardless of the space used by the symbol.
  function previousIcon(design, view, dark=false, id='quota') {
    const fraction = (100 - view.empty) / 100;
    const ink = dark ? '#f4f4ef' : '#232622';
    const track = dark ? '#525550' : '#dfe3e0';
    const low = dark ? '#ff947c' : '#b43b25';
    const accent = view.low ? low : (dark ? '#80dab8' : '#19765e');
    const number = view.number.replace('<','&lt;');
    const textWidth = 27 + Math.max(0,view.number.length-3)*7;
    const offset = {disc:20,ticks:26,type:10}[design] || 0;
    const width = design==='marks' ? 46 : offset+textWidth+(design==='type'?20:0);
    const clip = shape => '<defs><clipPath id="'+id+'"><rect width="'+width*fraction+'" height="28"/></clipPath></defs>'+
      '<g clip-path="url(#'+id+')">'+shape+'</g>';
    let shapes = '';
    if (design==='underline') {
      const rail = '<rect x="0" y="21" width="'+width+'" height="2" rx="1"';
      shapes = rail+' fill="'+track+'"/>'+clip(rail+' fill="'+accent+'"/>');
    } else if (design==='disc') {
      const color = view.low ? low : ink;
      const circle = '<circle cx="7" cy="14" r="7"';
      shapes = circle+' fill="'+track+'"/>';
      if (fraction===1) shapes = circle+' fill="'+color+'"/>';
      else if (fraction>0) {
        const a = fraction*2*Math.PI;
        const end = (7+7*Math.sin(a)).toFixed(3)+' '+(14-7*Math.cos(a)).toFixed(3);
        shapes+='<path d="M7 14 V7 A7 7 0 '+Number(fraction>0.5)+' 1 '+end+' Z" fill="'+color+'"/>';
      }
    } else if (design==='type') {
      shapes = '<circle cx="2" cy="14" r="1" fill="'+(dark?'#a9aaa6':'#838680')+'"/>';
    } else {
      const marks = design==='marks';
      const bars=Array.from({length:marks?10:5},(_,i)=>marks
        ? '<path d="M'+(1.25+i*4.5)+' 19 l3 -10" stroke-width="2.5" stroke-linecap="round"/>'
        : '<rect x="'+(i*5+1)+'" y="6" width="3.4" height="16" rx="1.7"/>').join('');
      const group = color=>'<g '+(marks?'stroke':'fill')+'="'+color+'">'+bars+'</g>';
      const fg = group(view.low ? low : marks ? ink : accent);
      shapes=group(track)+(marks?clip(fg):'<svg width="'+25*fraction+'" height="28" overflow="hidden">'+fg+'</svg>');
    }
    // In the quiet variant, the precise value remains in the button's accessible
    // name, the hover/focus tooltip and the tap disclosure.
    if(design!=='marks') {
      shapes+='<text x="'+(width+offset)/2+'" y="18.25" fill="'+ink+'" text-anchor="middle" '+
        'font-family="Arial,sans-serif" font-weight="600" font-size="12" letter-spacing="-.25">'+
        number+(design==='type'?' left':'')+'</text>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" width="'+width+'" height="28" viewBox="0 0 '+width+' 28">'+shapes+'</svg>';
  }

  function presentation(service, label, value) {
    if (service.state !== 'fresh') return null;
    const r = service.rows.find(row => row.source === 'provider' &&
      row.label.replace(' · all models','') === label && row.value === value);
    if (!r) return null;
    const account = service.key === 'chatgpt';
    const scope = account ? 'Codex' : label;
    const limit = account ? label.replace('Codex account · ', '') : label;
    const name = limit === 'Weekly' ? 'Weekly limit' : limit === 'Session' ? 'Session limit' : limit + ' limit';
    const number = r.value.replace(' left','');
    const period=limit==='Weekly'?'Week':r.id==='five_hour'?'5h':limit;
    return { scope, number, period, empty: r.pct, low: r.fill <= 10,
      tooltip: (account ? 'Codex account · ' : '') + name + ' · ' + number + ' remaining' };
  }

  function mount(root, site, store, design) {
    const button = root.querySelector('.pill');
    const tip = document.createElement('div');
    const style = document.createElement('style');
    style.textContent = css;
    tip.className = 'tip';
    tip.setAttribute('popover','manual');
    tip.setAttribute('role','tooltip');
    root.querySelector('.root').append(style,tip);
    const hide = () => { if (tip.matches(':popover-open')) tip.hidePopover(); };
    function show() {
      if (!button.hasAttribute('data-scope') || root.querySelector('[aria-expanded=true]')) return;
      if (!tip.matches(':popover-open')) tip.showPopover();
      const r = button.getBoundingClientRect();
      const left = Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width/2 - tip.offsetWidth/2);
      tip.style.left = Math.max(8,left) + 'px';
      tip.style.bottom = (innerHeight - document.querySelector('form').getBoundingClientRect().top + 10) + 'px';
    }
    function refresh() {
      const service = GaugeModel.service(site,store[site],{},Date.now());
      const id = button.querySelector('[data-window]')?.getAttribute('data-window');
      const row = service.rows.find(r=>r.id===id);
      const view = presentation(service,row?.label.replace(' · all models',''),row?.value);
      if (!view) {
        hide();
        button.removeAttribute('data-scope');
        return;
      }
      button.removeAttribute('title');
      button.setAttribute('data-scope',view.scope);
      const legacy=previous.includes(design);
      button.toggleAttribute('data-previous',legacy);
      const render=legacy?previousIcon:g.QuotaSymbols.render;
      const svg=render(design,view,root.querySelector('.root').classList.contains('dark'));
      button.setAttribute('data-shape',design);
      const reading=button.querySelector('span');
      reading.setAttribute('data-number',view.number);
      reading.innerHTML=svg;
      tip.textContent = view.tooltip;
    }
    new MutationObserver(refresh).observe(button,{childList:true});
    button.addEventListener('pointerenter',show);
    button.addEventListener('focus',show);
    button.addEventListener('pointerleave',hide);
    button.addEventListener('blur',hide);
    root.addEventListener('click',hide,true);
    root.addEventListener('keydown',e=>{
      if(e.key==='Escape' && tip.matches(':popover-open')) {
        hide();
        e.stopPropagation();
      }
    },true);
    // Escape from details returns focus to the button. Keep its tooltip dismissed.
    root.addEventListener('keydown',e=>{ if(e.key==='Escape') queueMicrotask(hide); },true);
    addEventListener('resize',hide);
    refresh();
  }
  g.QuotaIcons = { designs, previous, previousIcon, mount, presentation };
})(globalThis);
