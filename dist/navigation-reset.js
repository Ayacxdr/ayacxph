/* Reload at the cover except when revisiting the photographer's section. */
(() => {
  'use strict';
  // Manual scrolling can disagree with the URL. Remember just this exception
  // until the next load in this tab, never an absolute scroll position.
  const key = 'ayacx-reload-vision';
  let inVision = location.hash === '#vision';
  try {
    const saved = sessionStorage.getItem(key);
    if (saved !== null) {
      inVision = saved === '1';
      sessionStorage.removeItem(key);
    }
  } catch { /* A direct fragment still works without storage. */ }
  window.addEventListener('pagehide', event => {
    if (event.persisted) return;
    const current = document.querySelector('.site-header a[aria-current="location"]');
    if (!current) return;
    const viewing = current.hash === '#vision';
    try {
      if (viewing !== (location.hash === '#vision')) sessionStorage.setItem(key, viewing ? '1' : '0');
      else sessionStorage.removeItem(key);
    } catch { /* Optional storage. */ }
  });
  let restoration;
  try {
    if (performance.getEntriesByType?.('navigation')[0]?.type !== 'reload') return;
    if ('scrollRestoration' in history) {
      restoration = history.scrollRestoration;
      history.scrollRestoration = 'manual';
    }
    // A fragment-only update preserves the URL without inspecting query parameters.
    if (inVision || location.hash) history.replaceState(history.state, '', inVision ? '#vision' : '#inicio');
  } catch { if (restoration === undefined) return; }

  const restore = () => {
    if (restoration === undefined) return;
    try { history.scrollRestoration = restoration; } catch { /* Optional History API. */ }
    restoration = undefined;
  };
  window.addEventListener('pagehide', restore, { once: true });
  if (inVision) {
    // WebKit may restore the old offset after pageshow. Resolve the anchor
    // against the rebuilt portfolio and keep restoration manual until paint.
    window.addEventListener('pageshow', () => {
      if (location.hash === '#vision') {
        document.getElementById('vision')?.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
      requestAnimationFrame(restore);
    }, { once: true });
    return;
  }
  const showCover = () => {
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previous;
  };
  showCover();
  document.addEventListener('DOMContentLoaded', showCover, { once: true });
  window.addEventListener('pageshow', () => {
    showCover();
    requestAnimationFrame(() => {
      showCover();
      restore();
    });
  }, { once: true });
})();
