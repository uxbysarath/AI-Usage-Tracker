// All content-script writers for a site use the same origin-scoped lock across tabs.
(function (g) {
  if (g.GaugeObservations) return;
  async function update(site, apply, signal = GaugeConsent.signal) {
    if (!signal || signal.aborted) return;
    return navigator.locks.request('ai-usage-tracker:' + site, async () => {
      if (signal.aborted) return;
      const current = (await chrome.storage.local.get(site))[site] || {};
      if (signal.aborted) return;
      const next = apply(current);
      if (next) await chrome.storage.local.set({ [site]: next });
    });
  }
  g.GaugeObservations = { update };
  const site = { 'chatgpt.com': 'chatgpt', 'gemini.google.com': 'gemini' }[location.hostname];
  if (!site) return;

  GaugeConsent.onEnable(observe);
  function observe(signal) {
    signal.addEventListener('abort', () => window.dispatchEvent(new Event('gauge-stop')));
    function record(id, t) {
      return update(site, c => {
        const now = Date.now();
        const sends = (Array.isArray(c.sends) ? c.sends : []).filter(item => {
          const at = typeof item === 'number' ? item : item?.t;
          return Number.isSafeInteger(at) && at <= now && now - at < 7 * 86400e3;
        });
        if (sends.some(item => item.id === id)) return;
        sends.push({id, t});
        return { ...c, sends, countAt: Math.max(c.countAt || 0, t) };
      });
    }

    // Gemini can change its transport independently of the composer. Pair a
    // trusted send with new reply controls, without reading either message.
    // The network and UI paths share a per-submit ID, even for a late XHR.
    const attempts = [];
    if (site === 'gemini' && typeof document !== 'undefined') {
      const editor = 'rich-textarea, .ql-editor[contenteditable="true"], [contenteditable="true"][role="textbox"], textarea';
      const send = 'button.send-button,button[data-test-id="send-button"],button[aria-label="Send message" i],button[aria-label="Send" i],.send-button-container button';
      const stop = 'button.stop-button,button[data-test-id="stop-button"],button[aria-label^="Stop response" i],button[aria-label^="Stop generating" i]';
      const question = 'user-query,[data-test-id="user-query"],.user-query-container';
      const answer = 'model-response,[data-test-id="model-response"],.model-response-container';
      const actions = 'message-actions,button[data-test-id="thumb-up-button"],button[aria-label="Good response" i],button[aria-label="Copy response" i]';
      const last = selector => {
        const nodes = document.querySelectorAll(selector);
        return nodes[nodes.length - 1];
      };
      const isResponding = () => {
        const button = document.querySelector(stop);
        return !!button && !button.disabled && button.checkVisibility({checkVisibilityCSS:true});
      };
      let timer;
      function cancel() {
        clearTimeout(timer);
        timer = null;
      }
      function begin() {
        if (isResponding()) return;
        const t = Date.now();
        // A single Enter can also trigger a click or a form submission.
        if (timer && t - attempts.at(-1).t < 350) return;
        cancel();
        const attempt = {id:crypto.randomUUID(), t};
        attempts.push(attempt);
        if (attempts.length > 32) attempts.shift();
        const path = location.pathname;
        const oldQuestion = last(question), oldAnswer = last(answer), oldActions = last(actions);
        const filled = document.querySelector('rich-textarea .ql-editor:not(.ql-blank)');
        let generating = false;
        function check() {
          const elapsed = Date.now() - t;
          if (signal.aborted || attempt.confirmed || elapsed > 120000 ||
              (/\/app\/[^/]+/.test(path) && location.pathname !== path)) return cancel();
          if (signal.aborted) return;
        const current = last(question), response = last(answer), controls = last(actions);
          const submitted = current && current !== oldQuestion;
          const cleared = filled && filled.classList.contains('ql-blank');
          const responding = isResponding();
          const newActions = controls && controls !== oldActions;
          const newAnswer = response && response !== oldAnswer &&
            response.querySelector('message-content, .markdown, structured-content-container');
          if (!responding && (newActions || ((submitted || cleared) && (newAnswer || generating)))) {
            cancel();
            record(attempt.id, t).catch(() => {});
            return;
          }
          generating ||= responding;
          if (!generating && !submitted && elapsed > 12000) return cancel();
          timer = setTimeout(check, elapsed < 3000 ? 200 : 500);
        }
        timer = setTimeout(check, 150);
      }
      window.addEventListener('keydown', e => {
        if (e.isTrusted && !e.repeat && !e.isComposing && !e.shiftKey && !e.altKey &&
            e.target.closest?.(editor) && e.key === 'Enter') begin();
      }, {capture:true, signal});
      window.addEventListener('click', e => {
        if (!e.isTrusted) return;
        if (e.target.closest?.(stop + ',a[href],nav,aside')) return cancel();
        if (e.target.closest?.(send)) begin();
      }, {capture:true, signal});
      window.addEventListener('submit', e => {
        if (e.isTrusted && e.target.querySelector?.(editor)) begin();
      }, {capture:true, signal});
      window.addEventListener('popstate', cancel, {signal});
      signal.addEventListener('abort', cancel);
    }

    window.addEventListener('message', e => {
      const d = e.data, now = Date.now();
      if (e.source !== window || e.origin !== location.origin || d?.gauge !== 1 || d.site !== site ||
          !Number.isSafeInteger(d.t) || d.t > now || now - d.t > 60000) return;
      if (d.type === 'send' && typeof d.id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(d.id)) {
        const attempt = Number.isSafeInteger(d.startedAt) && d.startedAt <= d.t &&
          attempts.findLast(a => a.t <= d.startedAt && d.startedAt - a.t < 15000);
        const observation = attempt || d;
        record(observation.id, observation.t).then(() => {
          if (attempt) attempt.confirmed = true;
        }).catch(() => {});
      } else if (site === 'chatgpt' && d.type === 'limits' && Array.isArray(d.limits) && d.limits.length <= 32) {
        const limits = d.limits.filter(l => typeof l?.label === 'string' && l.label.trim() && l.label.length <= 80 &&
          Number.isSafeInteger(l.remaining) && l.remaining >= 0 &&
          (l.resetsAt == null || (Number.isSafeInteger(l.resetsAt) && l.resetsAt > now)))
          .map(({label, remaining, resetsAt}) => ({label, remaining, resetsAt}));
        update(site, c => d.t >= (c.featuresAt || 0) && { ...c, limits, featuresAt: d.t }).catch(() => {});
      }
    }, {signal});
    // The page may be frozen or consent revoked during injection.
    window.addEventListener('gauge-hook-ready', e => e.preventDefault(), {signal});
    chrome.runtime.sendMessage({type:'start-hook'}).catch(() => {});
  }
})(globalThis);
