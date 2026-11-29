/* Ayacx Ph — gallery, accessible image viewer and private browser collection. */
(() => {
  'use strict';

  const boot = () => {
    const $ = (id) => document.getElementById(id);
    const gallery = $('gallery');
    if (!gallery) return;

    const config = window.AYACX_CONFIG || {};
    const labels = {
      retrato: 'Retrato',
      urbano: 'Urbano',
      arquitectura: 'Arquitectura',
      paisaje: 'Paisaje',
      abstracto: 'Abstracto',
    };
    const categoryOf = (value) => Object.hasOwn(labels, value) ? value : 'abstracto';
    const categoryTitles = { retrato: 'Retratos', urbano: 'Urbano', arquitectura: 'Arquitectura', paisaje: 'Naturaleza', abstracto: 'Experimental' };
    const publishedPhotos = (Array.isArray(config.photos) ? config.photos : [])
      .filter((photo) => photo && typeof photo.src === 'string')
      .map((photo, index) => ({
        ...photo,
        id: String(photo.id || `sample-${index}`),
        title: String(photo.title || 'Sin título'),
        alt: String(photo.alt || photo.title || 'Fotografía de la colección'),
        category: categoryOf(photo.category),
        demo: photo.demo !== false,
        local: false,
      }));
    const portraitSeries = new Map();
    (Array.isArray(config.portraitSeries) ? config.portraitSeries : []).forEach((series) => {
      if (!series || typeof series.id !== 'string' || !series.id.trim() || portraitSeries.has(series.id.trim())) return;
      const id = series.id.trim();
      portraitSeries.set(id, {
        id,
        title: typeof series.title === 'string' && series.title.trim() ? series.title.trim() : 'Serie de retratos',
        description: typeof series.description === 'string' ? series.description.trim() : '',
      });
    });
    const fallbackSeries = { id: null, title: 'Retratos personales', description: 'Una colección personal, abierta a nuevas miradas.' };

    let localPhotos = [];
    let visiblePhotos = [];
    let lightboxPhotos = [];
    let currentFilter = 'retrato';
    let activePhotoIndex = 0;
    let lightboxFocus = null;
    let studioFocus = null;
    let busy = false;
    let database = null;
    const objectUrls = new Set();
    const filters = [...document.querySelectorAll('button[data-filter]')];
    const lightbox = $('lightbox');
    const studio = $('studio-dialog');
    const photoInput = $('photo-input');
    const clearLocal = $('clear-local');
    const dropZone = $('drop-zone');

    const setText = (id, value) => {
      const element = $(id);
      if (element) element.textContent = value;
    };
    const status = (message) => setText('studio-status', message);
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
        if (!['http:', 'https:'].includes(url.protocol) || url.origin !== window.location.origin || url.username || url.password) return null;
        return url.href;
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
    const seriesFor = (photo) => !photo.local && typeof photo.series === 'string' ? portraitSeries.get(photo.series.trim()) || fallbackSeries : fallbackSeries;
    const layoutFor = (photo) => {
      if (photo.layout === 'portrait' || photo.layout === 'landscape') return photo.layout;
      const dimensions = !photo.demo && imageDimensions(photo);
      return dimensions ? dimensions.width > dimensions.height ? 'landscape' : 'portrait' : null;
    };
    const frameRatioFor = (photo) => {
      const dimensions = imageDimensions(photo);
      return safeFrameRatio(photo.frameRatio) || (layoutFor(photo) === 'landscape' && dimensions ? safeFrameRatio(dimensions.width / dimensions.height) : null);
    };

    function groupPortraits(photos) {
      const grouped = new Map();
      photos.forEach((photo) => {
        const series = seriesFor(photo);
        if (!grouped.has(series.id)) grouped.set(series.id, { ...series, photos: [] });
        grouped.get(series.id).photos.push(photo);
      });
      const groups = [...portraitSeries.keys()].filter((id) => grouped.has(id)).map((id) => grouped.get(id));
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
      const hash = currentFilter === 'retrato' ? '#retratos' : window.location.hash === '#retratos' ? '#portafolio' : null;
      if (hash && hash !== window.location.hash) {
        try { window.history.replaceState(window.history.state, '', hash); }
        catch { /* Filtering remains usable when browser history is unavailable. */ }
      }
    }

    function scrollToPortraits() {
      requestAnimationFrame(() => {
        ($('retratos') || $('portafolio'))?.scrollIntoView({ block: 'start', behavior: 'auto' });
      });
    }

    function updateLocalCount() {
      const count = localPhotos.length;
      setText('local-count', `${count} ${count === 1 ? 'fotografía personal' : 'fotografías personales'}`);
      if (clearLocal) clearLocal.disabled = busy || count === 0;
    }

    function createPhotoCard(photo, index, headingTag = 'h3') {
        const layout = layoutFor(photo);
        const article = node('article', `photo-card reveal${layout ? ` photo-card--${layout}` : ''}${!photo.demo ? ' photo-card--authored' : ''}`);
        article.dataset.category = photo.category;
        const button = node('button', 'photo-open');
        button.type = 'button';
        button.setAttribute('aria-label', `Ver ${photo.title}${photo.demo ? ', imagen de demostración' : ''}`);
        const dimensions = imageDimensions(photo);
        const ratio = frameRatioFor(photo);
        if (ratio) button.style.aspectRatio = String(ratio);
        const image = node('img');
        image.src = photo.src;
        image.alt = photo.alt;
        image.loading = 'lazy';
        image.decoding = 'async';
        const objectPosition = safeObjectPosition(photo.objectPosition);
        if (objectPosition) image.style.objectPosition = objectPosition;
        if (dimensions) {
          image.width = dimensions.width;
          image.height = dimensions.height;
        }
        image.addEventListener('error', () => {
          article.classList.add('image-unavailable');
          image.alt = `${photo.title}: no se pudo cargar la imagen`;
        }, { once: true });
        const overlay = node('span', 'photo-overlay');
        overlay.append(node('span', 'view-label', 'Ver imagen'));
        button.append(image, overlay);
        button.addEventListener('click', () => openPhoto(index, button));
        const caption = node('div', 'photo-caption');
        const captionText = node('div');
        captionText.append(node(headingTag, '', photo.title), node('p', '', labels[photo.category]));
        caption.append(captionText, node('span', 'photo-mark', photo.demo ? 'Muestra' : 'Personal'));
        article.append(button, caption);
        return article;
    }

    function createPortraitSeries(group, groupIndex, firstPhotoIndex) {
      const section = node('section', 'portrait-series');
      const titleId = `portrait-series-title-${groupIndex + 1}`;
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
      header.append(index, text, node('span', 'series-count', `${count} ${count === 1 ? 'retrato' : 'retratos'}`));
      section.append(header);

      // Consecutive rows keep DOM, keyboard and visual reading order identical.
      for (let start = 0; start < group.photos.length; start += 3) {
        const rowPhotos = group.photos.slice(start, start + 3);
        const orientations = new Set(rowPhotos.map((photo) => layoutFor(photo) || 'portrait'));
        const mixed = orientations.size > 1;
        const row = node('div', `portrait-series-grid${rowPhotos.length === 2 ? ' portrait-series-grid--pair' : ''}${mixed ? ' portrait-series-grid--mixed' : ''}`);
        if (mixed) row.style.setProperty('--series-columns', rowPhotos.map((photo) => `${frameRatioFor(photo) || 0.8}fr`).join(' '));
        rowPhotos.forEach((photo, indexInRow) => row.append(createPhotoCard(photo, firstPhotoIndex + start + indexInRow, 'h4')));
        section.append(row);
      }
      return section;
    }

    function renderGallery(announce = false) {
      const categoryPhotos = [...localPhotos, ...publishedPhotos].filter((photo) => photo.category === currentFilter);
      const groups = currentFilter === 'retrato' ? groupPortraits(categoryPhotos) : [];
      visiblePhotos = currentFilter === 'retrato' ? groups.flatMap((group) => group.photos) : categoryPhotos;
      const fragment = document.createDocumentFragment();
      gallery.classList.toggle('gallery--series', currentFilter === 'retrato');
      if (currentFilter === 'retrato') {
        let firstPhotoIndex = 0;
        groups.forEach((group, groupIndex) => {
          fragment.append(createPortraitSeries(group, groupIndex, firstPhotoIndex));
          firstPhotoIndex += group.photos.length;
        });
      } else {
        visiblePhotos.forEach((photo, index) => fragment.append(createPhotoCard(photo, index)));
      }

      if (visiblePhotos.length === 0) {
        const empty = node('div', 'gallery-empty');
        empty.append(node('h3', '', 'Un espacio para otra mirada.'), node('p', '', 'Todavía no hay fotografías en esta categoría. Explora otra categoría o añade las tuyas desde Mi estudio.'));
        fragment.append(empty);
      }

      gallery.replaceChildren(fragment);
      const total = visiblePhotos.length;
      const countText = `${total} ${currentFilter === 'retrato' ? total === 1 ? 'retrato' : 'retratos' : total === 1 ? 'imagen' : 'imágenes'}`;
      setText('photo-count', countText);
      setText('selection-label', currentFilter === 'retrato' ? 'Retratos por Ayacx Ph' : `${categoryTitles[currentFilter]} · Selección visual`);
      if (announce) {
        setText('gallery-status', currentFilter === 'retrato'
          ? `${countText} en ${groups.length} ${groups.length === 1 ? 'serie' : 'series'}.`
          : `${countText} en ${categoryTitles[currentFilter].toLowerCase()}.`);
      }
      updateLocalCount();
      document.dispatchEvent(new CustomEvent('gallery:render'));
    }

    filters.forEach((button) => {
      button.addEventListener('click', () => {
        const requestedFilter = button.dataset.filter;
        if (!Object.hasOwn(labels, requestedFilter)) return;
        currentFilter = requestedFilter;
        syncFilterButtons();
        updateFilterHash();
        renderGallery(true);
      });
      button.setAttribute('aria-pressed', String(button.dataset.filter === currentFilter));
      button.classList.toggle('is-active', button.dataset.filter === currentFilter);
    });

    window.addEventListener('hashchange', () => {
      if (window.location.hash !== '#retratos') return;
      currentFilter = 'retrato';
      syncFilterButtons();
      renderGallery(true);
      scrollToPortraits();
    });

    function updateModalState() {
      document.body.classList.toggle('modal-open', Boolean(lightbox?.open || studio?.open));
    }

    function paintLightbox() {
      const photo = lightboxPhotos[activePhotoIndex];
      if (!photo) return;
      const image = $('lightbox-image');
      const originalUrl = safeOriginalUrl(photo.originalSrc);
      if (image) {
        image.src = originalUrl || photo.src;
        image.alt = photo.alt;
      }
      setText('lightbox-title', photo.title);
      setText('lightbox-category', photo.category === 'retrato' ? `Retratos · ${seriesFor(photo).title}` : categoryTitles[photo.category]);
      setText('lightbox-counter', `${activePhotoIndex + 1} / ${lightboxPhotos.length}`);
      showImageDimensions(imageDimensions(photo));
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
          : photo.local ? `Colección personal · ${photo.sessionOnly ? 'vista en esta sesión' : 'guardada en este navegador'}` : 'Ayacx Ph · Colección personal';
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

    function showImageDimensions(dimensions) {
      const label = $('lightbox-dimensions');
      if (!label) return;
      label.hidden = !dimensions;
      label.textContent = dimensions ? `${dimensions.width} × ${dimensions.height} px` : '';
    }

    $('lightbox-image')?.addEventListener('load', (event) => {
      const photo = lightboxPhotos[activePhotoIndex];
      if (!photo) return;
      const image = event.currentTarget;
      showImageDimensions(imageDimensions(photo) || imageDimensions({ width: image.naturalWidth, height: image.naturalHeight }));
    });

    // Rapid mouse clicks should navigate, never select or drag the photo.
    // Keep this scoped to the viewer so the rest of the page remains selectable.
    lightbox?.addEventListener('selectstart', (event) => event.preventDefault());
    $('lightbox-image')?.addEventListener('dragstart', (event) => event.preventDefault());

    function openPhoto(index, trigger) {
      if (!lightbox || !visiblePhotos[index]) return;
      lightboxPhotos = [...visiblePhotos];
      activePhotoIndex = index;
      lightboxFocus = trigger || document.activeElement;
      paintLightbox();
      if (!lightbox.open) lightbox.showModal();
      updateModalState();
      $('lightbox-close')?.focus();
    }

    function movePhoto(direction) {
      if (lightboxPhotos.length < 2) return;
      activePhotoIndex = (activePhotoIndex + direction + lightboxPhotos.length) % lightboxPhotos.length;
      paintLightbox();
    }

    $('lightbox-close')?.addEventListener('click', () => lightbox?.close());
    $('lightbox-prev')?.addEventListener('click', () => movePhoto(-1));
    $('lightbox-next')?.addEventListener('click', () => movePhoto(1));
    lightbox?.addEventListener('close', () => {
      lightboxPhotos = [];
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
    closeOnBackdrop(studio);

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

    // Keep the menu aligned with the section being viewed, including #retratos.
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

    $('studio-open')?.addEventListener('click', (event) => {
      if (!studio) return;
      studioFocus = event.currentTarget;
      studio.showModal();
      updateModalState();
    });
    $('studio-close')?.addEventListener('click', () => studio?.close());
    studio?.addEventListener('close', () => {
      updateModalState();
      if (studioFocus?.isConnected) studioFocus.focus({ preventScroll: true });
    });

    function openDatabase() {
      return new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) { reject(new Error('Almacenamiento no disponible')); return; }
        const request = indexedDB.open('ayacx-ph-portfolio', 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' });
          if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
        };
        request.onerror = () => reject(request.error || new Error('No se pudo abrir la colección'));
        request.onblocked = () => reject(new Error('Cierra otras pestañas de Ayacx Ph y vuelve a intentarlo'));
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => db.close();
          resolve(db);
        };
      });
    }

    function readStore(store, key) {
      return new Promise((resolve, reject) => {
        const transaction = database.transaction(store, 'readonly');
        const request = key === undefined ? transaction.objectStore(store).getAll() : transaction.objectStore(store).get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    }

    function saveRecords(records, migrated = false) {
      return new Promise((resolve, reject) => {
        const transaction = database.transaction(migrated ? ['photos', 'meta'] : ['photos'], 'readwrite');
        records.forEach((record) => transaction.objectStore('photos').put(record));
        if (migrated) transaction.objectStore('meta').put(true, 'legacy-migrated');
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error('No se pudo guardar'));
        transaction.onabort = () => reject(transaction.error || new Error('Se interrumpió el guardado'));
      });
    }

    function materialize(record, sessionOnly = false) {
      const src = URL.createObjectURL(record.blob);
      objectUrls.add(src);
      return {
        id: record.id,
        title: record.title || 'Sin título',
        alt: record.title || 'Fotografía personal',
        category: categoryOf(record.category),
        src,
        demo: false,
        local: true,
        sessionOnly,
        createdAt: record.createdAt || 0,
        width: record.width,
        height: record.height,
      };
    }

    function prepareImage(blob) {
      return new Promise((resolve, reject) => {
        const originalUrl = URL.createObjectURL(blob);
        const image = new Image();
        const release = () => URL.revokeObjectURL(originalUrl);
        image.onerror = () => { release(); reject(new Error('No se pudo leer la fotografía')); };
        image.onload = () => {
          try {
            const scale = Math.min(1, 1800 / Math.max(image.naturalWidth, image.naturalHeight));
            const width = Math.max(1, Math.round(image.naturalWidth * scale));
            const height = Math.max(1, Math.round(image.naturalHeight * scale));
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const context = canvas.getContext('2d');
            if (!context) throw new Error('No se pudo procesar la fotografía');
            context.fillStyle = '#080a0b';
            context.fillRect(0, 0, width, height);
            context.drawImage(image, 0, 0, width, height);
            release();
            canvas.toBlob((result) => {
              if (result) resolve({ blob: result, width, height });
              else reject(new Error('No se pudo procesar la fotografía'));
            }, 'image/jpeg', 0.88);
          } catch (error) {
            release();
            reject(error);
          }
        };
        image.src = originalUrl;
      });
    }

    async function migrateLegacy() {
      if (await readStore('meta', 'legacy-migrated')) return;
      let legacy = [];
      try {
        const saved = localStorage.getItem('portfolioPhotos');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) legacy = parsed;
        }
      } catch {
        status('No se pudieron leer las fotos de la versión anterior. Los datos originales siguen intactos.');
        return;
      }
      const records = [];
      let skipped = 0;
      for (let index = 0; index < legacy.length; index += 1) {
        const dataUrl = legacy[index];
        if (typeof dataUrl !== 'string' || !/^data:image\/(?:jpeg|jpg|png|webp|gif|bmp|avif);base64,/i.test(dataUrl)) { skipped += 1; continue; }
        try {
          const blob = await (await fetch(dataUrl)).blob();
          const image = await prepareImage(blob);
          records.push({
            id: `legacy-${index}`,
            title: `Mi fotografía ${index + 1}`,
            category: 'abstracto',
            ...image,
            createdAt: Date.now() + index,
          });
        } catch { skipped += 1; }
      }
      await saveRecords(records, true);
      if (records.length || skipped) {
        status(`${records.length ? `${records.length} ${records.length === 1 ? 'fotografía recuperada' : 'fotografías recuperadas'} de tu colección anterior.` : ''}${skipped ? ` ${skipped} no se pudieron importar; los datos originales siguen intactos.` : ''}`.trim());
      }
    }

    const collectionReady = (async () => {
      try {
        database = await openDatabase();
        await migrateLegacy();
        const records = await readStore('photos');
        localPhotos = records
          .filter((record) => record && record.blob instanceof Blob)
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
          .map((record) => materialize(record));
        renderGallery();
      } catch {
        status('No se pudo acceder al almacenamiento de este navegador. Las nuevas fotos solo estarán disponibles durante esta sesión.');
        database = null;
      }
    })();

    function setBusy(value) {
      busy = value;
      if (photoInput) photoInput.disabled = value;
      if ($('upload-category')) $('upload-category').disabled = value;
      dropZone?.classList.toggle('is-busy', value);
      if (dropZone) dropZone.setAttribute('aria-busy', String(value));
      updateLocalCount();
    }

    async function importFiles(fileList) {
      if (busy) { status('Espera a que termine la importación actual.'); return; }
      const files = Array.from(fileList || []);
      if (!files.length) return;
      setBusy(true);
      await collectionReady;
      const records = [];
      const rejected = [];
      const category = categoryOf($('upload-category')?.value || 'abstracto');
      try {
        for (let index = 0; index < files.length; index += 1) {
          const file = files[index];
          const rasterType = /^(?:image\/jpeg|image\/png|image\/webp)$/i.test(file.type);
          const rasterExtension = !file.type && /\.(?:jpe?g|png|webp)$/i.test(file.name);
          if (!rasterType && !rasterExtension) { rejected.push(`${file.name}: usa JPG, PNG o WebP`); continue; }
          if (file.size > 20 * 1024 * 1024) { rejected.push(`${file.name}: supera los 20 MB`); continue; }
          if (!file.size) { rejected.push(`${file.name}: el archivo está vacío`); continue; }
          status(`Preparando fotografía ${index + 1} de ${files.length}…`);
          try {
            const image = await prepareImage(file);
            const id = globalThis.crypto?.randomUUID?.() || `photo-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            records.push({
              id,
              title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 100) || 'Sin título',
              category,
              ...image,
              createdAt: Date.now() + index,
            });
          } catch { rejected.push(`${file.name}: no se pudo leer la imagen`); }
        }

        let saved = false;
        if (records.length && database) {
          try { await saveRecords(records); saved = true; }
          catch { /* Keep a usable session preview when a browser quota is reached. */ }
        }
        if (records.length) {
          localPhotos = [...records.map((record) => materialize(record, !saved)).reverse(), ...localPhotos];
          currentFilter = category;
          syncFilterButtons();
          updateFilterHash();
          renderGallery(true);
        }
        const importedMessage = records.length
          ? `${records.length} ${records.length === 1 ? 'fotografía añadida' : 'fotografías añadidas'}. ${saved ? 'Guardadas solo en este navegador.' : 'No se pudieron guardar: están disponibles solo durante esta sesión. Conserva tus archivos originales.'}`
          : 'No se añadieron fotografías.';
        const rejectedMessage = rejected.length ? ` ${rejected.slice(0, 3).join('. ')}.${rejected.length > 3 ? ` Hay ${rejected.length - 3} archivos adicionales no compatibles.` : ''}` : '';
        status(importedMessage + rejectedMessage);
      } finally {
        if (photoInput) photoInput.value = '';
        setBusy(false);
      }
    }

    photoInput?.addEventListener('change', (event) => importFiles(event.target.files));
    if (dropZone) {
      let dragDepth = 0;
      dropZone.addEventListener('dragenter', (event) => {
        event.preventDefault();
        dragDepth += 1;
        dropZone.classList.add('is-dragging');
      });
      dropZone.addEventListener('dragover', (event) => {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      });
      dropZone.addEventListener('dragleave', (event) => {
        event.preventDefault();
        dragDepth = Math.max(0, dragDepth - 1);
        if (!dragDepth) dropZone.classList.remove('is-dragging');
      });
      dropZone.addEventListener('drop', (event) => {
        event.preventDefault();
        dragDepth = 0;
        dropZone.classList.remove('is-dragging');
        if (event.dataTransfer?.files.length) importFiles(event.dataTransfer.files);
      });
    }

    clearLocal?.addEventListener('click', async () => {
      if (busy || !localPhotos.length) return;
      if (!window.confirm('¿Quitar las fotografías personales de este navegador? Las imágenes de muestra y tus archivos originales se conservarán.')) return;
      setBusy(true);
      try {
        if (database) {
          await new Promise((resolve, reject) => {
            const transaction = database.transaction('photos', 'readwrite');
            transaction.objectStore('photos').clear();
            transaction.oncomplete = resolve;
            transaction.onerror = () => reject(transaction.error);
            transaction.onabort = () => reject(transaction.error);
          });
        }
        localPhotos.forEach((photo) => { URL.revokeObjectURL(photo.src); objectUrls.delete(photo.src); });
        localPhotos = [];
        renderGallery(true);
        status('Se quitaron las fotografías personales de esta colección. Tus archivos originales se conservan.');
      } catch { status('No se pudo borrar la colección. Tus fotografías siguen disponibles.'); }
      finally { setBusy(false); }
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

    window.addEventListener('pagehide', (event) => {
      if (event.persisted) return;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
      objectUrls.clear();
    });

    renderGallery();
    if (window.location.hash === '#retratos') scrollToPortraits();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
