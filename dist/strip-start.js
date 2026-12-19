/* Render the exact responsive selections while the full gallery is downloading. */
(() => {
  const strip = document.getElementById('contact-strip');
  const hints = document.querySelectorAll('link[data-strip-position]');
  if (!strip || !hints.length) return;
  const track = document.createElement('div');
  track.className = 'strip-track';
  track.setAttribute('aria-hidden', 'true');
  const lap = document.createElement('div');
  lap.className = 'strip-lap';
  track.append(lap);
  for (const hint of hints) {
    const frame = document.createElement('div');
    frame.className = 'photo-open';
    lap.append(frame);
    if (hint.media && !matchMedia(hint.media).matches) continue;
    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    image.fetchPriority = hint.fetchPriority || 'auto';
    image.style.objectPosition = hint.dataset.stripPosition;
    image.sizes = hint.getAttribute('imagesizes');
    image.srcset = hint.getAttribute('imagesrcset');
    image.src = image.srcset.split(' ')[0];
    frame.append(image);
  }
  strip.append(track);
})();
