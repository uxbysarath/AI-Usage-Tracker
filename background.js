importScripts('lib/model.js', 'lib/history.js', 'lib/claude-usage.js');

const COLORS = { ok: '#2d9d6b', warn: '#d48a14', crit: '#d5483a' };
const LEVELS = [75, 90, 100];
const KEYS = GaugeModel.KEYS;

chrome.alarms.get('refresh', (a) => {
  if (!a) chrome.alarms.create('refresh', { periodInMinutes: 1 });
});
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === 'refresh') GaugeClaude.refreshClaude();
});
chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'refresh-claude') GaugeClaude.refreshClaude();
});

// Toolbar icon becomes a ring showing the highest limit across services.
function ring(size, pct, color) {
  const c = new OffscreenCanvas(size, size);
  const x = c.getContext('2d');
  const lw = size * 0.2;
  const r = size / 2 - lw / 2 - 0.5;
  x.lineWidth = lw;
  x.lineCap = 'round';
  x.strokeStyle = 'rgba(130,130,130,.4)';
  x.beginPath();
  x.arc(size / 2, size / 2, r, 0, Math.PI * 2);
  x.stroke();
  if (pct > 0) {
    x.strokeStyle = color;
    x.beginPath();
    x.arc(size / 2, size / 2, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.min(pct, 100)) / 100);
    x.stroke();
  }
  return x.getImageData(0, 0, size, size);
}

function updateIcon(all) {
  const lines = [];
  let worst = null;
  for (const k of KEYS) {
    const s = all[k];
    if (!s.primary) continue;
    lines.push(s.name + ': ' + s.primary.value + ' · ' + s.primary.short);
    if (s.primary.pct !== null && (!worst || s.primary.pct > worst.pct)) worst = s.primary;
  }
  chrome.action.setTitle({ title: lines.length ? 'AI Usage Tracker\n' + lines.join('\n') : 'AI Usage Tracker' });
  if (worst) chrome.action.setIcon({ imageData: { 16: ring(16, worst.pct, COLORS[worst.tone]), 32: ring(32, worst.pct, COLORS[worst.tone]) } });
  else chrome.action.setIcon({ path: { 16: 'icons/16.png', 48: 'icons/48.png', 128: 'icons/128.png' } });
}

// One notification per threshold per window; re-arms when the window resets or usage drops.
async function notify(all, settings) {
  if (settings.alerts === false) return;
  const state = (await chrome.storage.local.get('alerted')).alerted || {};
  let dirty = false;
  for (const k of KEYS) {
    const s = all[k];
    if (s.counted) continue;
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
          title: s.name + ' ' + w.label.toLowerCase() + ' at ' + w.pct + '%',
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
