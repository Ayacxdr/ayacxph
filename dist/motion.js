/* Ayacx Ph — motion, progressive enhancement.
   No external libraries, trackers or network requests. */
(() => {
  'use strict';

  const start = () => {
    document.documentElement.classList.add('js-motion');
    document.documentElement.classList.remove('motion-starting');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const button = document.getElementById('motion-toggle');
    const label = document.getElementById('motion-label');
    let preference = 'on';
    try { preference = localStorage.getItem('ayacx-motion') || 'on'; } catch (_) { /* Storage is optional. */ }
    let active = preference !== 'off' && !reduced.matches;
    const motionListeners = [];

    const syncMotion = () => {
      active = preference !== 'off' && !reduced.matches;
      document.body.dataset.motion = active ? 'on' : 'off';
      if (button) {
        button.setAttribute('aria-pressed', String(active));
        button.disabled = reduced.matches;
        button.title = reduced.matches
          ? 'Se respeta tu preferencia de movimiento reducido.'
          : active ? 'Pausar los efectos de movimiento' : 'Activar los efectos de movimiento';
      }
      if (label) label.textContent = reduced.matches ? 'Movimiento reducido' : active ? 'Movimiento activo' : 'Movimiento pausado';
      motionListeners.forEach(listener => listener(active));
    };
    button?.addEventListener('click', () => {
      if (reduced.matches) return;
      preference = active ? 'off' : 'on';
      try { localStorage.setItem('ayacx-motion', preference); } catch (_) { /* Keep the setting for this visit. */ }
      syncMotion();
    });
    reduced.addEventListener?.('change', syncMotion);

    // Re-arm only after a full exit. The previous edge also tells us which way
    // to reveal the element when it returns, without a scroll event handler.
    const leaving = new WeakMap();
    const rearm = (element, entry) => {
      element.classList.toggle('from-above', entry.boundingClientRect.bottom <= 0);
      element.classList.remove('is-visible');
    };
    const revealObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
          const element = entry.target;
          if (!active || !element.isConnected) return;
          leaving.delete(element);
          if (entry.isIntersecting) {
            element.classList.add('is-visible');
            return;
          }
          // Finish an entrance across a quick exit/return instead of rewinding it.
          const frame = element.matches('.album-cover,.photo-open') ? element.firstElementChild : element;
          const subtree = element.matches('.hero-copy,.contact-copy');
          const running = frame?.getAnimations?.({ subtree }).filter(a =>
            ['expose', 'rise', 'title-rise', 'focus-in', 'enter-actions'].includes(a.animationName));
          if (!running?.length) return rearm(element, entry);
          leaving.set(element, entry);
          const finish = () => {
            if (leaving.get(element) !== entry) return;
            leaving.delete(element);
            if (active && element.isConnected) rearm(element, entry);
          };
          Promise.allSettled(running.map(animation => animation.finished)).then(finish);
        });
      }, { rootMargin: '8px 0px' })
      : null;

    const reveal = () => {
      // Release offscreen covers when a filter or series replaces the gallery.
      revealObserver?.disconnect();
      document.querySelectorAll('.hero-copy, .reveal, .photo-open:not(.strip-lap *), .album-cover, .service-content').forEach(element => {
        if (!active || !revealObserver) element.classList.add('is-visible');
        else revealObserver.observe(element);
      });
    };
    motionListeners.push(reveal);
    document.querySelector('.hero-copy')?.classList.add('is-visible');
    document.addEventListener('gallery:render', reveal);
    window.addEventListener('pageshow', event => { if (event.persisted) reveal(); });

    const tiltElements = [];
    document.querySelectorAll('[data-tilt]').forEach(element => {
      let pending = 0;
      let point = null;
      const reset = () => {
        if (pending) cancelAnimationFrame(pending);
        pending = 0;
        point = null;
        element.style.setProperty('--tilt-x', '0deg');
        element.style.setProperty('--tilt-y', '0deg');
        element.style.setProperty('--mouse-x', '50%');
        element.style.setProperty('--mouse-y', '50%');
      };
      element.addEventListener('pointermove', event => {
        if (!active || !finePointer.matches || event.pointerType === 'touch') return;
        point = { x: event.clientX, y: event.clientY };
        if (pending) return;
        pending = requestAnimationFrame(() => {
          pending = 0;
          if (!point || !active) return;
          const bounds = element.getBoundingClientRect();
          const x = Math.max(0, Math.min(1, (point.x - bounds.left) / Math.max(bounds.width, 1)));
          const y = Math.max(0, Math.min(1, (point.y - bounds.top) / Math.max(bounds.height, 1)));
          element.style.setProperty('--tilt-x', `${((0.5 - y) * 7).toFixed(2)}deg`);
          element.style.setProperty('--tilt-y', `${((x - 0.5) * 9).toFixed(2)}deg`);
          element.style.setProperty('--mouse-x', `${(x * 100).toFixed(1)}%`);
          element.style.setProperty('--mouse-y', `${(y * 100).toFixed(1)}%`);
        });
      }, { passive: true });
      element.addEventListener('pointerleave', reset);
      element.addEventListener('pointercancel', reset);
      tiltElements.push(reset);
    });
    motionListeners.push(enabled => { if (!enabled) tiltElements.forEach(reset => reset()); });

    syncMotion();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
