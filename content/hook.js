// Runs in the page's own JS world so it can see the site's fetch calls. Reports counts only, never message text.
(function () {
  if (window.__gaugeHook) return;
  window.__gaugeHook = true;
  const host = location.hostname;
  const site = host === 'chatgpt.com' ? 'chatgpt' : host === 'gemini.google.com' ? 'gemini' : null;
  if (!site) return;
  const SEND = site === 'chatgpt' ? /^\/backend-api\/(f\/)?conversation$/ : /\/StreamGenerate$/;
  const realFetch = window.fetch;

  function pathOf(input) {
    try {
      const u = typeof input === 'string' ? input : input && input.url ? input.url : String(input);
      return new URL(u, location.href).pathname;
    } catch (e) {
      return '';
    }
  }

  window.fetch = function (input, init) {
    let path = '';
    try {
      path = pathOf(input);
      const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      if (method === 'POST' && SEND.test(path)) window.postMessage({ gauge: 1, type: 'send', site, t: Date.now() }, location.origin);
    } catch (e) {}

    const p = realFetch.apply(this, arguments);
    if (site === 'chatgpt' && path.endsWith('/conversation/init')) {
      p.then((res) =>
        res
          .clone()
          .json()
          .then((j) => {
            if (j && Array.isArray(j.limits_progress)) window.postMessage({ gauge: 1, type: 'limits', site, limits: j.limits_progress }, location.origin);
          })
      ).catch(() => {});
    }
    return p;
  };
})();
