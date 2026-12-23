// Inline usage strip that sits under the chat box. Falls back to a floating pill if the chat box can't be found.
(function (g) {
  const CSS = `
:host{all:initial;display:block}
*{box-sizing:border-box;margin:0}
.root{--bg:#fff;--fg:#1d1c1a;--mut:#77726a;--line:#e7e3dc;--track:#e9e5de;--ok:#2d7a57;--warn:#b86e0b;--crit:#c13b2c;--sh:0 6px 24px rgba(30,25,15,.12),0 1px 3px rgba(30,25,15,.08);
  font:12.5px/1.4 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--mut)}
.root.dark{--bg:#262624;--fg:#f3f0ea;--mut:#a09b91;--line:#3b3a37;--track:#3d3c38;--ok:#62c192;--warn:#e3a443;--crit:#ee6e5f;--sh:0 8px 28px rgba(0,0,0,.45),0 1px 3px rgba(0,0,0,.4)}
.strip{container-type:inline-size;display:none}
.inline .strip{display:block}
.in{display:flex;align-items:center;gap:12px;padding:7px 14px 2px;white-space:nowrap;min-height:28px;overflow:hidden}
.in b{color:var(--fg);font-weight:600;font-variant-numeric:tabular-nums}
.in b.warn{color:var(--warn)}.in b.crit{color:var(--crit)}
.seg{display:inline-flex;align-items:center;gap:6px}
.sp{flex:1;min-width:6px}
.bar{position:relative;width:clamp(70px,12cqw,130px);height:6px;border-radius:3px;background:var(--track)}
.bar i{position:absolute;inset:0 auto 0 0;border-radius:3px;background:var(--ok);transition:width .4s ease}
.bar i.warn{background:var(--warn)}.bar i.crit{background:var(--crit)}
.bar u{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-1px;border-radius:1px;background:var(--fg);opacity:.8}
.pace.on{color:var(--ok)}.pace.ahead{color:var(--warn)}
.fc{color:var(--crit);font-weight:550}
.err{color:var(--crit)}
.others{display:inline-flex;gap:6px}
.chip{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:11px;background:var(--track);color:var(--fg);font-size:11.5px;cursor:default}
.chip i{width:6px;height:6px;border-radius:50%;background:var(--mut)}
.chip i.ok{background:var(--ok)}.chip i.warn{background:var(--warn)}.chip i.crit{background:var(--crit)}
.chip.room{background:color-mix(in srgb,var(--ok) 20%,transparent);color:var(--ok);font-weight:550}
@container (max-width:820px){.chip:nth-child(2){display:none}}
@container (max-width:640px){.others{display:none}}
@container (max-width:560px){.wk{display:none}}
@container (max-width:400px){.rst{display:none}}

.float{display:none;position:fixed;z-index:2147483000;flex-direction:column;align-items:flex-end;gap:8px}
.floating .float{display:flex}
.float.top{flex-direction:column-reverse}
.pill{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:8px;height:32px;padding:0 13px 0 11px;border-radius:16px;background:var(--bg);border:1px solid var(--line);
  box-shadow:var(--sh);cursor:pointer;font-weight:550;font-size:12.5px;color:var(--fg);font-variant-numeric:tabular-nums;user-select:none;touch-action:none}
.pill:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--mut)}
.dot.ok{background:var(--ok)}.dot.warn{background:var(--warn)}.dot.crit{background:var(--crit)}
.card{width:288px;padding:14px 14px 12px;border-radius:16px;background:var(--bg);border:1px solid var(--line);box-shadow:var(--sh)}
.card[hidden]{display:none}
.hd{display:flex;align-items:center;gap:8px;margin-bottom:12px;color:var(--mut)}
.ttl{font-weight:650;font-size:13.5px;flex:1;color:var(--fg)}
.row{padding:9px 0;border-top:1px solid var(--line)}
.row:first-of-type{border-top:0;padding-top:0}
.l{display:flex;justify-content:space-between;gap:12px}
.l span{color:var(--fg);font-weight:500}
.cbar{height:6px;border-radius:3px;background:var(--track);margin-top:7px;overflow:hidden}
.cbar i{display:block;height:100%;border-radius:3px;background:var(--ok)}
.cbar i.warn{background:var(--warn)}.cbar i.crit{background:var(--crit)}
.s{margin-top:5px;font-size:11.5px;color:var(--mut)}
`;

  function isDark() {
    const el = document.body || document.documentElement;
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(getComputedStyle(el).backgroundColor);
    if (!m || (m[4] !== undefined && Number(m[4]) === 0)) return matchMedia('(prefers-color-scheme: dark)').matches;
    return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255 < 0.5;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  // ---- Finding the chat box ------------------------------------------------------------------
  function visible(e) {
    const r = e.getBoundingClientRect();
    return r.width > 200 && r.height > 20 && r.bottom > 0 && r.top < innerHeight;
  }

  function findInput() {
    const c = [...document.querySelectorAll('[contenteditable="true"],textarea')].filter(visible);
    c.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom);
    return c[0] || null;
  }

  // The rounded box around the input: first ancestor with a big radius and a visible edge.
  function composerCard(input) {
    let e = input;
    for (let i = 0; i < 9 && e.parentElement && e.parentElement !== document.body; i++) {
      e = e.parentElement;
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const radius = parseFloat(cs.borderTopLeftRadius) || 0;
      const edge = cs.borderTopWidth !== '0px' || cs.boxShadow !== 'none' || cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
      if (radius >= 14 && r.width >= 280 && r.width <= 1200 && r.height >= 48 && edge) return e;
    }
    return input.closest('form');
  }

  // Walk up until the parent stacks children vertically, so the strip lands underneath, not beside.
  function slotAfter(card) {
    let node = card;
    for (let i = 0; i < 3; i++) {
      const p = node.parentElement;
      if (!p || p === document.body) return null;
      const cs = getComputedStyle(p);
      const row = cs.display.includes('flex') && cs.flexDirection.startsWith('row');
      if (!row && !cs.display.includes('grid')) return { parent: p, before: node.nextSibling, prev: node };
      node = p;
    }
    return null;
  }

  // ---- Widget -------------------------------------------------------------------------------
  function mount(opts) {
    if (document.getElementById('gauge-ext-host')) return;
    const site = opts.site;
    const host = document.createElement('div');
    host.id = 'gauge-ext-host';
    const root = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CSS;
    const box = el('div', 'root');
    const strip = el('div', 'strip');
    const float = el('div', 'float');
    const card = el('div', 'card');
    card.hidden = true;
    const pill = el('button', 'pill');
    const dot = el('i', 'dot');
    const txt = el('span');
    pill.append(dot, txt);
    float.append(card, pill);
    box.append(strip, float);
    root.append(style, box);

    const data = {};
    let settings = { display: 'inline', alerts: true, caps: {} };
    let pos = { right: 16, bottom: 16 };
    let anchoredTo = null;
    const born = Date.now();

    // Strip -----------------------------------------------------------------------------------
    function seg(cls, ...kids) {
      const s = el('span', 'seg ' + cls);
      s.append(...kids);
      return s;
    }

    function renderStrip(all, now) {
      const svc = all[site];
      const row = el('div', 'in');
      strip.replaceChildren(row);
      if (!svc.rows.length) {
        row.append(el('span', svc.state === 'error' ? 'err' : '', svc.state === 'error' ? svc.message : 'AI Usage Tracker: ' + svc.message));
        return;
      }
      const [first, second] = svc.rows;
      const head = seg('main', document.createTextNode(first.counted ? first.label + ':' : first.label + ':'));
      head.append(el('b', first.pct !== null && first.tone !== 'ok' ? first.tone : '', first.value));
      if (first.pct !== null) {
        const bar = el('span', 'bar');
        const fill = el('i', first.tone === 'ok' ? '' : first.tone);
        fill.style.width = first.pct + '%';
        bar.append(fill);
        if (first.pace) {
          const tick = el('u');
          tick.style.left = Math.round(first.pace.elapsed * 100) + '%';
          bar.append(tick);
        }
        head.append(bar);
      }
      row.append(head);
      if (first.pace && first.pace.forecastMs) row.append(seg('fc', document.createTextNode('⏳ ~' + g.GaugeModel.duration(first.pace.forecastMs) + ' left')));
      row.append(el('span', 'sp'));
      if (first.reset) row.append(seg('rst', document.createTextNode('Reset in:'), el('b', '', first.reset)));
      if (second) {
        const wk = seg('wk', document.createTextNode(second.label.replace(/ · all models$/, '') + ':'), el('b', second.pct !== null && second.tone !== 'ok' ? second.tone : '', second.value));
        if (second.pace) wk.append(el('span', 'pace ' + second.pace.status, second.pace.status === 'on' ? '(On track)' : '(Ahead of pace)'));
        row.append(wk);
      }
      const others = el('span', 'others');
      for (const k of g.GaugeModel.KEYS) {
        if (k === site) continue;
        const o = all[k];
        if (!o.primary) continue;
        const room = first.pct !== null && first.pct >= 85 && o.primary.pct !== null && o.primary.pct <= 50;
        const chip = el('span', 'chip' + (room ? ' room' : ''));
        chip.title = o.name + ' · ' + o.primary.label + ' ' + o.primary.value + (o.primary.sub ? ' · ' + o.primary.sub : '');
        chip.append(el('i', o.primary.tone), document.createTextNode(room ? o.name + ' has room' : o.name + ' ' + o.primary.value));
        others.append(chip);
      }
      if (others.childNodes.length) row.append(others);
    }

    // Floating fallback -----------------------------------------------------------------------
    function renderFloat(all) {
      const svc = all[site];
      txt.textContent = svc.pill ? svc.pill.text : 'Usage';
      dot.className = 'dot ' + (svc.pill ? svc.pill.tone : '');
      card.replaceChildren();
      const hd = el('div', 'hd');
      hd.append(el('span', 'ttl', svc.name + ' usage'), el('span', '', svc.updatedAt ? g.GaugeModel.ago(svc.updatedAt, Date.now()) : ''));
      card.append(hd);
      for (const r of svc.rows.concat(svc.extras)) {
        const row = el('div', 'row');
        const l = el('div', 'l');
        l.append(el('span', '', r.label), el('b', '', r.value));
        row.append(l);
        if (r.pct !== null && r.pct !== undefined) {
          const bar = el('div', 'cbar');
          const f = el('i', r.tone === 'ok' ? '' : r.tone);
          f.style.width = r.pct + '%';
          bar.append(f);
          row.append(bar);
        }
        if (r.sub) row.append(el('div', 's', r.sub));
        card.append(row);
      }
      if (!svc.rows.length) card.append(el('div', 's', svc.message));
      float.style.right = pos.right + 'px';
      float.style.bottom = pos.bottom + 'px';
      float.classList.toggle('top', pos.bottom > innerHeight / 2);
    }

    function render() {
      const now = Date.now();
      const all = g.GaugeModel.all(data, settings, now);
      box.classList.toggle('dark', isDark());
      const mode = settings.display === 'off' ? 'off' : anchoredTo && settings.display !== 'float' ? 'inline' : now - born > 3000 || settings.display === 'float' ? 'floating' : 'wait';
      host.style.display = mode === 'off' ? 'none' : 'block';
      box.classList.toggle('inline', mode === 'inline');
      box.classList.toggle('floating', mode === 'floating');
      if (mode === 'inline') renderStrip(all, now);
      if (mode === 'floating') renderFloat(all);
    }

    // Anchoring -------------------------------------------------------------------------------
    function anchor() {
      if (settings.display === 'float' || settings.display === 'off') {
        if (anchoredTo) host.remove();
        anchoredTo = null;
        if (!host.isConnected) document.documentElement.append(host);
        return render();
      }
      if (anchoredTo && anchoredTo.isConnected && host.previousElementSibling === anchoredTo) return;
      const input = findInput();
      const cardEl = input && composerCard(input);
      const slot = cardEl && slotAfter(cardEl);
      if (slot) {
        slot.parent.insertBefore(host, slot.before);
        anchoredTo = slot.prev;
        host.style.cssText = 'display:block;width:100%';
      } else {
        anchoredTo = null;
        if (!host.isConnected || host.parentElement !== document.documentElement) document.documentElement.append(host);
        host.style.cssText = 'display:block';
      }
      render();
    }

    let t = null;
    new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(anchor, 350);
    }).observe(document.body || document.documentElement, { childList: true, subtree: true });
    addEventListener('resize', () => render());

    // Data ------------------------------------------------------------------------------------
    const KEYS = ['claude', 'chatgpt', 'gemini'];
    chrome.storage.local.get([...KEYS, 'settings', 'pos:' + site]).then((s) => {
      for (const k of KEYS) data[k] = s[k];
      settings = Object.assign(settings, s.settings);
      pos = s['pos:' + site] || pos;
      anchor();
    });
    chrome.storage.onChanged.addListener((c, area) => {
      if (area !== 'local') return;
      for (const k of KEYS) if (c[k]) data[k] = c[k].newValue;
      if (c.settings) {
        settings = Object.assign({ display: 'inline', alerts: true, caps: {} }, c.settings.newValue);
        anchor();
      } else render();
    });
    setInterval(render, 20000);
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });

    // Floating pill: click toggles the card, drag moves it.
    let drag = null;
    pill.addEventListener('pointerdown', (e) => {
      pill.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, r: pos.right, b: pos.bottom, moved: false };
    });
    pill.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      pos = { right: Math.max(4, Math.min(innerWidth - 60, drag.r - dx)), bottom: Math.max(4, Math.min(innerHeight - 40, drag.b - dy)) };
      render();
    });
    pill.addEventListener('pointerup', () => {
      if (drag && drag.moved) chrome.storage.local.set({ ['pos:' + site]: pos });
      else card.hidden = !card.hidden;
      drag = null;
    });

    document.documentElement.append(host);
    setTimeout(anchor, 1200);
    setTimeout(anchor, 3200);
    render();
  }

  g.GaugeWidget = { mount };
})(globalThis);
