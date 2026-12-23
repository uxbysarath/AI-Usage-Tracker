const $ = (s) => document.querySelector(s);
const main = $('#main');
const KEYS = GaugeModel.KEYS;
const SITES = { claude: 'https://claude.ai/', chatgpt: 'https://chatgpt.com/', gemini: 'https://gemini.google.com/' };
const HOSTS = { claude: 'claude.ai', chatgpt: 'chatgpt.com', gemini: 'gemini.google.com' };
const NS = 'http://www.w3.org/2000/svg';
let data = {};

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function sparkline(samples) {
  const now = Date.now();
  const span = 7 * 86400e3;
  const pts = samples.filter((s) => now - s[0] < span).map((s) => [((s[0] - (now - span)) / span) * 100, 28 - (s[1] / 100) * 26]);
  if (pts.length < 6) return null;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 30');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'spark');
  const line = 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L');
  const area = document.createElementNS(NS, 'path');
  area.setAttribute('class', 'a');
  area.setAttribute('d', line + ' L' + pts[pts.length - 1][0].toFixed(1) + ' 30 L' + pts[0][0].toFixed(1) + ' 30 Z');
  const s = document.createElementNS(NS, 'path');
  s.setAttribute('class', 's');
  s.setAttribute('d', line);
  svg.append(area, s);
  return svg;
}

function rowEl(r) {
  const row = el('div', 'row');
  const l = el('div', 'l');
  l.append(el('span', '', r.label), el('b', r.pct !== null && r.tone !== 'ok' ? r.tone : '', r.value));
  row.append(l);
  if (r.pct !== null && r.pct !== undefined) {
    const bar = el('div', 'bar');
    const f = el('i', r.tone === 'ok' ? '' : r.tone);
    f.style.width = r.pct + '%';
    bar.append(f);
    if (r.pace) {
      const u = el('u');
      u.style.left = Math.round(r.pace.elapsed * 100) + '%';
      bar.append(u);
    }
    row.append(bar);
  }
  const sub = el('div', 'sub');
  if (r.sub) sub.append(el('span', '', r.sub));
  if (r.pace) sub.append(el('span', r.pace.status, r.pace.status === 'on' ? 'On track' : 'Ahead of pace'));
  if (r.pace && r.pace.forecastMs) sub.append(el('span', 'fc', '⏳ Limit in ~' + GaugeModel.duration(r.pace.forecastMs)));
  if (sub.childNodes.length) row.append(sub);
  return row;
}

function serviceEl(s, hist) {
  const box = el('section', 'svc' + (s.rows.length ? '' : ' empty'));
  const h = el('div', 'sh');
  const title = s.name + (s.plan ? ' · ' + s.plan.charAt(0).toUpperCase() + s.plan.slice(1) : '');
  h.append(el('h2', '', title), el('span', '', s.updatedAt ? GaugeModel.ago(s.updatedAt, Date.now()) : ''));
  box.append(h);
  if (!s.rows.length) {
    box.append(el('div', 'msg' + (s.state === 'error' ? ' err' : ''), s.message));
    const go = el('button', 'go', 'Open ' + HOSTS[s.key]);
    go.onclick = () => chrome.tabs.create({ url: SITES[s.key] });
    box.append(go);
    return box;
  }
  const spark = hist && sparkline(hist);
  s.rows.forEach((r) => box.append(rowEl(r)));
  s.extras.forEach((r) => box.append(rowEl(r)));
  if (spark) {
    box.append(el('div', 'cap', 'Session usage, last 7 days'));
    box.append(spark);
  }
  if (s.message) box.append(el('div', 'msg err', s.message));
  else if (s.note) box.append(el('div', 'msg', s.note));
  return box;
}

function bestPick(all) {
  const live = KEYS.map((k) => all[k]).filter((s) => s.primary && s.primary.pct !== null);
  if (live.length < 2) return '';
  live.sort((a, b) => a.primary.pct - b.primary.pct);
  const top = live[0];
  return top.primary.pct <= 50 ? top.name + ' has the most room' : '';
}

function render() {
  const settings = Object.assign({ display: 'inline', alerts: true, caps: {} }, data.settings);
  const all = GaugeModel.all(data, settings, Date.now());
  main.replaceChildren();
  // Services with data first, empty ones last.
  const order = KEYS.slice().sort((a, b) => (all[b].rows.length ? 1 : 0) - (all[a].rows.length ? 1 : 0));
  for (const k of order) main.append(serviceEl(all[k], data.hist && data.hist[k]));
  $('#best').textContent = bestPick(all);
  $('#display').value = settings.display;
  $('#alerts').checked = settings.alerts !== false;
  for (const k of ['chatgpt', 'gemini']) if (document.activeElement !== $('#cap-' + k)) $('#cap-' + k).value = (settings.caps && settings.caps[k]) || '';
}

async function load() {
  data = await chrome.storage.local.get([...KEYS, 'settings', 'hist']);
  render();
}

async function save(patch) {
  const cur = (await chrome.storage.local.get('settings')).settings || {};
  await chrome.storage.local.set({ settings: { ...cur, ...patch } });
}
$('#display').onchange = (e) => save({ display: e.target.value });
$('#alerts').onchange = (e) => save({ alerts: e.target.checked });
for (const k of ['chatgpt', 'gemini']) {
  $('#cap-' + k).onchange = async (e) => {
    const cur = (await chrome.storage.local.get('settings')).settings || {};
    await save({ caps: { ...(cur.caps || {}), [k]: Math.max(0, Math.floor(Number(e.target.value) || 0)) } });
  };
}

chrome.storage.onChanged.addListener(load);
chrome.runtime.sendMessage({ type: 'refresh-claude' }).catch(() => {});
setInterval(render, 30000);
load();
