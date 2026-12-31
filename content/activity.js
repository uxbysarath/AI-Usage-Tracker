// No event payload is copied. A trusted interaction starts a short chain of
// foreground samples. Blur, page suspension or a missing beat breaks the chain.
GaugeConsent.onEnable(signal => {
  const { beat, idle, maxGap } = GaugeActivity;
  const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'];
  let enabled = false, timer, interaction, previous;
  const foreground = () => document.visibilityState === 'visible' && document.hasFocus();
  function stop() {
    clearTimeout(timer);
    timer = previous = interaction = null;
  }
  function sample() {
    const at = Date.now();
    if (!enabled || !foreground() || at < interaction || at - interaction > idle ||
        (previous != null && (at <= previous || at - previous > maxGap))) return stop();
    try {
      chrome.runtime.sendMessage({ type: 'activity', action: 'beat', at, from: previous ?? at })
        .catch(stop);
    } catch { return stop(); }
    previous = at;
    timer = setTimeout(sample, beat);
  }
  function interact(event) {
    if (!enabled || !event.isTrusted || event.repeat || !foreground()) return;
    const now = Date.now();
    if (now - previous > maxGap || now - interaction > idle || now < previous) stop();
    interaction = now;
    if (previous == null) sample();
  }
  function configure(mode) {
    stop();
    enabled = !signal.aborted && mode?.enabled === true;
    for (const name of events) {
      if (enabled) window.addEventListener(name, interact, { capture: true, passive: true });
      else window.removeEventListener(name, interact, true);
    }
  }
  window.addEventListener('blur', stop, {signal});
  window.addEventListener('pagehide', stop, {signal});
  document.addEventListener('visibilitychange', stop, {signal});
  document.addEventListener('freeze', stop, {signal});
  let configured = false;
  function changed(changes, area) {
    if (area !== 'local' || !changes.activityMode) return;
    configured = true;
    configure(changes.activityMode.newValue);
  }
  chrome.storage.onChanged.addListener(changed);
  signal.addEventListener('abort', () => {
    chrome.storage.onChanged.removeListener(changed);
    configure(null);
  });
  chrome.storage.local.get('activityMode').then(({ activityMode }) => {
    if (!signal.aborted && !configured) configure(activityMode);
  });
});
