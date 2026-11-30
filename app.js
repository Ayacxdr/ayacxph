(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const config = window.AYACX_CONFIG;
  const gallery = $('gallery-content');
  const lightbox = $('lightbox');
  const tabs = [...document.querySelectorAll('[role="tab"]')];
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

  function imageDimensions({ width, height }) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) return null;
    return { width, height };
  }

  function createPhotoCard(series, index, inSpread) {
    const { photos } = series;
    const photo = photos[index];
    const total = photos.length;
    const card = node('article', 'photo-item');
    const button = node('button', 'photo-trigger');
    button.type = 'button';
    button.setAttribute('aria-label', `Abrir ${photo.title}${photo.demo ? ', imagen de demostración' : ''}`);
    const frame = node('span', 'photo-frame');
    const image = node('img');
    image.src = photo.src;
    image.alt = photo.alt;
    image.loading = 'lazy';
    image.decoding = 'async';
    image.draggable = false;
    const dimensions = imageDimensions(photo);
    if (dimensions) {
      image.width = dimensions.width;
      image.height = dimensions.height;
    }
    if (!inSpread && Number.isFinite(photo.frameRatio) && photo.frameRatio >= 0.5 && photo.frameRatio <= 3) {
      frame.style.aspectRatio = photo.frameRatio;
      frame.classList.add('photo-frame--cropped');
    }
    if (/^\d+(?:\.\d+)?% \d+(?:\.\d+)?%$/.test(photo.objectPosition)) {
      image.style.objectPosition = photo.objectPosition;
    }
    const overlay = node('span', 'photo-overlay', 'Ver imagen ');
    overlay.append(node('span', '', '↗'));
    frame.append(image, overlay);
    const number = value => String(value).padStart(2, '0');
    const caption = photo.demo
      ? `${photo.title} · Muestra`
      : `AYACX PH · ${number(index + 1)} / ${number(total)}`;
    button.append(frame, node('span', 'photo-caption', caption));
    button.addEventListener('click', () => openPhoto(series, index, button));
    card.append(button);
    return card;
  }

  function createSeries(series, index) {
    const section = node('section', 'photo-series');
    section.id = `serie-${series.id}`;
    section.setAttribute('aria-label', series.title);
    const heading = node('div', 'series-heading');
    const copy = node('div');
    const line = node('div', 'series-title-line');
    const number = node('span', 'series-number', String(index + 1).padStart(2, '0'));
    number.setAttribute('aria-hidden', 'true');
    line.append(number, node('h3', '', series.title));
    copy.append(line);
    if (series.description) copy.append(node('p', 'series-desc', series.description));
    const total = series.photos.length;
    heading.append(copy, node('span', 'series-count', total === 1 ? '1 foto' : `${total} fotos`));
    const grid = node('div', 'photo-grid');
    const spreadSize = { diptych: 2, triptych: 3 }[series.spread];
    const spread = spreadSize <= total ? node('div', 'photo-spread photo-spread--' + series.spread) : null;
    if (spread) grid.append(spread);
    series.photos.forEach((photo, photoIndex) => {
      const inSpread = spread && photoIndex < spreadSize;
      (inSpread ? spread : grid).append(createPhotoCard(series, photoIndex, inSpread));
    });
    section.append(heading, grid);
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
    const total = series.reduce((count, group) => count + group.photos.length, 0);

    for (const button of tabs) {
      const selected = button.dataset.tab === id;
      button.classList.toggle('is-active', selected);
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }

    gallery.setAttribute('aria-label', label);
    if (id === 'filmes') {
      gallery.replaceChildren(createFilmsPanel());
    } else {
      const sections = series.map(createSeries);
      if (id === 'retratos' && sections.length > 3) {
        const rest = sections.splice(3);
        const more = node('details', 'more-series');
        more.append(node('summary', '', `Otras ${rest.length} series de retratos`), ...rest);
        sections.push(more);
      }
      gallery.replaceChildren(...sections);
    }
    const labels = {
      retratos: `${total} retratos`,
      eventos: `${total} fotografías`,
      filmes: 'Creación audiovisual',
      muestras: `${total} imágenes de demostración`,
    };
    setText('gallery-count', labels[id]);
    setText('selection-label', id === 'retratos' ? 'Retratos por Ayacx Ph' : label);
    if (updateHistory) history.replaceState(history.state, '', `#${id}`);
    document.dispatchEvent(new Event('gallery:render'));
  }

  for (const [index, button] of tabs.entries()) {
    button.addEventListener('click', () => setTab(button.dataset.tab, true));
    button.addEventListener('keydown', event => {
      const targets = {
        ArrowLeft: (index - 1 + tabs.length) % tabs.length,
        ArrowRight: (index + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
      };
      if (!Object.hasOwn(targets, event.key)) return;
      event.preventDefault();
      const target = tabs[targets[event.key]];
      target.focus();
      setTab(target.dataset.tab, true);
    });
  }

  function syncHash() {
    const hash = location.hash.slice(1);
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
    setText('viewer-series', lightboxSeriesTitle);
    setText('viewer-collection', lightboxCollection);
    setText('viewer-counter', `${activePhotoIndex + 1} / ${lightboxPhotos.length}`);
    showImageDimensions(imageDimensions(photo));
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

  function showImageDimensions(dimensions) {
    const label = $('viewer-dimensions');
    if (!label) return;
    label.hidden = !dimensions;
    label.textContent = dimensions ? `${dimensions.width} × ${dimensions.height} px` : '';
  }

  $('viewer-image')?.addEventListener('load', (event) => {
    const photo = lightboxPhotos[activePhotoIndex];
    if (!photo) return;
    const image = event.currentTarget;
    showImageDimensions(imageDimensions(photo) || imageDimensions({ width: image.naturalWidth, height: image.naturalHeight }));
  });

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
  const swipeSurface = document.querySelector('.viewer-image-wrap');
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

  const menuToggle = document.querySelector('.menu-toggle');
  const nav = $('navigation');
  const mobile = matchMedia('(max-width: 700px)');
  function setMenu(open) {
    nav.classList.toggle('menu-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  }
  menuToggle.hidden = false;
  nav.classList.add('menu-ready');
  menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') === 'false'));
  nav.addEventListener('click', event => {
    if (!event.target.closest('a')) return;
    setMenu(false);
    if (mobile.matches) menuToggle.focus();
  });
  document.addEventListener('click', event => {
    if (!nav.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || menuToggle.getAttribute('aria-expanded') !== 'true') return;
    setMenu(false);
    menuToggle.focus();
  });
  mobile.addEventListener('change', () => setMenu(false));

  const navLinks = [...nav.querySelectorAll('a')];
  let navFrame = 0;
  function updateNav() {
    navFrame = 0;
    let active = navLinks[0];
    for (const link of navLinks) {
      if ($(link.hash.slice(1)).getBoundingClientRect().top <= $('site-header').offsetHeight + 20) active = link;
    }
    for (const link of navLinks) {
      link.classList.toggle('is-current', link === active);
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  function scheduleNavUpdate() {
    if (!navFrame) navFrame = requestAnimationFrame(updateNav);
  }
  addEventListener('scroll', scheduleNavUpdate, { passive: true });
  addEventListener('resize', scheduleNavUpdate);
  syncHash();
  updateNav();
})();
