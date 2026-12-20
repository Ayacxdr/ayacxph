// Relief and material weights in the portrait's 1024 × 1536 reference camera.
// X/Y follow the image. Z increases towards the viewer. The face, grip and
// fingers share one rigid pose; the fabric and loose ends have separate roots.
const { sin, cos } = Math;
function smooth(n) {
  n = Math.min(1, Math.max(0,n));
  return n*n*(3-2*n);
}

function portrait(cols) {
  const rows = cols*1.5, stride = cols+1;
  const vertices = [], faces = [];
  const height = new Float32Array(stride*(rows+1));
  const weights = [];
  for (let row=0; row<=rows; row++) for (let col=0; col<=cols; col++) {
    const x = 1024*col/cols, y = 1536*row/rows;
    const oval = (cx,cy,rx,ry) => ((x-cx)/rx)**2+((y-cy)/ry)**2;
    const region = (r, edge=.45) => smooth((1+edge-r)/(2*edge));
    const dome = r => Math.exp(-1.22*r);
    const head = oval(498,372,295,358);
    const fringe = region(oval(420,247,214,211),.23);
    const leftLock = region(oval(295,475,84,260));
    const rightLock = region(oval(687,561,50,136));
    const hair = Math.max(fringe,leftLock,rightLock);
    const mask = region(oval(680,346,128,236),.24);
    const horns = region(oval(702,134,104,127));
    const hilt = x-606+(y-530)*.157;
    const katana = smooth((82-Math.abs(hilt))/32)*smooth((y-437)/70);
    const hands = region(oval(546,715,161,164));
    const arms = Math.max(region(oval(615+(y-790)*.32,1015,83,347)),
      region(oval(443-(y-760)*.32,1015,86,358)));
    const rings = Math.max(region(oval(478,609,38,42)),region(oval(535,682,32,39)),
      region(oval(529,748,25,22)),region(oval(390,955,62,50)),region(oval(718,1124,84,79)));
    const guard = region(oval(538,1040,97,27));
    const metal = Math.max(mask,horns,rings,guard,katana*(1-hands)*smooth((y-960)/45));
    const cloth = smooth((y-627)/170)*(1-Math.max(hands,arms,katana));
    const tips = (leftLock-rightLock)*smooth((y-347)/318)*(1-mask)*(1-hands);
    const skull = .24*dome(head)+.033*dome(oval(485,532,38,88));
    const lacquer = .08*dome(oval(688,317,135,232))+.042*dome(oval(768,415,65,40));
    const body = .114*dome(oval(500,947,516,469));
    const grip = .17*hands+.105*arms+.12*katana*(1-hands);
    height[row*stride+col] = Math.max(skull+lacquer+.025*horns,body+grip);
    weights.push([tips,cloth,hair,metal]);
  }
  for (let row=0; row<=rows; row++) for (let col=0; col<=cols; col++) {
    const i = row*stride+col;
    const nx = (height[i-(col>0)]-height[i+(col<cols)])*cols*.5;
    const ny = (height[i-(row>0?stride:0)]-height[i+(row<rows?stride:0)])*cols*.5;
    vertices.push(col/cols,row/rows,height[i],nx,ny,...weights[i]);
    if (col && row) faces.push(i-stride-1,i-stride,i, i-stride-1,i,i-1);
  }
  return {vertices,faces};
}

// One high-resolution glyph atlas. R stores the time of each letter's
// ignition, G its sharp outline, B the diffusion of the light around it.
function neon(lines) {
  const atlas = document.createElement('canvas');
  atlas.width = 1536; atlas.height = 512;
  const ctx = atlas.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0,0,1536,512);
  ctx.textBaseline = 'alphabetic';
  const length = lines.join('').length-1;
  let order = 0;
  lines.forEach((line,index) => {
    const size = index ? 116 : 140;
    ctx.font = '500 '+size+'px "Space Grotesk", sans-serif';
    const letters = Array.from(line);
    const gap = size*.17;
    let x = 96;
    for (const c of letters) {
      const advance = ctx.measureText(c).width+gap;
      ctx.fillStyle = 'rgb('+Math.round(255*order++/length)+',0,0)';
      ctx.fillRect(Math.floor(x-gap/2),index*256,Math.ceil(advance)+1,256);
      x += advance;
    }
    x = 96;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#00ff00';
    ctx.shadowColor = '#0000ff';
    ctx.shadowBlur = 19;
    for (const c of letters) {
      ctx.fillText(c,x,index ? 375 : 218);
      x += ctx.measureText(c).width+gap;
    }
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over';
  });
  return atlas;
}

