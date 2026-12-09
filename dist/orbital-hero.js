/* Ayacx orbital identity. Lightweight WebGL meshes, no dependencies or requests. */
(() => {
  'use strict';
  const boot = () => {
    const art = document.getElementById('orbital-art');
    const canvas = document.getElementById('orbital-canvas');
    if (!art || !canvas) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    let visible = true;
    let enabled = false;
    let failed = false;
    let frame = 0;
    let previous = 0;
    let time = 0;
    let pointer = [0, 0];
    let target = [0, 0];
    let warned = false;
    let gl;
    try { gl = canvas.getContext('webgl', { alpha:true, antialias:true, depth:true, premultipliedAlpha:false, powerPreference:'low-power' }); }
    catch (_) { gl = null; }

    const stopRenderer = (reason, details = '') => {
      failed = true;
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
    const sync = () => {
      enabled = document.body.dataset.motion !== 'off' && !reduce.matches && visible && !document.hidden;
      art.dataset.animated = String(enabled);
      if (!enabled) {
        target = [0, 0];
        previous = 0;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      } else if (!failed && gl && !frame) frame = requestAnimationFrame(tick);
    };
    reduce.addEventListener?.('change', sync);
    new MutationObserver(sync).observe(document.body, { attributes:true, attributeFilter:['data-motion'] });
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting;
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
    if (!gl) { stopRenderer('unsupported'); sync(); return; }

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
      precision mediump float;
      varying vec3 v_position;
      varying vec3 v_normal;
      uniform float u_finish;
      vec3 studio(vec3 r) {
        vec3 c = mix(vec3(.018,.022,.029), vec3(.22,.245,.28), smoothstep(-.5,.9,r.y));
        float softbox = pow(max(dot(r, normalize(vec3(-.5,.8,.75))), 0.0), 9.0);
        float edgebox = pow(max(dot(r, normalize(vec3(.9,.25,.4))), 0.0), 28.0);
        float strip = exp(-pow((r.x + .42) * 13.0, 2.0)) * smoothstep(-.65,-.15,r.y);
        float silver = exp(-pow((r.y + .22) * 18.0, 2.0)) * .55;
        c += softbox * vec3(.9,.94,1.0) + edgebox * vec3(1.4,1.43,1.48);
        c += strip * vec3(1.15,1.2,1.3) + silver * vec3(.34,.39,.48);
        return c;
      }
      void main() {
        vec3 n = normalize(v_normal);
        vec3 v = normalize(vec3(0.,0.,6.7) - v_position);
        vec3 r = reflect(-v,n);
        float fresnel = pow(1.0 - max(dot(n,v),0.0), 3.0);
        float key = max(dot(n,normalize(vec3(-.7,.9,1.6))),0.0);
        float spec = pow(max(dot(reflect(-normalize(vec3(-.7,.9,1.6)),n),v),0.0), 70.0);
        vec3 c = studio(r) * (1.0 - .18*u_finish) + vec3(.065,.071,.083) * key;
        c += spec*.5 + fresnel*vec3(.085,.1,.13);
        c = c/(c+vec3(.64));
        gl_FragColor = vec4(pow(c, vec3(.4545)),1.0);
      }
    `;
    const shaderLogs = [];
    const shader = (type, source) => {
      const result = gl.createShader(type);
      const stage = type === gl.VERTEX_SHADER ? 'vertex' : 'fragment';
      if (!result) { shaderLogs.push(`${stage}: unable to create shader`); return null; }
      gl.shaderSource(result, source);
      gl.compileShader(result);
      if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
        shaderLogs.push(`${stage}: ${gl.getShaderInfoLog(result) || 'compilation failed without a log'}`);
        gl.deleteShader(result);
        return null;
      }
      return result;
    };
    const vs = shader(gl.VERTEX_SHADER, vertexSource);
    const fs = shader(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vs || !fs) { stopRenderer('shader', shaderLogs.join('\n')); sync(); return; }
    const program = gl.createProgram();
    if (!program) { stopRenderer('program', 'Unable to create program.'); sync(); return; }
    gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { stopRenderer('program', gl.getProgramInfoLog(program)); sync(); return; }
    gl.useProgram(program);
    const attrPosition = gl.getAttribLocation(program, 'a_position');
    const attrNormal = gl.getAttribLocation(program, 'a_normal');
    const uModel = gl.getUniformLocation(program, 'u_model');
    const uProjection = gl.getUniformLocation(program, 'u_projection');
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
      const point=(i,j)=>{ const a=i/96*Math.PI*2,b=j/14*Math.PI*2; const n=[Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b)];return {p:[Math.cos(a)*(radius+tube*Math.cos(b)),Math.sin(a)*(radius+tube*Math.cos(b)),tube*Math.sin(b)],n}; };
      for(let i=0;i<96;i++)for(let j=0;j<14;j++){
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
    const cylinder = () => {
      const data=[];
      for(let i=0;i<20;i++){
        const a=i/20*Math.PI*2,b=(i+1)/20*Math.PI*2;
        const na=[Math.cos(a),Math.sin(a),0],nb=[Math.cos(b),Math.sin(b),0];
        const p=[na[0],na[1],-.5],q=[nb[0],nb[1],-.5],r=[nb[0],nb[1],.5],s=[na[0],na[1],.5];
        triangle(data,p,q,s,na,nb,na);triangle(data,q,r,s,nb,nb,na);
        triangle(data,[0,0,.5],s,r,[0,0,1]);triangle(data,[0,0,-.5],q,p,[0,0,-1]);
      }
      return upload(data);
    };
    const orb=sphere(),ring=torus(1.38,.055),fineRing=torus(1.22,.018),emblemRing=torus(.78,.047),spark=star(),rod=cylinder();
    const draw = (mesh, model, finish=0) => {
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
      gl.enableVertexAttribArray(attrPosition); gl.vertexAttribPointer(attrPosition,3,gl.FLOAT,false,24,0);
      gl.enableVertexAttribArray(attrNormal); gl.vertexAttribPointer(attrNormal,3,gl.FLOAT,false,24,12);
      gl.uniformMatrix4fv(uModel,false,new Float32Array(model));
      gl.uniform1f(uFinish,finish); gl.drawArrays(gl.TRIANGLES,0,mesh.count);
    };
    const line = (base,a,b,radius=.055) => {
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=(b[2]||0)-(a[2]||0),len=Math.hypot(dx,dy,dz);
      const yaw=Math.atan2(dx,dz),pitch=-Math.asin(dy/len);
      draw(rod,chain(base,translate((a[0]+b[0])/2,(a[1]+b[1])/2,((a[2]||0)+(b[2]||0))/2),ry(yaw),rx(pitch),scale(radius,radius,len)));
      draw(orb,chain(base,translate(...a),scale(radius)));
      draw(orb,chain(base,translate(...b),scale(radius)));
    };
    let cssWidth=0,cssHeight=0;
    const resize = () => {
      const rect=canvas.getBoundingClientRect(); cssWidth=rect.width;cssHeight=rect.height;
      if(!cssWidth || !cssHeight) return;
      const dpr=Math.min(window.devicePixelRatio||1,1.75);
      canvas.width=Math.round(cssWidth*dpr);canvas.height=Math.round(cssHeight*dpr);
      gl.viewport(0,0,canvas.width,canvas.height);
      const aspect=cssWidth/cssHeight;
      const f=1/Math.tan(Math.PI/8),near=.1,far=30;
      gl.uniformMatrix4fv(uProjection,false,new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]));
      render();
    };
    const render = () => {
      if(failed || !cssWidth || !cssHeight) return;
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      // Parent tilt introduces depth while each emblem has its own orbit and tempo.
      const aspect=cssWidth/cssHeight;
      const fit=Math.min(1,aspect/.9);
      const world=chain(translate(pointer[0]*.06,-pointer[1]*.06,0),rx(pointer[1]*.08),ry(pointer[0]*.14),scale(fit));
      const planet=chain(world,translate(.22,.26+Math.sin(time*.65)*.10,-.13),ry(time*.09),rx(.07*Math.sin(time*.38)));
      draw(orb,chain(planet,scale(.84)),.8);
      const ringPose=chain(planet,rz(-.42+Math.sin(time*.32)*.10),rx(1.12+Math.sin(time*.40)*.08));
      draw(ring,ringPose);draw(fineRing,ringPose,.2);
      const sparkle=chain(world,translate(1.18,1.58+Math.sin(time*.71+1)*.12,.25),rz(-.14+time*.10),ry(.34+Math.sin(time*.42)*.24),rx(.28),scale(.48));
      draw(spark,sparkle);
      const emblem=chain(world,translate(-1.08,-1.27+Math.sin(time*.58+2.4)*.12,.2),rz(-.26+Math.sin(time*.38)*.11),ry(-.29+Math.sin(time*.48)*.24),rx(.13),scale(.88));
      draw(emblemRing,chain(emblem,rx(.16)));
      line(emblem,[-.42,-.42,0],[0,.46,0],.052);
      line(emblem,[0,.46,0],[.42,-.42,0],.052);
      line(emblem,[-.23,-.055,.025],[.23,-.055,.025],.047);
      line(emblem,[-.31,-.47,.11],[.43,.43,.11],.027);
      draw(orb,chain(world,translate(-1.32,1.24+Math.sin(time*.53)*.07,-.25),scale(.115)),.5);
      draw(spark,chain(world,translate(1.52,-1.32+Math.sin(time*.67+1.2)*.06,-.4),rz(time*-.08),ry(.35),scale(.12)));
    };
    function tick(now) {
      frame=0;
      if(!enabled || failed) return;
      if(previous)time+=Math.min((now-previous)/1000,.045);
      previous=now;
      pointer[0]+=(target[0]-pointer[0])*.055;
      pointer[1]+=(target[1]-pointer[1])*.055;
      render();frame=requestAnimationFrame(tick);
    }
    if('ResizeObserver' in window)new ResizeObserver(resize).observe(canvas);
    else window.addEventListener('resize',resize,{passive:true});
    resize();
    art.classList.add('webgl-ready');art.dataset.renderer='webgl';
    delete art.dataset.rendererReason;
    sync();
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
