// Keeps ~7 days of usage samples per service so the popup can draw a trend.
(function (g) {
  const KEEP = 7 * 86400e3;
  const GAP = 10 * 60e3;

  async function record(key, pct, signal) {
    if (!signal || signal.aborted || typeof pct !== 'number') return;
    const now = Date.now();
    const hist = (await chrome.storage.local.get('hist')).hist || {};
    if (signal.aborted) return;
    const arr = hist[key] || [];
    const last = arr[arr.length - 1];
    const v = Math.round(pct);
    if (last && now - last[0] < GAP && Math.abs(last[1] - v) < 1) return;
    arr.push([now, v]);
    hist[key] = arr.filter((s) => now - s[0] < KEEP).slice(-1100);
    await chrome.storage.local.set({ hist });
  }

  g.GaugeHistory = { record };
})(globalThis);
