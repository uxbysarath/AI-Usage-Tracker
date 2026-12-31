// Preserve HTTP status and Retry-After so polling can wait across tab/worker restarts.
(function (g) {
  async function json(url, options, signal = g.GaugeConsent?.signal) {
    if (!signal || signal !== g.GaugeConsent?.signal || signal.aborted) throw new Error('Usage disabled');
    const response = await fetch(url, { ...options, signal });
    signal.throwIfAborted();
    if (response.ok) return response.json();
    const error = Object.assign(new Error('HTTP ' + response.status), { status: response.status });
    if (response.status === 429 || response.status === 503) {
      const header = response.headers.get('Retry-After')?.trim();
      const time = /^\d+$/.test(header) ? Date.now() + Number(header) * 1000 : Date.parse(header);
      error.retryAt = Math.max(Date.now() + 60000, Number.isFinite(time) ? time : 0);
    }
    throw error;
  }
  g.GaugeProvider = { json };
})(globalThis);
