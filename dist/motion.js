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

    // Observe stable controls, never the clipped pixels. A photograph needs
    // both an intersection and a loaded source, in either order.
    const targets = '.hero-copy, .reveal, .photo-open:not(.strip-lap *), .album-cover, .service-content';
    const observed = new Set();
    const waiting = new WeakSet();
    const leaving = new WeakMap();
    const enter = element => {
      leaving.delete(element);
      if (element.classList.contains('is-visible')) return;
      if (element.matches('.album-cover,.photo-open')) {
        const image = element.querySelector('img');
        if (image && !(image.complete && image.naturalWidth)) {
          waiting.add(element);
          return;
        }
      }
      waiting.delete(element);
      element.classList.add('is-visible');
    };
    document.addEventListener('load', event => {
      if (event.target.tagName !== 'IMG') return;
      const control = event.target.closest('.album-cover,.photo-open');
      if (active && waiting.has(control) && control.isConnected) enter(control);
    }, true);

    const leave = (element, entry) => {
      waiting.delete(element);
      const rearm = () => {
        element.classList.toggle('from-above', entry.boundingClientRect.bottom <= 0);
        element.classList.remove('is-visible');
      };
      if (!element.classList.contains('is-visible')) return rearm();
      const frame = element.matches('.album-cover,.photo-open') ? element.firstElementChild : element;
      const subtree = element.matches('.hero-copy,.contact-copy,.section-break');
      const running = frame?.getAnimations?.({ subtree }).filter(a =>
        ['expose', 'rise', 'title-rise', 'focus-in', 'enter-actions', 'extend-rule', 'glint-in'].includes(a.animationName)
          && a.playState !== 'finished');
      if (!running?.length) return rearm();
      // A return during the entrance invalidates this exit. The promise can
      // settle before Safari delivers the next intersection, so check the
      // current bounds as well as the observation that scheduled it.
      leaving.set(element, entry);
      Promise.allSettled(running.map(a => a.finished)).then(() => {
        if (leaving.get(element) !== entry) return;
        leaving.delete(element);
        if (!active || !element.isConnected) return;
        const box = element.getBoundingClientRect();
        const rail = element.closest('.album-list')?.getBoundingClientRect();
        if (box.bottom > 0 && box.top < innerHeight && box.right > (rail?.left ?? 0)
            && box.left < (rail?.right ?? innerWidth)) return;
        rearm();
      });
    };
    const revealObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
        // A quick round trip can deliver both edges in one callback. Replaying
        // the stale exit first would rewind an already visible photo or title.
        const latest = new Map();
        for (const entry of entries) latest.set(entry.target, entry);
        for (const entry of latest.values()) {
          if (!active || !entry.target.isConnected) continue;
          if (entry.isIntersecting) enter(entry.target);
          else leave(entry.target, entry);
        }
      }, { rootMargin: '8px 0px' })
      : null;

    const reveal = () => {
      // Changing a filter replaces only the gallery. Keep the rest of the
      // page observed continuously, including headings in mid-transition.
      for (const element of observed) {
        if (active && element.isConnected) continue;
        revealObserver.unobserve(element);
        observed.delete(element);
        waiting.delete(element);
        leaving.delete(element);
      }
      document.querySelectorAll(targets).forEach(element => {
        if (!active || !revealObserver) element.classList.add('is-visible');
        else if (!observed.has(element)) {
          observed.add(element);
          revealObserver.observe(element);
        }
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
