(() => {
  const canvas = document.querySelector('.emblem canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;

  // Render the atmosphere once from spherical coordinates and a light above the left limb.
  function surface(size, moon = false) {
    const layer = document.createElement('canvas');
    layer.width = layer.height = size;
    const paint = layer.getContext('2d');
    const pixels = paint.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (2 * x + 1) / size - 1;
        const ny = (2 * y + 1) / size - 1;
        const radius = Math.hypot(nx, ny);
        if (radius >= 1) continue;
        const nz = Math.sqrt(1 - radius * radius);
        const latitude = Math.asin(.29 * nx + .94 * ny + .17 * nz);
        const longitude = Math.atan2(nx, nz);
        const belt = latitude + .016 * Math.sin(9 * longitude + 6 * latitude)
          + .007 * Math.sin(22 * longitude - 16 * latitude);
        const bands = 186 + 17 * Math.sin(15 * belt) + 12 * Math.sin(43 * belt)
          + 8 * Math.sin(89 * belt + Math.sin(longitude * 7)) + 4 * Math.cos(190 * belt);
        const grain = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
        const light = Math.max(0, -.66 * nx - .53 * ny + .53 * nz);
        const ringShadow = Math.exp(-((ny + .38 * nx - .24 * nz) ** 2) / .003);
        const value = (moon ? 167 + 25 * Math.sin(45 * belt + 4 * Math.cos(longitude * 15)) : bands)
          * (.063 + 1.12 * Math.pow(light, .73)) * (moon ? 1 : 1 - .43 * ringShadow)
          + 25 * radius ** 22 + (grain - Math.floor(grain) - .5) * 5;
        const i = (y * size + x) * 4;
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
        pixels.data[i + 3] = Math.min(255, (1 - radius) * size * 128);
      }
    }
    paint.putImageData(pixels, 0, 0);
    return layer;
  }

  const globe = surface(640);
  const satellite = surface(64, true);
  const disc = document.createElement('canvas');
  disc.width = disc.height = 720;
  const dust = disc.getContext('2d');
  dust.translate(360, 360);
  for (let r = 182; r < 330; r++) {
    const gap = r > 274 && r < 283;
    const tone = Math.round(142 + 35 * Math.sin(r * .17) + 26 * Math.cos(r * 1.72));
    dust.strokeStyle = 'rgba(' + [tone,tone,tone,gap ? .08 : r < 218 ? .24 : .92].join(',') + ')';
    dust.lineWidth = 1.45;
    dust.beginPath();
    dust.arc(0, 0, r, 0, 2 * Math.PI);
    dust.stroke();
    // Uneven dust streaks reveal the rotation within the plane of the rings.
    dust.strokeStyle = 'rgba(255,255,255,.3)';
    const start = .017 * r + .11 * Math.sin(r * .31);
    dust.beginPath();
    dust.arc(0, 0, r, start, start + .78);
    dust.stroke();
  }

  function rings(angle, front) {
    ctx.save();
    ctx.rotate(-.34);
    ctx.scale(1, .27);
    if (front) {
      ctx.beginPath();
      ctx.rect(-360, 0, 720, 360);
      ctx.clip();
    }
    ctx.rotate(angle);
    ctx.drawImage(disc, -360, -360);
    ctx.restore();
  }

  let elapsed = 0;
  function render() {
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(canvas.clientWidth * scale));
    const height = Math.round(width * 420 / 720);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(width / 720, 0, 0, height / 420, width / 2, height / 2);
    ctx.clearRect(-360, -210, 720, 420);
    const phase = elapsed * 2 * Math.PI / 22000 - .38;
    const depth = Math.sin(phase);
    function drawMoon() {
      const x = 335 * Math.cos(phase);
      const y = 69 * depth;
      const radius = 10 + 2 * depth;
      ctx.save();
      ctx.rotate(-.22);
      ctx.drawImage(satellite, x - radius, y - radius, radius * 2, radius * 2);
      ctx.restore();
    }
    const spin = elapsed * 2 * Math.PI / 28000;
    if (depth < 0) drawMoon();
    rings(spin, false);
    ctx.drawImage(globe, -126, -126, 252, 252);
    rings(spin, true);
    if (depth >= 0) drawMoon();
  }

  let frame = 0;
  let last = 0;
  let visible = true;
  function animate(now) {
    if (last) elapsed += now - last;
    last = now;
    render();
    frame = requestAnimationFrame(animate);
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && !document.hidden && !reduced.matches && !document.documentElement.classList.contains('motion-off')) {
      frame = requestAnimationFrame(animate);
    }
  }
  render();
  canvas.parentElement.classList.add('rendered');
  new ResizeObserver(render).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  new MutationObserver(sync).observe(document.documentElement, {attributes:true, attributeFilter:['class']});
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  sync();
})();
