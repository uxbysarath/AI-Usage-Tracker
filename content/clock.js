(function (g) {
  const { recap, periodNames, exportData } = g.GaugeActivity;
  const css = `
.activity{font:13px/1.45 system-ui,sans-serif;color:var(--mut);overflow-wrap:anywhere}
.activity p{margin:8px 0}
.activity strong,.activity b,.activity th{font-weight:600;color:var(--fg)}
.activity button{font:inherit;font-size:12px;font-weight:550;cursor:pointer;padding:6px 9px;border-radius:8px;color:var(--fg);background:transparent;border:1px solid var(--line)}
.activity button:hover{border-color:var(--mut)}
.activity button:focus-visible,.activity [tabindex]:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.activity .primary,.activity [aria-pressed=true]{background:var(--fg);color:var(--bg)}
.activity .actions{display:flex;gap:5px;flex-wrap:wrap;margin-top:12px}
.activity .danger{color:var(--crit)}
.activity small{display:block;font-size:12px;margin-top:8px}
.activity table{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums;text-align:right}
.activity td,.activity th{padding:4px 0}
.activity th:first-child{text-align:left}
.activity .total{font-size:15px;border-bottom:1px solid var(--line)}
.activity .total th{padding-bottom:8px}
.activity .share-preview{display:block;width:100%;height:auto;border-radius:12px;margin:12px 0 6px}
.activity .share-status{min-height:1.2em;color:var(--mut);font-size:12px}
.activity button:disabled{opacity:.45;cursor:not-allowed}
`;
  function duration(ms) {
    if (!ms) return '—';
    const seconds = Math.floor(ms / 1000), minutes = Math.floor(seconds / 60);
    if (!seconds) return '<1s';
    if (!minutes) return seconds + 's';
    return minutes < 60 ? minutes + 'm' + (seconds % 60 ? ' ' + seconds % 60 + 's' : '') : Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm';
  }
  // Share only the totals in the selected recap, not the underlying history,
  // account identifiers, quota snapshots, prompts, or conversation content.
  const cardProviders = [
    {key:'claude', name:'Claude', color:'#DE9474'},
    {key:'chatgpt', name:'ChatGPT', color:'#F2F2EA'},
    {key:'gemini', name:'Gemini', color:'#83ABFF'}
  ];
  const cardPeriods = {day:'My AI day', week:'My AI week', month:'My AI month', year:'My AI year'};
  function shareDuration(ms) {
    if (!ms) return '0m';
    if (ms < 60000) return '<1m';
    const minutes = Math.floor(ms / 60000);
    return minutes < 60 ? minutes + 'm' : Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm';
  }
  function shareSummary(days, period, since, now = new Date()) {
    if (!Object.hasOwn(cardPeriods, period)) return null;
    const validSince = typeof since === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(since) ? since : '';
    const safeDays = {};
    for (const [date, row] of Object.entries(days || {})) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || (validSince && date < validSince) || !row || typeof row !== 'object') continue;
      safeDays[date] = {};
      for (const {key} of cardProviders) {
        if (Number.isSafeInteger(row[key]) && row[key] > 0) safeDays[date][key] = row[key];
      }
    }
    const result = recap(safeDays, period, now);
    if (!result.total) return null;
    const from = validSince > result.from ? validSince : result.from;
    const dateParts = key => {
      const [y,m,d] = key.split('-').map(Number);
      return {year:y, short:new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric'}).format(new Date(y,m-1,d))};
    };
    const a = dateParts(from), b = dateParts(result.to);
    const range = from === result.to ? b.short + ', ' + b.year :
      a.year === b.year ? a.short + ' – ' + b.short + ', ' + b.year :
        a.short + ', ' + a.year + ' – ' + b.short + ', ' + b.year;
    return {period, title:cardPeriods[period], from, to:result.to, range,
      total:result.total, duration:shareDuration(result.total),
      rows:cardProviders.map(p => ({...p, ms:result.totals[p.key], duration:shareDuration(result.totals[p.key])}))};
  }
  function paintShareCard(canvas, data) {
    if (!data) return false;
    canvas.width = canvas.height = 1080;
    const c = canvas.getContext('2d');
    if (!c) return false;
    const bg = '#141718', fg = '#F7F6F0', muted = '#BEC5C4', line = '#373E3E';
    const font = 'system-ui, -apple-system, sans-serif';
    const drawText = (value,x,y,size,color=fg,weight=500,align='left',maxWidth=936) => {
      c.textAlign=align; c.textBaseline='alphabetic'; c.fillStyle=color;
      c.font=weight+' '+size+'px '+font;
      while (size > 20 && c.measureText(value).width > maxWidth) {
        size -= 2; c.font=weight+' '+size+'px '+font;
      }
      c.fillText(value,x,y);
    };
    const round = (x,y,w,h,r,color) => {
      c.fillStyle=color; c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
    };
    const rule = y => {c.fillStyle=line;c.fillRect(72,y,936,2);};
    c.fillStyle=bg; c.fillRect(0,0,1080,1080);
    // A compact brand mark echoing the extension's three ascending bars.
    for (const [i,p] of cardProviders.entries()) round(72+i*18,86-i*9,12,26+i*9,4,p.color);
    drawText('AI USAGE TRACKER',137,106,25,muted,650);
    drawText('ACTIVITY RECAP',1008,106,23,muted,650,'right');
    rule(141);
    drawText(data.title,72,240,58,fg,700);
    drawText(data.range,74,292,32,muted,500);
    drawText(data.duration,66,475,154,fg,750,'left',948);
    drawText('Estimated active browser time',76,526,32,muted,500);
    // One proportional meter and three exact time labels. No guessed token data.
    c.save();c.beginPath();c.roundRect(72,578,936,22,11);c.clip();
    let x=72;
    const positive = data.rows.filter(p=>p.ms>0);
    positive.forEach((p,i)=>{
      const width=i===positive.length-1 ? 1008-x : 936*p.ms/data.total;
      c.fillStyle=p.color;c.fillRect(x,578,width,22);x+=width;
    });
    c.restore();
    data.rows.forEach((p,i)=>{
      const y=681+i*78;
      round(72,y-25,25,25,8,p.color);
      drawText(p.name,117,y,36,fg,600);
      drawText(p.duration,1008,y,36,fg,650,'right');
      if(i<2)rule(y+26);
    });
    rule(892);
    drawText('Only active time tracked in this browser.',72,946,28,muted,500);
    drawText('github.com/uxbysarath/AI-Usage-Tracker',72,1005,27,fg,600);
    return true;
  }
  function mount(container, signal) {
    function el(tag, text, cls) {
      const node = document.createElement(tag);
      if (text !== undefined) node.textContent = text;
      if (cls) node.className = cls;
      return node;
    }
    const body = el('div', undefined, 'activity');
    container.append(el('style', css), body);
    let mode, days, period, confirm, sharing, visible = false, revision = 0, table, shareButton;
    function button(label, onClick, cls) {
      const b = el('button', label, cls);
      b.type = 'button';
      b.addEventListener('click', onClick);
      return b;
    }
    function totals() {
      if (!table) return;
      const columns = period ? [period] : ['day', 'week'];
      const results = columns.map(key => recap(days, key));
      const tr = (...items) => {
        const row = el('tr');
        row.append(...items);
        return row;
      };
      const header = tr(el('th', 'Provider'), ...columns.map(key => el('th', periodNames[key])));
      const sum = tr(el('th', 'Total'), ...results.map(r => el('th', duration(r.total))));
      sum.className = 'total';
      table.replaceChildren(header, sum, ...g.GaugeModel.KEYS.map(key =>
        tr(el('th', g.GaugeModel.NAMES[key]), ...results.map(r => el('td', duration(r.totals[key]))))));
      if (period) table.insertBefore(el('caption', results[0].from + ' – ' + results[0].to), table.children[0]);
      if (shareButton) shareButton.disabled = !shareSummary(days, period, mode?.since);
    }
    function download() {
      const json = JSON.stringify(exportData(mode.since, days), null, 2);
      const a = el('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = 'ai-browser-activity.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    function showShare() {
      sharing = shareSummary(days, period, mode?.since);
      if (sharing) draw(true);
    }
    function downloadCard(canvas, data, status, control) {
      control.disabled = true;
      const fail = () => {control.disabled = false;status.textContent = 'Could not create the image. Please try again.';};
      try {
        canvas.toBlob(blob=>{
          if (!blob) return fail();
          if (!visible || sharing !== data) return;
          try {
            const a = el('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'ai-usage-' + data.period + '-' + data.to + '.png';
            a.click();
            setTimeout(()=>URL.revokeObjectURL(a.href),1000);
            status.textContent = 'PNG download started.';
            control.disabled = false;
          } catch {fail();}
        }, 'image/png');
      } catch {fail();}
    }
    async function change(action) {
      try {
        if (await chrome.runtime.sendMessage({ type: 'activity', action })) return;
      } catch { /* Report the failure without implying the setting changed. */ }
      if (visible) body.append(el('p', 'Could not save. Reload and try again.', 'danger'));
    }
    function draw(focus = false) {
      table = shareButton = null;
      const heading = el('strong', sharing ? 'Share activity' : period ? 'Activity recap' : 'AI activity');
      heading.tabIndex = -1;
      body.replaceChildren(heading);
      if (!mode) {
        body.append(el('p', 'Estimate active time in this browser on Claude, ChatGPT and Gemini. Only focused, visible tabs count, for up to 30 seconds after interaction.'),
          el('p', 'Daily time by provider and your start date stay here. No chat content, key values or sync. Pause, export or delete anytime.'),
          el('p', 'Cannot measure other apps or devices, Dot, voice sessions, Codex work or outside research. Quotas work with tracking off.'),
          button('Enable activity', () => change('enable'), 'primary'));
      } else if (confirm) {
        body.append(el('p', 'Delete all local activity totals and turn off tracking? Quota readings and send counts will stay.'),
          button('Cancel', () => { confirm = false; draw(true); }),
          button('Delete and turn off', () => change('clear'), 'danger'));
      } else if (sharing) {
        const data=sharing;
        const canvas=el('canvas',undefined,'share-preview');
        canvas.setAttribute('role','img');
        canvas.setAttribute('aria-label',data.title + ', ' + data.range + ', ' + data.duration +
          ' estimated active browser time. ' + data.rows.map(p=>p.name+' '+p.duration).join(', '));
        const ok = paintShareCard(canvas,data);
        const status=el('p',ok?'':'Could not render the image.','share-status');
        status.setAttribute('role','status');
        body.append(el('p','Preview only. Download a square PNG to share wherever you like. Nothing is uploaded.'));
        if (ok) body.append(canvas);
        const actions=el('div',undefined,'actions');
        const control=button('Download PNG',()=>downloadCard(canvas,data,status,control),'primary');
        control.disabled=!ok;
        actions.append(control,button('Back to recap',()=>{sharing=null;draw(true);}));
        body.append(actions,status);
      } else {
        body.append(el('p', (mode.enabled ? '' : 'Paused · ') + 'Browser activity estimate · This browser only'));
        if (period) {
          const options = el('div', undefined, 'actions');
          for (const key of Object.keys(periodNames)) {
            const choice = button(key[0].toUpperCase() + key.slice(1), () => {
              period = key;
              for (const option of options.children) option.setAttribute('aria-pressed', String(option === choice));
              totals();
            });
            choice.setAttribute('aria-pressed', String(key === period));
            options.append(choice);
          }
          body.append(options);
        }
        table = el('table');
        body.append(table);
        totals();
        body.append(el('small', 'Tracking since ' + mode.since + ' · Local dates · Weeks start Monday'),
          el('small', 'Only recent interaction on these sites counts. Gaps and other apps are excluded. A dash means no recorded time.'));
        const actions = el('div', undefined, 'actions');
        actions.append(button(period ? 'Back' : 'View recap', () => { period = period ? null : 'week'; draw(true); }, 'primary'),
          button(mode.enabled ? 'Pause' : 'Resume', () => change(mode.enabled ? 'pause' : 'resume')));
        body.append(actions);
        if (period) {
          body.append(el('small', 'Share a local image of this period, or export daily totals as JSON.'));
          shareButton=button('Share card',showShare);
          shareButton.disabled=!shareSummary(days,period,mode.since);
          actions.append(shareButton,button('Export JSON', download), button('Clear history', () => { confirm = true; draw(true); }, 'danger'));
        }
      }
      if (focus) heading.focus({ preventScroll: true });
    }
    async function open(focus = false) {
      visible = true;
      const token = ++revision;
      const data = await chrome.storage.local.get(['activityMode', 'activityDays']);
      if (!visible || token !== revision) return;
      mode = data.activityMode;
      days = data.activityDays || {};
      confirm = false;
      sharing = null;
      if (!mode) period = null;
      draw(focus);
    }
    function changed(c, area) {
      if (!visible || area !== 'local') return;
      if (c.activityMode) open(true);
      else if (c.activityDays) {
        days = c.activityDays.newValue || {};
        totals();
      }
    }
    chrome.storage.onChanged.addListener(changed);
    signal?.addEventListener('abort', () => chrome.storage.onChanged.removeListener(changed));
    return { open, close() {
      visible = false;
      period = table = mode = days = sharing = shareButton = null;
      body.replaceChildren();
    } };
  }
  g.GaugeClock = { mount, shareSummary, paintShareCard };
})(globalThis);