const camera = `
uniform float t, reveal, pulse, energy, sweep;
uniform vec2 gaze, drift;
uniform vec3 angles;
mat2 rot(float a) { float c=cos(a),s=sin(a);return mat2(c,s,-s,c); }
float bell(vec2 d){return exp(-dot(d,d));}
float lobe(float x){return exp(-x*x);}
vec4 screen(vec2 p) {return vec4(p.x/0.55-1.,1.-p.y*2.,0.,1.);}
`;

const bodyVertex = `
attribute vec3 position;
attribute vec2 slope;
attribute vec4 weights;
varying vec2 uv;
varying vec3 normal;
varying vec3 material;
`+camera+`
void main(){
  uv=position.xy;
  material=weights.yzw;
  vec3 p=vec3((uv-vec2(.5,.34))*vec2(1.,1.5),position.z-.18);
  // Pressure diminishes towards the wrists. Each lock bends from its root.
  float breath=sin(t*1.18+.31*sin(t*.44));
  float breeze=sin(1.32*t-uv.y*8.)+.48*cos(.88*t+uv.x*7.)+.55*gaze.x;
  p.x+=abs(weights.x)*breeze*.008+weights.x*.003*sin(t*1.74);
  p.z+=weights.x*.019*breeze;
  p.y-=.004*breath*(1.-smoothstep(.45,.86,uv.y));
  p.xy+=weights.y*vec2(.013*p.x*breath+.0025*sin(18.*uv.y+t),-.006*breath);
  p.z+=weights.y*(.018*breath+.006*sin(27.*uv.x+t));
  vec3 n=normalize(vec3(slope,1.));
  n.yz=rot(angles.x)*n.yz;
  n.xz=rot(angles.y)*n.xz;
  normal=n;
  p.yz=rot(angles.x)*p.yz;
  p.xz=rot(angles.y)*p.xz;
  p.xy=rot(angles.z)*p.xy;
  gl_Position=screen(p.xy*.76/(1.-.064*p.z)+vec2(.644,.4276)+drift);
}`;

const bodyFragment = `
precision highp float;
varying vec2 uv;
varying vec3 normal;
varying vec3 material;
uniform sampler2D portraitMap;
uniform vec3 source;
`+camera+`
void main(){
  vec4 tex=texture2D(portraitMap,uv);
  if(tex.a<.004)discard;
  float cloth=material.x,hair=material.y,metal=material.z;
  vec3 n=normalize(normal);
  float lum=dot(tex.rgb,vec3(.299,.587,.114));
  float diffuse=max(0.,dot(n,normalize(source)));
  float fresnel=1.-max(0.,n.z);
  float softbox=uv.x+.24*uv.y-.59-.32*sin(.56*t)-.38*gaze.x;
  float reflection=lobe((softbox+.048*n.x)*20.);
  float key=lobe(softbox*4.);
  // The lacquer catches a narrow strip light. The displaced highlight follows
  // real engraved edges, preserving the blacks between the specular ridges.
  float edge=abs(texture2D(portraitMap,uv+vec2(.002,-.0013)).r-lum);
  float polish=metal*(.28*lum+.47*edge+.18*smoothstep(.26,.98,lum));
  float shine=polish*(reflection*(1.16+pulse)+.45*key+.32*diffuse);
  float silk=hair*(.06+.17*key+.09*pulse)*lum;
  float eyes=bell((uv-vec2(.474,.294))*vec2(7.,36.));
  float glow=bell((uv-vec2(.27,.566))*vec2(3.8,6.2));
  float fill=glow*energy*(.14+.14*lobe((uv.x-sweep*.58)*7.));
  float gain=.80+.21*diffuse+.12*key+.08*pulse+eyes*(.42+.25*key)+fill;
  float value=lum*gain+shine+silk+fresnel*.044*lum;
  float intro=smoothstep(0.,.74,1.35*reveal-.5*uv.y+.06*uv.x);
  float fade=1.-smoothstep(.50,.84,uv.y);
  float vignette=1.-.67*cloth*smoothstep(.51,.82,uv.y);
  gl_FragColor=vec4(vec3(value*vignette*(.26+.74*intro)),tex.a*fade*reveal);
}`;

