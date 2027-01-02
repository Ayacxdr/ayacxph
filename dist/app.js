/* Ayacx Ph — published gallery and accessible image viewer. */
(() => {
  'use strict';

  const boot = () => {
    const $ = (id) => document.getElementById(id);
    const gallery = $('gallery');
    if (!gallery) return;

    const config = window.AYACX_CONFIG || {};
    // Hints only. Unavailable network information must never prevent opening a photo.
    const networkHints = () => {
      try {
        const connection = navigator.connection;
        return { saveData: connection?.saveData, effectiveType: connection?.effectiveType };
      } catch { return {}; }
    };
    const canAnticipate = () => {
      const { saveData, effectiveType } = networkHints();
      return !saveData && !['slow-2g', '2g'].includes(effectiveType);
    };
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
    let currentFilter = 'retrato';
    let activePhotoIndex = 0;
    let lightboxFocus = null;
    let viewerSelection = 0;
    let openingPhoto = false;
    const loadedCards = new WeakMap();
    const cardVariants = new WeakMap();
    // A failed responsive candidate gets one automatic retry per visit.
    const waitingForExit = new WeakSet();
    function releaseCards(root) {
      for (const image of root.querySelectorAll('img')) {
        const card = cardVariants.get(image);
        if (!card) continue;
        clearTimeout(card.timer);
        card.observer?.unobserve(image);
        cardSizes?.unobserve(image);
        cardVariants.delete(image);
        if (!image.complete) {
          image.removeAttribute('srcset');
          image.removeAttribute('src');
        }
      }
    }
    const coverSize = (box, fromHeight) => Math.ceil(Math.max(box.width, fromHeight)) + 'px';
    function sizeCard(image, box = image.getBoundingClientRect()) {
      const fromHeight = box.height * Number(image.getAttribute('width')) / Number(image.getAttribute('height'));
      if (!(fromHeight > 0 && box.width > 0)) return;
      const fit = getComputedStyle(image).objectFit;
      const sizes = fit === 'cover' ? coverSize(box, fromHeight) : Math.ceil(Math.min(box.width, fromHeight)) + 'px';
      if (image.sizes !== sizes) image.sizes = sizes;
    }
    const cardSizes = 'ResizeObserver' in window ? new ResizeObserver(entries => {
      for (const { target, contentRect } of entries) sizeCard(target, contentRect);
    }) : null;
    // Wait for layout, then let the browser choose a single lossless candidate
    // from the real frame size and screen density, before setting the fallback.
    const loadCard = (image, box) => {
      const variants = cardVariants.get(image);
      if (!variants || !variants.sources || image.srcset || !image.isConnected) return;
      sizeCard(image, box);
      cardSizes?.observe(image);
      variants.watch();
      image.srcset = variants.sources;
      image.src = variants.first;
    };
    const observeCards = options => 'IntersectionObserver' in window ? new IntersectionObserver((entries, observer) => {
      for (const { target, isIntersecting, boundingClientRect: box } of entries) {
        if (!isIntersecting) {
          if (waitingForExit.delete(target)) {
            const card = cardVariants.get(target);
            if (card) card.retried = false;
          }
          continue;
        }
        if (waitingForExit.has(target)) continue;
        observer.unobserve(target);
        const visible = box.top < innerHeight && box.left < innerWidth && box.bottom > 0 && box.right > 0;
        target.fetchPriority = visible ? 'auto' : 'low';
        loadCard(target, box);
      }
    }, options) : null;
    // The rail schedules its own horizontal lookahead in preparePage.
    const visibleCards = observeCards({ rootMargin: '195px 0px' });
    // On phones 90px already provides four seconds of automatic travel.
    // Avoid fetching the fifth frame while the first three are still in view.
    const stripCards = observeCards({ root: $('contact-strip'), rootMargin: '0px 90px' });
    const recoverCards = () => {
      for (const image of document.images) {
        const card = cardVariants.get(image);
        if (!card?.loaded) continue;
        if (waitingForExit.has(image)) card.retry();
        else if (image.complete && image.naturalWidth && !image.classList.contains('is-ready')) card.loaded();
      }
    };
    window.addEventListener('online', recoverCards);
    window.addEventListener('pageshow', event => { if (event.persisted) recoverCards(); });
    const preparedPreviews = new Map();
    const preparedPhotos = new Map();
    const canHover = matchMedia('(hover: hover) and (pointer: fine)');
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

    function scrollToCollection(behavior = 'auto') {
      requestAnimationFrame(() => {
        $('retratos').scrollIntoView({ block: 'start', behavior });
      });
    }

    function signalReady(image, card) {
      const source = image.currentSrc;
      if (card.ready === source) return;
      // A decode may stall or resolve after the candidate has changed.
      // Only a successfully loaded, still current image can be revealed.
      const finish = () => {
        if (cardVariants.get(image) !== card || image.currentSrc !== source ||
            !image.complete || !image.naturalWidth || card.ready === source) return;
        clearTimeout(card.timer);
        card.ready = source;
        image.classList.add('is-ready');
        image.dispatchEvent(new Event('photo:ready', { bubbles: true }));
        if (waitingForExit.has(image) && !card.retried) card.timer = setTimeout(card.retry, 1800);
      };
      card.timer = setTimeout(finish, 1200);
      if (image.decode) image.decode().then(finish, finish);
      else finish();
    }

    // Also support native cards added after startup without a catalogue entry.
    document.addEventListener('load', ({target: image}) => {
      if (image.tagName !== 'IMG' || !image.matches('.album-frame img, .photo-open:not(.strip-lap *) > img')) return;
      const card = cardVariants.get(image) || {};
      if (card.photo) return;
      cardVariants.set(image, card);
      signalReady(image, card);
    }, true);

    // Reuse early images only for the matching shot and only in the first lap.
    const earlyStrip = new Map(Array.from(document.querySelectorAll('#contact-strip img[srcset]'),
      image => [image.srcset, image]));
    function createPhotoImage(photo, frame, observer = visibleCards, inStrip = false) {
      const dimensions = imageDimensions(photo);
      const early = inStrip && earlyStrip.get(photo.srcset);
      if (early) earlyStrip.delete(photo.srcset);
      const image = early || node('img');
      image.alt = photo.alt;
      image.loading = observer ? 'eager' : 'lazy';
      image.decoding = 'async';
      if (!early) image.sizes = 'auto, (max-width: 640px) calc(100vw - 40px), (max-width: 900px) 48vw, 640px';
      const first = photo.srcset?.split(',')[0].trim().split(/\s+/)[0];
      // A high-DPI cover must not request a full camera original before opening the viewer.
      const card = { photo, sources: photo.srcset, first, observer };
      cardVariants.set(image, card);
      const current = () => cardVariants.get(image) === card;
      // Listen on the image itself. The next row may decode before it joins
      // the live gallery. Never let a late completion revive a discarded row.
      card.loaded = () => {
        if (!current() || !image.complete || !image.naturalWidth) return;
        clearTimeout(card.timer);
        frame.classList.remove('image-unavailable');
        image.alt = photo.alt;
        loadedCards.set(photo, image.currentSrc);
        if (!inStrip) signalReady(image, card);
      };
      card.retry = () => {
        if (!current() || !image.isConnected || !waitingForExit.has(image)) return;
        const rect = image.getBoundingClientRect();
        if (!rect.width || rect.bottom < -195 || rect.top > innerHeight + 195) return;
        card.retried = true;
        waitingForExit.delete(image);
        observer?.unobserve(image);
        loadCard(image, rect);
      };
      const onError = () => {
        if (!current() || (image.complete && image.naturalWidth)) return;
        clearTimeout(card.timer);
        card.ready = null;
        if (first && image.srcset) {
          waitingForExit.add(image);
          observer?.observe(image);
          cardSizes?.unobserve(image);
          const failed = image.currentSrc;
          // Stay within this shot's variants. A mobile grid must never
          // escalate a transient failure to a multi-megapixel original.
          const target = parseInt(image.sizes, 10) * (devicePixelRatio || 1);
          const candidates = photo.srcset.split(',').map(s => s.trim().split(/\s+/));
          const fit = list => list.find(([, width]) => parseInt(width, 10) >= target) || list.at(-1);
          // Chromium can leave currentSrc empty until the download finishes.
          // Selecting the pending URL again would join the same stalled request.
          const pending = !image.complete || !failed ? fit(candidates) : null;
          const [backup] = fit(candidates.filter(item => item !== pending &&
            new URL(item[0], document.baseURI).href !== failed)) || [];
          if (backup) {
            card.watch(12000);
            image.src = backup;
            image.removeAttribute('srcset');
            return;
          }
          image.removeAttribute('srcset');
        }
        frame.classList.add('image-unavailable');
        image.alt = `${photo.title}: no se pudo cargar la imagen`;
        image.dispatchEvent(new Event('photo:failed', { bubbles: true }));
        if (first && !card.retried) card.timer = setTimeout(card.retry, 1800);
      };
      card.watch = (timeout = 6000) => {
        clearTimeout(card.timer);
        card.timer = setTimeout(() => {
          if (image.complete && image.naturalWidth) card.loaded();
          else onError();
        }, timeout);
      };
      image.addEventListener('load', card.loaded);
      image.addEventListener('error', onError);
      if (!first) image.src = photo.src;
      else if (early) {
        cardSizes?.observe(image);
        if (image.complete && image.naturalWidth) card.loaded();
        const { sources } = cardVariants.get(image);
        if (image.srcset !== sources) image.srcset = sources;
      } else if (observer) observer.observe(image);
      else requestAnimationFrame(() => loadCard(image));
      const objectPosition = safeObjectPosition(photo.objectPosition);
      if (objectPosition) image.style.objectPosition = objectPosition;
      if (dimensions) {
        image.width = dimensions.width;
        image.height = dimensions.height;
      }
      if (early && image.complete && !image.naturalWidth) onError();
      return image;
    }

    function createPhotoButton(seriesPhotos, index, inStrip = false) {
      const photo = seriesPhotos[index];
      const button = node('button', 'photo-open');
      button.type = 'button';
      button.style.setProperty('--frame', frameRatioFor(photo) || 0.8);
      button.setAttribute('aria-label', 'Ver ' + photo.title);
      const overlay = node('span', 'photo-overlay');
      overlay.setAttribute('aria-hidden', 'true');
      overlay.append(node('span', 'expand-icon'));
      button.append(createPhotoImage(photo, button, inStrip ? stripCards : visibleCards, inStrip), overlay);
      if (inStrip) {
        const label = node('span', 'strip-caption', seriesFor(photo).title);
        label.setAttribute('aria-hidden', 'true');
        button.append(label);
      }
      // A deliberate hover can warm the screen-sized view, never a full original.
      let intent;
      button.addEventListener('pointerenter', event => {
        if (!canHover.matches || event.pointerType !== 'mouse' || lightbox.open) return;
        const connection = networkHints();
        if (connection.saveData || ['slow-2g', '2g', '3g'].includes(connection.effectiveType)) return;
        intent = setTimeout(() => {
          if (!button.isConnected || lightbox.open || openingPhoto) return;
          keepPrepared(preparedPreviews, [photo]);
          preparePreview(photo, 'auto');
        }, 220);
      });
      button.addEventListener('pointerleave', () => clearTimeout(intent));
      button.addEventListener('click', () => openPhoto(seriesPhotos, index, button));
      return button;
    }

    function seriesControl(label, direction, action) {
      const control = node('button', 'series-control');
      control.type = 'button';
      control.setAttribute('aria-label', label);
      const arrow = node('span', 'arrow arrow-' + direction);
      arrow.setAttribute('aria-hidden', 'true');
      control.append(arrow);
      control.addEventListener('click', action);
      return control;
    }

    // Covers are editorial choices. New series always get a cover from their own photos.
    const covers = config.covers || {};
    const coverFor = group => group.photos.find(item => item.id === covers[group.id]) || group.photos[0];
    const collections = {};
    for (const category of Object.keys(labels)) {
      collections[category] = groupPhotos(publishedPhotos.filter(photo => photo.category === category), category);
    }
    const seriesKey = group => group.id === null ? '~' : encodeURIComponent(group.id).replaceAll('~', '%7E');
    const photoCount = count => count === 1 ? '1 foto' : count + ' fotos';
    let selectedSeries = null;
    let pendingSeries = null;
    let upcomingSeries = null;
    let upcomingTimer;
    let showIndex = false;
    let returnIndex = 0;
    let archiveSizeObserver;
    let archiveApproach;

    function readCollection() {
      const [hash, key] = window.location.hash.split('/');
      currentFilter = filterForHash(hash) || 'retrato';
      selectedSeries = collections[currentFilter]?.find(group => seriesKey(group) === key) || null;
      // Stale bookmarks should land on the current archive, with a usable URL.
      if (key && filterForHash(hash) && !selectedSeries) updateFilterHash();
    }

    function cancelSeries() {
      if (!pendingSeries) return;
      clearTimeout(pendingSeries.timer);
      pendingSeries.fade?.cancel();
      if (pendingSeries.content) releaseCards(pendingSeries.content);
      pendingSeries = null;
      gallery.removeAttribute('aria-busy');
    }

    // Measure once with the real grid, including portrait pairs on phones.
    // Only the first row (or the visible covers) starts downloading.
    function stageGallery(group, filter, priority) {
      const groups = collections[filter || currentFilter];
      const content = group ? createPhotoSeries(group, groups.indexOf(group)) : createArchive(groups);
      const grid = content.querySelector('.series-grid,.album-list');
      const width = gallery.clientWidth;
      const measure = node('div', 'series-measure ' + content.className);
      measure.style.width = width + 'px';
      measure.append(grid);
      gallery.append(measure);
      // Include a partially visible neighbour at either end of the rail.
      if (!group && !filter) grid.scrollLeft = grid.children[groups.indexOf(selectedSeries)]?.offsetLeft || 0;
      const row = group ? [...grid.firstElementChild.querySelectorAll('img')] :
        [...grid.children].filter(item => item.offsetLeft + item.offsetWidth > grid.scrollLeft &&
          item.offsetLeft < grid.scrollLeft + grid.clientWidth).map(item => item.querySelector('img'));
      for (const image of row) {
        visibleCards?.unobserve(image);
        image.loading = 'eager';
        image.fetchPriority = priority;
        loadCard(image);
      }
      content.insertBefore(grid, content.querySelector('.series-footer'));
      measure.remove();
      return { group, content, row, width, density: devicePixelRatio };
    }

    function clearUpcoming() {
      clearTimeout(upcomingTimer);
      if (upcomingSeries) releaseCards(upcomingSeries.content);
      upcomingSeries = null;
    }

    // Keep at most one detached neighbour. Its actual image nodes (including
    // in-flight requests and decoded pixels) can be adopted on the next tap.
    function anticipateSeries(groups, direction) {
      if (!visibleCards || groups.length < 2 || !canAnticipate()) return;
      const index = groups.indexOf(selectedSeries);
      const group = groups[(index + direction + groups.length) % groups.length];
      if (!group.photos.every(photo => photo.srcset)) return;
      upcomingTimer = setTimeout(() => {
        if (pendingSeries || document.hidden || lightbox?.open || openingPhoto) return;
        const bounds = gallery.getBoundingClientRect();
        if (bounds.bottom <= 0 || bounds.top >= innerHeight || !bounds.width) return;
        upcomingSeries = stageGallery(group, null, 'low');
      }, 100);
    }

    // Keep the current heading, counter and photographs together while the
    // next row loads. A rapid sequence of taps advances the requested index,
    // without mounting intermediate series or starting all their downloads.
    function requestSeries(group, direction = 0, filter = null) {
      cancelSeries();
      if (!filter && group === selectedSeries) return;
      const request = pendingSeries = { group };
      gallery.setAttribute('aria-busy', 'true');
      request.timer = setTimeout(() => {
        const staged = upcomingSeries;
        const reuse = staged && staged.group === group && staged.width === gallery.clientWidth &&
          staged.density === devicePixelRatio && !staged.row.some(image => waitingForExit.has(image));
        if (reuse) {
          upcomingSeries = null;
          for (const image of staged.row) image.fetchPriority = 'high';
        } else clearUpcoming();
        const { content, row } = reuse ? staged : stageGallery(group, filter, 'high');
        request.content = content;
        const commit = () => {
          if (pendingSeries !== request) return;
          const bounds = $('portafolio').getBoundingClientRect();
          if (bounds.bottom < 0 || bounds.top > innerHeight) return cancelSeries();
          clearTimeout(request.timer);
          request.fade?.cancel();
          pendingSeries = null;
          gallery.removeAttribute('aria-busy');
          if (filter) changeFilter(filter, content);
          else changeSeries(group, direction, content);
        };
        const ready = () => {
          if (pendingSeries !== request || !row.every(image => image.classList.contains('is-ready') ||
              image.parentElement.classList.contains('image-unavailable'))) return;
          content.removeEventListener('photo:ready', ready);
          content.removeEventListener('photo:failed', ready);
          // Dissolve the outgoing series in its own context. Its pixels
          // must never become a background on an unrelated photograph.
          if ((selectedSeries || filter) && document.body.dataset.motion === 'on' && gallery.animate) {
            request.fade = gallery.animate([{opacity: 1}, {opacity: .55}],
              {duration: 150, easing: 'ease-in', fill: 'forwards'});
            request.timer = setTimeout(commit, 450);
            request.fade.finished.then(commit, commit);
          } else commit();
        };
        content.addEventListener('photo:ready', ready);
        content.addEventListener('photo:failed', ready);
        ready();
      }, group && upcomingSeries?.group !== group ? 55 : 0);
    }
    window.addEventListener('pagehide', () => {
      cancelSeries();
      clearUpcoming();
    });

    function changeSeries(group, direction, prepared) {
      const groups = collections[currentFilter];
      returnIndex = groups.indexOf(group || selectedSeries);
      if (group && !selectedSeries) updateFilterHash();
      selectedSeries = group;
      if (!group) showIndex = false;
      const url = categoryHashes[currentFilter] + (group ? '/' + seriesKey(group) : '');
      try {
        if (direction || !group) history.replaceState(history.state, '', url);
        else history.pushState(null, '', url);
      } catch { /* The in-page controls also work in embedded previews. */ }
      renderGallery(true, prepared, direction);
      const focus = gallery.querySelector('.series-title') || gallery.querySelectorAll('.album-cover')[returnIndex];
      focus?.focus({ preventScroll: true });
      // The gallery is replaced in place. Avoid scrolling through unrelated
      // sections when switching from the end of a long series.
      $('retratos').scrollIntoView({ block: 'start', behavior: 'instant' });
    }

    const countPhotos = groups => groups.reduce((sum, group) => sum + group.photos.length, 0);
    function createArchive(groups) {
      const total = countPhotos(groups);
      const archive = node('div', 'archive');
      const toolbar = node('div', 'archive-bar');
      const count = node('span', 'archive-count', groups.length + (groups.length === 1 ? ' serie' : ' series'));
      count.append(node('span', 'archive-total', photoCount(total)));
      const shuffle = node('button', 'shuffle');
      shuffle.type = 'button';
      shuffle.title = 'Descubrir una foto al azar';
      shuffle.setAttribute('aria-label', shuffle.title);
      shuffle.innerHTML = '<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M3 6h1c8 0 8 12 16 12h1m-3-3 3 3-3 3M3 18h1c3 0 4.5-1.6 6-3.6m4-4.8C15.8 7.1 17 6 20 6h1m-3-3 3 3-3 3"/></svg><span>Al azar</span>';
      let lastPick = -1;
      shuffle.addEventListener('click', () => {
        // Sample across all photos in this category, then open the selected series.
        let pick = Math.floor(Math.random() * (lastPick < 0 ? total : total - 1));
        if (lastPick >= 0 && pick >= lastPick && total > 1) pick++;
        lastPick = pick;
        for (const group of groups) {
          if (pick < group.photos.length) return openPhoto(group.photos, pick, shuffle);
          pick -= group.photos.length;
        }
      });
      const toggle = node('button', 'index-toggle');
      toggle.type = 'button';
      toggle.setAttribute('aria-controls', 'album-list');
      const list = node('div', 'album-list');
      const items = groups.map((group, index) => {
        const photo = coverFor(group);
        const cover = node('button', 'album-cover');
        cover.type = 'button';
        cover.setAttribute('aria-label', 'Abrir serie ' + group.title + ', ' + photoCount(group.photos.length));
        const frame = node('span', 'album-frame');
        const image = createPhotoImage(photo, frame);
        const focus = safeObjectPosition(photo.coverPosition);
        if (focus) image.style.objectPosition = focus;
        frame.append(image);
        const copy = node('span', 'album-copy');
        copy.append(node('span', 'album-title', group.title), node('span', 'album-count', photoCount(group.photos.length)));
        const arrow = node('span', 'arrow arrow-up');
        arrow.setAttribute('aria-hidden', 'true');
        cover.append(frame, copy, arrow);
        cover.style.setProperty('--delay', (index % 3) * 65 + 'ms');
        cover.addEventListener('click', () => requestSeries(group));
        list.append(cover);
        return cover;
      });

      const step = () => items.length > 1 ? items[1].getBoundingClientRect().left - items[0].getBoundingClientRect().left : list.clientWidth;
      // Count whole cards only. The glimpse of another card on phones is not a page.
      const pageSize = () => 1 + Math.floor((list.clientWidth - items[0].getBoundingClientRect().width + 1) / step());
      const visibleCount = () => Math.ceil((list.clientWidth - 1) / step());
      // The partial neighbour is on the left at the last snap point.
      const visibleStart = (start, count) => Math.max(0, Math.min(start, items.length - count));
      const end = () => list.scrollWidth - list.clientWidth;
      const firstAt = left => left >= end() - 1 ? Math.max(0, items.length - pageSize()) : Math.round(left / step());
      let destination = null;
      let pendingMove = false;
      let nearby = false;
      const anticipate = canAnticipate();
      // Load from the rail's stable geometry, independent of animated clipping
      // and of support for IntersectionObserver.scrollMargin in nested scrollers.
      const preparePage = (start, lookAhead = destination === null) => {
        const visible = visibleCount();
        start = visibleStart(start, visible);
        // Don't queue another page of speculative downloads on each rapid tap.
        const extra = anticipate && lookAhead && ready(start) ? pageSize() : 0;
        for (let i = Math.max(0, start - extra); i < Math.min(items.length, start + visible + extra); i++) {
          const image = items[i].querySelector('img');
          if (waitingForExit.has(image) || !cardVariants.get(image)?.sources) continue;
          const onPage = i >= start && i < start + visible;
          if (onPage) image.fetchPriority = destination === null ? 'auto' : 'high';
          else if (!image.srcset) image.fetchPriority = 'low';
          if (image.srcset) continue;
          visibleCards?.unobserve(image);
          loadCard(image);
        }
      };
      const approach = () => {
        if (nearby || showIndex || !list.isConnected || !list.clientWidth) return;
        nearby = true;
        archiveApproach?.disconnect();
        preparePage(firstAt(list.scrollLeft));
        if (!anticipate) return;
        // Warm only the first visible covers of the other tab at their actual
        // responsive sizes. The full camera files remain exclusive to the viewer.
        const box = items[0].querySelector('.album-frame').getBoundingClientRect();
        const count = visibleCount();
        for (const category of Object.keys(collections)) {
          if (category === currentFilter) continue;
          for (const group of collections[category].slice(0, count)) {
            const photo = coverFor(group);
            if (!photo.srcset || !imageDimensions(photo)) continue;
            const hint = new Image();
            hint.fetchPriority = 'low';
            hint.sizes = coverSize(box, box.height * photo.width / photo.height);
            hint.srcset = photo.srcset;
          }
        }
      };
      const move = () => {
        pendingMove = false;
        const target = destination;
        list.scrollTo({ left: destination, behavior: document.body.dataset.motion === 'on' ? 'smooth' : 'instant' });
        syncControls();
        // Overlap the next download with the native slide, even without
        // scrollend support. Only the latest destination can look ahead.
        if (anticipate) requestAnimationFrame(() => {
          if (showIndex || !list.isConnected || Math.abs((destination ?? list.scrollLeft) - target) > 1) return;
          preparePage(firstAt(target), true);
        });
      };
      const ready = start => {
        const count = visibleCount();
        const first = visibleStart(start, count);
        return items.slice(first, first + count).every(card => {
          const image = card.querySelector('img');
          return image.classList.contains('is-ready') || image.parentElement.classList.contains('image-unavailable');
        });
      };
      // A load may finish after approach or scrollend skipped the lookahead.
      // Resume it once the visible photos are ready, never during a queued move.
      const settled = () => {
        if (showIndex || !list.isConnected) return;
        if (pendingMove && destination !== null && ready(firstAt(destination))) move();
        else if (nearby && anticipate && destination === null) preparePage(firstAt(list.scrollLeft));
      };
      list.addEventListener('photo:ready', settled);
      list.addEventListener('photo:failed', settled);
      list.addEventListener('error', () => requestAnimationFrame(settled), true);
      const pageBy = direction => {
        cancelSeries();
        // A second click during native smooth scroll starts at the requested
        // page, not at the intermediate pixel reached by the last frame.
        const size = pageSize();
        const start = firstAt(destination ?? list.scrollLeft);
        const target = Math.max(0, Math.min(items.length - size, start + direction * size));
        destination = target === items.length - size ? end() : items[target].offsetLeft;
        preparePage(target);
        // Even during the first download, don't slide the incoming photo
        // out of view early. Only the latest requested page may resume.
        if (ready(target)) return move();
        pendingMove = true;
        syncControls();
      };
      const previous = seriesControl('Series anteriores', 'left', () => pageBy(-1));
      const next = seriesControl('Series siguientes', 'right', () => pageBy(1));
      const controls = node('div', 'archive-controls');
      controls.append(previous, next);
      // Safari can consume the second tap to select the neighbouring index
      // label. Handle stationary taps once, leaving scroll and pinch native.
      let arrowTouch;
      controls.addEventListener('touchstart', event => {
        arrowTouch = event.touches.length === 1 ? event.touches[0] : null;
      }, { passive: true });
      controls.addEventListener('touchcancel', () => { arrowTouch = null; });
      controls.addEventListener('touchend', event => {
        const start = arrowTouch;
        arrowTouch = null;
        if (!start || !event.cancelable || event.defaultPrevented || event.touches.length) return;
        const button = event.target.closest('button');
        const end = event.changedTouches[0];
        if (!button || button.disabled || start.identifier !== end.identifier) return;
        if (Math.hypot(end.clientX - start.clientX, end.clientY - start.clientY) > 9) return;
        if (!button.contains(document.elementFromPoint(end.clientX, end.clientY))) return;
        event.preventDefault();
        button.click();
      }, { passive: false });
      const syncControls = () => {
        if (showIndex || !list.clientWidth) return;
        if (destination !== null && Math.abs(list.scrollLeft - destination) <= 1) {
          pendingMove = false;
          destination = null;
        }
        const left = destination ?? list.scrollLeft;
        previous.disabled = left <= 1;
        next.disabled = left >= end() - 1;
        controls.hidden = end() <= 1;
      };
      const setView = () => {
        pendingMove = false;
        destination = null;
        archive.classList.toggle('archive--index', showIndex);
        toggle.textContent = showIndex ? 'Portadas' : 'Índice';
        controls.hidden = showIndex;
        requestAnimationFrame(() => {
          if (!list.isConnected || showIndex) return;
          if (destination === null) list.scrollLeft = items[returnIndex]?.offsetLeft || 0;
          syncControls();
          if (nearby) preparePage(firstAt(list.scrollLeft));
          else if (archiveApproach) archiveApproach.observe(list);
          else approach();
        });
      };
      toggle.addEventListener('click', () => {
        cancelSeries();
        if (!showIndex) returnIndex = firstAt(destination ?? list.scrollLeft);
        list.querySelectorAll('.photo-outgoing').forEach(layer => layer.remove());
        showIndex = !showIndex;
        setView();
        document.dispatchEvent(new CustomEvent('gallery:render'));
      });
      list.addEventListener('scroll', syncControls, { passive: true });
      const usePosition = () => {
        pendingMove = false;
        destination = null;
        syncControls();
      };
      // A vertical page gesture can begin on a cover. Only hand a queued
      // move over to the finger when it actually drags the rail sideways.
      let touchStart;
      list.addEventListener('pointerdown', e => {
        if (pendingMove && e.pointerType === 'touch') touchStart = { x: e.clientX, y: e.clientY };
        else usePosition();
      }, { passive: true });
      list.addEventListener('touchmove', e => {
        if (!pendingMove || !touchStart || e.touches.length !== 1) return;
        const point = e.touches[0];
        if (Math.abs(point.clientX - touchStart.x) > Math.abs(point.clientY - touchStart.y)) usePosition();
      }, { passive: true });
      list.addEventListener('keydown', usePosition);
      list.addEventListener('wheel', e => {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey) usePosition();
      }, { passive: true });
      list.addEventListener('scrollend', () => {
        if (nearby && !showIndex && list.isConnected) preparePage(firstAt(list.scrollLeft));
      });
      // A staged archive must not replace the active rail's observers.
      archive.addEventListener('archive:mount', () => {
        list.id = 'album-list';
        if ('IntersectionObserver' in window) {
          archiveApproach = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) approach();
          }, { rootMargin: '480px 0px' });
        }
        if ('ResizeObserver' in window) {
          let width = list.clientWidth;
          archiveSizeObserver = new ResizeObserver(() => {
            if (width !== list.clientWidth) usePosition();
            else syncControls();
            width = list.clientWidth;
          });
          archiveSizeObserver.observe(list);
        }
        setView();
        if (returnIndex && !showIndex) list.scrollLeft = items[returnIndex]?.offsetLeft || 0;
      }, { once: true });
      toolbar.append(count, shuffle, toggle, controls);
      archive.append(toolbar, list);
      return archive;
    }

    function createPhotoSeries(group, groupIndex) {
      const groups = collections[currentFilter];
      const section = node('section', 'portrait-series');
      section.setAttribute('aria-labelledby', 'series-title');
      const back = node('button', 'series-back', 'Ver series');
      back.type = 'button';
      back.prepend(node('span', 'arrow arrow-left'));
      back.addEventListener('click', () => requestSeries(null));
      const toolbar = node('div', 'archive-bar');
      toolbar.append(back);
      const move = offset => {
        const start = pendingSeries?.group ? groups.indexOf(pendingSeries.group) : groupIndex;
        requestSeries(groups[(start + offset + groups.length) % groups.length], offset);
      };
      if (groups.length > 1) {
        toolbar.append(node('span', 'series-position', (groupIndex + 1) + ' / ' + groups.length),
          seriesControl('Serie anterior', 'left', () => move(-1)),
          seriesControl('Serie siguiente', 'right', () => move(1)));
      }
      const header = node('div', 'portrait-series-header');
      const title = node('h3', 'series-title', group.title);
      title.id = 'series-title';
      title.tabIndex = -1;
      header.append(title, node('span', 'series-count', photoCount(group.photos.length)));
      if (group.description) header.append(node('p', 'series-description', group.description));
      section.append(toolbar, header);

      // Keep the authored order and group the last four shots into two pairs.
      const grid = node('div', 'series-grid');
      for (let start = 0; start < group.photos.length;) {
        const remaining = group.photos.length - start;
        const rowSize = remaining === 4 ? 2 : Math.min(3, remaining);
        const row = node('div', 'series-row');
        const photos = group.photos.slice(start, start + rowSize);
        row.style.gridTemplateColumns = photos.map(photo => (frameRatioFor(photo) || 0.8) + 'fr').join(' ');
        photos.forEach((photo, index) => {
          const button = createPhotoButton(group.photos, start + index);
          button.style.setProperty('--delay', index * 65 + 'ms');
          row.append(button);
        });
        grid.append(row);
        start += rowSize;
      }
      // On narrow screens, pair adjacent portraits at the same height.
      const buttons = grid.querySelectorAll('.photo-open');
      for (let i = 0; i + 1 < buttons.length; i++) {
        const left = frameRatioFor(group.photos[i]) || 0.8;
        const right = frameRatioFor(group.photos[i + 1]) || 0.8;
        if (left > 1 || right > 1) continue;
        buttons[i].style.setProperty('--share', left / (left + right));
        buttons[i + 1].style.setProperty('--share', right / (left + right));
        i++;
      }
      section.append(grid);
      const footer = node('div', 'series-footer');
      const close = node('button', 'series-back', 'Volver a las series');
      close.type = 'button';
      close.prepend(node('span', 'arrow arrow-left'));
      close.addEventListener('click', () => requestSeries(null));
      footer.append(close);
      if (groups.length > 1) {
        const next = node('button', 'series-back', 'Siguiente serie');
        next.type = 'button';
        next.append(node('span', 'arrow arrow-right'));
        next.addEventListener('click', () => move(1));
        footer.append(next);
      }
      section.append(footer);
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

    function dismissViewer() {
      if (openingPhoto) clearViewerSelection();
      if (lightbox?.open) lightbox.close();
    }

    // A gallery swap replaces the controls before the new reveal can paint.
    // Fade just the outgoing pixels, never a second set of links or images.
    function blendPhotos(previous, next, sameShot = false) {
      if (document.body.dataset.motion !== 'on' || !previous.length || !next.length) return;
      const bounds = (previous[0].closest('.series-grid') || previous[0].parentElement).getBoundingClientRect();
      const targets = new Map();
      if (sameShot) {
        for (const frame of next) targets.set(cardVariants.get(frame.querySelector('img'))?.photo, frame);
      }
      for (const old of previous) {
        const box = old.getBoundingClientRect();
        if (box.left >= bounds.right) break;
        if (!box.width || box.bottom <= 0 || box.top >= innerHeight || box.left < bounds.left - 1) continue;
        const image = old.querySelector('img');
        const shot = cardVariants.get(image)?.photo;
        const target = sameShot ? shot && targets.get(shot) : next[0];
        if (!target || old === target) continue;
        target.querySelector('.photo-outgoing')?.remove();
        const fading = !sameShot && old.querySelector('.photo-outgoing');
        const layer = node('span', 'photo-outgoing');
        layer.setAttribute('aria-hidden', 'true');
        if (fading && Number(getComputedStyle(fading).opacity) > .5) {
          layer.style.cssText = fading.style.cssText;
        } else {
          if (!image?.classList.contains('is-ready') || !image.currentSrc) continue;
          const style = getComputedStyle(image);
          layer.style.backgroundImage = 'url(' + JSON.stringify(image.currentSrc) + ')';
          layer.style.backgroundPosition = style.objectPosition;
          layer.style.filter = style.filter;
        }
        const clear = () => layer.remove();
        layer.addEventListener('animationend', clear);
        layer.addEventListener('animationcancel', clear);
        target.append(layer);
      }
    }

    function renderGallery(announce = false, prepared, direction = 0) {
      cancelSeries();
      clearUpcoming();
      archiveSizeObserver?.disconnect();
      archiveApproach?.disconnect();
      dismissViewer();
      syncFilterButtons();
      const groups = collections[currentFilter] || [];
      let content;
      let status;
      if (currentFilter === 'filmes') {
        content = createFilmsCollection();
        status = 'En movimiento. Próximamente.';
      } else if (selectedSeries) {
        content = prepared || createPhotoSeries(selectedSeries, groups.indexOf(selectedSeries));
        status = selectedSeries.title + ', ' + photoCount(selectedSeries.photos.length);
      } else if (groups.length) {
        content = prepared || createArchive(groups);
        status = categoryTitles[currentFilter] + ', ' + photoCount(countPhotos(groups));
      } else {
        content = node('p', 'gallery-empty', 'Todavía no hay fotografías en esta categoría.');
        status = content.textContent;
      }
      const frames = '.archive:not(.archive--index) .album-cover, .series-row:first-child .photo-open';
      blendPhotos(gallery.querySelectorAll(frames), content.querySelectorAll(frames), true);
      releaseCards(gallery);
      gallery.replaceChildren(content);
      if (content.matches('.archive')) content.dispatchEvent(new Event('archive:mount'));
      if (selectedSeries) {
        // A direct link still needs to load its own photos first.
        if (prepared) anticipateSeries(groups, direction || 1);
        else content.addEventListener('photo:ready', () => anticipateSeries(groups, 1), { once: true });
      }
      // Already decoded cards must start their normal reveal on this paint,
      // not spend a blank frame waiting for the first observer callback.
      if (prepared && selectedSeries) {
        for (const image of content.querySelectorAll('.series-row:first-child img.is-ready')) {
          const card = image.closest('.photo-open');
          const bounds = card.getBoundingClientRect();
          if (bounds.bottom > 0 && bounds.top < innerHeight) card.classList.add('is-visible');
        }
      }
      if (announce) setText('gallery-status', status);
      document.dispatchEvent(new CustomEvent('gallery:render'));
    }

    function changeFilter(category, prepared) {
      currentFilter = category;
      selectedSeries = null;
      returnIndex = 0;
      showIndex = false;
      updateFilterHash();
      renderGallery(true, prepared);
    }

    filters.forEach(button => {
      button.addEventListener('click', () => {
        const category = button.dataset.filter;
        cancelSeries();
        if (category === currentFilter && !selectedSeries) return;
        if (collections[category]?.length && currentFilter !== 'filmes') requestSeries(null, 0, category);
        else changeFilter(category);
      });
    });

    window.addEventListener('hashchange', function syncSection() {
      cancelSeries();
      // An open dialog suppresses the header's scroll offset until it closes.
      const inquiry = $('inquiry');
      if (inquiry?.open) {
        inquiry.addEventListener('close', syncSection, { once: true });
        return;
      }
      const hash = window.location.hash.split('/')[0];
      dismissViewer();
      if (menuToggle?.getAttribute('aria-expanded') === 'true') setMenu(false);
      if (hash !== '#portafolio' && !filterForHash(hash)) {
        const plan = revealLinkedService();
        plan?.scrollIntoView({ block: 'start' });
        return;
      }
      const previous = selectedSeries;
      if (hash === '#portafolio' && !previous) {
        scrollToCollection();
        return;
      }
      showIndex = false;
      if (hash === '#portafolio') selectedSeries = null;
      else readCollection();
      returnIndex = Math.max(0, collections[currentFilter]?.indexOf(previous) ?? 0);
      renderGallery(true);
      scrollToCollection();
    });

    // Featured photographs share the same responsive sources and series-local viewer.
    function featuredPhoto(id, inStrip = false) {
      for (const groups of Object.values(collections)) {
        for (const group of groups) {
          const index = group.photos.findIndex(photo => photo.id === id);
          if (index >= 0) return createPhotoButton(group.photos, index, inStrip);
        }
      }
      return null;
    }

    const highlights = config.highlights || [];
    const strip = $('contact-strip');
    const track = node('div', 'strip-track');
    // The second lap shares the same image URLs and viewer. Only the first
    // is exposed to keyboard navigation and screen readers.
    for (const repeat of [false, true]) {
      const lap = node('div', 'strip-lap');
      if (repeat) lap.setAttribute('aria-hidden', 'true');
      highlights.forEach(id => {
        const button = featuredPhoto(id, true);
        if (!button) return;
        if (repeat) button.tabIndex = -1;
        lap.append(button);
      });
      track.append(lap);
    }
    strip.replaceChildren(track);
    earlyStrip.clear();
    document.querySelectorAll('[data-photo]').forEach(slot => {
      const photo = featuredPhoto(slot.dataset.photo);
      if (photo) slot.append(photo);
      else slot.hidden = true;
    });

    const serviceFilters = $('service-filters');
    const serviceButtons = [...serviceFilters.querySelectorAll('button')];
    let selection;
    const pickService = group => {
      const topic = group.id === 'planes-eventos' ? 'Evento' : 'Retrato';
      if (selection?.topic === topic) return;
      selection = {topic};
      // Services still prefill both contact channels directly.
      const event = topic === 'Evento';
      const message = encodeURIComponent('Hola Anthony, ' + (event
        ? 'quisiera cotizar la cobertura de un evento. ¿Podemos hablar de la fecha y el lugar?'
        : 'me gustaría reservar una sesión de retrato. ¿Qué fechas tienes disponibles?'));
      if (contactLink && hasWhatsApp) contactLink.href = chat + '?text=' + message;
      else if (contactLink && hasEmail) {
        const subject = encodeURIComponent('Consulta de fotografía · ' + topic);
        contactLink.href = mailto + '?subject=' + subject + '&body=' + message;
      }
      oni?.dispatchEvent(new CustomEvent('scene:light', { detail: event ? 2 : 1 }));
    };
    function chooseService(selected) {
      blendPhotos(document.querySelectorAll('.service-group:not([hidden]) .service-photo'),
        $(selected.getAttribute('aria-controls')).querySelectorAll('.service-photo'));
      for (const button of serviceButtons) {
        const active = button === selected;
        button.setAttribute('aria-pressed', String(active));
        button.classList.toggle('is-active', active);
        $(button.getAttribute('aria-controls')).hidden = !active;
      }
      scheduleSectionNavigation();
    }
    for (const button of serviceButtons) button.addEventListener('click', () => {
      chooseService(button);
      pickService($(button.getAttribute('aria-controls')));
    });
    document.querySelectorAll('.service-group').forEach(group => group.addEventListener('click', event => {
      if (event.target.closest('summary,.service-button')) pickService(group);
    }));
    serviceFilters.hidden = false;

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
      // Exclude the dialog margins and the desktop navigation rails. Only
      // transient previews use this estimate, never the full-resolution file.
      const narrow = innerWidth <= 640;
      const short = innerHeight <= 540 && innerWidth > innerHeight;
      const rails = narrow ? 0 : short ? 96 : 120;
      const height = Math.min(innerHeight * .88, innerHeight - (short ? 112 : narrow ? 148 : 128));
      const cssWidth = Math.min(innerWidth - 16 - rails, height * photo.width / photo.height);
      const target = Math.min(photo.width, cssWidth * (devicePixelRatio || 1));
      const fitted = candidates.find(item => item.width >= target) || candidates.at(-1);
      // Reuse a decoded card for neighbors. Fetch only a small view for an unseen neighbor.
      const small = candidates.find(item => item.width >= 360) || candidates[0];
      const covered = candidates.find(item => item.url === card)?.width >= fitted.width;
      if (priority === 'auto' && covered) return null;
      const url = priority === 'low' ? card || small.url : covered ? card : fitted.url;
      if (!url || url === safeOriginalUrl(photo.originalSrc)) return null;
      return prepareImage(preparedPreviews, photo, url, priority);
    }

    function nearbyPhotos() {
      const count = lightboxPhotos.length;
      const connection = networkHints();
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

    let displayedPhoto;
    let viewerFade;
    let quickPreview;
    // Keep one decoded surface above the new photograph. Its original
    // dimensions stay independent of the next shot's orientation.
    function swapViewerImage(media, image, photo) {
      const previous = media.querySelector('img:not(.viewer-outgoing)');
      if (previous === image) return;
      if (previous && displayedPhoto !== photo && document.body.dataset.motion === 'on') {
        previous.removeAttribute('id');
        previous.setAttribute('aria-hidden', 'true');
        previous.style.cssText = media.style.cssText;
        previous.classList.add('viewer-outgoing');
        const fade = previous.getAnimations?.().find(a => a.animationName === 'photo-out');
        const clear = () => {
          previous.remove();
          previous.classList.remove('viewer-outgoing');
          previous.removeAttribute('aria-hidden');
          previous.removeAttribute('style');
          viewerFade = null;
        };
        if (fade) viewerFade = fade.finished.then(clear, clear);
        else clear();
      } else previous?.remove();
      media.prepend(image);
      displayedPhoto = photo;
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
      quickPreview?.removeAttribute('src');
      quickPreview = null;
      // Reversing before the requested photo arrived should never downgrade
      // the original that is still visible to a smaller preview.
      if (displayedPhoto === photo && $('lightbox-image')) {
        $('lightbox-retry').hidden = true;
        setText('lightbox-status', '');
        return;
      }

      // Keep the previous photo and its caption together until the new selection can be painted.
      const present = (image, rank) => {
        if (!isCurrent() || rank <= quality) return;
        if (!quality) {
          updateViewerDetails(photo, originalUrl);
          $('lightbox-retry').hidden = true;
          setText('lightbox-status', '');
        }
        quality = rank;
        const full = rank === Infinity;
        $('photo-quality').classList.toggle('original', full);
        setText('photo-quality', full ? 'Original en pantalla' : 'Vista previa');
        if (image) {
          swapViewerImage(media, image, photo);
          image.id = full ? 'lightbox-image' : 'lightbox-preview';
        }
        const width = photo.width || image?.naturalWidth || 600;
        const height = photo.height || image?.naturalHeight || 400;
        media.style.setProperty('--photo-aspect', String(width / height));
        media.style.setProperty('--photo-width', `${width}px`);
        if (openingPhoto) {
          openingPhoto = false;
          lightbox.showModal();
          updateModalState();
          $('lightbox-close')?.focus({ preventScroll: true });
        }
      };

      const previews = [];
      const neighbor = preparedPreviews.get(photo);
      const preview = !preparedPhotos.get(photo)?.ready && preparePreview(photo, 'high');
      // Fetch the fitted preview immediately, but avoid starting a full
      // camera file for every intermediate tap during a dissolve.
      if (viewerFade) {
        await viewerFade;
        if (!isCurrent()) return;
      }
      const original = originalUrl && prepareImage(preparedPhotos, photo, originalUrl, 'high');
      if (!original?.ready) {
        if (neighbor?.ready) present(neighbor.image, neighbor.image.naturalWidth);
        const small = photo.srcset?.split(',').find(item => item.trim().endsWith(' 360w'));
        const quickUrl = loadedCards.get(photo) || neighbor?.image.src || small?.trim().split(/\s+/)[0];
        const quickHref = quickUrl && new URL(quickUrl, document.baseURI).href;
        if (!quality && quickHref && quickHref !== preview?.image.src && quickHref !== originalUrl) {
          const quick = new Image();
          quick.alt = photo.alt;
          quick.draggable = false;
          quick.fetchPriority = 'high';
          quick.src = quickUrl;
          quickPreview = quick;
          previews.push(quick.decode().then(() => {
            if (quickPreview === quick) quickPreview = null;
            present(quick, quick.naturalWidth);
          }, () => {}));
        }
        if (preview?.ready) {
          present(preview.image, preview.image.naturalWidth);
        } else if (preview) {
          previews.push(preview.decoded.then(ok => ok && present(preview.image, preview.image.naturalWidth)));
        }
      }
      // Don't evict a decoded, larger preview when reversing direction.
      neighbors.forEach(neighbor => {
        if (!preparedPreviews.has(neighbor)) preparePreview(neighbor, 'low');
      });
      if (original && (original.ready || await original.decoded)) {
        if (!isCurrent()) return;
        present(original.image, Infinity);
        nearbyOriginals.forEach(neighbor => prepareImage(preparedPhotos, neighbor, safeOriginalUrl(neighbor.originalSrc), 'low'));
        return;
      }
      if (!quality) await Promise.all(previews);
      if (!isCurrent()) return;
      if (!quality && !displayedPhoto) present(null, 1);
      if (quality) setText('photo-quality', 'Original no disponible');
      setText('lightbox-status', originalUrl ? 'No se pudo cargar el original de esta fotografía.' : 'El original de esta fotografía no está disponible.');
      $('lightbox-retry').hidden = !originalUrl;
    }

    const infoButton = $('photo-info');
    const facts = $('photo-facts');
    function toggleFacts(open) {
      facts.hidden = !open;
      infoButton.setAttribute('aria-expanded', String(open));
    }
    infoButton.addEventListener('click', () => toggleFacts(facts.hidden));
    lightbox.addEventListener('click', event => {
      if (!facts.hidden && !facts.contains(event.target) && !infoButton.contains(event.target)) toggleFacts(false);
    });
    lightbox.addEventListener('cancel', event => {
      if (facts.hidden) return;
      event.preventDefault();
      toggleFacts(false);
      infoButton.focus({ preventScroll: true });
    });

    function updateViewerDetails(photo, originalUrl) {
      setText('lightbox-title', photo.title);
      setText('lightbox-category', `${categoryTitles[photo.category]} · ${seriesFor(photo).title}`);
      setText('lightbox-counter', `${activePhotoIndex + 1} / ${lightboxPhotos.length}`);
      const size = imageDimensions(photo);
      infoButton.hidden = !size || !originalUrl;
      if (infoButton.hidden) toggleFacts(false);
      else {
        const { width, height } = size;
        const mp = (width * height / 1e6).toLocaleString('es-EC', { maximumFractionDigits: 1 });
        const type = new URL(originalUrl).pathname.split('.').pop().toUpperCase().replace(/^JPG$/, 'JPEG');
        const orientation = width === height ? 'Cuadrada' : width > height ? 'Horizontal' : 'Vertical';
        setText('photo-resolution', `${width} × ${height} px`);
        setText('photo-format', `${mp} MP · ${type} · ${orientation}`);
      }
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
      cancelSeries();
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
      toggleFacts(false);
      viewerSelection++;
      openingPhoto = false;
      keepPrepared(preparedPhotos, []);
      keepPrepared(preparedPreviews, []);
      quickPreview?.removeAttribute('src');
      quickPreview = null;
      displayedPhoto = null;
      $('lightbox-media')?.querySelectorAll('img').forEach(image => image.remove());
      lightboxPhotos = [];
    }
    lightbox?.addEventListener('close', () => {
      if (lightbox.open || openingPhoto) return;
      clearViewerSelection();
      updateModalState();
      if (lightboxFocus?.isConnected) lightboxFocus.focus({ preventScroll: true });
    });

    // A landscape photo can occupy only a small part of a phone screen.
    // Accept swipes across the viewer, keeping taps, scrolling and pinch zoom native.
    let touchStart = null;
    lightbox.addEventListener('touchstart', event => {
      touchStart = event.touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1 ? event.touches[0] : null;
    }, { passive: true });
    lightbox.addEventListener('touchcancel', () => { touchStart = null; });
    // During scroll inertia some browsers suppress the next synthetic click.
    // Only consume a stationary tap inside Close, never a swipe or a pinch.
    $('lightbox-close').addEventListener('touchend', event => {
      if (!touchStart || !event.cancelable) return;
      const end = event.changedTouches[0];
      if (Math.hypot(end.clientX - touchStart.clientX, end.clientY - touchStart.clientY) > 9) return;
      if (!event.currentTarget.contains(document.elementFromPoint(end.clientX, end.clientY))) return;
      event.preventDefault();
      touchStart = null;
      lightbox.close();
    }, { passive: false });
    lightbox.addEventListener('touchend', event => {
      if (!touchStart) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - touchStart.clientX;
      const dy = end.clientY - touchStart.clientY;
      touchStart = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > 2 * Math.abs(dy)) movePhoto(dx < 0 ? 1 : -1);
    }, { passive: true });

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
    const oni = $('oni');
    for (const scene of document.querySelectorAll('[data-scene]')) {
      const prepare = () => import(new URL(scene.dataset.scene, document.baseURI).href)
        .then(module => module.mount(scene))
        .catch(() => { scene.dataset.renderer = 'poster'; });
      if ('IntersectionObserver' in window) {
        const nearby = new IntersectionObserver(entries => {
          if (!entries.at(-1).isIntersecting) return;
          nearby.disconnect();
          prepare();
        }, { rootMargin: '540px' });
        nearby.observe(scene);
      } else prepare();
    }
    const readingProgress = document.querySelector('.reading-progress');
    const visionIndex = sectionNavigation.findIndex(({ section }) => section.id === 'vision');
    const siteHeader = document.querySelector('.site-header');
    let visionAnchor;
    let navigationFrame = 0;
    let activeSection;
    let sectionTops;
    let pageHeight;
    const syncSectionNavigation = () => {
      navigationFrame = 0;
      let y = window.scrollY;
      const height = window.innerHeight;
      // The section boxes stay put while their children animate. Re-measure
      // document coordinates on layout changes, not on every touch-scroll frame.
      if (!sectionTops || !sectionSizes) {
        sectionTops = sectionNavigation.map(({ section }) => section.getBoundingClientRect().top + y);
        pageHeight = document.documentElement.scrollHeight;
        // Keep an aligned anchor in place through rotation or late font layout.
        // As soon as the reader scrolls away, leave their position alone.
        if (visionIndex >= 0 && siteHeader) {
          const target = sectionTops[visionIndex] - siteHeader.offsetHeight;
          if (visionAnchor !== undefined && Math.abs(y - visionAnchor) < 1 && Math.abs(y - target) >= 1) {
            window.scrollTo({ top: target, behavior: 'instant' });
            y = window.scrollY;
          }
          visionAnchor = target;
        }
      }
      const readingLine = y + Math.min(180, height * 0.25);
      const distance = pageHeight - height;
      let index = sectionTops.length - 1;
      if (distance <= 0 || y < distance - 2) {
        while (index > 0 && sectionTops[index] > readingLine) index--;
      }
      const progress = distance > 0 ? Math.max(0, Math.min(1, y / distance)) : 0;
      readingProgress.style.transform = 'scaleX(' + progress + ')';
      const current = sectionNavigation[index];
      if (current === activeSection) return;
      activeSection = current;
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
    const refreshSections = () => {
      sectionTops = null;
      scheduleSectionNavigation();
    };
    const sectionSizes = 'ResizeObserver' in window ? new ResizeObserver(refreshSections) : null;
    sectionSizes?.observe(document.body);
    sectionNavigation.forEach(({ section }) => sectionSizes?.observe(section));
    window.addEventListener('scroll', scheduleSectionNavigation, { passive: true });
    window.addEventListener('resize', refreshSections, { passive: true });
    window.addEventListener('hashchange', refreshSections);
    window.addEventListener('pageshow', refreshSections);
    document.addEventListener('gallery:render', refreshSections);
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
    window.matchMedia('(min-width: 821px)').addEventListener('change', (event) => {
      if (event.matches) setMenu(false);
    });

    const contact = config.contact || {};
    const contactLink = $('contact-link');
    const whatsapp = typeof contact.whatsapp === 'string' ? contact.whatsapp.trim() : '';
    const emailLink = $('email-link');
    const email = typeof contact.email === 'string' ? contact.email.trim() : '';
    const hasEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const mailto = 'mailto:' + encodeURIComponent(email).replace('%40', '@');
    const hasWhatsApp = /^[1-9]\d{7,14}$/.test(whatsapp);
    const chat = 'https://wa.me/' + whatsapp;
    if (emailLink) {
      emailLink.hidden = !hasEmail || !hasWhatsApp;
      if (hasEmail) {
        const dialog = $('inquiry');
        const closeInquiry = () => {
          if (dialog.classList.contains('closing')) return;
          const finish = () => { dialog.close(); dialog.classList.remove('closing'); };
          if (document.body.dataset.motion !== 'on') return finish();
          dialog.classList.add('closing');
          setTimeout(finish, 160);
        };
        $('inquiry-close').addEventListener('click', closeInquiry);
        $('inquiry-done').addEventListener('click', closeInquiry);
        window.addEventListener('hashchange', () => {
          if (dialog.open) closeInquiry();
        });
        dialog.addEventListener('cancel', event => { event.preventDefault(); closeInquiry(); });
        dialog.addEventListener('click', event => { if (event.target === dialog) closeInquiry(); });
        let form;
        emailLink.addEventListener('click', async () => {
          if (dialog.open) return;
          if (form) {
            form.open(selection);
            dialog.showModal();
            return;
          }
          // Only lock fields that the lazy module will populate. Name and address
          // stay editable even on a slow connection or after a cancelled load.
          const controls = dialog.querySelectorAll('select, [name=subject], textarea, .template-actions button');
          for (const control of controls) control.disabled = true;
          dialog.querySelector('select').value = selection?.topic || 'Otra idea';
          $('inquiry-status').textContent = 'Cargando plantillas…';
          dialog.showModal();
          try {
            const { setup } = await import(new URL(emailLink.dataset.module, document.baseURI).href);
            if (form || !dialog.open || dialog.classList.contains('closing')) return;
            form = setup(dialog);
            for (const control of controls) control.disabled = false;
            form.open(selection);
          } catch {
            $('inquiry-status').textContent = 'No se pudo cargar el formulario. Vuelve a intentarlo o escríbeme por WhatsApp.';
          }
        });
      }
    }
    if (contactLink && (hasWhatsApp || hasEmail)) {
      contactLink.href = hasWhatsApp ? chat : mailto;
      if (!hasWhatsApp) {
        contactLink.textContent = 'Escríbeme';
        contactLink.removeAttribute('target');
      }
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

    function revealLinkedService() {
      const plan = $(location.hash.slice(1));
      const service = serviceButtons.find(button => $(button.getAttribute('aria-controls')).contains(plan));
      if (!service) return;
      chooseService(service);
      pickService($(service.getAttribute('aria-controls')));
      if (plan instanceof HTMLDetailsElement) plan.open = true;
      return plan;
    }
    if (!revealLinkedService()) chooseService(serviceButtons[0]);
    readCollection();
    renderGallery();
    if (filterForHash(window.location.hash.split('/')[0])) scrollToCollection();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
