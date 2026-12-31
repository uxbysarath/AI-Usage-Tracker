// A single disclosure and a clock. Only the requested panel enters the top layer.
(function (g) {
  const CSS = `
:host{all:initial;display:block;min-width:0;align-self:stretch;flex:none;grid-column:1/-1}
*{box-sizing:border-box;margin:0}
.root{--bg:#fff;--fg:#23231f;--mut:#605c55;--line:#e7e3dc;--track:#eeeae4;--warn:#814800;--crit:#b73124;
  font:450 12px/16px system-ui,sans-serif;color:var(--mut);font-variant-numeric:tabular-nums}
.root.dark{--bg:#262624;--fg:#f3f0ea;--mut:#bcb7af;--line:#464541;--track:#44433e;--warn:#ffc16b;--crit:#ff9084}
button{font:inherit;background:transparent;color:inherit;cursor:pointer;border:none;padding:0;border-radius:8px}
button:hover,button[aria-expanded=true]{color:var(--fg)}
button:focus-visible,.card:focus-visible{outline:2px solid var(--fg);outline-offset:-2px}
.strip{display:flex;align-items:center;gap:clamp(6px,2vw,18px);margin:0 var(--inset,12px)}
.root:not(.floating) .strip{container-type:inline-size}
.pill,.clock{display:flex;align-items:center;min-width:0;height:26px}
.pill{text-align:left;white-space:nowrap}
.pill>span{overflow:hidden;text-overflow:ellipsis}
.clock{flex:none;justify-content:center;width:26px;margin-left:auto}
.windows,.window,.reset{display:flex;align-items:center}
.windows{gap:18px}
.window{gap:5px;min-width:0}
.period{overflow:hidden;text-overflow:ellipsis}
.window .ring{flex:none;color:var(--charge,currentColor)}
.window b{color:var(--charge,var(--fg))}
.message-count{overflow:hidden;text-overflow:ellipsis}
@container(max-width:235px){.message-unit{display:none}}
.window.low{--charge:#a55c00}.window.critical{--charge:#bf392d}
.dark .window.low{--charge:#f5b85d}.dark .window.critical{--charge:#ff9087}
.reset{gap:4px;color:var(--mut)}.reset:before{content:"·";margin:0 2px}
.short,.week .reset,.session-hint{display:none}
.session-hint{color:var(--mut)}
.session-hint:before{content:"·";margin-right:6px}
@container(max-width:370px){.reset{display:none}.windows{gap:10px}.window{gap:4px}.pill{font-size:11.5px}}
@container(max-width:270px){.period{display:none}.short{display:inline}.windows{gap:5px}}
@container(max-width:185px){.window .ring{display:none}.window{gap:2px}}
/* Grow into the empty space after the last reading. Keep the clock fixed. */
@container(min-width:235px){.pill:is(:hover,:focus-visible) .window:only-child .reset{display:flex}}
@container(min-width:315px){.pill:is(:hover,:focus-visible) .window:only-child .session-hint{display:inline}}
@container(min-width:430px){.pill:is(:hover,:focus-visible) .week .reset{display:flex}}
@container(min-width:500px){.pill:is(:hover,:focus-visible) .session-hint{display:inline}}
.face{border:1.6px solid currentColor;border-radius:50%;width:15px;height:15px;position:relative}
.face:before{content:"";position:absolute;left:5px;top:2px;height:4px;width:3px;border:solid currentColor;border-width:0 0 1.5px 1.5px;transform:skewY(22deg)}
b{font-weight:600;color:var(--fg)}b.warn{color:var(--warn)}b.crit{color:var(--crit)}
.floating .strip,.card{background:var(--bg);border:1px solid var(--line);box-shadow:0 5px 24px #0002,0 1px 3px #0001}
.floating .strip{position:fixed;z-index:2147483000;border-radius:18px;padding:2px 6px;margin:0;width:max-content;max-width:calc(100vw - 12px);gap:6px}
.floating .pill{touch-action:none;user-select:none;padding-left:4px}
@media(max-width:400px){.floating .reset{display:none}}
@media(max-width:300px){.floating .period{display:none}.floating .short{display:inline}}
.card{position:fixed;inset:auto;margin:0;width:min(318px,calc(100vw - 16px));overflow:auto;overscroll-behavior:contain;
  color:var(--mut);font:inherit;border-radius:15px;padding:14px;overflow-wrap:anywhere}
[hidden]{display:none!important}
.hd,.l{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.hd{padding-bottom:6px}.hd b{font-size:14px}
.metric{padding:9px 0;border-top:1px solid var(--line)}
.l span{color:var(--fg);font-weight:500}
.bar{height:6px;border-radius:3px;background:var(--track);overflow:hidden;margin-top:6px;mask:repeating-linear-gradient(90deg,#000 0 6px,transparent 6px 8px)}
.bar i{display:block;height:100%;background:var(--mut)}
.bar i.warn{background:var(--warn)}.bar i.crit{background:var(--crit)}
.s{font-size:12px;margin-top:5px}
`;

  function isDark() {
    for (const surface of [document.body, document.documentElement]) {
      if (!surface) continue;
      const rgb = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(getComputedStyle(surface).backgroundColor);
      if (rgb && (rgb[4] == null || Number(rgb[4]) > 0)) {
        return (0.2126 * rgb[1] + 0.7152 * rgb[2] + 0.0722 * rgb[3]) / 255 < 0.5;
      }
    }
    return matchMedia('(prefers-color-scheme: dark)').matches;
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
    return r.width > 120 && r.height > 20 && r.bottom > 0 && r.top < innerHeight;
  }

  function findInput() {
    const c = [...document.querySelectorAll('[contenteditable="true"],textarea')].filter(visible);
    c.sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom);
    return c[0] || null;
  }

  // The rounded box around the input: first ancestor with a big radius and a visible edge.
  function composerCard(input, site) {
    let e = input;
    for (let i = 0; i < 9 && e.parentElement && e.parentElement !== document.body; i++) {
      e = e.parentElement;
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      const radius = parseFloat(cs.borderTopLeftRadius) || 0;
      const edge = cs.borderTopWidth !== '0px' || cs.boxShadow !== 'none' || cs.backgroundColor !== 'rgba(0, 0, 0, 0)';
      // Claude's single-line Reply surface can be only 44px tall. Its
      // enclosing form also contains the disclaimer and model controls.
      const rounded = site === 'claude' ? radius >= 10 && r.height >= 36 : radius >= 14 && r.height >= 48;
      if (rounded && r.width >= 130 && r.width <= 1200 && edge && !e.isContentEditable) return e;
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

  // Never insert anything into the editor. Only adjust a rounded Claude or Gemini
  // composer, never a generic form found as a last resort.
  function stripLayout(card, site) {
    if (card.isContentEditable || card.closest('[contenteditable="true"]')) return null;
    const cs = getComputedStyle(card);
    if ((site === 'claude' || site === 'gemini') && parseFloat(cs.borderTopLeftRadius) >= 10 &&
        cs.display.includes('flex') && cs.flexDirection.startsWith('row')) return 'wrap';
    if (cs.display === 'block' || cs.display === 'flow-root' ||
      (cs.display.includes('flex') && cs.flexDirection === 'column') ||
      (cs.display.includes('grid') && cs.gridAutoFlow === 'row')) return 'stack';
    return null;
  }

  // Inspect only visible control metadata, never the editable or chat text.
  function nativeWindows(site, card) {
    const seen = new Set();
    if (!card || site === 'gemini') return seen;
    const controls = ':is([aria-label*="session" i],[aria-label*="week" i],[aria-label*="codex" i],[title*="session" i],[title*="week" i],[title*="codex" i])';
    const nodes = new Set(card.querySelectorAll(controls));
    const scoped = ':is(aside,nav,[role="toolbar"]) :is(button,[role="button"],[role="progressbar"],meter)';
    for (const node of document.querySelectorAll(scoped + controls)) nodes.add(node);
    for (const node of nodes) {
      if (node.isContentEditable || node.matches('textarea,input') || node.closest('[contenteditable="true"],[hidden]')) continue;
      const label = ['aria-label','title','aria-valuetext'].map(k => node.getAttribute(k)).join(' ');
      const progress = node.matches('meter,[role="progressbar"]') && node.hasAttribute('aria-valuenow') &&
        Number(node.getAttribute('aria-valuemax') || 100) === 100 && g.GaugeModel.validPct(Number(node.getAttribute('aria-valuenow')));
      if ((!progress && !/\d+(?:\.\d+)?\s*%/.test(label)) || /opus|sonnet|fable|haiku|context|extra|additional/i.test(label)) continue;
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth ||
          !node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      if (site === 'claude') {
        if (/\bsession\b/i.test(label)) seen.add('five_hour');
        if (/\bweek(?:ly)?\b/i.test(label)) seen.add('seven_day');
      } else if (/\bcodex\b/i.test(label)) {
        if (/\b5\s*h(?:ours?)?\b/i.test(label)) seen.add('5h');
        if (/\bweek(?:ly)?\b/i.test(label)) seen.add('Weekly');
      }
    }
    return seen;
  }

  function accountRows(svc, seen) {
    if (svc.state !== 'fresh' || svc.counted) return [];
    return svc.rows.filter(r => r.source === 'provider' && (
      svc.key === 'claude' ? ['five_hour', 'seven_day'].includes(r.id) && !seen.has(r.id) :
      svc.key === 'chatgpt' && ['primary', 'secondary'].includes(r.id) && !seen.has(r.label.split(' · ')[1])
    )).sort((a,b) => Number(isWeek(a)) - Number(isWeek(b))).slice(0,2);
  }

  function isWeek(r) {
    return r.id === 'seven_day' || r.label === 'Codex account · Weekly';
  }

  function svg(tag, attributes) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
    return node;
  }

  function boldRing(fill) {
    const icon = svg('svg', {class:'ring', width:16, height:16, viewBox:'0 0 20 20', fill:'none', 'aria-hidden':true});
    const radius = 7.4, width = 4.6, length = 2 * Math.PI * radius;
    const circle = {cx:10, cy:10, r:radius, 'stroke-width':width};
    icon.append(svg('circle', {...circle, stroke:fill === 100 ? 'currentColor' : 'var(--track)'}));
    if (fill > 0 && fill < 100) {
      // Match the selected preview. Two round end caps add one stroke width.
      const arc = length * fill / 100;
      const start = -90 + Math.min(arc, width) * 90 / (Math.PI * radius);
      icon.append(svg('circle', {...circle, stroke:'currentColor', 'stroke-linecap':'round',
        'stroke-dasharray':Math.max(.01, arc - width) + ' ' + length, transform:'rotate(' + start + ' 10 10)'}));
    }
    return icon;
  }

  function chargeClass(fill) {
    return fill <= 10 ? ' critical' : fill <= 20 ? ' low' : '';
  }

  function geminiReading(summary, r) {
    const target = r.source === 'target';
    summary.className = 'window' + (target ? chargeClass(r.fill) : '');
    if (target) summary.append(boldRing(r.fill));
    const text = el('span', 'message-count');
    text.append(el('b', '', target ? r.count + '/' + r.target : String(r.count)),
      el('span', 'message-unit', (target ? r.target : r.count) === 1 ? ' message' : ' messages'),
      el('span', '', ' · Last ' + r.short));
    summary.append(text);
  }

  function windowReading(r) {
    const weekly = isWeek(r);
    const codex = r.label.startsWith('Codex account · ');
    const period = weekly ? 'Week' : codex ? r.label.split(' · ')[1] : 'Session';
    const group = el('span', 'window' + (weekly ? ' week' : '') + chargeClass(r.fill));
    group.setAttribute('data-window', r.id);
    group.append(boldRing(r.fill), el('b', '', r.value.replace(' left','')),
      el('span', 'period', period),
      el('span', 'short', period === 'Session' ? '5h' : period));
    if (r.reset) {
      const reset = el('span','reset');
      const arrow = svg('svg', {width:14,height:14,viewBox:'0 0 16 16', 'aria-hidden':true});
      arrow.append(svg('path', {d:'M12.6 5.7a5.25 5.25 0 1 0 .36 3.8M12.6 2.6v3.5H9.1',
        fill:'none', stroke:'currentColor', 'stroke-width':1.6, 'stroke-linecap':'round', 'stroke-linejoin':'round'}));
      reset.append(arrow,el('span','',r.reset));
      group.append(reset);
    } else if (r.id === 'five_hour') {
      group.append(el('span','session-hint',r.pct === 0 ? '5h from first message' : 'Reset unavailable'));
    }
    return group;
  }

  function mount({ site, signal }) {
    if (document.getElementById('gauge-ext-host')) return;
    const host = el('div');
    host.id = 'gauge-ext-host';
    const root = host.attachShadow({ mode: 'closed' });
    const box = el('div', 'root'), strip = el('div', 'strip');
    const pill = el('button', 'pill'), clock = el('button', 'clock');
    const card = el('div', 'card'), details = el('div'), activity = el('div');
    const clockView = g.GaugeClock.mount(activity, signal);
    card.id = 'gauge-panel';
    card.tabIndex = -1;
    card.hidden = true;
    card.setAttribute('popover', 'manual');
    card.setAttribute('role', 'region');
    for (const button of [pill, clock]) {
      button.type = 'button';
      button.setAttribute('aria-controls', card.id);
      button.setAttribute('aria-expanded', 'false');
    }
    clock.setAttribute('aria-label', 'AI activity');
    clock.title = 'AI activity';
    clock.append(el('i', 'face'));
    strip.append(pill, clock);
    card.append(details, activity);
    box.append(strip, card);
    root.append(el('style', '', CSS), box);

    const data = {};
    let settings = {}, pos = { right: 16, bottom: 16 };
    let anchoredTo, composer, opened, floating, clipped;
    const born = Date.now();

    function reading(r) {
      const item = el('div', 'metric ' + r.source);
      const line = el('div', 'l');
      line.append(el('span', '', r.label), el('b', r.tone, r.value));
      item.append(line);
      if (r.fill != null) {
        const bar = el('div', 'bar'), fill = el('i', r.tone);
        bar.setAttribute('aria-hidden', 'true');
        fill.style.width = r.fill + '%';
        bar.append(fill);
        item.append(bar);
      }
      const forecast = r.pace?.forecastMs ? 'Estimated limit in ' + g.GaugeModel.duration(r.pace.forecastMs) : '';
      const sub = [r.sub, forecast].filter(Boolean).join(' · ');
      if (r.sub) item.append(el('div', 's', r.sub));
      if (forecast) item.append(el('div', 's', forecast));
      item.title = [r.label, r.value, sub].filter(Boolean).join(' · ');
      return item;
    }

    function position() {
      if (floating) {
        strip.style.right = Math.min(pos.right, Math.max(4, innerWidth - strip.offsetWidth - 4)) + 'px';
        strip.style.bottom = Math.min(pos.bottom, Math.max(4, innerHeight - strip.offsetHeight - 4)) + 'px';
        const r = strip.getBoundingClientRect(), c = composer?.getBoundingClientRect();
        if (c && r.bottom > c.top && r.top < c.bottom && r.left < c.right && r.right > c.left) {
          strip.style.bottom = Math.max(4, innerHeight - c.top + 6) + 'px';
        }
      }
      if (!opened) return;
      const r = strip.getBoundingClientRect(), c = composer?.getBoundingClientRect();
      let top = r.top, bottom = r.bottom;
      const edge = opened === clock ? r.right - card.offsetWidth : r.left;
      const left = Math.max(8, Math.min(edge, innerWidth - card.offsetWidth - 8));
      if (c && left < c.right && left + card.offsetWidth > c.left) {
        top = Math.min(top, c.top);
        bottom = Math.max(bottom, c.bottom);
      }
      const above = top > innerHeight - bottom;
      card.style.left = left + 'px';
      card.style.bottom = above ? innerHeight - top + 6 + 'px' : 'auto';
      card.style.top = above ? 'auto' : bottom + 6 + 'px';
      card.style.maxHeight = Math.max(0, (above ? top : innerHeight - bottom) - 14) + 'px';
    }

    function render() {
      const now = Date.now();
      const svc = g.GaugeModel.service(site, data[site], settings, now);
      floating = settings.display === 'float' || !anchoredTo;
      host.style.display = settings.display === 'off' || (floating && settings.display !== 'float' && now - born < 3000) ? 'none' : 'block';
      box.classList.toggle('dark', isDark());
      box.classList.toggle('floating', floating);
      const windows = accountRows(svc, nativeWindows(site, composer));
      const r = svc.state === 'fresh' && svc.counted ? svc.primary : null;
      const summary = el('span');
      let status = '';
      if (svc.state !== 'fresh') {
        status = site === 'gemini' ? 'No sends detected yet' :
          !data[site] && now - born < 3000 ? 'Checking usage…' :
          svc.state === 'signed-out' ? 'Sign in for quota' : svc.state === 'stale' ? 'Quota stale' : 'Quota unavailable';
      }
      if (windows.length) {
        summary.className = 'windows';
        summary.append(...windows.map(windowReading));
      } else if (r && site === 'gemini') {
        geminiReading(summary, r);
      } else if (r) {
        const target = r.source === 'target';
        const label = r.label.replace(' · all models', '');
        const value = target ? r.count + ' of ' + r.target : r.value;
        summary.append(el('span', '', label + '  '), el('b', r.tone, value));
      } else summary.textContent = status || 'Usage';
      pill.replaceChildren(summary);
      const description = r && site === 'gemini' ? [r.label, r.sub || r.value].join(', ') : windows.length ? windows.map(row =>
        [row.label,row.value,row.sub || 'Reset not reported'].join(', ')).join('. ') : summary.textContent;
      pill.setAttribute('aria-label', svc.name + ' usage details · ' + description);
      const hd = el('div', 'hd');
      hd.append(el('b', '', svc.name + ' usage'), el('span', '', svc.updatedAt ? g.GaugeModel.ago(svc.updatedAt, now) : ''));
      details.replaceChildren(hd, ...svc.rows.concat(svc.extras).map(reading));
      if (svc.message) details.append(el('div', 's', svc.message));
      if (svc.note) details.append(el('div', 's', svc.note));
      position();
    }

    function close(restore = false) {
      if (!opened) return;
      const button = opened;
      button.setAttribute('aria-expanded', 'false');
      card.hidePopover();
      card.hidden = true;
      clockView.close();
      if (restore) button.focus({ preventScroll: true });
      opened = null;
    }
    function toggle(button) {
      const same = opened === button;
      close();
      if (same) return;
      opened = button;
      button.setAttribute('aria-expanded', 'true');
      card.setAttribute('aria-label', button === clock ? 'AI activity' : 'All readings');
      activity.hidden = button !== clock;
      details.hidden = button !== pill;
      if (button === clock) clockView.open();
      card.hidden = false;
      card.showPopover();
      render();
      card.scrollTop = 0;
      card.focus({ preventScroll: true });
    }
    clock.addEventListener('click', () => toggle(clock));
    // Inside the composer, activation belongs to the widget. Leave native
    // button activation intact without triggering the form's send shortcut.
    box.addEventListener('click', e => e.stopPropagation());
    box.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
      if (opened && e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }
    });
    for (const event of ['pointerdown', 'focusin']) {
      document.addEventListener(event, e => { if (opened && e.target !== host) close(); }, {capture:true, signal});
    }

    // Preserve the site's own styles when the user moves or hides the row.
    const adjustments = new Map();
    function adjust(surface, property, value) {
      const prior = adjustments.get(property);
      if (prior && prior.surface === surface && prior.value === value && surface.style[property] === value) return;
      if (prior && prior.surface.style[property] === prior.value) prior.surface.style[property] = prior.before;
      adjustments.delete(property);
      if (surface && surface.style[property] !== value) {
        adjustments.set(property, {surface, before:surface.style[property], value});
        surface.style[property] = value;
      }
    }
    function layout(surface, mode) {
      const wrap = mode === 'wrap';
      host.style.flex = wrap ? '0 0 100%' : '';
      adjust(wrap ? surface : null, 'flexWrap', 'wrap');
      if (!mode || adjustments.get('height')?.surface !== surface) adjust(null, 'height');
    }

    function anchor() {
      if (signal?.aborted) return;
      const input = findInput();
      const surface = input && composerCard(input, site);
      if (composer !== (surface || input)) {
        resize.disconnect();
        composer = surface || input;
        clipped = null;
        if (composer) resize.observe(composer);
      }
      const attached = settings.display !== 'float' && settings.display !== 'off' && surface;
      const inside = attached && settings.display !== 'below' && surface !== clipped && stripLayout(surface, site);
      layout(surface, inside);
      function place(slot) {
        const parent = slot?.parent || document.documentElement;
        anchoredTo = slot ? parent : null;
        const misplaced = slot && (slot.prev ? host.previousElementSibling !== slot.prev : host.nextSibling);
        if (host.parentElement !== parent || misplaced) {
          close();
          parent.insertBefore(host, slot?.before || null);
        }
        const style = parent === surface ? getComputedStyle(parent) : null;
        const left = parseFloat(style?.paddingLeft) || 0;
        const bottom = parseFloat(style?.paddingBottom) || 0;
        box.style.setProperty('--inset', Math.max(0, 14 - left) + 'px');
        host.style.paddingTop = style ? Math.max(0, 4 - (parseFloat(style.rowGap) || 0)) + 'px' : '';
        host.style.paddingBottom = style ? Math.max(0, 6 - bottom) + 'px' : '';
      }
      place(inside ? {parent:surface} : attached && slotAfter(surface));
      if (inside) {
        // Fixed-height or clipped shells cannot grow by a row. Remember the
        // fallback for this composer to avoid reparenting on every mutation.
        host.style.display = 'block';
        box.classList.toggle('floating', false);
        const fits = () => {
          const bounds = surface.getBoundingClientRect(), row = host.getBoundingClientRect();
          return row.bottom <= bounds.bottom + 1 && row.width >= 120 && row.top >= input.getBoundingClientRect().bottom - 1;
        };
        const compactHeight = site === 'gemini' ? 76 : site === 'claude' ? 56 : 0;
        if (surface.getBoundingClientRect().height < compactHeight &&
            parseFloat(getComputedStyle(surface).borderTopLeftRadius) >= 10 && !fits()) {
          adjust(surface, 'height', 'auto');
        }
        if (!fits()) {
          clipped = surface;
          layout(null, null);
          place(slotAfter(surface));
        }
      }
      if (settings.display === 'off') close();
      render();
    }
    let t;
    function schedule() {
      if (!t) t = setTimeout(() => { t = null; anchor(); }, 350);
    }
    const structure = new MutationObserver(schedule);
    structure.observe(document.documentElement, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label', 'title', 'hidden', 'aria-valuetext', 'aria-valuenow']
    });
    const theme = new MutationObserver(render);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
    addEventListener('resize', anchor, {signal});
    addEventListener('scroll', () => { if (opened || floating) position(); }, {capture:true, signal});
    const resize = new ResizeObserver(() => position());

    const posKey = 'pos:' + site;
    chrome.storage.local.get([site, 'settings', posKey]).then(s => {
      data[site] = s[site];
      settings = s.settings || {};
      pos = s[posKey] || pos;
      anchor();
    });
    function changed(c, area) {
      if (area !== 'local' || !(c[site] || c.settings || c[posKey])) return;
      if (c[site]) data[site] = c[site].newValue;
      if (c[posKey]) pos = c[posKey].newValue || {right:16,bottom:16};
      if (c.settings) settings = c.settings.newValue || {};
      anchor();
    }
    chrome.storage.onChanged.addListener(changed);
    const timer = setInterval(render, 20000);

    let drag = null, dragged = false;
    pill.addEventListener('click', e => {
      if (!dragged || !e.detail) toggle(pill);
      dragged = false;
    });
    pill.addEventListener('pointercancel', () => { drag = null; dragged = false; });
    pill.addEventListener('pointerdown', (e) => {
      if (!floating) return;
      dragged = false;
      pill.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, r: pos.right, b: pos.bottom, moved: false };
    });
    pill.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      pos = { right: Math.max(4, Math.min(innerWidth - 60, drag.r - dx)), bottom: Math.max(4, Math.min(innerHeight - 40, drag.b - dy)) };
      position();
    });
    pill.addEventListener('pointerup', () => {
      if (drag && drag.moved) chrome.storage.local.set({ ['pos:' + site]: pos });
      dragged = !!drag?.moved;
      drag = null;
    });

    const retry = setTimeout(anchor, 3200);
    signal?.addEventListener('abort', () => {
      structure.disconnect();
      theme.disconnect();
      resize.disconnect();
      clearInterval(timer);
      clearTimeout(retry);
      clearTimeout(t);
      chrome.storage.onChanged.removeListener(changed);
      clockView.close();
      layout(null, null);
      host.remove();
    });
  }

  g.GaugeWidget = { mount };
})(globalThis);
