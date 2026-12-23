// Fetches and parses claude.ai usage. Runs in the content script (same-origin) and in the background worker.
(function (g) {
  const LABELS = {
    five_hour: 'Session',
    seven_day: 'Weekly · all models',
    seven_day_opus: 'Weekly · Opus',
    seven_day_sonnet: 'Weekly · Sonnet',
    seven_day_fable: 'Weekly · Fable',
  };
  const ORDER = ['five_hour', 'seven_day'];
  const SHORT = { five_hour: '5h', seven_day: 'Week' };
  const lenOf = (k) => (k === 'five_hour' ? 5 * 3600e3 : /^seven_day/.test(k) ? 7 * 86400e3 : null);

  function humanize(k) {
    return String(k).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  }

  function ts(v) {
    const t = v ? Date.parse(v) : NaN;
    return Number.isFinite(t) ? t : null;
  }

  // Tolerant parser: the endpoint is undocumented, so accept several known shapes.
  function parseClaudeUsage(d) {
    const windows = [];
    for (const [k, v] of Object.entries(d || {})) {
      if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.utilization === 'number' && k !== 'extra_usage') {
        windows.push({ id: k, label: LABELS[k] || humanize(k), short: SHORT[k], pct: v.utilization, resetsAt: ts(v.resets_at), lenMs: lenOf(k) });
      }
    }
    if (!windows.length && Array.isArray(d && d.limits)) {
      for (const l of d.limits) {
        if (!l || typeof l.percent !== 'number' || l.is_active === false) continue;
        const model = l.scope && l.scope.model && l.scope.model.display_name;
        const base = LABELS[l.kind] || humanize(l.kind || 'limit');
        windows.push({
          id: (l.kind || 'limit') + (model ? ':' + model : ''),
          label: model ? base + ' · ' + model : base,
          short: SHORT[l.kind],
          pct: l.percent,
          resetsAt: ts(l.resets_at),
          lenMs: lenOf(l.kind || ''),
        });
      }
    }
    windows.sort((a, b) => {
      const ia = ORDER.indexOf(a.id), ib = ORDER.indexOf(b.id);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    const x = d && d.extra_usage;
    if (x && x.is_enabled && typeof x.utilization === 'number') {
      windows.push({ id: 'extra', label: 'Extra usage', pct: x.utilization, resetsAt: null });
    }
    return windows;
  }

  async function getJson(path) {
    const r = await fetch('https://claude.ai' + path, { credentials: 'include', headers: { accept: 'application/json' } });
    if (!r.ok) {
      const e = new Error('HTTP ' + r.status);
      e.status = r.status;
      throw e;
    }
    return r.json();
  }

  async function orgId() {
    const cached = (await chrome.storage.local.get('claudeOrg')).claudeOrg;
    if (cached) return cached;
    const orgs = await getJson('/api/organizations');
    const list = Array.isArray(orgs) ? orgs : [];
    const o = list.find((x) => (x.capabilities || []).includes('chat')) || list[0];
    if (!o || !o.uuid) throw new Error('No organization found');
    await chrome.storage.local.set({ claudeOrg: o.uuid });
    return o.uuid;
  }

  // Fetch, parse and store. Never throws.
  async function refreshClaude() {
    const prev = (await chrome.storage.local.get('claude')).claude || {};
    try {
      const id = await orgId();
      const data = await getJson('/api/organizations/' + id + '/usage');
      const windows = parseClaudeUsage(data);
      await chrome.storage.local.set({ claude: { windows, updatedAt: Date.now() } });
      if (windows[0] && g.GaugeHistory) g.GaugeHistory.record('claude', windows[0].pct);
    } catch (e) {
      if (e.status === 403 || e.status === 404) await chrome.storage.local.remove('claudeOrg');
      const msg = e.status === 401 || e.status === 403 ? 'Sign in to claude.ai to see usage.' : 'Could not load usage (' + e.message + ').';
      await chrome.storage.local.set({ claude: { ...prev, error: msg } });
    }
  }

  g.GaugeClaude = { parseClaudeUsage, refreshClaude };
})(globalThis);