const planeVertex = `
attribute vec2 corner;
varying vec2 pos;
void main(){
  pos=(corner+1.)*vec2(.55,-.5)+vec2(0.,1.);
  gl_Position=vec4(corner,0.,1.);
}`;

// Periodic, linearly sampled noise avoids a costly per-pixel hash on mobile.
// Two independently advected densities separate the fog from the key light.
const sky = `
precision highp float;
varying vec2 pos;
uniform sampler2D grain;
`+camera+`
float vapour(vec2 p){
  vec2 flow=vec2(.006,-.003)*t;
  vec2 v=p*vec2(.088,.144)+flow;
  vec2 curl=texture2D(grain,v*.43-flow*1.24).rg-.5;
  vec2 q=v+.008*curl;
  float density=.62*texture2D(grain,q).r+.26*texture2D(grain,q*2.1-flow*.9).g;
  density+=.12*texture2D(grain,q*5.3+curl*.014).b;
  return smoothstep(.2,.94,density);
}
void main(){
  vec2 p=pos+gaze*.021;
  vec2 d=p-vec2(.514,.376);
  float veil=bell(d*vec2(3.25,2.8));
  float edge=smoothstep(0.,.16,min(min(pos.x,1.1-pos.x),min(pos.y,1.-pos.y)));
  vec2 shaft=p-vec2(.28+.06*sin(.24*t),-.19);
  float a=shaft.x/shaft.y;
  float rays=.043*lobe((a-.33)*7.)+.018*lobe((a-.61)*21.)+.027*lobe((a-.13)*14.);
  float cloud=vapour(p)*(.11*veil+.084*bell((p-vec2(.44,.64))*vec2(3.1,7.)));
  float light=.11*veil+.16*bell((d+vec2(.072,.056))*vec2(7.,5.))+.55*rays;
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  float v=(light*(.8+.24*energy+.35*pulse)+cloud+noise*.007)*edge*reveal;
  gl_FragColor=vec4(v);
}`;

const titleFragment = `
precision highp float;
varying vec2 pos;
uniform sampler2D signMap;
uniform float ignition;
`+camera+`
void main(){
  vec2 d=pos-vec2(.333,.738)-gaze*vec2(.022,.012);
  d=rot(.008*sin(.42*t)+gaze.x*.014)*d;
  vec2 coord=.5+d/vec2(.56,.186)*(1.+.095*d.x*gaze.x);
  vec3 tex=texture2D(signMap,clamp(coord,0.,1.)).rgb;
  float scan=lobe((coord.x-.12*coord.y-sweep)*10.);
  float lit=smoothstep(0.,.25,ignition-tex.r);
  float light=lit*(energy+.32*scan);
  float bloom=bell(d*vec2(5.1,13.))*energy;
  float fill=(tex.g*.98+tex.b*.37)*light+.085*bloom;
  float shadow=.78*bell((d-vec2(.067,.0))*vec2(4.4,10.))*smoothstep(.0,.5,energy);
  gl_FragColor=vec4(vec3(fill),clamp(shadow+fill,0.,1.));
}`;

const dustVertex = `
attribute vec4 mote;
uniform float scale;
varying vec2 sizeLight;
`+camera+`
void main(){
  float z=mote.z;
  vec2 p=mote.xy;
  p.y=fract(p.y-t*(.004+.015*z)*mote.w);
  p.x+=.02*sin(t*.2+p.y*6.+mote.w*12.);
  p+=gaze*(.014-.058*z)+drift*z;
  float mask=smoothstep(0.,.14,min(min(p.x,1.1-p.x),min(p.y,1.-p.y)));
  float focus=.8+.065*sin(t*.55)+.06*gaze.y;
  float nearLayer=smoothstep(focus,1.,z);
  // Keep the eyes and luminous text clear of the brightest motes.
  mask*=1.-bell((p-vec2(.63,.372))*vec2(5.,10.));
  mask*=1.-bell((p-vec2(.346,.74))*vec2(4.,11.));
  gl_PointSize=scale*(.002+.004*z+.021*nearLayer);
  sizeLight=vec2(nearLayer,mask*reveal*(.32+.18*sin(p.x*42.+t*.62))*(1.-nearLayer*.84));
  gl_Position=screen(p);
}`;
const dustFragment = `
precision mediump float;
varying vec2 sizeLight;
void main(){
  vec2 q=gl_PointCoord-.5;
  float s=dot(q,q);
  float value=(exp(-s*mix(25.,13.,sizeLight.x))+.21*exp(-s*16.))*sizeLight.y;
  gl_FragColor=vec4(vec3(value),value);
}`;

