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
  const recent = samples.filter(s => Array.isArray(s) && s[0] <= now && now - s[0] < span && GaugeModel.validPct(s[1]));
  const pts = recent.map((s) => [((s[0] - (now - span)) / span) * 100, 28 - (s[1] / 100) * 26]);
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
  svg.setAttribute('aria-hidden', 'true');
  const values = recent.map(s => s[1]);
  return {svg, summary: 'Recorded usage, last 7 days · ' + Math.min(...values) + '–' + Math.max(...values) + '% used'};

}

function rowEl(r) {
  const row = el('div', 'row');
  const l = el('div', 'l');
  l.append(el('span', '', r.label), el('b', r.pct !== null && r.tone !== 'ok' ? r.tone : '', r.value));
  row.append(l);
  if (r.pct !== null && r.pct !== undefined) {
    const bar = el('div', 'bar');
    bar.setAttribute('aria-hidden', 'true');
    const f = el('i', r.tone === 'ok' ? '' : r.tone);
    f.style.width = r.fill + '%';
    bar.append(f);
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
    go.id = 'open-' + s.key;
    go.onclick = () => chrome.tabs.create({ url: SITES[s.key] });
    box.append(go);
    return box;
  }
  const spark = hist && sparkline(hist);
  s.rows.forEach((r) => box.append(rowEl(r)));
  s.extras.forEach((r) => box.append(rowEl(r)));
  if (spark) {
    box.append(el('div', 'cap', spark.summary));
    box.append(spark.svg);
  }
  if (s.message) box.append(el('div', 'msg err', s.message));
  else if (s.note) box.append(el('div', 'msg', s.note));
  return box;
}

function render() {
  const settings = Object.assign({ display: 'inline', alerts: true, caps: {} }, data.settings);
  const all = GaugeModel.all(data, settings, Date.now());
  const focusedSite = main.contains(document.activeElement) && document.activeElement.id;
  main.replaceChildren();
  // Services with data first, empty ones last.
  const order = KEYS.slice().sort((a, b) => (all[b].rows.length ? 1 : 0) - (all[a].rows.length ? 1 : 0));
  for (const k of order) main.append(serviceEl(all[k], data.hist && data.hist[k]));
  if (focusedSite) document.getElementById(focusedSite)?.focus();
  $('#display').value = settings.display;
  $('#alerts').checked = settings.alerts !== false;
  for (const k of ['chatgpt', 'gemini']) if (document.activeElement !== $('#cap-' + k)) $('#cap-' + k).value = (settings.caps && settings.caps[k]) || '';
}

async function load() {
  const signal = GaugeConsent.signal;
  if (!signal) return;
  const result = await chrome.storage.local.get([...KEYS, 'settings', 'hist']);
  if (signal.aborted) return;
  data = result;
  render();
}

async function save(patch) {
  const cur = (await chrome.storage.local.get('settings')).settings || {};
  await chrome.storage.local.set({ settings: { ...cur, ...patch } });
}
$('#reset-position').onclick = () => chrome.storage.local.set(Object.fromEntries(KEYS.map(k => ['pos:' + k, {right:16,bottom:16}])));
$('#display').onchange = (e) => save({ display: e.target.value });
$('#alerts').onchange = (e) => save({ alerts: e.target.checked });
for (const k of ['chatgpt', 'gemini']) {
  $('#cap-' + k).onchange = async (e) => {
    const cur = (await chrome.storage.local.get('settings')).settings || {};
    await save({ caps: { ...(cur.caps || {}), [k]: Math.max(0, Math.floor(Number(e.target.value) || 0)) } });
  };
}

function showChoice(choice) {
  $('#consent').hidden = choice === true;
  $('#consent h1').textContent = choice === false ? 'Usage tracking is off' : 'Enable usage tracking?';
  $('#decline').hidden = choice === false;
  main.hidden = $('footer').hidden = choice !== true;
}

async function choose(enabled) {
  // A legacy or paused clock always needs its own explicit start or resume.
  const {activityMode} = await chrome.storage.local.get('activityMode');
  const patch = {usageConsent:enabled};
  if (activityMode?.enabled) patch.activityMode = {...activityMode, enabled:false};
  await chrome.storage.local.set(patch);
}
$('#enable').onclick = () => choose(true);
$('#decline').onclick = () => choose(false);
$('#disable').onclick = () => choose(false);
let changed = false;
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes.usageConsent) {
    changed = true;
    showChoice(changes.usageConsent.newValue);
  }
  if (Object.keys(changes).some(k => KEYS.includes(k) || k === 'settings' || k === 'hist')) load();
});
chrome.storage.local.get('usageConsent').then(({usageConsent}) => {
  if (!changed) showChoice(usageConsent);
});
GaugeConsent.onEnable(signal => {
  const clock = GaugeClock.mount($('#clock'), signal);
  $('#activity').addEventListener('toggle', e => e.target.open ? clock.open() : clock.close(), {signal});
  chrome.runtime.sendMessage({type:'refresh-claude'}).catch(() => {});
  const timer = setInterval(render, 30000);
  signal.addEventListener('abort', () => {
    clearInterval(timer);
    clock.close();
    $('#activity').open = false;
    $('#clock').replaceChildren();
    main.replaceChildren();
    data = {};
  });
  load();
});
