/* One linear track, two identical laps. No per-frame DOM updates. */
(() => {
  'use strict';
  function start() {
    const strip = document.getElementById('contact-strip');
    const track = strip?.querySelector('.strip-track');
    const lap = track?.firstElementChild;
    const toggle = document.getElementById('strip-control');
    const viewer = document.getElementById('lightbox');
    if (!lap?.childElementCount || !track.animate || !toggle) return;

    const zone = strip.parentElement;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let paused = false;
    let hovering = false;
    let visible = true;
    let drag = null;
    let moved = false;
    let settling = 0;
    let keyboard = false;
    let duration = 1;
    let width = 1;

    strip.classList.add('loops');
    const travel = track.animate([
      { transform: 'translate3d(0, 0, 0)' },
      { transform: 'translate3d(-50%, 0, 0)' },
    ], { duration, iterations: Infinity, easing: 'linear' });
    travel.pause();
    travel.currentTime = 0;

    function sync() {
      const disabled = document.body.dataset.motion === 'off' || reduced.matches;
      toggle.hidden = disabled;
      const shouldRun = !disabled && !paused && visible && !document.hidden && !viewer.open &&
        !hovering && !keyboard && !drag && !settling;
      if (shouldRun) travel.play();
      else travel.pause();
    }

    const position = () => ((travel.currentTime || 0) % duration) / duration * width;
    const seek = x => { travel.currentTime = ((x % width + width) % width) / width * duration; };
    function resize() {
      const fraction = position() / width;
      width = lap.getBoundingClientRect().width || 1;
      duration = width * 1000 / (strip.clientWidth <= 640 ? 22 : 32);
      travel.effect.updateTiming({ duration });
      seek(fraction * width);
      sync();
    }
    function rest() {
      clearTimeout(settling);
      settling = setTimeout(() => {
        settling = 0;
        sync();
      }, 2200);
      sync();
    }

    toggle.addEventListener('click', () => {
      paused = !paused;
      toggle.classList.toggle('is-paused', paused);
      toggle.setAttribute('aria-label', paused ? 'Reanudar la tira de fotos' : 'Pausar la tira de fotos');
      clearTimeout(settling);
      settling = 0;
      sync();
    });
    zone.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      hovering = true;
      sync();
    });
    zone.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'mouse') return;
      hovering = false;
      sync();
    });

    strip.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      moved = false;
      drag = { id: event.pointerId, x: event.clientX, offset: position() };
      sync();
    });
    strip.addEventListener('dragstart', event => event.preventDefault());
    strip.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const distance = drag.x - event.clientX;
      if (!moved && Math.abs(distance) < 7) return;
      if (!moved) strip.setPointerCapture(drag.id);
      moved = true;
      seek(drag.offset + distance);
    });
    function release(event) {
      if (drag?.id !== event.pointerId) return;
      drag = null;
      if (event.pointerType === 'touch') rest();
      else sync();
    }
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    strip.addEventListener('click', event => {
      if (moved && event.detail) event.stopPropagation();
    }, true);
    strip.addEventListener('wheel', event => {
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      seek(position() + event.deltaX);
      rest();
    }, { passive: false });

    // Tabbing through the unique lap always brings the focused photo into view.
    strip.addEventListener('focusin', event => {
      if (!event.target.matches(':focus-visible') || !lap.contains(event.target)) return;
      keyboard = true;
      sync();
      const photo = event.target.getBoundingClientRect();
      const bounds = strip.getBoundingClientRect();
      if (photo.left < bounds.left || photo.right > bounds.right) seek(position() + photo.left - bounds.left);
    });
    strip.addEventListener('focusout', () => { keyboard = false; sync(); });

    const state = new MutationObserver(sync);
    state.observe(document.body, { attributes: true, attributeFilter: ['data-motion'] });
    state.observe(viewer, { attributes: true, attributeFilter: ['open'] });
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        visible = entries.at(-1).isIntersecting;
        sync();
      }).observe(strip);
      // A caption on a partially visible frame would be cut off at the edge.
      const captions = new IntersectionObserver(entries => {
        for (const entry of entries) {
          entry.target.classList.toggle('in-frame', entry.intersectionRatio >= .98);
        }
      }, { root: strip, threshold: .98 });
      track.querySelectorAll('.photo-open').forEach(photo => captions.observe(photo));
    }
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(lap);
    else window.addEventListener('resize', resize);
    resize();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
