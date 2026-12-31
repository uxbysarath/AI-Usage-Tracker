importScripts('lib/consent.js', 'lib/model.js', 'lib/provider.js', 'lib/history.js', 'lib/claude-usage.js', 'lib/activity.js');

const LEVELS = [75, 90, 100];
const KEYS = GaugeModel.KEYS;

chrome.runtime.onInstalled.addListener(async ({reason}) => {
  if (reason !== 'install' && reason !== 'update') return;
  const {usageConsent} = await chrome.storage.local.get('usageConsent');
  if (typeof usageConsent !== 'boolean') chrome.tabs.create({url: chrome.runtime.getURL('popup/popup.html')});
});

let recordActivity, claudeRefresh;
function disabled() {
  chrome.alarms.clear('refresh');
  chrome.action.setTitle({title:'AI Usage Tracker'});
  recordActivity = claudeRefresh = null;
}
GaugeConsent.ready.then(() => { if (!GaugeConsent.signal) disabled(); });
GaugeConsent.onEnable(signal => {
  signal.addEventListener('abort', disabled);
  chrome.alarms.get('refresh', a => {
    if (!a && !signal.aborted) chrome.alarms.create('refresh', {periodInMinutes:1});
  });
  sync();
});

// Prefer the page's same-origin session when a Claude tab is available.
async function refreshClaude(signal) {
  if (signal.aborted) return;
  if (claudeRefresh) return claudeRefresh;
  claudeRefresh = (async () => {
    const tabs = await chrome.tabs.query({url: 'https://claude.ai/*'});
    for (const tab of tabs) {
      if (signal.aborted) return;
      try {
        if (await chrome.tabs.sendMessage(tab.id, {type: 'read-claude'})) return;
      } catch { /* The tab may still be loading or closing. */ }
    }
    if (!signal.aborted) await GaugeClaude.refreshClaude();
  })();
  try { await claudeRefresh; } finally { if (!signal.aborted) claudeRefresh = null; }
}

async function handle(msg, sender) {
  await GaugeConsent.ready;
  const signal = GaugeConsent.signal;
  if (!signal || (await chrome.storage.local.get('usageConsent')).usageConsent !== true || signal.aborted) return false;
  if (msg.type === 'start-hook') {
    if (!['https://chatgpt.com', 'https://gemini.google.com'].includes(sender.origin) ||
        sender.frameId !== 0 || !sender.documentId || !sender.tab) return false;
    await chrome.scripting.executeScript({
      target: {tabId:sender.tab.id, documentIds:[sender.documentId]},
      world: 'MAIN', injectImmediately: true, files: ['content/hook.js']
    });
    return !signal.aborted;
  }
  if (msg.type === 'activity') {
    recordActivity ||= GaugeActivity.recorder(chrome.storage.local, Date.now, signal);
    return recordActivity(msg, sender);
  }
  if (msg.type === 'alarm') sync();
  await refreshClaude(signal);
  return !signal.aborted;
}
chrome.alarms.onAlarm.addListener(a => {
  if (a.name === 'refresh') handle({type:'alarm'}).catch(() => {});
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!['activity','refresh-claude','start-hook'].includes(msg?.type)) return;
  handle(msg, sender).then(reply, () => reply(false));
  return true;
});

// The branded icon's tooltip reports each source separately.
function updateIcon(all) {
  const lines = ['AI Usage Tracker'];
  for (const key of KEYS) {
    const service = all[key];
    if (service.state === 'fresh' && service.primary) {
      lines.push(service.name + ' · ' + service.primary.label + ' · ' + service.primary.value);
    }
  }
  chrome.action.setTitle({title: lines.join('\n')});
}

// One notification per threshold per window; re-arms when the window resets or usage drops.
async function notify(all, settings) {
  const signal = GaugeConsent.signal; if (!signal) return;
  if (settings.alerts === false) return;
  const state = (await chrome.storage.local.get('alerted')).alerted || {};
  if (signal.aborted) return;
  let dirty = false;
  for (const k of KEYS) {
    const s = all[k];
    if (s.state !== 'fresh' || s.counted) continue;
    for (const w of s.rows) {
      if (w.pct === null) continue;
      const id = k + ':' + w.id;
      const prev = state[id] || { level: 0, resetsAt: null };
      let level = prev.level;
      if (prev.resetsAt && w.resetsAt && Math.abs(prev.resetsAt - w.resetsAt) > 90e3) level = 0;
      if (w.pct < LEVELS[0] - 5) level = 0;
      const reached = LEVELS.filter((l) => w.pct >= l).pop() || 0;
      if (reached > level) {
        chrome.notifications.create(id + ':' + reached, {
          type: 'basic',
          iconUrl: 'icons/128.png',
          title: s.name + ' ' + w.label.toLowerCase() + ' at ' + w.pct + '% used',
          message: reached >= 100 ? 'Limit reached. ' + (w.sub || '') : w.sub || 'Slow down or switch to another assistant.',
        });
        level = reached;
      }
      if (level !== prev.level || w.resetsAt !== prev.resetsAt) {
        state[id] = { level, resetsAt: w.resetsAt };
        dirty = true;
      }
    }
  }
  if (dirty) await chrome.storage.local.set({ alerted: state });
}

async function sync() {
  const signal = GaugeConsent.signal; if (!signal) return;
  const data = await chrome.storage.local.get([...KEYS, 'settings']);
  if (signal.aborted) return;
  const settings = data.settings || {};
  const all = GaugeModel.all(data, settings, Date.now());
  updateIcon(all);
  notify(all, settings);
}

chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'local' && KEYS.some((k) => c[k])) sync();
});
