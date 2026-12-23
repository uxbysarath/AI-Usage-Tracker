// One isolated-world script for all three sites.
(function () {
  if (window.__gaugeMain) return;
  window.__gaugeMain = true;

  const host = location.hostname;
  const site = host === 'claude.ai' ? 'claude' : host === 'chatgpt.com' ? 'chatgpt' : 'gemini';
  const WEEK = 7 * 24 * 3600e3;

  GaugeWidget.mount({ site });

  // Counting for sites without a readable usage endpoint (and as a fallback for ChatGPT).
  async function update(key, fn) {
    const cur = (await chrome.storage.local.get(key))[key] || { sends: [], limits: [] };
    await chrome.storage.local.set({ [key]: fn(cur) });
  }
  const humanize = (k) => String(k || 'Limit').replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (e.source !== window || !d || d.gauge !== 1 || d.site !== site) return;
    if (d.type === 'send' && typeof d.t === 'number') {
      update(site, (c) => ({ ...c, sends: (c.sends || []).filter((t) => d.t - t < WEEK).concat(d.t).slice(-5000), updatedAt: Date.now() }));
    } else if (d.type === 'limits' && Array.isArray(d.limits)) {
      const limits = d.limits
        .filter((l) => l && typeof l.remaining === 'number')
        .map((l) => ({ label: humanize(l.feature_name), remaining: l.remaining, resetsAt: l.reset_after ? Date.parse(l.reset_after) || null : null }));
      update(site, (c) => ({ ...c, limits, updatedAt: Date.now() }));
    }
  });

  const refresh = site === 'claude' ? GaugeClaude.refreshClaude : site === 'chatgpt' ? GaugeChatgpt.refreshChatgpt : null;
  if (refresh) {
    refresh();
    setInterval(() => document.visibilityState === 'visible' && refresh(), 45000);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && refresh());
    window.addEventListener('gauge-refresh', refresh);
  }
})();
