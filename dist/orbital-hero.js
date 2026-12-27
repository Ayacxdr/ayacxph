/* Ayacx orbital identity. Lightweight WebGL meshes, no dependencies or requests. */
(() => {
  'use strict';
  const boot = () => {
    const art = document.getElementById('orbital-art');
    const canvas = document.getElementById('orbital-canvas');
    if (!art || !canvas) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    let visible = !('IntersectionObserver' in window);
    let suspended = false;
    let enabled = false;
    let failed = false;
    let frame = 0;
    let previous = 0;
    let time = 0;
    let pointer = [0, 0];
    let target = [0, 0];
    let warned = false;
    let scene;
    const stopRenderer = (reason, details = '') => {
      failed = true;
      scene = null;
      enabled = false;
      art.dataset.animated = 'false';
      previous = 0;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      art.classList.remove('webgl-ready');
      art.dataset.renderer = 'unavailable';
      art.dataset.rendererReason = reason;
      if (!warned && (reason === 'shader' || reason === 'program')) {
        warned = true;
        console.warn(`[Ayacx orbital] WebGL ${reason}: ${details || 'No diagnostic log was provided.'}`);
      }
    };
    const inView = () => visible && !suspended && !document.hidden && !document.querySelector('dialog[open]');
    function paint() {
      if (!scene) return;
      try { scene.render(pointer, time); }
      catch { stopRenderer('drawing'); }
    }
    function tick(now) {
      frame = 0;
      if (!enabled) return;
      if (previous) time += Math.min((now - previous) / 1000, .045);
      previous = now;
      pointer[0] += (target[0] - pointer[0]) * .055;
      pointer[1] += (target[1] - pointer[1]) * .055;
      paint();
      if (enabled) frame = requestAnimationFrame(tick);
    }
    function sync() {
      const active = inView() && !failed;
      if (active && !scene) {
        // Rebuild every buffer and uniform only after WebKit returns a lost context.
        try {
          const gl = canvas.getContext('webgl', { alpha:true, antialias:true, depth:true, premultipliedAlpha:false, powerPreference:'low-power' });
          if (!gl) return stopRenderer('unsupported');
          scene = createScene(canvas, gl, stopRenderer);
        } catch { return stopRenderer('initialization'); }
        if (!scene) return;
      }
      if (active) {
        try { scene.resize(); }
        catch { return stopRenderer('resize'); }
        paint();
        if (!scene) return;
        art.classList.add('webgl-ready');
        art.dataset.renderer = 'webgl';
        delete art.dataset.rendererReason;
      }
      enabled = active && document.body.dataset.motion !== 'off' && !reduce.matches;
      art.dataset.animated = String(enabled);
      if (!enabled) {
        target = [0, 0];
        previous = 0;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      } else if (!frame) frame = requestAnimationFrame(tick);
    }
    reduce.addEventListener?.('change', sync);
    const control = new MutationObserver(sync);
    control.observe(document.body, { attributes:true, attributeFilter:['data-motion'] });
    document.querySelectorAll('dialog').forEach(d => control.observe(d, { attributes:true, attributeFilter:['open'] }));
    window.addEventListener('pagehide', () => { suspended = true; sync(); });
    window.addEventListener('pageshow', () => { suspended = false; sync(); });
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        visible = entries.at(-1).isIntersecting;
        sync();
      }, { threshold:0, rootMargin:'60px' }).observe(art);
    }
    art.addEventListener('pointermove', event => {
      if (!enabled || !fine.matches || event.pointerType === 'touch') return;
      const rect = art.getBoundingClientRect();
      target = [Math.max(-1, Math.min(1, (event.clientX - rect.left) / rect.width * 2 - 1)), Math.max(-1, Math.min(1, (event.clientY - rect.top) / rect.height * 2 - 1))];
    }, { passive:true });
    art.addEventListener('pointerleave', () => { target = [0, 0]; }, { passive:true });
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); stopRenderer('context-lost'); });
    canvas.addEventListener('webglcontextrestored', () => {
      failed = false;
      sync();
    });
    if ('ResizeObserver' in window) new ResizeObserver(sync).observe(canvas);
    else window.addEventListener('resize', sync, { passive:true });
    sync();
  };

  function createScene(canvas, gl, stopRenderer) {
    const vertexSource = `
      attribute vec3 a_position;
      attribute vec3 a_normal;
      uniform mat4 u_model;
      uniform mat4 u_projection;
      varying vec3 v_position;
      varying vec3 v_normal;
      void main() {
        vec4 world = u_model * vec4(a_position, 1.0);
        v_position = world.xyz;
        v_normal = normalize(mat3(u_model) * a_normal);
        world.z -= 6.7;
        gl_Position = u_projection * world;
      }
    `;
    const fragmentSource = `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
      #else
        precision mediump float;
      #endif
      varying vec3 v_position;
      varying vec3 v_normal;
      uniform float u_finish;
      uniform vec3 u_ringNormal;
      float band(float x, float width) {
        float d=x/width;
        return exp(-d*d);
      }
      void main() {
        vec3 n=normalize(v_normal);
        vec3 v=normalize(vec3(0.,0.,6.7)-v_position);
        vec3 r=reflect(-v,n);
        vec3 light=normalize(vec3(-.73,.98,.82));
        float facing=clamp(dot(v,n),0.,1.);
        float rim=pow(1.-facing,3.);
        float key=max(dot(n,light),0.);
        // Broad softboxes and a dark reflected horizon, in linear light.
        float sky=smoothstep(-.32,.54,r.y);
        float horizon=band(r.y+.23,.068);
        float panel=band(r.x+.49,.105)*smoothstep(-.35,.14,r.y)*smoothstep(-.8,.16,r.z);
        float soft=pow(max(0.,dot(r,light)),8.);
        float edge=pow(max(0.,dot(r,normalize(vec3(.88,.28,.46)))),22.);
        float sheen=.018+.44*sky+1.65*soft+1.3*panel+1.65*edge+.46*horizon;
        sheen+=rim*(.72+.45*n.y)+.16*band(r.y+.83,.16);
        if (u_finish>1.5) {
          // The bevel catches the studio lights; leave the face readable as it turns.
          sheen+=smoothstep(.78,.96,n.z)*(.56+.35*band(v_position.x+v_position.y+2.4,.28));
        } else if (u_finish>.5) {
          float latitude=dot(n,u_ringNormal);
          float shadow=band(latitude-.11*dot(n,light),.045);
          sheen=.027+.15*key+.24*sky+2.25*soft+1.35*edge+1.28*panel+.32*horizon+rim*.84;
          sheen+=.115*band(latitude,.034)+.032*band(latitude+.09,.012);
          sheen*=1.-shadow*.32;
        }
        vec3 c=vec3(.91,.955,1.04)*sheen;
        gl_FragColor=vec4(pow(c/(c+vec3(.52)),vec3(.4545)),1.);
      }
    `;
    const shaderLogs = [];
    const shader = (type, source) => {
      const result = gl.createShader(type);
      const stage = type === gl.VERTEX_SHADER ? 'vertex' : 'fragment';
      if (!result) { shaderLogs.push(`${stage}: unable to create shader`); return null; }
      gl.shaderSource(result, source);
      gl.compileShader(result);
      return result;
    };
    // Submit both stages before waiting on the GPU. A successful link also
    // confirms compilation, so individual status reads are only for errors.
    const vs = shader(gl.VERTEX_SHADER, vertexSource);
    const fs = shader(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vs || !fs) { stopRenderer('shader', shaderLogs.join('\n')); return; }
    const program = gl.createProgram();
    if (!program) { stopRenderer('program', 'Unable to create program.'); return; }
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    const linked = gl.getProgramParameter(program, gl.LINK_STATUS);
    if (!linked) {
      for (const [stage, part] of [['vertex', vs], ['fragment', fs]]) {
        if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) {
          shaderLogs.push(`${stage}: ${gl.getShaderInfoLog(part) || 'compilation failed without a log'}`);
        }
      }
    }
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!linked) {
      stopRenderer(shaderLogs.length ? 'shader' : 'program', shaderLogs.join('\n') || gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    const attrPosition = gl.getAttribLocation(program, 'a_position');
    const attrNormal = gl.getAttribLocation(program, 'a_normal');
    const uModel = gl.getUniformLocation(program, 'u_model');
    const uProjection = gl.getUniformLocation(program, 'u_projection');
    const uRingNormal = gl.getUniformLocation(program, 'u_ringNormal');
    const uFinish = gl.getUniformLocation(program, 'u_finish');
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0,0,0,0);

    const identity = () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
    const mul = (a,b) => {
      const out = new Array(16).fill(0);
      for (let c=0;c<4;c++) for (let r=0;r<4;r++) for (let k=0;k<4;k++) out[c*4+r] += a[k*4+r]*b[c*4+k];
      return out;
    };
    const translate = (x,y,z) => { const m=identity(); m[12]=x; m[13]=y; m[14]=z; return m; };
    const scale = (x,y=x,z=x) => [x,0,0,0, 0,y,0,0, 0,0,z,0, 0,0,0,1];
    const rx = a => { const c=Math.cos(a),s=Math.sin(a); return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]; };
    const ry = a => { const c=Math.cos(a),s=Math.sin(a); return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]; };
    const rz = a => { const c=Math.cos(a),s=Math.sin(a); return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]; };
    const chain = (...matrices) => matrices.reduce(mul,identity());
    const triangle = (data,a,b,c,na,nb=na,nc=na) => { data.push(...a,...na,...b,...nb,...c,...nc); };
    const flat = (data,a,b,c) => {
      const u=b.map((x,i)=>x-a[i]), v=c.map((x,i)=>x-a[i]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const len=Math.hypot(...n)||1;
      triangle(data,a,b,c,n.map(x=>x/len));
    };
    const upload = data => {
      const buffer=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      return {buffer,count:data.length/6};
    };
    const sphere = () => {
      const data=[];
      const point=(i,j)=>{ const p=i/32*Math.PI,t=j/64*Math.PI*2; return [Math.sin(p)*Math.cos(t),Math.cos(p),Math.sin(p)*Math.sin(t)]; };
      for(let i=0;i<32;i++)for(let j=0;j<64;j++) {
        const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
        triangle(data,a,b,d,a,b,d); triangle(data,b,c,d,b,c,d);
      }
      return upload(data);
    };
    const torus = (radius,tube) => {
      const data=[];
      const point=(i,j)=>{ const a=i/144*Math.PI*2,b=j/20*Math.PI*2; const n=[Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)];return {p:[Math.cos(a)*(radius+tube*Math.cos(b)),Math.sin(a)*(radius+tube*Math.cos(b)),tube*Math.sin(b)],n}; };
      for(let i=0;i<144;i++)for(let j=0;j<20;j++){
        const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);
        triangle(data,a.p,b.p,d.p,a.n,b.n,d.n);triangle(data,b.p,c.p,d.p,b.n,c.n,d.n);
      }
      return upload(data);
    };
    const star = () => {
      const data=[], outer=[], inset=[];
      for(let i=0;i<8;i++){const a=Math.PI/2+i*Math.PI/4,r=i%2?.22:1;outer.push([Math.cos(a)*r,Math.sin(a)*r]);inset.push([Math.cos(a)*r*.82,Math.sin(a)*r*.82]);}
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        flat(data,[0,0,.18],[...inset[i],.18],[...inset[j],.18]);
        flat(data,[0,0,-.18],[...inset[j],-.18],[...inset[i],-.18]);
        flat(data,[...inset[i],.18],[...outer[i],.075],[...outer[j],.075]);
        flat(data,[...inset[i],.18],[...outer[j],.075],[...inset[j],.18]);
        flat(data,[...outer[i],.075],[...outer[i],-.075],[...outer[j],-.075]);
        flat(data,[...outer[i],.075],[...outer[j],-.075],[...outer[j],.075]);
        flat(data,[...outer[i],-.075],[...inset[i],-.18],[...inset[j],-.18]);
        flat(data,[...outer[i],-.075],[...inset[j],-.18],[...outer[j],-.075]);
      }
      return upload(data);
    };
    // The same silhouette and four-point glint as assets/ayacx-ay.svg.
    // Each outline gets a front face, a polished bevel and solid sides.
    const monogram = () => {
      const data = [];
      const extrude = (path, faces, bevel) => {
        const points = path.map(([x,y]) => [(x-32.5)/32, (32-y)/32]);
        const normals = points.map(([x,y], i) => {
          const [a,b] = points[(i+1)%points.length];
          const len = Math.hypot(a-x, b-y);
          return [(y-b)/len, (a-x)/len];
        });
        const top = points.map(([x,y], i) => {
          const [u,v] = normals[i], [s,t] = normals[(i+points.length-1)%points.length];
          const k = bevel/(1+u*s+v*t);
          return [x-(u+s)*k, y-(v+t)*k, .105];
        });
        for (const [i,j,k] of faces) {
          triangle(data,top[i],top[j],top[k],[0,0,1]);
          triangle(data,[...points[i],-.09],[...points[j],-.09],[...points[k],-.09],[0,0,-1]);
        }
        points.forEach((a,i) => {
          const j = (i+1)%points.length;
          const b = points[j];
          const p = [...a,.105-bevel], q = [...b,.105-bevel];
          const backA = [...a,-.09], backB = [...b,-.09];
          const edge = [...normals[i],1], side = [...normals[i],0];
          triangle(data,top[i],p,q,edge);
          triangle(data,top[i],q,top[j],edge);
          triangle(data,p,backA,backB,side);
          triangle(data,p,backB,q,side);
        });
      };
      extrude([[4,53],[23,11],[32,11],[42,33],[52,11],[61,11],[42,53],[33,53],[37.5,43],[27.5,21],[13,53]],
        [[0,1,10],[1,9,10],[1,2,9],[2,3,9],[3,8,9],[3,4,5],[3,5,6],[3,6,8],[6,7,8]],.024);
      extrude([[26.5,33],[28.6,39.9],[35.5,42],[28.6,44.1],[26.5,51],[24.4,44.1],[17.5,42],[24.4,39.9]],
        [[0,1,7],[1,2,3],[3,4,5],[5,6,7],[1,3,5],[1,5,7]],.009);
      return upload(data);
    };
    const orb=sphere(), ring=torus(1.49,.064), fineRing=torus(1.32,.018), spark=star(), ay=monogram();
    const draw = (mesh, model, finish=0) => {
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
      gl.enableVertexAttribArray(attrPosition); gl.vertexAttribPointer(attrPosition,3,gl.FLOAT,false,24,0);
      gl.enableVertexAttribArray(attrNormal); gl.vertexAttribPointer(attrNormal,3,gl.FLOAT,false,24,12);
      gl.uniformMatrix4fv(uModel,false,new Float32Array(model));
      gl.uniform1f(uFinish,finish); gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    };
    let cssWidth=0,cssHeight=0;
    const resize = () => {
      const rect=canvas.getBoundingClientRect();
      cssWidth=rect.width;cssHeight=rect.height;
      if(!cssWidth || !cssHeight) return;
      const dpr=Math.min(Math.max(window.devicePixelRatio||1,1.25),2);
      const width=Math.round(cssWidth*dpr), height=Math.round(cssHeight*dpr);
      if (canvas.width!==width || canvas.height!==height) {
        canvas.width=width;canvas.height=height;
      }
      gl.viewport(0,0,canvas.width,canvas.height);
      const aspect=cssWidth/cssHeight;
      const f=1/Math.tan(Math.PI/8),near=.1,far=30;
      gl.uniformMatrix4fv(uProjection,false,new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]));
    };
    const render = (pointer, time) => {
      if(!cssWidth || !cssHeight) return;
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      // Parent tilt introduces depth while each emblem has its own orbit and tempo.
      const aspect=cssWidth/cssHeight;
      const fit=Math.min(1,aspect/.9);
      const world=chain(translate(pointer[0]*.06,-pointer[1]*.06,0),rx(pointer[1]*.08),ry(pointer[0]*.14),scale(fit));
      const planet=chain(world,translate(.20,.28+Math.sin(time*.65)*.09,-.13));
      const ringPose=chain(planet,rz(-.32+Math.sin(time*.32)*.09),rx(1.12+Math.sin(time*.40)*.10),ry(.08*Math.sin(time*.28)));
      gl.uniform3fv(uRingNormal,ringPose.slice(8,11));
      draw(orb,chain(planet,scale(.91)),1);
      draw(ring,ringPose);
      draw(fineRing,ringPose);
      const sparkle=chain(world,translate(1.24,1.62+Math.sin(time*.71+1)*.10,.25),rz(-.10+Math.sin(time*.25)*.18),ry(.34+Math.sin(time*.42)*.24),rx(.28),scale(.48));
      draw(spark,sparkle);
      const emblem=chain(world,translate(-1.19,-1.33+Math.sin(time*.58+2.4)*.09,.2),rz(-.1+Math.sin(time*.38)*.09),ry(-.20+Math.sin(time*.48)*.21),rx(.12),scale(.80));
      draw(ay,emblem,2);
      draw(orb,chain(world,translate(-1.39,1.21+Math.sin(time*.53)*.10,-.25),scale(.16)),0);
      draw(spark,chain(world,translate(1.52,-1.32+Math.sin(time*.67+1.2)*.06,-.4),rz(time*-.08),ry(.35),scale(.12)));
    };
    return {resize, render};
  }
  // A cold WebGL context can block the main thread. Give the visible phone
  // frames a paint first, with a deadline even if a transfer stalls.
  const schedule = async () => {
    if (matchMedia('(max-width: 640px)').matches) {
      const strip = document.getElementById('contact-strip');
      if (strip && strip.getBoundingClientRect().top < innerHeight) {
        const frames = [...strip.querySelectorAll('.strip-lap:first-child img')].slice(0, 3);
        const pending = frames.filter(img => img.srcset && !img.complete && img.decode);
        if (pending.length) {
          await Promise.race([
            Promise.allSettled(pending.map(img => img.decode())),
            new Promise(resolve => setTimeout(resolve, 350)),
          ]);
        }
      }
    }
    requestAnimationFrame(() => setTimeout(boot, 0));
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule,{once:true});
  else schedule();
})();
