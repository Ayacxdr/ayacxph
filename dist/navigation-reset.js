/* A reload starts a fresh visit at the cover; ordinary section links still work. */
(() => {
  'use strict';
  const navigation = performance.getEntriesByType?.('navigation')[0];
  const isReload = navigation ? navigation.type === 'reload' : performance.navigation?.type === 1;
  if (!isReload) return;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  try {
    history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  } catch (_) { /* Scrolling to the cover still works if history is unavailable. */ }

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
    requestAnimationFrame(showCover);
  }, { once: true });
})();
