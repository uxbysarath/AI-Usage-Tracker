// Group only verified account windows. Secondary features and model limits
// stay in details. Native controls own any values they already display.
(function(g){
  function windows(service, native = {}) {
    if (service.state !== 'fresh' || service.counted) return [];
    const rows=[];
    for (const r of service.rows) {
      if (r.source !== 'provider') continue;
      let label;
      if (service.key === 'claude') {
        if (r.id === 'five_hour') label='Session';
        if (r.id === 'seven_day') label='Weekly';
      } else if (service.key === 'chatgpt' && ['primary','secondary'].includes(r.id)) {
        label=r.label.replace('Codex account · ','Codex ').replace('Weekly','week');
      }
      if (!label) continue;
      const shown=native[r.id] || {};
      if (shown.value && (shown.reset || !r.reset)) continue;
      rows.push({id:r.id,label,fill:shown.value?null:r.fill,
        value:shown.value?null:r.value,reset:shown.reset?null:r.reset,
        resetLabel:shown.reset?null:(r.reset?'Resets in '+r.reset:'Reset not reported')});
    }
    return rows;
  }

  function sample(site, first, week, state, started, now) {
    const h=3600000;
    const at=state==='stale'?now-4*60000:now;
    const limits=[
      {id:site==='claude'?'five_hour':'primary',label:'Session',lenMs:5*h,pct:100-first,
        resetsAt:started+80*60000},
      {id:site==='claude'?'seven_day':'secondary',label:'Weekly · all models',lenMs:168*h,
        pct:100-week,resetsAt:state==='unknown'?null:started+78*h}
    ];
    if (state==='weekly') limits.shift();
    if (state==='missing') limits.length=0;
    const source=site==='gemini'?{sends:Array.from({length:6},(_,i)=>started-i*60000)}
      : {updatedAt:at,quotaAt:at,windows:limits};
    return g.GaugeModel.service(site,source,{},now);
  }
  g.QuotaPair={windows,sample};
})(globalThis);
