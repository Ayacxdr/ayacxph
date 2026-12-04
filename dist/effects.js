/* Optional silver reflections. Pointer work is coalesced; no perpetual JS loop. */
(() => {
  'use strict';

  const start = () => {
    const body = document.body;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const surfaceSelector = '.photo-open,.nav-links,.floating-label,.vision-caption,.hero-frame,.service-card';
    const regions = document.querySelectorAll('.hero,.gallery-tools,.vision,.contact');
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
      ['--fx-x','--fx-y','--fx-tilt-x','--fx-tilt-y'].forEach(name => current.style.removeProperty(name));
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
      if (current.classList.contains('photo-open')) {
        current.style.setProperty('--fx-tilt-x', `${((.5 - y) * 3).toFixed(2)}deg`);
        current.style.setProperty('--fx-tilt-y', `${((x - .5) * 4).toFixed(2)}deg`);
      }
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