// Four small programs share the camera and the clock. No DOM reads per frame.
function renderer(gl, poster, image, compact) {
  const array = gl.ARRAY_BUFFER;
  function buffer(data, target=array) {
    const b=gl.createBuffer();
    gl.bindBuffer(target,b);
    gl.bufferData(target,target===array ? new Float32Array(data) : new Uint16Array(data),gl.STATIC_DRAW);
    return b;
  }
  function texture(unit, source) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  }
  function pass(vertex,fragment,b,attributes) {
    const program=gl.createProgram();
    for (const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(kind);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const locations = Object.entries(attributes).map(([name,n])=>[gl.getAttribLocation(program,name),n]);
    const stride = locations.reduce((sum,[,n])=>sum+n,0)*4;
    const loc = key => gl.getUniformLocation(program,key);
    gl.uniform1i(loc('signMap'),1);
    gl.uniform1i(loc('portraitMap'),0);
    gl.uniform1i(loc('grain'),2);
    const uniforms = ['t','reveal','energy','ignition','pulse','sweep','scale','gaze','drift','angles','source']
      .map(key=>[key,loc(key)]).filter(([,id])=>id!==null);
    return settings => {
      gl.useProgram(program);
      gl.bindBuffer(array,b);
      let offset=0;
      for (const [index,n] of locations) {
        if(index<0) { offset+=4*n; continue; }
        gl.enableVertexAttribArray(index);
        gl.vertexAttribPointer(index,n,gl.FLOAT,false,stride,offset);
        offset+=4*n;
      }
      for (const [name,id] of uniforms) {
        const v=settings[name];
        if(typeof v==='number') gl.uniform1f(id,v);
        else if(v.length===2) gl.uniform2fv(id,v);
        else gl.uniform3fv(id,v);
      }
    };
  }

  const quad = buffer([-1,-1,1,-1,-1,1,1,1]);
  const background=pass(planeVertex,sky,quad,{corner:2});
  const title=pass(planeVertex,titleFragment,quad,{corner:2});
  const {vertices,faces}=portrait(compact?64:96);
  const actor=pass(bodyVertex,bodyFragment,buffer(vertices),{position:3,slope:2,weights:4});
  buffer(faces,gl.ELEMENT_ARRAY_BUFFER);
  const count=compact?106:182, back=Math.floor(count*.87), specks=[];
  let seed=1489;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<count;i++) specks.push(1.1*random(),random(),i/count,.6+.8*random());
  const dust=pass(dustVertex,dustFragment,buffer(specks),{mote:4});
  texture(0,image);
  const lines = Array.from(poster.querySelector('span').childNodes)
    .filter(el=>el.nodeType===Node.TEXT_NODE).map(el=>el.textContent);
  texture(1,neon(lines));
  const noise=new Uint8Array(128*128*4);
  for(let i=0;i<noise.length;i++) noise[i]=random()*256;
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,noise);
  gl.enable(gl.BLEND);
  return settings => {
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    settings.scale=gl.drawingBufferHeight;
    gl.blendFunc(gl.ONE,gl.ZERO);
    background(settings); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.blendFunc(gl.ONE,gl.ONE);
    dust(settings); gl.drawArrays(gl.POINTS,0,back);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    actor(settings); gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    title(settings); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.blendFunc(gl.ONE,gl.ONE);
    dust(settings); gl.drawArrays(gl.POINTS,back,count-back);
  };
}

