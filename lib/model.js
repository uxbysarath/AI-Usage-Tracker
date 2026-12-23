// Shared view model. Turns stored data into rows that the strip, popup and background all render.
(function (g) {
  const H = 3600e3;
  const NAMES = { claude: 'Claude', chatgpt: 'ChatGPT', gemini: 'Gemini' };
  const KEYS = ['claude', 'chatgpt', 'gemini'];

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
    if (!w.resetsAt || !w.lenMs || w.resetsAt <= now) return null;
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
    const pct = Math.max(0, Math.min(100, Math.round(w.pct)));
    return {
      id: w.id,
      label: w.label,
      short: w.short || w.label,
      value: pct + '%',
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
    const sends = (d.sends || []).filter((t) => now - t < 168 * H);
    return (COUNT_WINDOWS[key] || []).map(([id, label, short, ms], i) => {
      const inside = sends.filter((t) => now - t < ms);
      const n = inside.length;
      const row = { id, label, short, counted: true, count: n, pct: null, tone: 'ok', reset: null, resetsAt: null, pace: null, sub: '' };
      if (i === 0 && cap > 0) {
        row.pct = Math.min(100, Math.round((n / cap) * 100));
        row.tone = tone(row.pct);
        row.value = n + ' / ' + cap;
        if (n) row.sub = 'Next slot frees in ' + duration(Math.min(...inside) + ms - now);
      } else {
        row.value = n + (n === 1 ? ' msg' : ' msgs');
      }
      return row;
    });
  }

  const EMPTY = {
    claude: 'Open claude.ai once to start tracking.',
    chatgpt: 'Open chatgpt.com once to start tracking.',
    gemini: 'Open gemini.google.com and send a prompt to start counting.',
  };

  function service(key, d, settings, now) {
    const base = { key, name: NAMES[key], rows: [], extras: [] };
    if (!d) return { ...base, state: 'empty', message: EMPTY[key] };
    let rows = (d.windows || []).map((w) => mapWindow(w, now));
    let counted = false;
    if (!rows.length && d.sends && d.sends.length) {
      rows = countRows(key, d, settings, now);
      counted = true;
    }
    const extras = (d.limits || [])
      .filter((l) => !l.resetsAt || l.resetsAt > now)
      .map((l) => ({
        id: 'f:' + l.label,
        label: l.label,
        value: l.remaining + ' left',
        pct: null,
        tone: l.remaining <= 3 ? 'crit' : l.remaining <= 10 ? 'warn' : 'ok',
        sub: resetText(l.resetsAt, now),
      }));
    if (!rows.length) {
      return { ...base, extras, state: d.error ? 'error' : 'empty', message: d.error || EMPTY[key], updatedAt: d.updatedAt };
    }
    const first = rows[0];
    return {
      ...base,
      rows,
      extras,
      counted,
      plan: d.plan || null,
      state: d.error ? 'stale' : 'ok',
      message: d.error || '',
      note: counted ? 'Counted from prompts you send in this browser.' : '',
      pill: { text: first.value + ' · ' + first.short, tone: first.tone },
      primary: first,
      updatedAt: d.updatedAt,
    };
  }

  function all(data, settings, now) {
    now = now || Date.now();
    settings = settings || {};
    const out = {};
    for (const k of KEYS) out[k] = service(k, data && data[k], settings, now);
    return out;
  }

  g.GaugeModel = { all, service, duration, ago, tone, paceOf, NAMES, KEYS };
})(globalThis);
