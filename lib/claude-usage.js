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
    const t = typeof v === 'string' ? Date.parse(v) : NaN;
    return g.GaugeModel.validTime(t) ? t : null;
  }

  // Tolerant parser: the endpoint is undocumented, so accept several known shapes.
  function parseClaudeUsage(d) {
    const windows = [];
    for (const [k, v] of Object.entries(d || {})) {
      if (v && typeof v === 'object' && !Array.isArray(v) && g.GaugeModel.validPct(v.utilization) && (v.resets_at == null || ts(v.resets_at) !== null) && k !== 'extra_usage') {
        windows.push({ id: k, label: LABELS[k] || humanize(k), short: SHORT[k], pct: v.utilization, resetsAt: ts(v.resets_at), lenMs: lenOf(k) });
      }
    }
    if (!windows.length && Array.isArray(d && d.limits)) {
      for (const l of d.limits) {
        if (!l || !g.GaugeModel.validPct(l.percent) || (l.resets_at != null && ts(l.resets_at) === null) || l.is_active === false) continue;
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
    if (x && x.is_enabled && g.GaugeModel.validPct(x.utilization)) {
      windows.push({ id: 'extra', label: 'Extra usage', pct: x.utilization, resetsAt: null });
    }
    return windows;
  }

  async function getJson(path, signal) {
    return g.GaugeProvider.json('https://claude.ai' + path, { credentials: 'include', headers: { accept: 'application/json' } }, signal);
  }

  async function orgId(signal) {
    const cached = (await chrome.storage.local.get('claudeOrg')).claudeOrg;
    signal.throwIfAborted();
    if (cached) return cached;
    const orgs = await getJson('/api/organizations', signal);
    signal.throwIfAborted();
    const list = Array.isArray(orgs) ? orgs : [];
    const o = list.find((x) => (x.capabilities || []).includes('chat')) || list[0];
    if (!o || !o.uuid) throw new Error('No organization found');
    await chrome.storage.local.set({ claudeOrg: o.uuid });
    return o.uuid;
  }

  // Fetch, parse and store. Never throws.
  async function readClaude(signal) {
    const prev = (await chrome.storage.local.get('claude')).claude || {};
    if (signal.aborted || prev.retryAt > Date.now()) return;
    try {
      const id = await orgId(signal);
      const data = await getJson('/api/organizations/' + id + '/usage', signal);
      signal.throwIfAborted();
      const windows = parseClaudeUsage(data);
      await chrome.storage.local.set({ claude: { windows, updatedAt: Date.now() } });
      if (!signal.aborted && windows[0] && g.GaugeHistory) g.GaugeHistory.record('claude', windows[0].pct, signal);
    } catch (e) {
      if (signal.aborted) return;
      if ([401,403,404].includes(e.status)) await chrome.storage.local.remove('claudeOrg');
      if (signal.aborted) return;
      const msg = e.status === 401 || e.status === 403 ? 'Sign in to claude.ai to see usage.' : 'Could not load usage (' + e.message + ').';
      await chrome.storage.local.set({ claude: { ...(e.status === 401 || e.status === 403 ? {} : prev), error: msg, retryAt: e.retryAt || null, status: e.status === 401 || e.status === 403 ? 'signed-out' : 'error' } });
    }
  }

  let pending, lifetime;
  let lastAttempt = 0;
  function refreshClaude() {
    const signal = g.GaugeConsent?.signal;
    if (!signal || signal.aborted) return;
    if (lifetime !== signal) {
      lifetime = signal;
      pending = null;
      lastAttempt = 0;
    }
    if (!pending && Date.now() - lastAttempt >= 45000) {
      lastAttempt = Date.now();
      pending = readClaude(signal).finally(() => { if (lifetime === signal) pending = null; });
    }
    return pending;
  }

  g.GaugeClaude = { parseClaudeUsage, refreshClaude };
})(globalThis);
