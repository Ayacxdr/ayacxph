/* Motion preferences, visible entrances and pointer response. */
(() => {
  'use strict';

  const start = () => {
    document.documentElement.classList.add('js-motion');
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
      document.body.classList.toggle('motion-disabled', !active);
      if (button) {
        button.hidden = false;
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

    // Content remains available if intersection observers are unsupported.
    const observed = new WeakSet();
    const revealObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        });
      }, { threshold: 0.07, rootMargin: '0px 0px -18px 0px' })
      : null;

    const reveal = () => {
      document.querySelectorAll('.reveal').forEach(element => {
        if (!active || !revealObserver) element.classList.add('is-visible');
        else if (!observed.has(element)) {
          observed.add(element);
          revealObserver.observe(element);
        }
      });
    };
    motionListeners.push(reveal);
    document.addEventListener('gallery:render', reveal);

    const tiltElements = [];
    document.querySelectorAll('[data-tilt]').forEach(element => {
      let pending = 0;
      let point = null;
      const reset = () => {
        if (pending) cancelAnimationFrame(pending);
        pending = 0;
        point = null;
        element.style.setProperty('--tilt-x', '0px');
        element.style.setProperty('--tilt-y', '0px');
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
          element.style.setProperty('--tilt-x', `${((x - 0.5) * 12).toFixed(2)}px`);
          element.style.setProperty('--tilt-y', `${((y - 0.5) * 10).toFixed(2)}px`);
        });
      }, { passive: true });
      element.addEventListener('pointerleave', reset);
      element.addEventListener('pointercancel', reset);
      tiltElements.push(reset);
    });
    motionListeners.push(enabled => { if (!enabled) tiltElements.forEach(reset => reset()); });

    let seed = 26037;
    function random() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const stars = document.createDocumentFragment();
    for (let index = 0; index < 65; index++) {
      const star = document.createElement('i');
      star.className = 'star';
      star.style.left = `${random() * 100}%`;
      star.style.top = `${random() * 100}%`;
      star.style.setProperty('--tw', `${3 + random() * 4}s`);
      star.style.setProperty('--dl', `${-random() * 7}s`);
      star.style.opacity = String(0.2 + random() * 0.6);
      stars.append(star);
    }
    document.getElementById('stars').append(stars);
    syncMotion();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
