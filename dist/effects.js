/* Optional silver reflections. Pointer work is coalesced; no perpetual JS loop. */
(() => {
  'use strict';

  const start = () => {
    const body = document.body;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const time = document.getElementById('quito-time');
    if (time && 'Intl' in window) {
      const clock = new Intl.DateTimeFormat('es-EC', {
        timeZone: 'America/Guayaquil', hourCycle: 'h23',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      });
      const studio = time.parentElement;
      let onscreen = !('IntersectionObserver' in window);
      let tick;
      const updateClock = () => {
        clearTimeout(tick);
        if (document.hidden || !onscreen) return;
        const value = clock.format(new Date());
        const hour = Number(value.slice(0, 2));
        time.textContent = value;
        time.dateTime = value;
        studio.classList.toggle('at-night', hour < 6 || hour >= 18);
        tick = setTimeout(updateClock, 1000 - Date.now() % 1000);
      };
      studio.hidden = false;
      document.addEventListener('visibilitychange', updateClock);
      if (onscreen) updateClock();
      else new IntersectionObserver(entries => {
        onscreen = entries.at(-1).isIntersecting;
        updateClock();
      }).observe(studio);
    }

    const surfaceSelector = '.nav-links,.service-card,.contact';
    const regions = document.querySelectorAll('.hero,.contact');
    let active = false;
    let current = null;
    let point = null;
    let frame = 0;

    const reset = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      point = null;
      if (!current) return;
      current.classList.remove('fx-hover');
      ['--fx-x','--fx-y'].forEach(name => current.style.removeProperty(name));
      current = null;
    };

    const sync = () => {
      active = body.dataset.motion === 'on' && !reduced.matches && !document.hidden;
      document.documentElement.classList.toggle('effects-dormant', document.hidden);
      if (!active || !finePointer.matches) reset();
    };

    const renderPointer = () => {
      frame = 0;
      if (!active || !current?.isConnected || !point) return reset();
      const bounds = current.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return reset();
      const x = Math.max(0, Math.min(1, (point.x - bounds.left) / bounds.width));
      const y = Math.max(0, Math.min(1, (point.y - bounds.top) / bounds.height));
      current.style.setProperty('--fx-x', `${(x * 100).toFixed(1)}%`);
      current.style.setProperty('--fx-y', `${(y * 100).toFixed(1)}%`);
      current.classList.add('fx-hover');
    };

    document.addEventListener('pointermove', event => {
      if (!active || !finePointer.matches || event.pointerType === 'touch') return;
      const surface = event.target instanceof Element ? event.target.closest(surfaceSelector) : null;
      if (!surface) return reset();
      if (current !== surface) {
        reset();
        current = surface;
      }
      point = { x:event.clientX, y:event.clientY };
      if (!frame) frame = requestAnimationFrame(renderPointer);
    }, { passive:true });

    document.addEventListener('pointerout', event => {
      if (current && (!(event.relatedTarget instanceof Node) || !current.contains(event.relatedTarget))) reset();
    }, { passive:true });
    document.addEventListener('pointercancel', reset, { passive:true });
    document.addEventListener('gallery:render', reset);
    document.addEventListener('click', reset, { passive:true });
    window.addEventListener('blur', reset);
    document.addEventListener('visibilitychange', sync);
    reduced.addEventListener?.('change', sync);
    finePointer.addEventListener?.('change', sync);
    new MutationObserver(sync).observe(body, { attributes:true, attributeFilter:['data-motion'] });

    if ('IntersectionObserver' in window) {
      const visibility = new IntersectionObserver(entries => {
        entries.forEach(entry => entry.target.classList.toggle('effects-in-view', entry.isIntersecting));
      }, { rootMargin:'80px 0px', threshold:0 });
      regions.forEach(region => visibility.observe(region));
    } else {
      regions.forEach(region => region.classList.add('effects-in-view'));
    }
    body.classList.add('effects-ready');
    sync();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once:true });
  else start();
})();
