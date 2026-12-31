// Each grant has a distinct lifetime. Missing, malformed and legacy state are off.
(function (g) {
  if (g.GaugeConsent) return;
  const starts = new Set();
  let current, revision = 0, suspended = false;
  function change(value) {
    revision++;
    if (value !== true || suspended) {
      const previous = current;
      current = null;
      previous?.abort();
    } else if (!current) {
      current = new AbortController();
      for (const start of starts) start(current.signal);
    }
  }
  async function read() {
    const token = ++revision;
    try {
      const {usageConsent} = await chrome.storage.local.get('usageConsent');
      if (token === revision) change(usageConsent);
    } catch {
      if (token === revision) change(false);
    }
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.usageConsent) change(changes.usageConsent.newValue);
  });
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => { suspended = true; change(false); });
    window.addEventListener('pageshow', e => {
      if (e.persisted) { suspended = false; read(); }
    });
  }
  g.GaugeConsent = {
    ready: read(),
    get signal() { return current?.signal; },
    onEnable(start) {
      starts.add(start);
      if (current) start(current.signal);
    },
  };
})(globalThis);
