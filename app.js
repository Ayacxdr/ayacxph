(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const config = window.AYACX_CONFIG;
  const gallery = $('collections');
  const lightbox = $('viewer');
  const tabs = [...document.querySelectorAll('.tabs [data-category]')];
  const collections = {
    retratos: { label: 'Retratos', series: config.portraitSeries },
    eventos: { label: 'Eventos', series: config.eventSeries },
    filmes: { label: 'En movimiento', series: [] },
    muestras: {
      label: 'Muestras',
      series: config.sampleSeries.map(series => ({
        ...series,
        photos: series.photos.map(photo => ({ ...photo, series: series.id })),
      })),
    },
  };

  let activeTab;
  let lightboxPhotos = [];
  let lightboxSeriesTitle;
  let lightboxCollection;
  let activePhotoIndex = 0;
  let lightboxFocus = null;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function setText(id, value) {
    $(id).textContent = value;
  }

  function safeExternalUrl(value) {
    if (typeof value !== 'string' || !value) return null;
    try {
      const url = new URL(value);
      return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
    } catch { return null; }
  }

  function safeOriginalUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = new URL(value, document.baseURI);
      if (!['http:', 'https:'].includes(url.protocol) || url.origin !== location.origin || url.username || url.password) return null;
      return url.href;
    } catch { return null; }
  }

  function createPhotoCard(series, photo, index) {
    const button = node('button', 'photo');
    button.type = 'button';
    button.style.setProperty('--ratio', String(photo.frameRatio));
    button.style.setProperty('--pos', photo.objectPosition || 'center');
    button.setAttribute('aria-label', 'Abrir ' + photo.title);
    const image = node('img');
    image.src = photo.src;
    image.alt = photo.alt;
    const openingPair = series === collections[activeTab].series[0] && index < 2;
    image.loading = openingPair ? 'eager' : 'lazy';
    image.decoding = 'async';
    image.draggable = false;
    const caption = node('span', 'photo-label', photo.title);
    const arrow = node('i', '', '↗');
    arrow.setAttribute('aria-hidden', 'true');
    caption.append(arrow);
    button.append(image, caption);
    button.addEventListener('click', () => openPhoto(series, index, button));
    return button;
  }

  function createSeries(series) {
    const section = node('section', 'collection');
    section.id = 'serie-' + series.id;
    section.setAttribute('aria-label', series.title);
    const header = node('div', 'collection-title');
    const copy = node('div');
    const labels = { retratos: 'SERIE FOTOGRÁFICA', eventos: 'COLECCIÓN DE EVENTOS', muestras: 'MUESTRAS' };
    copy.append(node('div', 'eyebrow', labels[activeTab]), node('h2', '', series.title));
    if (series.description) copy.append(node('p', 'collection-desc', series.description));
    const count = series.photos.length;
    // The count and order are shared by the grid and the viewer.
    header.append(copy, node('span', 'count', count === 1 ? '1 fotografía' : count + ' fotografías'));
    const grid = node('div', 'grid');
    let first = 0;
    while (first < count) {
      const remaining = count - first;
      const planned = series.rowSizes?.[grid.childElementCount];
      // Split a final group of four into two pairs when no row was curated.
      const defaultSize = remaining === 4 ? 2 : 3;
      const size = Math.min(remaining, [1, 2, 3].includes(planned) ? planned : defaultSize);
      const row = node('div', 'photo-row');
      for (let i = first; i < first + size; i++) {
        row.append(createPhotoCard(series, series.photos[i], i));
      }
      grid.append(row);
      first += size;
    }
    section.append(header, grid);
    return section;
  }

  function createFilmsPanel() {
    const panel = node('div', 'filmes-panel');
    panel.append(
      node('span', 'eyebrow', 'EN MOVIMIENTO / FILMES'),
      node('h3', '', 'Próximamente.'),
      node('p', '', 'Historias que también se sienten en movimiento.')
    );
    const link = node('a', '', 'Hablemos de tu idea ↗');
    const url = new URL($('contact-link').href);
    if (url.hostname === 'wa.me') {
      url.searchParams.set('text', 'Hola Ayacx Ph, tengo una idea para crear contenido audiovisual o un filme. ¿Podemos hablar?');
    }
    link.href = url.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    panel.append(link);
    return panel;
  }

  function setTab(id, updateHistory = false) {
    if (!Object.hasOwn(collections, id) || id === activeTab) return;
    activeTab = id;
    const { label, series } = collections[id];
    for (const button of tabs) {
      const selected = tabIds[button.dataset.category] === id;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    }

    gallery.setAttribute('aria-label', label);
    if (id === 'filmes') {
      gallery.replaceChildren(createFilmsPanel());
    } else {
      const selection = series.filter(group => group.featured || id === 'muestras');
      gallery.replaceChildren(...selection.map(createSeries));
      const other = series.filter(group => !selection.includes(group));
      if (other.length) {
        const more = node('details', 'more-series');
        more.append(node('summary', '', 'Ver las demás series de ' + label.toLowerCase()), ...other.map(createSeries));
        gallery.append(more);
      }
    }
    if (updateHistory) history.replaceState(history.state, '', '#' + id);
  }

  const tabIds = { retrato: 'retratos', evento: 'eventos' };
  for (const button of tabs) {
    button.addEventListener('click', () => setTab(tabIds[button.dataset.category], true));
  }

  function syncHash() {
    const hash = location.hash.slice(1);
    if (hash === 'servicios') {
      location.replace('./servicios.html');
      return;
    }
    if (hash.startsWith('serie-')) {
      const group = Object.entries(collections).find(([, collection]) =>
        collection.series.some(series => 'serie-' + series.id === hash));
      if (group) {
        setTab(group[0]);
        const section = $(hash);
        const more = section.closest('details');
        if (more) more.open = true;
        requestAnimationFrame(() => section.scrollIntoView({ block: 'start', behavior: 'instant' }));
        return;
      }
    }
    if (Object.hasOwn(collections, hash)) {
      setTab(hash);
      requestAnimationFrame(() => $('portafolio').scrollIntoView({ block: 'start', behavior: 'instant' }));
    } else if (!activeTab) {
      setTab('retratos');
    }
  }
  addEventListener('hashchange', syncHash);

  function updateModalState() {
    document.body.classList.toggle('no-scroll', Boolean(lightbox?.open));
  }

  function paintLightbox() {
    const photo = lightboxPhotos[activePhotoIndex];
    if (!photo) return;
    const image = $('viewer-image');
    const originalUrl = safeOriginalUrl(photo.originalSrc);
    if (image) {
      image.src = originalUrl || photo.src;
      image.alt = photo.alt;
    }
    setText('viewer-title', photo.title);
    setText('viewer-series', lightboxSeriesTitle.toLocaleUpperCase('es'));
    setText('viewer-category', lightboxCollection);
    setText('viewer-counter', `${activePhotoIndex + 1} / ${lightboxPhotos.length}`);
    const originalLink = $('viewer-original');
    if (originalLink) {
      originalLink.hidden = !originalUrl;
      if (originalUrl) {
        originalLink.href = originalUrl;
        originalLink.setAttribute('aria-label', `Ver archivo original de ${photo.title} (se abre en otra pestaña)`);
      } else {
        originalLink.removeAttribute('href');
        originalLink.removeAttribute('aria-label');
      }
    }
    const credit = $('viewer-credit');
    if (credit) {
      credit.textContent = photo.demo
        ? `${photo.credit ? `${photo.credit} · ` : ''}Imagen de demostración`
        : 'Ayacx Ph · Colección personal';
      const url = safeExternalUrl(photo.creditUrl);
      if (credit instanceof HTMLAnchorElement) {
        if (url) {
          credit.href = url;
          credit.target = '_blank';
          credit.rel = 'noopener noreferrer';
        } else {
          credit.removeAttribute('href');
          credit.removeAttribute('target');
        }
      }
    }
    for (const id of ['viewer-prev', 'viewer-next']) {
      if ($(id)) $(id).disabled = lightboxPhotos.length < 2;
    }
  }

  // Rapid mouse clicks should navigate, never select or drag the photo.
  // Keep this scoped to the viewer so the rest of the page remains selectable.
  lightbox?.addEventListener('selectstart', (event) => event.preventDefault());
  $('viewer-image')?.addEventListener('dragstart', (event) => event.preventDefault());

  function openPhoto(series, index, trigger) {
    lightboxPhotos = series.photos;
    lightboxSeriesTitle = series.title;
    lightboxCollection = collections[activeTab].label;
    activePhotoIndex = index;
    lightboxFocus = trigger || document.activeElement;
    paintLightbox();
    if (!lightbox.open) lightbox.showModal();
    updateModalState();
    $('viewer-close')?.focus();
  }

  function movePhoto(direction) {
    if (lightboxPhotos.length < 2) return;
    activePhotoIndex = (activePhotoIndex + direction + lightboxPhotos.length) % lightboxPhotos.length;
    paintLightbox();
  }

  $('viewer-close')?.addEventListener('click', () => lightbox?.close());
  $('viewer-prev')?.addEventListener('click', () => movePhoto(-1));
  $('viewer-next')?.addEventListener('click', () => movePhoto(1));
  lightbox?.addEventListener('close', () => {
    // A new photo can open before the previous dialog's close event is delivered.
    if (lightbox.open) return;
    lightboxPhotos = [];
    $('viewer-image').removeAttribute('src');
    updateModalState();
    if (lightboxFocus?.isConnected) lightboxFocus.focus({ preventScroll: true });
  });

  function closeOnBackdrop(dialog) {
    if (!dialog) return;
    let pressedOnBackdrop = false;
    dialog.addEventListener('pointerdown', (event) => {
      pressedOnBackdrop = event.target === dialog;
    });
    dialog.addEventListener('click', (event) => {
      if (pressedOnBackdrop && event.target === dialog) dialog.close();
      pressedOnBackdrop = false;
    });
  }
  closeOnBackdrop(lightbox);

  const contact = config.contact || {};
  const contactLink = $('contact-link');
  const whatsapp = typeof contact.whatsapp === 'string' ? contact.whatsapp.trim() : '';
  if (contactLink && /^[1-9]\d{7,14}$/.test(whatsapp)) {
    const url = new URL(contactLink.href);
    url.pathname = `/${whatsapp}`;
    contactLink.href = url.href;
    contactLink.target = '_blank';
    contactLink.rel = 'noopener noreferrer';
  } else if (contactLink && typeof contact.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
    contactLink.href = `mailto:${encodeURIComponent(contact.email).replace('%40', '@')}`;
    contactLink.textContent = 'Escríbeme';
    contactLink.removeAttribute('target');
  } else if (contactLink && typeof contact.instagram === 'string' && contact.instagram.trim()) {
    const value = contact.instagram.trim();
    let instagram = null;
    if (/^@?[a-zA-Z0-9_.]+$/.test(value)) instagram = `https://www.instagram.com/${value.replace(/^@/, '')}/`;
    else {
      try {
        const url = new URL(value);
        if (url.protocol === 'https:' && /^(www\.)?instagram\.com$/.test(url.hostname)) instagram = url.href;
      } catch { /* Leave the verified fallback link untouched. */ }
    }
    if (instagram) {
      contactLink.href = instagram;
      contactLink.textContent = 'Hablemos en Instagram';
      contactLink.target = '_blank';
      contactLink.rel = 'noopener noreferrer';
    }
  }

  let touchStart;
  const swipeSurface = document.querySelector('.viewer-media');
  swipeSurface.addEventListener('touchstart', event => {
    touchStart = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  swipeSurface.addEventListener('touchcancel', () => { touchStart = null; }, { passive: true });
  swipeSurface.addEventListener('touchend', event => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const x = touch.clientX - touchStart.clientX;
    const y = touch.clientY - touchStart.clientY;
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) movePhoto(x < 0 ? 1 : -1);
    touchStart = null;
  }, { passive: true });
  lightbox.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    movePhoto(event.key === 'ArrowRight' ? 1 : -1);
  });

  const motionButton = $('motion-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;
  try { paused = localStorage.getItem('ayacx-motion') === 'off'; } catch { /* Optional storage. */ }
  function paintMotion() {
    const off = paused || reduced.matches;
    document.documentElement.classList.toggle('motion-off', off);
    motionButton.hidden = false;
    motionButton.disabled = reduced.matches;
    motionButton.setAttribute('aria-pressed', String(!off));
    motionButton.textContent = off ? 'Movimiento pausado' : 'Movimiento activo';
  }
  motionButton.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('ayacx-motion', paused ? 'off' : 'on'); } catch { /* Optional storage. */ }
    paintMotion();
  });
  reduced.addEventListener('change', paintMotion);
  paintMotion();
  syncHash();
})();
