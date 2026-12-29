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
    // The rail has two boundaries: the page and its own scrolling window.
    // Image preparation is independent of both.
    const targets = '.hero-copy, .reveal, .photo-open:not(.strip-lap *), .archive--index .album-cover, .archive:not(.archive--index) .album-list, .service-content';
    const observed = new Map();
    const waiting = new WeakSet();
    const leaving = new WeakMap();
    const enter = element => {
      if (element.classList.contains('is-visible')) return;
      if (element.matches('.album-cover,.photo-open')) {
        const image = element.querySelector('img');
        if (image && !image.classList.contains('is-ready')) {
          waiting.add(element);
          return;
        }
      }
      waiting.delete(element);
      element.classList.add('is-visible');
    };
    const galleryTargets = '.album-list,.series-grid .photo-open';
    const header = document.querySelector('.site-header');
    let headerHeight = header?.offsetHeight || 0;
    let rail;
    let lastLeft = 0;
    let onRail = new Set();
    const resetCover = card => {
      waiting.delete(card);
      card.classList.remove('is-visible', 'is-peek', 'is-still', 'slide-in');
      card.style.removeProperty('--slide-edge');
    };
    const syncRail = () => {
      if (!active || !rail?.isConnected) return;
      const bounds = rail.getBoundingClientRect();
      if (!bounds.width || bounds.top >= innerHeight || bounds.bottom < headerHeight) return;
      // Measure unanimated buttons once. Visit only the current window and
      // its previous occupants, even with hundreds of series in the archive.
      const cards = rail.children;
      const first = cards[0].getBoundingClientRect();
      const step = cards.length > 1 ? cards[1].getBoundingClientRect().left - first.left : first.width;
      if (step <= 0 || !first.width) return;
      const left = bounds.left - first.left;
      const delta = left - lastLeft;
      lastLeft = left;
      const next = new Set();
      // On phones a slice of the next cover is part of the resting layout.
      // Leave that slice painted. Reveal only the unseen part as it slides in.
      const peek = bounds.width < 2 * first.width ? Math.max(0, bounds.width - step) : 0;
      for (let i = Math.max(0, Math.floor(left / step)); i < cards.length; i++) {
        const x = i * step - left;
        if (x >= bounds.width) break;
        const width = Math.min(x + first.width, bounds.width) - Math.max(0, x);
        if (width <= 0) continue;
        const card = cards[i];
        next.add(card);
        const partial = card.classList.contains('is-peek');
        if (onRail.has(card) && !partial && card.classList.contains('is-visible')) continue;
        if (peek && width <= peek + 1 && (x > 0 || !delta || partial)) {
          card.classList.add('is-peek');
        } else if (partial || delta) {
          const right = partial ? x >= 0 : delta > 0;
          // Keep a substantial leading edge even on a one-frame jump.
          const hidden = Math.min(58, 100 - 100 * peek / first.width);
          card.style.setProperty('--slide-edge', right ? 'inset(0 ' + hidden + '% 0 0)' : 'inset(0 0 0 ' + hidden + '%)');
          card.classList.add('slide-in');
          card.classList.remove('is-peek', 'is-still');
        }
        enter(card);
      }
      for (const card of onRail) if (!next.has(card)) resetCover(card);
      onRail = next;
    };
    document.addEventListener('photo:ready', event => {
      const control = event.target.closest('.album-cover,.photo-open');
      if (!active || !control?.isConnected) return;
      if (control.parentElement === rail) {
        if (waiting.has(control)) syncRail();
      } else if (waiting.has(control)) enter(control);
    });

    const cancelExit = target => {
      clearTimeout(leaving.get(target));
      leaving.delete(target);
    };
    const leave = (entry, elements) => {
      const target = entry.target;
      for (const element of elements) waiting.delete(element);
      const rearm = () => {
        if (target === rail) onRail.clear();
        for (const element of elements) {
          element.classList.toggle('from-above', entry.boundingClientRect.bottom <= (entry.rootBounds?.top || 0));
          if (target === rail) resetCover(element);
          else element.classList.remove('is-visible', 'is-still');
        }
      };
      if (!elements.some(el => el.classList.contains('is-visible'))) return rearm();
      // Let a short scroll reversal or a mobile toolbar resize settle before
      // resetting anything. Never interrupt an entrance already in progress.
      const timer = setTimeout(async () => {
        // In WebKit playState can already say "finished" one frame before
        // the promise settles. Removing the class then fires animationcancel.
        const entrances = target.getAnimations?.({ subtree: true }).filter(a =>
          ['expose', 'rise', 'title-rise', 'focus-in', 'enter-actions', 'extend-rule', 'glint-in'].includes(a.animationName));
        if (entrances?.length) await Promise.allSettled(entrances.map(a => a.finished));
        if (leaving.get(target) !== timer) return;
        leaving.delete(target);
        if (!active || !target.isConnected) return;
        const box = target.getBoundingClientRect();
        if (box.height && box.bottom >= headerHeight && box.top <= innerHeight - 1) return;
        rearm();
      }, 220);
      leaving.set(target, timer);
    };
    const observeEntries = entries => {
      // A quick round trip can deliver both edges in one callback. Replaying
      // the stale exit first would rewind an already visible photo or title.
      const latest = new Map();
      for (const entry of entries) latest.set(entry.target, entry);
      for (const entry of latest.values()) {
        const elements = observed.get(entry.target);
        if (!active || !elements || !entry.target.isConnected) continue;
        cancelExit(entry.target);
        if (!entry.isIntersecting) leave(entry, elements);
        else if (entry.target === rail) syncRail();
        else elements.forEach(enter);
      }
    };
    // Preloading has its own margin in app.js. Keep the entrance for the
    // first visible pixel, even when the reader pauses just before a section.
    const createObserver = () => new IntersectionObserver(observeEntries, {
      rootMargin: '-' + headerHeight + 'px 0px -1px'
    });
    let revealObserver = 'IntersectionObserver' in window ? createObserver() : null;
    if (revealObserver && header && 'ResizeObserver' in window) {
      // Rotation can change the sticky header height. Only its actual height
      // matters, not every viewport resize from a collapsing browser toolbar.
      new ResizeObserver(() => {
        const height = header.offsetHeight;
        if (height === headerHeight) return;
        headerHeight = height;
        revealObserver.disconnect();
        revealObserver = createObserver();
        for (const target of observed.keys()) revealObserver.observe(target);
      }).observe(header);
    }

    const reveal = () => {
      // Changing a filter replaces only the gallery. Keep the rest of the
      // page observed continuously, including headings in mid-transition.
      for (const [target, elements] of observed) {
        if (active && target.isConnected && target.matches(targets)) continue;
        revealObserver.unobserve(target);
        if (target === rail) {
          rail.removeEventListener('scroll', syncRail);
          window.removeEventListener('resize', syncRail);
          elements.forEach(resetCover);
          onRail.clear();
          rail = null;
        }
        observed.delete(target);
        elements.forEach(el => waiting.delete(el));
        cancelExit(target);
      }
      document.querySelectorAll(targets).forEach(target => {
        if (observed.has(target)) return;
        // The staggered portraits keep their CSS delays, but the lower one
        // must not spend its entrance while only its neighbour is in view.
        const elements = target.matches('.album-list') ? Array.from(target.children) : [target];
        if (!active || !revealObserver) {
          for (const el of elements) {
            el.classList.add('is-visible');
            if (target.matches(galleryTargets)) el.classList.add('is-still');
          }
        } else {
          observed.set(target, elements);
          revealObserver.observe(target);
          if (target.matches('.album-list')) {
            rail = target;
            lastLeft = rail.scrollLeft;
            rail.addEventListener('scroll', syncRail, { passive: true });
            window.addEventListener('resize', syncRail);
            syncRail();
            // Paused motion shows all loaded images. Re-arm only the ones
            // outside this window, keeping even a partial preview in place.
            for (const card of elements) if (!onRail.has(card)) resetCover(card);
          }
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
