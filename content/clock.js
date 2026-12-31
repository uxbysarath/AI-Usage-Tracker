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
`;
  function duration(ms) {
    if (!ms) return '—';
    const seconds = Math.floor(ms / 1000), minutes = Math.floor(seconds / 60);
    if (!seconds) return '<1s';
    if (!minutes) return seconds + 's';
    return minutes < 60 ? minutes + 'm' + (seconds % 60 ? ' ' + seconds % 60 + 's' : '') : Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm';
  }
  function mount(container) {
    function el(tag, text, cls) {
      const node = document.createElement(tag);
      if (text !== undefined) node.textContent = text;
      if (cls) node.className = cls;
      return node;
    }
    const body = el('div', undefined, 'activity');
    container.append(el('style', css), body);
    let mode, days, period, confirm, visible = false, revision = 0, table;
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
    }
    function download() {
      const json = JSON.stringify(exportData(mode.since, days), null, 2);
      const a = el('a');
      a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      a.download = 'ai-browser-activity.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    async function change(action) {
      try {
        if (await chrome.runtime.sendMessage({ type: 'activity', action })) return;
      } catch { /* Report the failure without implying the setting changed. */ }
      if (visible) body.append(el('p', 'Could not save. Reload and try again.', 'danger'));
    }
    function draw(focus = false) {
      table = null;
      const heading = el('strong', period ? 'Activity recap' : 'AI activity');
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
          body.append(el('small', 'Export includes the start date and all daily provider totals in milliseconds.'));
          actions.append(button('Export JSON', download), button('Clear history', () => { confirm = true; draw(true); }, 'danger'));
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
      if (!mode) period = null;
      draw(focus);
    }
    chrome.storage.onChanged.addListener((c, area) => {
      if (!visible || area !== 'local') return;
      if (c.activityMode) open(true);
      else if (c.activityDays) {
        days = c.activityDays.newValue || {};
        totals();
      }
    });
    return { open, close() {
      visible = false;
      period = table = mode = days = null;
      body.replaceChildren();
    } };
  }
  g.GaugeClock = { mount };
})(globalThis);
