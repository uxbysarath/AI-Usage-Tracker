// Shared view model. Turns stored data into rows that the strip, popup and background all render.
(function (g) {
  const H = 3600e3;
  const NAMES = { claude: 'Claude', chatgpt: 'ChatGPT', gemini: 'Gemini' };
  const KEYS = ['claude', 'chatgpt', 'gemini'];

  const validPct = p => Number.isFinite(p) && p >= 0 && p <= 100;
  const validTime = t => Number.isSafeInteger(t) && t > 0 && t <= 8640000000000000;
  const recent = (t, now) => validTime(t) && t <= now && now - t <= 3 * 60000;
  const sendTime = item => typeof item === 'number' ? item : item?.t;
  const tone = (p) => (p >= 90 ? 'crit' : p >= 70 ? 'warn' : 'ok');

  function duration(ms) {
    if (ms <= 0) return 'now';
    const m = Math.max(1, Math.round(ms / 60000));
    if (m < 60) return m + 'm';
    const h = Math.floor(m / 60);
    if (h < 24) return h + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '');
    const d = Math.floor(h / 24);
    return d + 'd' + (h % 24 ? ' ' + (h % 24) + 'h' : '');
  }

  function ago(ts, now) {
    if (!ts) return '';
    return now - ts < 45000 ? 'just now' : duration(now - ts) + ' ago';
  }

  const resetText = (at, now) => (!at ? '' : at <= now ? 'Resetting' : 'Resets in ' + duration(at - now));

  // Pace: where you are in the window vs how much you have used. Forecast needs ~12 min of data.
  function paceOf(w, now) {
    if (!validPct(w.pct) || !validTime(w.resetsAt) || !Number.isFinite(w.lenMs) || w.lenMs <= 0 || w.resetsAt <= now) return null;
    const start = w.resetsAt - w.lenMs;
    const used = now - start;
    if (used <= 0) return null;
    const elapsed = Math.min(1, used / w.lenMs);
    const out = { elapsed, status: w.pct <= elapsed * 100 + 5 ? 'on' : 'ahead', forecastMs: null };
    if (used >= 12 * 60e3 && w.pct >= 3 && w.pct < 100) {
      const left = ((100 - w.pct) / w.pct) * used;
      if (now + left < w.resetsAt) out.forecastMs = left;
    }
    return out;
  }

  function mapWindow(w, now) {
    const pct = w.pct;
    const left = 100 - pct;
    return {
      id: w.id,
      label: w.label,
      short: w.short || w.label,
      source: 'provider', fill: left,
      value: (left > 0 && left < 1 ? '<1' : Number(left.toFixed(1))) + '% left',
      pct,
      tone: tone(pct),
      sub: resetText(w.resetsAt, now),
      reset: w.resetsAt && w.resetsAt > now ? duration(w.resetsAt - now) : null,
      resetsAt: w.resetsAt || null,
      pace: paceOf({ ...w, pct }, now),
    };
  }

  const COUNT_WINDOWS = {
    chatgpt: [['3h', 'Last 3 hours', '3h', 3 * H], ['24h', 'Last 24 hours', '24h', 24 * H], ['7d', 'Last 7 days', '7d', 168 * H]],
    gemini: [['5h', 'Last 5 hours', '5h', 5 * H], ['24h', 'Last 24 hours', '24h', 24 * H], ['7d', 'Last 7 days', '7d', 168 * H]],
  };

  function countRows(key, d, settings, now) {
    const cap = Number(settings.caps && settings.caps[key]) || 0;
    const sends = d.sends.map(sendTime).filter(t => validTime(t) && t <= now && now - t < 168 * H);
    return (COUNT_WINDOWS[key] || []).map(([id, label, short, ms], i) => {
      const inside = sends.filter((t) => now - t < ms);
      const n = inside.length;
      const row = { id, label, short, counted: true, count: n, pct: null, tone: 'ok', reset: null, resetsAt: null, pace: null, sub: '' };
      row.source = 'local';
      row.label = 'This browser · ' + short;
      if (i === 0 && Number.isSafeInteger(cap) && cap > 0) {
        row.pct = Math.min(100, (n / cap) * 100);
        row.tone = tone(row.pct);
        row.source = 'target';
        row.target = cap;
        row.label = 'Personal target · ' + short;
        row.fill = 100 - row.pct;
        row.value = Math.max(0, cap - n) + ' prompts to target';
        row.sub = 'This browser · ' + n + ' of ' + cap;
        if (n >= cap) row.sub += ' · Next slot in ' + duration(inside.slice().sort((a, b) => a - b)[n - cap] + ms - now);
      } else {
        row.value = n + ' sent';
      }
      return row;
    });
  }

  const EMPTY = {
    claude: 'Open claude.ai once to start tracking.',
    chatgpt: 'Open chatgpt.com once to start tracking.',
    gemini: 'No sends detected in this browser yet. The tracker counts new sends without reading chat history.',
  };

  function service(key, d, settings, now) {
    const base = { key, name: NAMES[key], rows: [], extras: [] };
    if (!d) return { ...base, state: 'unavailable', message: EMPTY[key] };
    const stamp = d.quotaAt ?? (key === 'claude' ? d.updatedAt : null);
    const stored = Array.isArray(d.windows) ? d.windows : [];
    const fresh = !d.error && d.status !== 'signed-out' && d.status !== 'error' && recent(stamp, now);
    const rows = fresh ? stored.filter(w => w && validPct(w.pct) && typeof w.label === 'string' && w.label.trim() &&
      (w.lenMs == null || (Number.isSafeInteger(w.lenMs) && w.lenMs > 0)) &&
      (w.resetsAt == null || (validTime(w.resetsAt) && w.resetsAt > now))).map(w => {
      const row = mapWindow(w, now);
      if (key === 'claude' && w.id === 'five_hour' && !row.reset) {
        row.sub = row.pct === 0 ? 'Resets 5h after the first message' : 'Session reset time unavailable';
      }
      if (key === 'chatgpt' && ['primary','secondary'].includes(w.id)) {
        row.label = 'Codex account · ' + (w.lenMs === 7 * 24 * H ? 'Weekly' : (w.lenMs ? duration(w.lenMs) : 'Reported limit'));
      }
      if (key === 'claude' && !['five_hour','seven_day','seven_day_opus','seven_day_sonnet','seven_day_fable','extra'].includes(w.id)) {
        row.label = 'Additional limit · ' + w.label;
      }
      return row;
    }) : [];
    let state = 'fresh', message = '';
    if (d.status === 'signed-out' || /^Sign in/.test(d.error || '')) {
      state = 'signed-out';
      message = 'Sign in to ' + NAMES[key] + ' to see limits.';
    } else if (d.error || d.status === 'error' || (stored.length && !rows.length)) {
      state = stored.length ? 'stale' : 'error';
      message = stored.length ? 'Last quota reading is stale.' : 'Provider usage unavailable.';
    }
    const extras = key === 'chatgpt' && state === 'fresh' && recent(d.featuresAt, now) && Array.isArray(d.limits)
      ? d.limits.filter(l => l && typeof l.label === 'string' && l.label.trim() && Number.isSafeInteger(l.remaining) && l.remaining >= 0 &&
          (l.resetsAt == null || (validTime(l.resetsAt) && l.resetsAt > now))).map(l => ({
          id: 'f:' + l.label, source: 'feature', label: l.label, short: l.label, value: l.remaining + ' left',
          pct: null, tone: l.remaining <= 3 ? 'crit' : 'ok', sub: resetText(l.resetsAt, now)
        })) : [];
    if (!rows.length && key !== 'claude' && Array.isArray(d.sends) && d.sends.some(item => validTime(sendTime(item)) && sendTime(item) <= now)) {
      rows.push(...countRows(key, d, settings, now));
    }
    if (!rows.length && extras.length) rows.push(extras.shift());
    if (!rows.length && !message) {
      state = 'unavailable';
      message = key === 'gemini' ? EMPTY[key] : 'Provider usage unavailable.';
    }
    const primary = rows[0];
    const counted = !!primary?.counted;
    return { ...base, rows, extras, primary, counted, state, message,
      updatedAt: counted ? d.countAt : primary?.source === 'feature' ? d.featuresAt : stamp,
      plan: typeof d.plan === 'string' && fresh ? d.plan : null,
      note: counted ? 'This browser only.' : key === 'chatgpt' ? 'Account/Codex limits may differ from this chat model.' : '',
      pill: primary && { text: primary.value + ' · ' + primary.label, tone: primary.tone }
    };
  }

  function all(data, settings, now) {
    now = now || Date.now();
    settings = settings || {};
    const out = {};
    for (const k of KEYS) out[k] = service(k, data && data[k], settings, now);
    return out;
  }

  g.GaugeModel = { all, service, duration, ago, tone, paceOf, validPct, validTime, sendTime, NAMES, KEYS };
})(globalThis);
