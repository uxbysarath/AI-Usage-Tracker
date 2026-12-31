// The clock uses local calendar dates. Travel never rebuckets a previously recorded day.
(function (g) {
  const sites = { 'https://claude.ai': 'claude', 'https://chatgpt.com': 'chatgpt', 'https://gemini.google.com': 'gemini' };
  const periodNames = { day: 'Today', week: 'This week', month: 'This month', year: 'This year' };
  const beat = 5000, maxGap = 7500, idle = 30000;
  const pad = n => String(n).padStart(2, '0');
  function dayKey(date) {
    return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
  }

  function addTime(days, site, start, end) {
    while (start < end) {
      const date = new Date(start);
      const key = dayKey(date);
      const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1).getTime();
      const until = Math.min(midnight, end);
      const totals = days[key] ||= {};
      totals[site] = (totals[site] || 0) + until - start;
      start = until;
    }
  }

  function recap(days, period, now = new Date()) {
    const first = new Date(now);
    if (period === 'week') first.setDate(first.getDate() - (first.getDay() + 6) % 7);
    if (period === 'month') first.setDate(1);
    if (period === 'year') first.setMonth(0, 1);
    const from = dayKey(first), to = dayKey(now);
    const totals = { claude: 0, chatgpt: 0, gemini: 0 };
    for (const [day, values] of Object.entries(days)) {
      if (day < from || day > to) continue;
      for (const site of Object.keys(totals)) totals[site] += values[site] || 0;
    }
    return { from, to, totals, total: Object.values(totals).reduce((a, b) => a + b, 0) };
  }

  function exportData(since, days) {
    const dailyMs = {};
    for (const [date, row] of Object.entries(days)) {
      if (!/^\d{4}-\d\d-\d\d$/.test(date)) continue;
      dailyMs[date] = {};
      for (const site of Object.values(sites)) {
        if (Number.isSafeInteger(row[site]) && row[site] > 0) dailyMs[date][site] = row[site];
      }
    }
    return { coverage: 'Browser activity estimate · this browser only', since, dailyMs };
  }

  // All tabs and all control changes share this worker queue. A restart loses the
  // baselines by design. No wall-clock time is inferred from persisted totals.
  function recorder(storage, now = Date.now, signal) {
    let pending = Promise.resolve(), paid = [], changedAt = 0;
    const previous = new Map();
    async function apply(msg, sender, received) {
      if (signal?.aborted) return false;
      const site = sites[sender.origin];
      const popup = sender.url === chrome.runtime.getURL('popup/popup.html');
      if (!popup && (!site || sender.frameId !== 0 || !sender.tab?.active)) return false;
      const { activityMode: mode } = await storage.get('activityMode');
      if (signal?.aborted) return false;
      if (msg.action !== 'beat') {
        let next;
        if (msg.action === 'enable' && !mode) next = { enabled: true, since: dayKey(new Date(received)) };
        else if (msg.action === 'pause' && mode?.enabled) next = { ...mode, enabled: false };
        else if (msg.action === 'resume' && mode && !mode.enabled) next = { ...mode, enabled: true };
        else if (msg.action === 'clear') next = null;
        else return false;
        previous.clear();
        paid = [];
        changedAt = received;
        await storage.set(next ? { activityMode: next } : { activityMode: null, activityDays: {} });
        return true;
      }

      const { at, from } = msg;
      if (popup || !mode?.enabled || !Number.isSafeInteger(at) || !Number.isSafeInteger(from) ||
          at < changedAt || at > received || received - at > 1500 || from > at || at - from > maxGap) return false;
      const id = sender.tab.id + ':' + sender.documentId;
      const last = previous.get(id);
      if (last && at <= last.at) return false;
      for (const [key, sample] of previous) if (received - sample.at > maxGap + 1500) previous.delete(key);
      previous.set(id, { site, at });
      if (last?.site !== site || last.at !== from || from === at) return true;
      // Subtract even out-of-order overlaps. Retain only the short horizon in
      // which another valid heartbeat could overlap a committed interval.
      paid = paid.filter(([, end]) => end > received - maxGap - 1500);
      let cursor = from;
      const gaps = [];
      for (const [start, end] of paid) {
        if (start >= at) break;
        if (start > cursor) gaps.push([cursor, start]);
        cursor = Math.max(end, cursor);
      }
      if (cursor < at) gaps.push([cursor, at]);
      if (!gaps.length) return true;
      const { activityDays = {} } = await storage.get('activityDays');
      if (signal?.aborted) return false;
      for (const [start, end] of gaps) addTime(activityDays, site, start, end);
      await storage.set({ activityDays });
      paid.push(...gaps);
      paid.sort((a, b) => a[0] - b[0]);
      return true;
    }
    return (msg, sender) => {
      const received = now();
      pending = pending.then(() => apply(msg, sender, received)).catch(() => false);
      return pending;
    };
  }

  g.GaugeActivity = { beat, idle, maxGap, recorder, recap, periodNames, exportData };
})(globalThis);
