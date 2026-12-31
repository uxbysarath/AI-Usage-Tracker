importScripts('lib/model.js', 'lib/provider.js', 'lib/history.js', 'lib/claude-usage.js', 'lib/activity.js');

const LEVELS = [75, 90, 100];
const KEYS = GaugeModel.KEYS;

chrome.alarms.get('refresh', (a) => {
  if (!a) chrome.alarms.create('refresh', { periodInMinutes: 1 });
});
// Prefer the page's same-origin session when a Claude tab is available.
let claudeRefresh;
async function refreshClaude() {
  if (claudeRefresh) return claudeRefresh;
  claudeRefresh = (async () => {
    const tabs = await chrome.tabs.query({url: 'https://claude.ai/*'});
    for (const tab of tabs) {
      try {
        if (await chrome.tabs.sendMessage(tab.id, {type: 'read-claude'})) return;
      } catch { /* The tab may still be loading or closing. */ }
    }
    await GaugeClaude.refreshClaude();
  })();
  try { await claudeRefresh; } finally { claudeRefresh = null; }
}
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'refresh') { sync(); refreshClaude(); }
});
let recordActivity;
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg?.type === 'activity') {
    recordActivity ||= GaugeActivity.recorder(chrome.storage.local);
    recordActivity(msg, sender).then(reply);
    return true;
  }
  if (msg?.type !== 'refresh-claude') return;
  refreshClaude().then(() => reply(true), () => reply(false));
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
  if (settings.alerts === false) return;
  const state = (await chrome.storage.local.get('alerted')).alerted || {};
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
  const data = await chrome.storage.local.get([...KEYS, 'settings']);
  const settings = data.settings || {};
  const all = GaugeModel.all(data, settings, Date.now());
  updateIcon(all);
  notify(all, settings);
}

chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'local' && KEYS.some((k) => c[k])) sync();
});
sync();
