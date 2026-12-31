// One isolated-world script for all three sites.
(function () {
  if (window.__gaugeMain) return;
  window.__gaugeMain = true;

  const host = location.hostname;
  const site = host === 'claude.ai' ? 'claude' : host === 'chatgpt.com' ? 'chatgpt' : 'gemini';
  GaugeWidget.mount({ site });
  if (site === 'claude') chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (msg?.type !== 'read-claude') return;
    Promise.resolve(GaugeClaude.refreshClaude()).then(() => reply(true), () => reply(false));
    return true;
  });
  const refresh = site === 'claude' ? () => chrome.runtime.sendMessage({type:'refresh-claude'}).catch(() => {}) :
    site === 'chatgpt' ? GaugeChatgpt.refreshChatgpt : null;
  if (refresh) {
    refresh();
    setInterval(() => document.visibilityState === 'visible' && refresh(), 45000);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && refresh());
    window.addEventListener('gauge-refresh', refresh);
  }
})();
