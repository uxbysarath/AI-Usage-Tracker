// Observe successful same-origin requests. Return the host's original fetch promise.
(function () {
  if (window.__gaugeHook) return;
  const site = { 'chatgpt.com': 'chatgpt', 'gemini.google.com': 'gemini' }[location.hostname];
  if (!site || window.dispatchEvent(new Event('gauge-hook-ready', {cancelable:true}))) return;
  // This file is only injected by the consent-checked worker. There is
  // deliberately no page event that can install or re-enable the hooks.
  const controller = new AbortController();
  const {signal} = controller;
  let restoreXHR;
  function stop() {
    controller.abort();
    if (window.fetch === wrapped) window.fetch = original;
    restoreXHR?.();
    delete window.__gaugeHook;
  }
  window.__gaugeHook = true;
  window.addEventListener('gauge-stop', stop, {once:true});
  const send = site === 'chatgpt' ? /^\/backend-api\/(f\/)?conversation$/ : /\/StreamGenerate\/?$/;
  const original = window.fetch;
  function emit(payload) {
    window.postMessage({ gauge: 1, site, ...payload }, location.origin);
  }
  function recordSend(startedAt) {
    const observation = { type: 'send', id: crypto.randomUUID(), t: Date.now() };
    if (site === 'gemini') observation.startedAt = startedAt;
    emit(observation);
  }

  // Gemini can stream a reply over XHR. Observe the completed request without
  // touching send(), request bodies, response content or the site's handlers.
  if (site === 'gemini' && window.XMLHttpRequest) {
    const proto = window.XMLHttpRequest.prototype;
    const open = proto.open;
    const starts = new WeakMap();
    function loaded(event) {
      if (!signal.aborted && event.isTrusted && this.status >= 200 && this.status < 300) recordSend(starts.get(this));
    }
    const wrappedOpen = function (method, url) {
      const result = open.apply(this, arguments);
      if (signal.aborted) return result;
      try {
        // A reused XHR can still have a listener from an aborted request.
        this.removeEventListener('load', loaded);
        if (String(method).toUpperCase() === 'POST') {
          const target = new URL(url, location.href);
          if (target.origin === location.origin && send.test(target.pathname)) {
            starts.set(this, Date.now());
            this.addEventListener('load', loaded, { once: true, signal });
          }
        }
      } catch {}
      return result;
    };
    proto.open = wrappedOpen;
    restoreXHR = () => { if (proto.open === wrappedOpen) proto.open = open; };
  }
  const wrapped = function (input, init) {
    const promise = original.apply(this, arguments);
    if (signal.aborted) return promise;
    try {
      const url = new URL(input?.url ?? input, location.href);
      if (url.origin !== location.origin) return promise;
      const method = String(init?.method ?? input?.method ?? 'GET').toUpperCase();
      if (method === 'POST' && send.test(url.pathname)) {
        const startedAt = Date.now();
        promise.then(res => { if (!signal.aborted && res.ok) recordSend(startedAt); }).catch(() => {});
      } else if (site === 'chatgpt' && /^\/backend-api\/(f\/)?conversation\/init$/.test(url.pathname)) {
        promise.then(async res => {
          if (signal.aborted || !res.ok) return;
          const data = await res.clone().json();
          if (signal.aborted || !Array.isArray(data?.limits_progress)) return;
          const limits = data.limits_progress.slice(0, 32).filter(l =>
            typeof l?.feature_name === 'string' && l.feature_name.length <= 80 &&
            Number.isSafeInteger(l.remaining) && l.remaining >= 0 &&
            (l.reset_after == null || (typeof l.reset_after === 'string' && Number.isFinite(Date.parse(l.reset_after)))))
            .map(l => ({ label: l.feature_name.replace(/_/g, ' ').trim(), remaining: l.remaining,
              resetsAt: l.reset_after == null ? null : Date.parse(l.reset_after) }));
          emit({ type: 'limits', limits, t: Date.now() });
        }).catch(() => {});
      }
    } catch {}
    return promise;
  };
  window.fetch = wrapped;
})();
