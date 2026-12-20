/* A reload starts a fresh visit at the cover; ordinary section links still work. */
(() => {
  'use strict';
  let restoration;
  try {
    if (performance.getEntriesByType?.('navigation')[0]?.type !== 'reload') return;
    if ('scrollRestoration' in history) {
      restoration = history.scrollRestoration;
      history.scrollRestoration = 'manual';
    }
    // A fragment-only update preserves the URL without inspecting query parameters.
    if (location.hash) history.replaceState(history.state, '', '#inicio');
  } catch { if (restoration === undefined) return; }

  const restore = () => {
    if (restoration === undefined) return;
    try { history.scrollRestoration = restoration; } catch { /* Optional History API. */ }
    restoration = undefined;
  };
  window.addEventListener('pagehide', restore, { once: true });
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
