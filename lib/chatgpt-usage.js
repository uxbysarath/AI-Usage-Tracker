// ChatGPT 5-hour and weekly limits. Runs in the content script, so every call is an ordinary same-origin request.
(function (g) {
  function window_(w, id, now, prefix) {
    if (!w || typeof w.used_percent !== 'number') return null;
    const sec = w.limit_window_seconds || (id === 'primary' ? 18000 : 604800);
    const resetsAt =
      typeof w.reset_at === 'number' ? w.reset_at * 1000 : typeof w.reset_after_seconds === 'number' ? now + w.reset_after_seconds * 1000 : null;
    const weekly = sec >= 6 * 86400;
    const base = weekly ? 'Weekly' : 'Session';
    return {
      id: (prefix ? prefix + ':' : '') + id,
      label: prefix ? prefix + ' · ' + (weekly ? 'Weekly' : Math.round(sec / 3600) + 'h') : base,
      short: weekly ? 'Week' : Math.round(sec / 3600) + 'h',
      pct: w.used_percent,
      resetsAt,
      lenMs: sec * 1000,
    };
  }

  // Tolerant: shape is undocumented. Primary first, then weekly, then per-feature limits.
  function parseWham(d, now) {
    const out = [];
    const rl = (d && (d.rate_limit || d.rate_limits)) || {};
    const p = window_(rl.primary_window || rl.primary, 'primary', now);
    const s = window_(rl.secondary_window || rl.secondary, 'secondary', now);
    if (p) out.push(p);
    if (s) out.push(s);
    for (const extra of (d && d.additional_rate_limits) || []) {
      const r = extra.rate_limit || {};
      const name = extra.limit_name || extra.metered_feature || 'Extra';
      for (const [k, id] of [['primary_window', 'primary'], ['secondary_window', 'secondary']]) {
        const w = window_(r[k], id, now, name);
        if (w) out.push(w);
      }
    }
    return out;
  }

  async function refreshChatgpt() {
    const prev = (await chrome.storage.local.get('chatgpt')).chatgpt || {};
    const { error, ...rest } = prev;
    try {
      const sres = await fetch('/api/auth/session', { credentials: 'include' });
      const session = sres.ok ? await sres.json() : null;
      const token = session && session.accessToken;
      if (!token) throw Object.assign(new Error('signed out'), { status: 401 });
      const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json' };
      const acct = /(?:^|; )_account=([^;]+)/.exec(document.cookie);
      if (acct && acct[1] && acct[1] !== 'personal') headers['ChatGPT-Account-Id'] = decodeURIComponent(acct[1]);
      const r = await fetch('/backend-api/wham/usage', { headers, credentials: 'include' });
      if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
      const d = await r.json();
      const windows = parseWham(d, Date.now());
      await chrome.storage.local.set({ chatgpt: { ...rest, windows, plan: d.plan_type || null, updatedAt: Date.now() } });
      if (windows[0] && g.GaugeHistory) g.GaugeHistory.record('chatgpt', windows[0].pct);
    } catch (e) {
      const signedOut = e.status === 401 || e.status === 403;
      // Plans without 5h/weekly windows fall back to counted messages, so only surface real sign-in problems.
      await chrome.storage.local.set({ chatgpt: signedOut ? { ...rest, error: 'Sign in to ChatGPT to see limits.' } : rest });
    }
  }

  g.GaugeChatgpt = { parseWham, refreshChatgpt };
})(globalThis);
