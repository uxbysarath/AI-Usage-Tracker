// ChatGPT 5-hour and weekly limits. Runs in the content script, so every call is an ordinary same-origin request.
(function (g) {
  function window_(w, id, now, prefix) {
    if (!w || !g.GaugeModel.validPct(w.used_percent)) return null;
    const sec = w.limit_window_seconds;
    if (sec != null && (!Number.isSafeInteger(sec) || sec <= 0)) return null;
    if (w.reset_at != null && !g.GaugeModel.validTime(w.reset_at * 1000)) return null;
    if (w.reset_at != null && typeof w.reset_at !== 'number') return null;
    if (w.reset_after_seconds != null && (!Number.isSafeInteger(w.reset_after_seconds) || w.reset_after_seconds < 0)) return null;
    const resetsAt =
      typeof w.reset_at === 'number' ? w.reset_at * 1000 : typeof w.reset_after_seconds === 'number' ? now + w.reset_after_seconds * 1000 : null;
    if (resetsAt != null && !g.GaugeModel.validTime(resetsAt)) return null;
    const weekly = sec === 7 * 86400;
    const short = weekly ? 'Weekly' : sec ? g.GaugeModel.duration(sec * 1000) : 'Account';
    const base = short + ' limit';
    return {
      id: (prefix ? prefix + ':' : '') + id,
      label: prefix ? prefix + ' · ' + short : base,
      short,
      pct: w.used_percent,
      resetsAt,
      lenMs: sec ? sec * 1000 : null,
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
    for (const extra of Array.isArray(d?.additional_rate_limits) ? d.additional_rate_limits : []) {
      if (!extra || typeof (extra.limit_name || extra.metered_feature) !== 'string') continue;
      const r = extra.rate_limit || {};
      const name = extra.limit_name || extra.metered_feature || 'Extra';
      for (const [k, id] of [['primary_window', 'primary'], ['secondary_window', 'secondary']]) {
        const w = window_(r[k], id, now, name);
        if (w) out.push(w);
      }
    }
    return out;
  }

  async function readChatgpt(signal) {
    const started = Date.now();
    if ((await chrome.storage.local.get('chatgpt')).chatgpt?.retryAt > started) return;
    function save(patch) {
      if (signal.aborted) return;
      return g.GaugeObservations.update('chatgpt', c => started >= (c.attemptAt || 0) && { ...c, ...patch, attemptAt: started }, signal);
    }
    try {
      if (signal.aborted) return;
      const session = await g.GaugeProvider.json('/api/auth/session', { credentials: 'include' }, signal);
      signal.throwIfAborted();
      const token = session && session.accessToken;
      if (!token) throw Object.assign(new Error('signed out'), { status: 401 });
      const headers = { Authorization: 'Bearer ' + token, Accept: 'application/json' };
      const acct = /(?:^|; )_account=([^;]+)/.exec(document.cookie);
      if (acct && acct[1] && acct[1] !== 'personal') headers['ChatGPT-Account-Id'] = decodeURIComponent(acct[1]);
      const d = await g.GaugeProvider.json('/backend-api/wham/usage', { headers, credentials: 'include' }, signal);
      signal.throwIfAborted();
      const windows = parseWham(d, Date.now());
      await save({ windows, plan: d?.plan_type, quotaAt: Date.now(), error: null, retryAt: null, status: 'fresh' });
      if (!signal.aborted && windows[0] && g.GaugeHistory) g.GaugeHistory.record('chatgpt', windows[0].pct, signal);
    } catch (e) {
      if (signal.aborted) return;
      const signedOut = e.status === 401 || e.status === 403;
      await save(signedOut ? { windows: [], limits: [], plan: null, quotaAt: null, status: 'signed-out', error: 'Sign in to ChatGPT.' } :
        { status: 'error', retryAt: e.retryAt || null, error: 'Provider usage unavailable.' });
    }
  }

  let pending, lifetime;
  let lastAttempt = 0;
  function refreshChatgpt() {
    const signal = g.GaugeConsent?.signal;
    if (!signal || signal.aborted) return;
    if (lifetime !== signal) {
      lifetime = signal;
      pending = null;
      lastAttempt = 0;
    }
    if (!pending && Date.now() - lastAttempt >= 45000) {
      lastAttempt = Date.now();
      pending = readChatgpt(signal).finally(() => { if (lifetime === signal) pending = null; });
    }
    return pending;
  }

  g.GaugeChatgpt = { parseWham, refreshChatgpt };
})(globalThis);
