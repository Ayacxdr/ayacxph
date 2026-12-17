/* Ayacx Ph — motion, progressive enhancement and procedural liquid chrome.
   No external libraries, trackers or network requests. */
(() => {
  'use strict';

  const start = () => {
    document.documentElement.classList.add('js-motion');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const button = document.getElementById('motion-toggle');
    const label = document.getElementById('motion-label');
    let preference = 'on';
    try { preference = localStorage.getItem('ayacx-motion') || 'on'; } catch (_) { /* Storage is optional. */ }
    let active = preference !== 'off' && !reduced.matches;
    const motionListeners = [];

    const syncMotion = () => {
      active = preference !== 'off' && !reduced.matches;
      document.body.dataset.motion = active ? 'on' : 'off';
      if (button) {
        button.setAttribute('aria-pressed', String(active));
        button.disabled = reduced.matches;
        button.title = reduced.matches
          ? 'Se respeta tu preferencia de movimiento reducido.'
          : active ? 'Pausar los efectos de movimiento' : 'Activar los efectos de movimiento';
      }
      if (label) label.textContent = reduced.matches ? 'Movimiento reducido' : active ? 'Movimiento activo' : 'Movimiento pausado';
      motionListeners.forEach(listener => listener(active));
    };
    button?.addEventListener('click', () => {
      if (reduced.matches) return;
      preference = active ? 'off' : 'on';
      try { localStorage.setItem('ayacx-motion', preference); } catch (_) { /* Keep the setting for this visit. */ }
      syncMotion();
    });
    reduced.addEventListener?.('change', syncMotion);

    // Content remains available if intersection observers are unsupported.
    const revealObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        });
      }, { threshold: 0.07, rootMargin: '0px 0px -18px 0px' })
      : null;

    const reveal = () => {
      // Release offscreen covers when a filter or series replaces the gallery.
      revealObserver?.disconnect();
      document.querySelectorAll('.reveal, .photo-open:not(.strip-lap *), .album-cover, .service-content').forEach(element => {
        if (element.classList.contains('is-visible')) return;
        if (!active || !revealObserver) element.classList.add('is-visible');
        else revealObserver.observe(element);
      });
    };
    motionListeners.push(reveal);
    document.addEventListener('gallery:render', reveal);

    const tiltElements = [];
    document.querySelectorAll('[data-tilt]').forEach(element => {
      let pending = 0;
      let point = null;
      const reset = () => {
        if (pending) cancelAnimationFrame(pending);
        pending = 0;
        point = null;
        element.style.setProperty('--tilt-x', '0deg');
        element.style.setProperty('--tilt-y', '0deg');
        element.style.setProperty('--mouse-x', '50%');
        element.style.setProperty('--mouse-y', '50%');
      };
      element.addEventListener('pointermove', event => {
        if (!active || !finePointer.matches || event.pointerType === 'touch') return;
        point = { x: event.clientX, y: event.clientY };
        if (pending) return;
        pending = requestAnimationFrame(() => {
          pending = 0;
          if (!point || !active) return;
          const bounds = element.getBoundingClientRect();
          const x = Math.max(0, Math.min(1, (point.x - bounds.left) / Math.max(bounds.width, 1)));
          const y = Math.max(0, Math.min(1, (point.y - bounds.top) / Math.max(bounds.height, 1)));
          element.style.setProperty('--tilt-x', `${((0.5 - y) * 7).toFixed(2)}deg`);
          element.style.setProperty('--tilt-y', `${((x - 0.5) * 9).toFixed(2)}deg`);
          element.style.setProperty('--mouse-x', `${(x * 100).toFixed(1)}%`);
          element.style.setProperty('--mouse-y', `${(y * 100).toFixed(1)}%`);
        });
      }, { passive: true });
      element.addEventListener('pointerleave', reset);
      element.addEventListener('pointercancel', reset);
      tiltElements.push(reset);
    });
    motionListeners.push(enabled => { if (!enabled) tiltElements.forEach(reset => reset()); });

    const canvas = document.getElementById('liquid-canvas');
    const object = canvas?.closest('.liquid-object') || canvas?.parentElement;
    const fallback = (reason = 'webgl-unavailable') => {
      if (object) object.dataset.renderer = reason;
      if (canvas) canvas.hidden = true;
      object?.classList.add('liquid-fallback');
      object?.classList.remove('webgl-ready');
    };

    if (canvas) {
      let gl;
      try {
        gl = canvas.getContext('webgl', {
          alpha: true, antialias: false, depth: false, stencil: false,
          premultipliedAlpha: false, preserveDrawingBuffer: false,
          powerPreference: 'low-power'
        });
      } catch (_) { gl = null; }

      if (!gl) fallback();
      else {
        const vertex = `
          attribute vec2 a_position;
          void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
        `;
        const fragment = `
          precision highp float;
          uniform vec2 u_resolution;
          uniform vec2 u_pointer;
          uniform float u_time;
          uniform float u_quality;

          mat2 turn(float a) {
            float s = sin(a), c = cos(a);
            return mat2(c, -s, s, c);
          }

          float sculpture(vec3 p) {
            p.y -= sin(u_time * 0.55) * 0.055;
            p.xy = turn(-0.34 + sin(u_time * 0.17) * 0.09) * p.xy;
            p.yz = turn(0.78 + u_pointer.y * 0.18 + sin(u_time * 0.21) * 0.12) * p.yz;
            p.xz = turn(0.22 + u_pointer.x * 0.19 + u_time * 0.09) * p.xz;
            float a = atan(p.z, p.x);
            float wave = sin(a * 3.0 + u_time * 0.38) * 0.068;
            float ripple = sin(a * 2.0 - u_time * 0.23) * 0.055;
            vec2 q = vec2(length(p.xz) - (0.96 + wave), p.y + ripple);
            float tube = 0.30 + sin(a * 2.0 + u_time * 0.29) * 0.054;
            return length(q) - tube;
          }

          vec3 surfaceNormal(vec3 p) {
            const float e = 0.0015;
            return normalize(vec3(
              sculpture(p + vec3(e,0,0)) - sculpture(p - vec3(e,0,0)),
              sculpture(p + vec3(0,e,0)) - sculpture(p - vec3(0,e,0)),
              sculpture(p + vec3(0,0,e)) - sculpture(p - vec3(0,0,e))
            ));
          }

          vec3 studio(vec3 d) {
            // Reflected studio softboxes, dark flags and a silver horizon.
            float sky = smoothstep(-0.6, 0.9, d.y);
            vec3 color = mix(vec3(0.018,0.022,0.029), vec3(0.31,0.33,0.36), sky);
            float top = pow(max(0.0, dot(d, normalize(vec3(-0.5,1.0,0.3)))), 6.0);
            color += vec3(1.25,1.28,1.31) * top;
            float strip = 1.0 - smoothstep(0.035, 0.15, abs(d.x * 0.72 + d.z * 0.54 + 0.12));
            strip *= smoothstep(-0.45, -0.02, d.y);
            color += vec3(1.55) * strip;
            float edge = 1.0 - smoothstep(0.045, 0.17, abs(d.y + d.z * 0.31 + 0.18));
            color += vec3(0.72,0.76,0.81) * edge;
            float flag = 1.0 - smoothstep(0.10, 0.31, abs(d.x + d.y * 0.45 - 0.25));
            color *= 1.0 - flag * 0.77;
            color += vec3(0.85) * pow(max(0.0, dot(d, normalize(vec3(0.8,0.25,0.6)))), 35.0);
            return color;
          }

          void main() {
            vec2 uv = (gl_FragCoord.xy - u_resolution * 0.5) / min(u_resolution.x,u_resolution.y);
            vec3 origin = vec3(0.0, 0.0, 4.8);
            vec3 ray = normalize(vec3(uv * 3.35, -4.25));
            float t = 2.7;
            float distanceToSurface = 1.0;
            bool hit = false;
            for (int i = 0; i < 76; i++) {
              if (float(i) > u_quality) break;
              distanceToSurface = sculpture(origin + ray * t);
              if (distanceToSurface < 0.0014) { hit = true; break; }
              t += distanceToSurface * 0.82;
              if (t > 7.2) break;
            }
            if (!hit) { gl_FragColor = vec4(0.0); return; }
            vec3 position = origin + ray * t;
            vec3 normal = surfaceNormal(position);
            vec3 reflection = reflect(ray, normal);
            float fresnel = pow(1.0 - max(0.0, dot(-ray,normal)), 4.0);
            float diffuse = max(0.0, dot(normal, normalize(vec3(-0.6,0.9,1.2))));
            vec3 color = studio(reflection) * (0.78 + fresnel * 0.22);
            color += vec3(0.08,0.087,0.10) * diffuse;
            color += vec3(0.13) * fresnel;
            float ao = clamp(sculpture(position + normal * 0.16) / 0.16, 0.3, 1.0);
            color *= 0.75 + ao * 0.25;
            color = color / (vec3(1.0) + color * 0.30);
            color = pow(max(color, vec3(0.0)), vec3(0.91));
            gl_FragColor = vec4(color, 1.0);
          }
        `;

        let program;
        let buffer;
        const compile = (type, source) => {
          const shader = gl.createShader(type);
          gl.shaderSource(shader, source);
          gl.compileShader(shader);
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            gl.deleteShader(shader);
            throw new Error('The liquid surface is unavailable on this device.');
          }
          return shader;
        };
        try {
          const vertexShader = compile(gl.VERTEX_SHADER, vertex);
          let fragmentShader;
          try { fragmentShader = compile(gl.FRAGMENT_SHADER, fragment); }
          catch (_) { fragmentShader = compile(gl.FRAGMENT_SHADER, fragment.replace('precision highp float;', 'precision mediump float;')); }
          program = gl.createProgram();
          gl.attachShader(program, vertexShader);
          gl.attachShader(program, fragmentShader);
          gl.linkProgram(program);
          gl.deleteShader(vertexShader);
          gl.deleteShader(fragmentShader);
          if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Shader linking failed.');
          gl.useProgram(program);
          buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
          const attribute = gl.getAttribLocation(program, 'a_position');
          gl.enableVertexAttribArray(attribute);
          gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
          gl.disable(gl.DEPTH_TEST);
          gl.clearColor(0, 0, 0, 0);

          const uniforms = {
            resolution: gl.getUniformLocation(program, 'u_resolution'),
            pointer: gl.getUniformLocation(program, 'u_pointer'),
            time: gl.getUniformLocation(program, 'u_time'),
            quality: gl.getUniformLocation(program, 'u_quality')
          };
          let frame = 0;
          let lastFrame = 0;
          let clock = 8.7;
          let visible = true;
          let lost = false;
          let pointer = { x: 0, y: 0 };
          let target = { x: 0, y: 0 };

          const draw = () => {
            if (lost || document.hidden) return;
            const mobile = window.innerWidth < 700;
            const bounds = canvas.getBoundingClientRect();
            if (!bounds.width || !bounds.height) return;
            const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
            const maximum = mobile ? 540 : 850;
            const scale = Math.min(dpr, maximum / Math.max(bounds.width, bounds.height));
            const width = Math.max(1, Math.round(bounds.width * scale));
            const height = Math.max(1, Math.round(bounds.height * scale));
            if (canvas.width !== width || canvas.height !== height) {
              canvas.width = width;
              canvas.height = height;
              gl.viewport(0, 0, width, height);
            }
            pointer.x += (target.x - pointer.x) * 0.07;
            pointer.y += (target.y - pointer.y) * 0.07;
            gl.uniform2f(uniforms.resolution, width, height);
            gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
            gl.uniform1f(uniforms.time, clock);
            gl.uniform1f(uniforms.quality, mobile ? 49 : 75);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawArrays(gl.TRIANGLES, 0, 6);
          };

          const tick = timestamp => {
            frame = 0;
            if (!active || !visible || document.hidden || lost) return;
            if (!lastFrame || timestamp - lastFrame >= 1000 / 30) {
              clock += lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.08) : 0;
              lastFrame = timestamp;
              draw();
            }
            frame = requestAnimationFrame(tick);
          };
          const resume = () => {
            if (frame) cancelAnimationFrame(frame);
            frame = 0;
            lastFrame = 0;
            if (active && visible && !document.hidden && !lost) frame = requestAnimationFrame(tick);
            else if (visible && !document.hidden && !lost) draw();
          };

          const region = canvas.closest('.hero') || object;
          region?.addEventListener('pointermove', event => {
            if (!active || !finePointer.matches) return;
            const bounds = region.getBoundingClientRect();
            target.x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
            target.y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
          }, { passive: true });
          region?.addEventListener('pointerleave', () => { target = { x: 0, y: 0 }; });
          document.addEventListener('visibilitychange', resume);
          window.addEventListener('resize', () => { if (visible) draw(); }, { passive: true });
          if ('ResizeObserver' in window) new ResizeObserver(() => { if (visible) draw(); }).observe(canvas);
          if ('IntersectionObserver' in window) {
            new IntersectionObserver(entries => {
              visible = entries[0].isIntersecting;
              resume();
            }, { rootMargin: '100px' }).observe(canvas);
          }
          canvas.addEventListener('webglcontextlost', event => {
            event.preventDefault();
            lost = true;
            if (frame) cancelAnimationFrame(frame);
            frame = 0;
            fallback();
          });
          motionListeners.push(enabled => {
            if (!enabled) { target = { x: 0, y: 0 }; pointer = { x: 0, y: 0 }; }
            resume();
          });
          canvas.hidden = false;
          object?.classList.remove('liquid-fallback');
          object?.classList.add('webgl-ready');
          if (object) object.dataset.renderer = 'webgl';
          draw();
          resume();
        } catch (_) {
          if (buffer) gl.deleteBuffer(buffer);
          if (program) gl.deleteProgram(program);
          fallback('shader-error');
        }
      }
    }
    syncMotion();
    reveal();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
