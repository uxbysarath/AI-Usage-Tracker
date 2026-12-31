// Consent may change while a supported page remains open.
(function () {
  if (window.__gaugeMain) return;
  window.__gaugeMain = true;
  const host = location.hostname;
  const site = host === 'claude.ai' ? 'claude' : host === 'chatgpt.com' ? 'chatgpt' : 'gemini';
  GaugeConsent.onEnable(signal => {
    GaugeWidget.mount({ site, signal });
    if (site === 'claude') {
      const read = (msg, sender, reply) => {
        if (signal.aborted || msg?.type !== 'read-claude') return;
        Promise.resolve(GaugeClaude.refreshClaude()).then(() => reply(!signal.aborted), () => reply(false));
        return true;
      };
      chrome.runtime.onMessage.addListener(read);
      signal.addEventListener('abort', () => chrome.runtime.onMessage.removeListener(read));
    }
    if (site === 'gemini') return;
    function refresh() {
      if (signal.aborted) return;
      if (site === 'claude') chrome.runtime.sendMessage({type:'refresh-claude'}).catch(() => {});
      else GaugeChatgpt.refreshChatgpt();
    }
    const visible = () => document.visibilityState === 'visible' && refresh();
    const timer = setInterval(visible, 45000);
    signal.addEventListener('abort', () => clearInterval(timer));
    document.addEventListener('visibilitychange', visible, {signal});
    window.addEventListener('gauge-refresh', refresh, {signal});
    refresh();
  });
})();