export async function mount(button) {
  const canvas=button.querySelector('canvas'), image=button.querySelector('img');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const compact=matchMedia('(max-width: 720px)').matches;
  const moving=()=>!reduced.matches && document.body.dataset.motion==='on';
  const pointer=[0,0], gaze=[0,0];
  let visible=false, ready=false, draw, unavailable=false;
  let frame=0, last=0, t=0, illumination=0, intensity=0, pulseTime=10;
  const fallback=()=>{button.dataset.renderer='poster';};
  const active=()=>visible && moving() && !document.hidden && !document.querySelector('dialog[open]');
  function render(now) {
    frame=0;
    if(!draw) return;
    frame=requestAnimationFrame(render);
    const elapsed=last ? now-last : 0;
    if (last && elapsed < (compact?31:15)) return;
    const dt=Math.min(elapsed*.001,.08);
    last=now;
    t+=dt;
    pulseTime+=dt;
    const response=1-Math.exp(-4.2*dt);
    gaze[0]+=(pointer[0]-gaze[0])*response;
    gaze[1]+=(pointer[1]-gaze[1])*response;
    intensity+=(illumination-intensity)*response;
    const drift=[.003*sin(t*.44)+.012*gaze[0],.003*cos(t*.62)+.008*gaze[1]];
    const start=smooth(t/1.48);
    const pulse=smooth(pulseTime/.48)*Math.exp(-Math.max(0,pulseTime-.48)*1.52);
    const energy=smooth((t-.40)/1.18)*(.90+.05*sin(t*1.36)+.032*cos(t*.77)+.22*pulse);
    draw({
      t, drift, gaze, pulse, energy, reveal:start, ignition:(t-.64)*.79, sweep:(t*.132)%1.7-.32,
      angles:[.008*cos(.54*t)-.036*gaze[1],.014*sin(.33*t)+.055*gaze[0],.003*sin(.36*t)+gaze[0]*.007],
      source:[-.32+.24*sin(.39*t)+gaze[0]*.56+intensity*.46,-.67+gaze[1]*.28,.70],
    });
    if(button.dataset.renderer!=='webgl')button.dataset.renderer='webgl';
  }
  function sync() {
    cancelAnimationFrame(frame);
    last=frame=0;
    if(!moving()) { fallback(); t=Math.max(2.4,t); return; }
    if(!ready || unavailable || !active()) return;
    if(!draw){
      const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,powerPreference:'low-power'});
      if(!gl) {unavailable=true; fallback(); return;}
      try {draw=renderer(gl,button.querySelector('.oni-poster'),image,compact);}
      catch(error){ console.warn('Escena en modo estático',error); unavailable=true; fallback(); return; }
    }
    const w=Math.min(compact?960:1440,Math.round(button.clientWidth*Math.min(2.5,Math.max(1.55,devicePixelRatio))));
    if(w && canvas.width!==w){canvas.width=w;canvas.height=Math.round(w/1.1);}
    frame=requestAnimationFrame(render);
  }
  button.addEventListener('click',()=>{
    button.dataset.lit=String(button.dataset.lit!=='true');
    illumination=button.dataset.lit==='true'?1:-1;
    pulseTime=0;
  });
  button.addEventListener('scene:light',e=>{
    illumination=[0,-1,1,.35][e.detail];
    button.dataset.lit=String(Boolean(e.detail));
    pulseTime=0;
  });
  const area=button.closest('.contact');
  const reset=()=>{pointer[0]=pointer[1]=0;};
  const point=e=>{
    if(!frame) return;
    const box=button.getBoundingClientRect();
    const x=2*(e.clientX-box.left)/box.width-1, y=2*(e.clientY-box.top)/box.height-1;
    const falloff=1-smooth((Math.hypot(x,y)-1)/.85);
    pointer[0]=x*falloff; pointer[1]=y*falloff;
  };
  area.addEventListener('pointermove',point,{passive:true});
  area.addEventListener('pointerdown',point,{passive:true});
  area.addEventListener('pointerleave',reset);
  area.addEventListener('pointercancel',reset);
  area.addEventListener('pointerup',e=>{ if(e.pointerType!=='mouse')reset(); });
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    unavailable=true; draw=null; fallback(); sync();
  });
  canvas.addEventListener('webglcontextrestored',()=>{unavailable=false; sync();});
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  const control=new MutationObserver(sync);
  control.observe(document.body,{attributes:true,attributeFilter:['data-motion']});
  document.querySelectorAll('dialog').forEach(d=>control.observe(d,{attributes:true,attributeFilter:['open']}));
  if('ResizeObserver' in window)new ResizeObserver(sync).observe(button);
  else window.addEventListener('resize',sync);
  if('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting && (t>0 || entry.intersectionRatio>=.13);
      if(!visible) reset();
      sync();
    },{threshold:[0,.13]}).observe(button);
  } else visible=true;
  if(moving())button.dataset.renderer='waiting';
  try {
    image.loading='eager';
    await Promise.all([image.decode(),document.fonts.load('500 32px "Space Grotesk"')]);
    ready=true; sync();
  } catch {fallback();}
}
