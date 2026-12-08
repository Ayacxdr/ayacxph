/* Ayacx Ph — published gallery and accessible image viewer. */
(() => {
  'use strict';

  const boot = () => {
    const $ = (id) => document.getElementById(id);
    const gallery = $('gallery');
    if (!gallery) return;

    const config = window.AYACX_CONFIG || {};
    const labels = { retrato: 'Retrato', evento: 'Evento' };
    const categoryTitles = { retrato: 'Retratos', evento: 'Eventos', filmes: 'En movimiento' };
    const categoryHashes = { retrato: '#retratos', evento: '#eventos', filmes: '#filmes' };
    const filterForHash = (hash) => Object.keys(categoryHashes).find((category) => categoryHashes[category] === hash);
    const publishedPhotos = (Array.isArray(config.photos) ? config.photos : [])
      .filter((photo) => photo && typeof photo.src === 'string' && Object.hasOwn(labels, photo.category))
      .map((photo, index) => ({
        ...photo,
        id: String(photo.id || `sample-${index}`),
        title: String(photo.title || 'Sin título'),
        alt: String(photo.alt || photo.title || 'Fotografía de la colección'),
        demo: photo.demo !== false,
      }));
    const readSeries = (items, defaultTitle) => {
      const seriesMap = new Map();
      (Array.isArray(items) ? items : []).forEach((series) => {
        if (!series || typeof series.id !== 'string' || !series.id.trim() || seriesMap.has(series.id.trim())) return;
        const id = series.id.trim();
        seriesMap.set(id, {
          id,
          title: typeof series.title === 'string' && series.title.trim() ? series.title.trim() : defaultTitle,
          description: typeof series.description === 'string' ? series.description.trim() : '',
        });
      });
      return seriesMap;
    };
    const seriesByCategory = {
      retrato: readSeries(config.portraitSeries, 'Serie de retratos'),
      evento: readSeries(config.eventSeries, 'Historias de un encuentro'),
    };
    const fallbackSeries = {
      retrato: { id: null, title: 'Retratos personales', description: 'Una colección personal, abierta a nuevas miradas.' },
      evento: { id: null, title: 'Encuentros', description: 'Instantes que cuentan lo vivido.' },
    };

    let lightboxPhotos = [];
    let currentFilter = filterForHash(window.location.hash) || 'retrato';
    let activePhotoIndex = 0;
    let lightboxFocus = null;
    let viewerSelection = 0;
    let openingPhoto = false;
    const loadedCards = new WeakMap();
    const cardVariants = new WeakMap();
    function sizeCard(image) {
      const box = image.getBoundingClientRect();
      const fromHeight = box.height * Number(image.getAttribute('width')) / Number(image.getAttribute('height'));
      if (!(fromHeight > 0 && box.width > 0)) return;
      const fit = getComputedStyle(image).objectFit;
      image.sizes = Math.ceil(fit === 'cover' ? Math.max(box.width, fromHeight) : Math.min(box.width, fromHeight)) + 'px';
    }
    const cardSizes = 'ResizeObserver' in window ? new ResizeObserver(entries => {
      for (const { target } of entries) sizeCard(target);
    }) : null;
    const sharpenCard = image => {
      const variants = cardVariants.get(image);
      if (!variants) return;
      sizeCard(image);
      cardSizes?.observe(image);
      image.srcset = variants;
    };
    const visibleCards = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        visibleCards.unobserve(target);
        sharpenCard(target);
      }
    }, { rootMargin: '120px 0px' }) : null;
    const preparedPreviews = new Map();
    const preparedPhotos = new Map();
    const filters = [...document.querySelectorAll('button[data-filter]')];
    const lightbox = $('lightbox');

    const setText = (id, value) => {
      const element = $(id);
      if (element) element.textContent = value;
    };
    const node = (tag, className, text) => {
      const element = document.createElement(tag);
      if (className) element.className = className;
      if (text !== undefined) element.textContent = text;
      return element;
    };
    const safeExternalUrl = (value) => {
      if (typeof value !== 'string' || !value) return null;
      try {
        const url = new URL(value);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
      } catch { return null; }
    };
    const safeOriginalUrl = (value) => {
      if (typeof value !== 'string' || !value.trim()) return null;
      try {
        const url = new URL(value, document.baseURI);
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
        if (url.origin === window.location.origin) return url.href;
        const repositoryPhoto = url.origin === 'https://raw.githubusercontent.com'
          && /^\/Ayacxdr\/ayacxph\/[0-9a-f]{40}\/dist\/originales\/.+\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname);
        return repositoryPhoto ? url.href : null;
      } catch { return null; }
    };
    const imageDimensions = (photo) => {
      const { width, height } = photo || {};
      return Number.isInteger(width) && Number.isInteger(height) && width > 0 && height > 0 && width <= 100000 && height <= 100000
        ? { width, height } : null;
    };
    const safeFrameRatio = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0.5 && value <= 3 ? value : null;
    const safeObjectPosition = (value) => {
      if (typeof value !== 'string') return null;
      const match = value.trim().match(/^(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
      if (!match) return null;
      const [x, y] = [Number(match[1]), Number(match[2])];
      return x >= 0 && x <= 100 && y >= 0 && y <= 100 ? `${x}% ${y}%` : null;
    };
    const seriesFor = (photo) => (typeof photo.series === 'string' && seriesByCategory[photo.category]?.get(photo.series.trim())) || fallbackSeries[photo.category];
    const layoutFor = (photo) => {
      if (photo.layout === 'portrait' || photo.layout === 'landscape') return photo.layout;
      const dimensions = !photo.demo && imageDimensions(photo);
      return dimensions ? dimensions.width > dimensions.height ? 'landscape' : 'portrait' : null;
    };
    const frameRatioFor = (photo) => {
      const dimensions = imageDimensions(photo);
      return safeFrameRatio(photo.frameRatio) || (layoutFor(photo) === 'landscape' && dimensions ? safeFrameRatio(dimensions.width / dimensions.height) : null);
    };

    function groupPhotos(photos, category) {
      const grouped = new Map();
      photos.forEach((photo) => {
        const series = seriesFor(photo);
        if (!grouped.has(series.id)) grouped.set(series.id, { ...series, photos: [] });
        grouped.get(series.id).photos.push(photo);
      });
      const groups = [...seriesByCategory[category].keys()].filter((id) => grouped.has(id)).map((id) => grouped.get(id));
      if (grouped.has(null)) groups.push(grouped.get(null));
      return groups;
    }

    function syncFilterButtons() {
      filters.forEach((button) => {
        const selected = button.dataset.filter === currentFilter;
        button.setAttribute('aria-pressed', String(selected));
        button.classList.toggle('is-active', selected);
      });
    }

    function updateFilterHash() {
      const hash = categoryHashes[currentFilter];
      if (hash && hash !== window.location.hash) {
        try { window.history.replaceState(window.history.state, '', hash); }
        catch { /* Filtering remains usable when browser history is unavailable. */ }
      }
    }

    function scrollToCollection() {
      requestAnimationFrame(() => {
        ($('retratos') || $('portafolio'))?.scrollIntoView({ block: 'start', behavior: 'auto' });
      });
    }

    function createPhotoCard(seriesPhotos, index) {
        const photo = seriesPhotos[index];
        const layout = layoutFor(photo);
        const article = node('article', `photo-card${layout ? ` photo-card--${layout}` : ''}${!photo.demo ? ' photo-card--authored' : ''}`);
        article.dataset.category = photo.category;
        const button = node('button', 'photo-open');
        button.type = 'button';
        button.setAttribute('aria-label', `Ver ${photo.title}${photo.demo ? ', imagen de demostración' : ''}`);
        const dimensions = imageDimensions(photo);
        const ratio = frameRatioFor(photo);
        if (ratio) button.style.aspectRatio = `var(--series-frame, ${ratio})`;
        const image = node('img');
        image.alt = photo.alt;
        image.loading = 'lazy';
        image.decoding = 'async';
        image.sizes = 'auto, (max-width: 640px) calc(100vw - 40px), (max-width: 900px) 48vw, 640px';
        const first = photo.srcset?.split(',')[0].trim().split(/\s+/)[0];
        if (first) {
          const original = safeOriginalUrl(photo.originalSrc);
          const widest = parseInt(photo.srcset.trim().split(/\s+/).at(-1), 10);
          const sources = original && dimensions?.width > widest
            ? photo.srcset + ', ' + original + ' ' + dimensions.width + 'w'
            : photo.srcset;
          cardVariants.set(image, sources);
        }
        image.addEventListener('load', () => {
          if (!image.isConnected) return;
          loadedCards.set(photo, image.currentSrc);
          if (!cardVariants.has(image) || image.srcset) return;
          if (visibleCards) visibleCards.observe(image);
          else sharpenCard(image);
        });
        image.src = first || photo.src;
        const objectPosition = safeObjectPosition(photo.objectPosition);
        if (objectPosition) image.style.objectPosition = objectPosition;
        if (dimensions) {
          image.width = dimensions.width;
          image.height = dimensions.height;
        }
        image.addEventListener('error', () => {
          if (cardVariants.delete(image)) {
            visibleCards?.unobserve(image);
            cardSizes?.unobserve(image);
            image.removeAttribute('srcset');
            image.src = safeOriginalUrl(photo.originalSrc) || photo.src;
            return;
          }
          article.classList.add('image-unavailable');
          image.alt = `${photo.title}: no se pudo cargar la imagen`;
        });
        const overlay = node('span', 'photo-overlay');
        overlay.append(node('span', 'view-label', 'Ver imagen'));
        button.append(image, overlay);
        button.addEventListener('click', () => openPhoto(seriesPhotos, index, button));
        const caption = node('div', 'photo-caption');
        const captionText = node('div');
        captionText.append(node('h4', '', photo.title), node('p', '', labels[photo.category]));
        caption.append(captionText, node('span', 'photo-mark', photo.demo ? 'Muestra' : 'Personal'));
        article.append(button, caption);
        return article;
    }

    function createPhotoSeries(group, groupIndex) {
      const section = node('section', 'portrait-series');
      const titleId = `${currentFilter}-series-title-${groupIndex + 1}`;
      section.setAttribute('aria-labelledby', titleId);
      const header = node('div', 'portrait-series-header reveal');
      const index = node('span', 'series-index', String(groupIndex + 1).padStart(2, '0'));
      index.setAttribute('aria-hidden', 'true');
      const text = node('div', 'series-heading');
      const title = node('h3', 'series-title', group.title);
      title.id = titleId;
      text.append(title);
      if (group.description) text.append(node('p', 'series-description', group.description));
      const count = group.photos.length;
      const noun = currentFilter === 'retrato' ? count === 1 ? 'retrato' : 'retratos' : count === 1 ? 'fotografía' : 'fotografías';
      header.append(index, text, node('span', 'series-count', `${count} ${noun}`));
      section.append(header);

      if (group.id === 'miradas-del-aula') {
        const grid = node('div', 'portrait-series-grid aula-grid');
        group.photos.forEach((photo, index) => grid.append(createPhotoCard(group.photos, index)));
        section.append(grid);
        return section;
      }

      // Split the final four into pairs while preserving every reading order.
      for (let start = 0; start < group.photos.length;) {
        const remaining = group.photos.length - start;
        const rowSize = remaining === 4 ? 2 : Math.min(3, remaining);
        const rowPhotos = group.photos.slice(start, start + rowSize);
        const orientations = new Set(rowPhotos.map((photo) => layoutFor(photo) || 'portrait'));
        const mixed = orientations.size > 1;
        const row = node('div', `portrait-series-grid${rowPhotos.length === 2 ? ' portrait-series-grid--pair' : ''}${mixed ? ' portrait-series-grid--mixed' : ''}`);
        if (mixed) row.style.setProperty('--series-columns', rowPhotos.map((photo) => `${frameRatioFor(photo) || 0.8}fr`).join(' '));
        for (let index = start; index < start + rowSize; index++) {
          row.append(createPhotoCard(group.photos, index));
        }
        section.append(row);
        start += rowSize;
      }
      return section;
    }

    function createFilmsCollection() {
      const section = node('section', 'films-collection reveal');
      section.setAttribute('aria-labelledby', 'films-title');
      const copy = node('div', 'films-copy');
      copy.append(node('p', 'films-eyebrow', 'Filmes · Contenido & multimedia'));
      const title = node('h3', 'films-title', 'En movimiento.');
      title.id = 'films-title';
      copy.append(title, node('p', 'films-intro', 'Historias con ritmo. Imágenes que se sienten. Una mirada que continúa más allá del instante.'));
      const status = node('div', 'films-status');
      status.append(node('span', 'films-status-dot'), node('span', '', 'Próximamente'));
      status.firstElementChild.setAttribute('aria-hidden', 'true');
      copy.append(status, node('p', 'films-note', 'Un nuevo espacio para filmes y creación de contenido.'));
      const contact = node('a', 'films-contact', 'Hablemos de tu idea');
      contact.href = '#contacto';
      const arrow = node('span', 'films-contact-arrow');
      arrow.setAttribute('aria-hidden', 'true');
      contact.append(arrow);
      copy.append(contact);

      const visual = node('div', 'films-visual');
      visual.setAttribute('aria-hidden', 'true');
      const frames = node('div', 'films-frames');
      for (let index = 0; index < 3; index += 1) {
        const frame = node('div', `films-frame films-frame--${index + 1}`);
        frame.append(node('span', 'films-frame-light'), node('span', 'films-frame-number', String(index + 1).padStart(2, '0')));
        frames.append(frame);
      }
      visual.append(frames, node('span', 'films-visual-label', 'Luz / Tiempo / Movimiento'));
      section.append(copy, visual);
      return section;
    }

    function renderGallery(announce = false) {
      visibleCards?.disconnect();
      cardSizes?.disconnect();
      if (openingPhoto) clearViewerSelection();
      if (lightbox?.open) lightbox.close();
      const isFilms = currentFilter === 'filmes';
      const categoryPhotos = publishedPhotos.filter((photo) => photo.category === currentFilter);
      const groups = isFilms ? [] : groupPhotos(categoryPhotos, currentFilter);
      const fragment = document.createDocumentFragment();
      gallery.classList.toggle('gallery--series', !isFilms);
      gallery.classList.toggle('gallery--films', isFilms);
      if (isFilms) {
        fragment.append(createFilmsCollection());
      } else {
        groups.forEach((group, groupIndex) => {
          fragment.append(createPhotoSeries(group, groupIndex));
        });
      }

      if (!isFilms && categoryPhotos.length === 0) {
        const empty = node('div', 'gallery-empty');
        empty.append(node('h3', '', 'Un espacio para otra mirada.'), node('p', '', 'Todavía no hay fotografías en esta categoría. Explora las otras colecciones.'));
        fragment.append(empty);
      }

      gallery.replaceChildren(fragment);
      const total = categoryPhotos.length;
      const countText = `${total} ${currentFilter === 'retrato' ? total === 1 ? 'retrato' : 'retratos' : total === 1 ? 'imagen' : 'imágenes'}`;
      setText('photo-count', isFilms ? 'Filmes & multimedia' : countText);
      setText('selection-label', isFilms ? 'Otra forma de mirar' : `${categoryTitles[currentFilter]} por Ayacx Ph`);
      if (announce) {
        setText('gallery-status', isFilms
          ? 'En movimiento: filmes, contenido y multimedia. Próximamente.'
          : `${countText} en ${groups.length} ${groups.length === 1 ? 'serie' : 'series'} de ${categoryTitles[currentFilter].toLowerCase()}.`);
      }
      document.dispatchEvent(new CustomEvent('gallery:render'));
    }

    filters.forEach((button) => {
      button.addEventListener('click', () => {
        const requestedFilter = button.dataset.filter;
        if (!Object.hasOwn(categoryTitles, requestedFilter)) return;
        currentFilter = requestedFilter;
        syncFilterButtons();
        updateFilterHash();
        renderGallery(true);
      });
      button.setAttribute('aria-pressed', String(button.dataset.filter === currentFilter));
      button.classList.toggle('is-active', button.dataset.filter === currentFilter);
    });

    window.addEventListener('hashchange', () => {
      const requestedFilter = filterForHash(window.location.hash);
      if (!requestedFilter) return;
      currentFilter = requestedFilter;
      syncFilterButtons();
      renderGallery(true);
      scrollToCollection();
    });

    function updateModalState() {
      document.body.classList.toggle('modal-open', Boolean(lightbox?.open));
    }

    function keepPrepared(cache, photos) {
      for (const [photo, entry] of cache) {
        if (photos.includes(photo)) continue;
        cache.delete(photo);
        if (!entry.ready) {
          entry.image.removeAttribute('src');
        }
      }
    }

    function prepareImage(cache, photo, url, priority) {
      const cached = cache.get(photo);
      if (cached?.image.src === url) {
        cached.image.fetchPriority = priority;
        return cached;
      }
      const image = new Image();
      image.alt = photo.alt;
      image.draggable = false;
      image.fetchPriority = priority;
      image.src = url;
      const entry = { image, ready: false };
      entry.decoded = image.decode().then(() => {
        entry.ready = true;
        return true;
      }, () => {
        if (cache.get(photo) === entry) cache.delete(photo);
        return false;
      });
      cache.set(photo, entry);
      return entry;
    }

    function preparePreview(photo, priority) {
      const candidates = (photo.srcset || '').split(',').map(part => {
        const [path, descriptor] = part.trim().split(/\s+/);
        return { url: path ? new URL(path, document.baseURI).href : null, width: parseInt(descriptor, 10) };
      });
      const card = loadedCards.get(photo);
      const cssWidth = Math.min(innerWidth, innerHeight * photo.width / photo.height);
      const target = Math.min(photo.width, cssWidth * (devicePixelRatio || 1));
      const fitted = candidates.find(item => item.width >= target) || candidates.at(-1);
      // Reuse a decoded card for neighbors. Fetch only a small view for an unseen neighbor.
      const url = priority === 'low' ? card || candidates[0].url : fitted.url;
      if (!url || url === safeOriginalUrl(photo.originalSrc)) return null;
      return prepareImage(preparedPreviews, photo, url, priority);
    }

    function nearbyPhotos() {
      const count = lightboxPhotos.length;
      const connection = navigator.connection;
      if (count < 2 || connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType)) return [];
      const next = lightboxPhotos[(activePhotoIndex + 1) % count];
      const previous = lightboxPhotos[(activePhotoIndex + count - 1) % count];
      return next === previous || connection?.effectiveType === '3g' ? [next] : [next, previous];
    }

    function originalsWithinBudget(selected, neighbors) {
      // Budget decoded pixels for speculative loads only. The selected original is unrestricted.
      let sparePixels = 12_000_000 - selected.width * selected.height;
      return neighbors.filter(photo => {
        const pixels = photo.width * photo.height;
        if (!safeOriginalUrl(photo.originalSrc) || !(pixels > 0 && pixels <= sparePixels)) return false;
        sparePixels -= pixels;
        return true;
      });
    }

    async function paintLightbox() {
      const photo = lightboxPhotos[activePhotoIndex];
      if (!photo) return;
      const selection = ++viewerSelection;
      const originalUrl = safeOriginalUrl(photo.originalSrc);
      const neighbors = nearbyPhotos();
      const nearbyOriginals = originalsWithinBudget(photo, neighbors);
      keepPrepared(preparedPhotos, [photo, ...nearbyOriginals]);
      keepPrepared(preparedPreviews, [photo, ...neighbors]);
      const media = $('lightbox-media');
      const isCurrent = () => selection === viewerSelection && (openingPhoto || lightbox.open);
      let quality = 0;

      // Keep the previous photo and its caption together until the new selection can be painted.
      const present = (image, rank) => {
        if (!isCurrent() || rank <= quality) return;
        if (!quality) {
          updateViewerDetails(photo, originalUrl);
          $('lightbox-retry').hidden = true;
          setText('lightbox-status', '');
        }
        quality = rank;
        const width = photo.width || image?.naturalWidth || 600;
        const height = photo.height || image?.naturalHeight || 400;
        media.style.setProperty('--photo-aspect', String(width / height));
        media.style.setProperty('--photo-width', `${width}px`);
        media.querySelector('img')?.remove();
        if (image) {
          image.id = rank === Infinity ? 'lightbox-image' : 'lightbox-preview';
          media.prepend(image);
        }
        if (openingPhoto) {
          openingPhoto = false;
          lightbox.showModal();
          updateModalState();
          $('lightbox-close')?.focus();
        }
      };

      const original = originalUrl && prepareImage(preparedPhotos, photo, originalUrl, 'high');
      const previews = [];
      if (!original?.ready) {
        const neighbor = preparedPreviews.get(photo);
        if (neighbor?.ready) present(neighbor.image, neighbor.image.naturalWidth);
        const preview = preparePreview(photo, 'high');
        const quickUrl = loadedCards.get(photo) || neighbor?.image.src || photo.srcset?.split(',')[0].trim().split(/\s+/)[0];
        const quickHref = quickUrl && new URL(quickUrl, document.baseURI).href;
        if (quickHref && quickHref !== preview?.image.src && quickHref !== originalUrl) {
          const quick = new Image();
          quick.alt = photo.alt;
          quick.draggable = false;
          quick.fetchPriority = 'high';
          quick.src = quickUrl;
          previews.push(quick.decode().then(() => present(quick, quick.naturalWidth), () => {}));
        }
        if (preview?.ready) {
          present(preview.image, preview.image.naturalWidth);
        } else if (preview) {
          previews.push(preview.decoded.then(ok => ok && present(preview.image, preview.image.naturalWidth)));
        }
      }
      neighbors.forEach(neighbor => preparePreview(neighbor, 'low'));
      if (original && (original.ready || await original.decoded)) {
        if (!isCurrent()) return;
        present(original.image, Infinity);
        nearbyOriginals.forEach(neighbor => prepareImage(preparedPhotos, neighbor, safeOriginalUrl(neighbor.originalSrc), 'low'));
        return;
      }
      if (!quality) await Promise.all(previews);
      if (!isCurrent()) return;
      if (!quality) present(null, 1);
      setText('lightbox-status', originalUrl ? 'No se pudo cargar el original de esta fotografía.' : 'El original de esta fotografía no está disponible.');
      $('lightbox-retry').hidden = !originalUrl;
    }

    function updateViewerDetails(photo, originalUrl) {
      setText('lightbox-title', photo.title);
      setText('lightbox-category', `${categoryTitles[photo.category]} · ${seriesFor(photo).title}`);
      setText('lightbox-counter', `${activePhotoIndex + 1} / ${lightboxPhotos.length}`);
      const originalLink = $('lightbox-original');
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
      const credit = $('lightbox-credit');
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
      for (const id of ['lightbox-prev', 'lightbox-next']) {
        if ($(id)) $(id).disabled = lightboxPhotos.length < 2;
      }
    }

    // Rapid mouse clicks should navigate, never select or drag the photo.
    // Keep this scoped to the viewer so the rest of the page remains selectable.
    lightbox?.addEventListener('selectstart', (event) => event.preventDefault());
    $('lightbox-retry')?.addEventListener('click', paintLightbox);

    function openPhoto(seriesPhotos, index, trigger) {
      if (!lightbox) return;
      lightboxPhotos = seriesPhotos;
      activePhotoIndex = index;
      lightboxFocus = trigger || document.activeElement;
      openingPhoto = !lightbox.open;
      paintLightbox();
    }

    function movePhoto(direction) {
      if (lightboxPhotos.length < 2) return;
      activePhotoIndex = (activePhotoIndex + direction + lightboxPhotos.length) % lightboxPhotos.length;
      paintLightbox();
    }

    $('lightbox-close')?.addEventListener('click', () => lightbox?.close());
    $('lightbox-prev')?.addEventListener('click', () => movePhoto(-1));
    $('lightbox-next')?.addEventListener('click', () => movePhoto(1));
    function clearViewerSelection() {
      viewerSelection++;
      openingPhoto = false;
      keepPrepared(preparedPhotos, []);
      keepPrepared(preparedPreviews, []);
      $('lightbox-media')?.querySelector('img')?.remove();
      lightboxPhotos = [];
    }
    lightbox?.addEventListener('close', () => {
      if (lightbox.open || openingPhoto) return;
      clearViewerSelection();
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

    const menuToggle = $('menu-toggle');
    const navLinks = $('nav-links');
    const setMenu = (open) => {
      if (!menuToggle || !navLinks) return;
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      navLinks.classList.toggle('is-open', open);
      document.body.classList.toggle('menu-open', open);
    };
    menuToggle?.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') !== 'true'));
    navLinks?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

    // Keep the main menu aligned with the section being viewed.
    const sectionNavigation = [...(navLinks?.querySelectorAll('a[href^="#"]') || []), document.querySelector('.nav-contact')]
      .filter(Boolean)
      .map((link) => ({ link, section: $(link.getAttribute('href').slice(1)) }))
      .filter(({ section }) => section);
    let navigationFrame = 0;
    const syncSectionNavigation = () => {
      navigationFrame = 0;
      const readingLine = Math.min(180, window.innerHeight * 0.25);
      let current = sectionNavigation[0];
      sectionNavigation.forEach((entry) => {
        if (entry.section.getBoundingClientRect().top <= readingLine) current = entry;
      });
      sectionNavigation.forEach((entry) => {
        const selected = entry === current;
        entry.link.classList.toggle('nav-active', selected);
        if (selected) entry.link.setAttribute('aria-current', 'location');
        else entry.link.removeAttribute('aria-current');
      });
    };
    const scheduleSectionNavigation = () => {
      if (!navigationFrame) navigationFrame = requestAnimationFrame(syncSectionNavigation);
    };
    window.addEventListener('scroll', scheduleSectionNavigation, { passive: true });
    window.addEventListener('resize', scheduleSectionNavigation, { passive: true });
    window.addEventListener('hashchange', scheduleSectionNavigation);
    document.addEventListener('gallery:render', scheduleSectionNavigation);
    scheduleSectionNavigation();
    document.addEventListener('click', (event) => {
      if (menuToggle?.getAttribute('aria-expanded') === 'true' && !navLinks?.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (openingPhoto && event.key === 'Escape') clearViewerSelection();
      if (lightbox?.open) {
        if (event.key === 'ArrowRight') { event.preventDefault(); movePhoto(1); }
        if (event.key === 'ArrowLeft') { event.preventDefault(); movePhoto(-1); }
      }
      if (event.key === 'Escape' && menuToggle?.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menuToggle.focus();
      }
    });
    window.matchMedia('(min-width: 641px)').addEventListener('change', (event) => {
      if (event.matches) setMenu(false);
    });

    const contact = config.contact || {};
    const contactLink = $('contact-link');
    const whatsapp = typeof contact.whatsapp === 'string' ? contact.whatsapp.trim() : '';
    if (contactLink && /^[1-9]\d{7,14}$/.test(whatsapp)) {
      contactLink.href = `https://wa.me/${whatsapp}`;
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

    renderGallery();
    if (filterForHash(window.location.hash)) scrollToCollection();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
