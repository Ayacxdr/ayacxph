// A camera-projected suit on an articulated relief mesh, with a convex visor.
// Coordinates are in the reference camera, Y down, positive Z towards the lens.
const clamp = n => Math.min(1, Math.max(0, n));
const smooth = n => (n = clamp(n), n * n * (3 - 2 * n));
const { sin, cos } = Math;

function suit(steps) {
  const vertices = [], faces = [];
  // Shoulder, elbow, wrist and leg segments. The depth of a capsule follows
  // the axis between its joints. Smooth unions keep the fabric continuous.
  const limbs = [
    [.40,.28,.03, .24,.26,.13, .085], [.24,.26,.13, .116,.155,.26,.085],
    [.70,.36,.04, .76,.49,.15,.076], [.76,.49,.15, .87,.607,.28,.085],
    [.41,.56,.00, .25,.74,.13,.115], [.25,.74,.13,.09,.94,-.01,.082],
    [.49,.55,-.04,.424,.72,-.09,.102],[.424,.72,-.09,.115,.61,-.17,.08],
    [.47,.49,-.032,.545,.28,.014,.188],
  ];
  const dome = (dx,dy,r) => Math.sqrt(Math.max(0, r*r-dx*dx-dy*dy));
  function depth(x,y) {
    let z = -.17;
    for (const [ax,ay,az,bx,by,bz,r] of limbs) {
      const dx = bx-ax, dy = by-ay;
      const t = clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy));
      const u = x-ax-t*dx, v = y-ay-t*dy;
      const q = (u*u+v*v)/(r*r);
      const surface = az+(bz-az)*t + dome(u,v,r) - .09*Math.max(0,q-1);
      z = Math.max(z,surface)+.016*Math.max(0,1-Math.abs(surface-z)/.064)**2;
    }
    const u = x-.621, v = y-.158;
    const head = .153+dome(u,v,.149);
    return z+(head-z)*smooth((.203-Math.hypot(u,v))/.072);
  }
  const stride = steps+1;
  const heights = new Float32Array(stride*stride);
  for (let i=0; i<heights.length; i++) heights[i] = depth((i%stride)/steps,Math.floor(i/stride)/steps);
  for (let row=0; row<=steps; row++) for (let col=0; col<=steps; col++) {
    const i = row*stride+col, x = col/steps, y = row/steps;
    const nx = (heights[i-(col>0)]-heights[i+(col<steps)])*steps*.5;
    const ny = (heights[i-(row>0?stride:0)]-heights[i+(row<steps?stride:0)])*steps*.5;
    vertices.push(x,y,heights[i], nx,ny,
      smooth((.46-x)/.16)*smooth((.47-y)/.115),
      smooth((x-.626)/.118)*smooth((y-.255)/.132),
      smooth((y-.56)/.17)*smooth((.49-x)/.14),
      smooth((.199-Math.hypot(x-.621,y-.158))/.063));
    if (col && row) faces.push(i-stride-1,i-stride,i, i-stride-1,i,i-1);
  }
  return {vertices, faces};
}

// The sign and its optically compressed reflection use the very same type.
function neon(lines) {
  const atlas = document.createElement('canvas');
  atlas.width = 1536; atlas.height = 512;
  const ctx = atlas.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0,0,1536,512);
  ctx.font = '600 116px "Space Grotesk", sans-serif';
  ctx.textBaseline = 'middle';
  lines.forEach((line,index) => {
    const letters = Array.from(line.toUpperCase());
    const advances = letters.map(c => ctx.measureText(c).width+16);
    let x = (atlas.width-advances.reduce((a,b)=>a+b,0)+16)/2;
    // Store the ignition time in red, light in green, bloom in blue.
    letters.forEach((c,i) => {
      ctx.fillStyle = 'rgb('+Math.round(255*(index*14+i)/24)+',0,0)';
      ctx.fillRect(Math.floor(x-8),index*256,Math.ceil(advances[i])+1,256);
      x += advances[i];
    });
    x = (atlas.width-advances.reduce((a,b)=>a+b,0)+16)/2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#00ff00';
    ctx.shadowColor = '#0000ff';
    ctx.shadowBlur = 18;
    letters.forEach((c,i) => { ctx.fillText(c,x,194+index*132); x+=advances[i]; });
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over';
  });
  return atlas;
}

const camera = `
uniform float t, reveal, pulse, energy;
uniform vec2 gaze, drift;
uniform vec3 angles;
uniform vec2 center;
mat2 rot(float a) { float c=cos(a),s=sin(a);return mat2(c,s,-s,c); }
vec2 project(vec3 p) {
  p -= vec3(.50,.5,.09);
  p.yz = rot(angles.x)*p.yz;
  p.xz = rot(angles.y)*p.xz;
  p.xy = rot(angles.z)*p.xy;
  return p.xy*.594/(1.-p.z*.29)+center;
}
vec4 screen(vec2 p) {return vec4(p.x/0.55-1.,1.-p.y*2.,0.,1.);}
`;
const bodyVertex = `
attribute vec3 position;
attribute vec2 slope;
attribute vec4 weights;
varying vec2 uv;
varying vec3 normal;
`+camera+`
void joint(inout vec3 p, inout vec3 n, vec3 pivot, vec2 a) {
  p-=pivot;
  p.xy=rot(a.x)*p.xy;
  p.xz=rot(a.y)*p.xz;
  n.xy=rot(a.x)*n.xy;
  n.xz=rot(a.y)*n.xz;
  p+=pivot;
}
void main(){
  uv=position.xy;
  vec3 p=position;
  // Inverse pinhole projection preserves the suit proportions at rest.
  p.xy=.5+(p.xy-.5)*(1.-(p.z-.09)*.29);
  vec3 n=normalize(vec3(slope,1.));
  float left=weights.x, right=weights.y;
  joint(p,n,vec3(.23,.26,.13),left*(1.-smoothstep(.16,.30,uv.x))*vec2(.057*cos(t*.69),.12*sin(.46*t)));
  joint(p,n,vec3(.392,.27,.074),left*vec2(.062*sin(.51*t),.094*cos(.57*t)));
  joint(p,n,vec3(.75,.49,.15),right*smoothstep(.39,.62,uv.y)*vec2(.068*sin(t*.62),.094*cos(.42*t)));
  joint(p,n,vec3(.69,.366,.064),right*vec2(.055*cos(.46*t),.07*sin(.39*t)));
  joint(p,n,vec3(.28,.734,.12),weights.z*smoothstep(.60,.94,uv.y)*vec2(.11*sin(.44*t),.09*cos(.31*t)));
  joint(p,n,vec3(.40,.56,.04),weights.z*vec2(.037*cos(.48*t),.06*sin(.44*t)));
  joint(p,n,vec3(.61,.23,.195),weights.w*vec2(.032*sin(t*.55)+gaze.x*.019,.048*sin(t*.39)+gaze.x*.048));
  n.yz=rot(angles.x)*n.yz;
  n.xz=rot(angles.y)*n.xz;
  n.xy=rot(angles.z)*n.xy;
  normal=n;
  gl_Position=screen(project(p));
}`;

const light = `
uniform sampler2D signMap;
uniform float ignition, sweep;
vec2 lettering(vec2 uv){
  vec3 tex=texture2D(signMap,clamp(uv,0.,1.)).rgb;
  float lit=smoothstep(0.,.245,ignition-tex.r);
  float glint=exp(-105.*pow(abs(uv.x-.07*uv.y-sweep),2.));
  return vec2(tex.g,tex.b)*lit*(energy+.40*glint);
}
`;
const bodyFragment = `
precision highp float;
varying vec2 uv;
varying vec3 normal;
uniform sampler2D fabric;
uniform vec3 source;
`+camera+light+`
void main(){
  vec4 material=texture2D(fabric,uv);
  if(material.a<.01)discard;
  vec3 n=normalize(normal);
  float lum=dot(material.rgb,vec3(.299,.587,.114));
  float key=max(dot(source,n),0.);
  float edge=pow(1.-abs(n.z),2.);
  float rim=pow(max(0.,dot(n,normalize(source+vec3(0.,0.,1.)))),14.);
  float value=lum*(.63+.43*key+.14*energy+.18*pulse)+(.035*edge+.13*rim)*(.65+lum);
  // Glass is a spherical cap, with its own normal and reflected light field.
  vec2 disc=rot(-.19)*(uv-vec2(.621,.157))/vec2(.118,.125);
  float r=length(disc);
  if(r<1.){
    vec3 glass=normalize(vec3(disc,sqrt(max(0.,1.-dot(disc,disc)))));
    glass.xz=rot(angles.y+.048*sin(t*.39)+gaze.x*.06)*glass.xz;
    glass.yz=rot(angles.x+gaze.y*.05)*glass.yz;
    vec3 ray=reflect(vec3(0.,0.,-1.),glass);
    vec2 reflecting=vec2(.5-.44*ray.x, .5+1.36*(ray.y+.38-.11*ray.x*ray.x));
    vec2 sign=lettering(reflecting);
    float mirror=(sign.x*.41+sign.y*.43)*smoothstep(.15,.74,ray.z);
    float sheen=pow(max(0.,dot(source,ray)),24.);
    float curve=exp(-85.*pow(abs(ray.x-.39*ray.y-.34*sin(t*.53)-gaze.x*.34),2.));
    float fresnel=pow(1.-max(0.,glass.z),3.);
    float reflected=lum+mirror+sheen*.42+fresnel*.24+(.025+.042*curve+.07*pulse)*(1.-smoothstep(-.7,.65,disc.y));
    value=mix(value,reflected,1.-smoothstep(.86,.99,r));
  }
  float fade=1.-smoothstep(.68,1.,uv.y)*.58;
  gl_FragColor=vec4(vec3(value*fade*reveal),material.a*reveal);
}`;

const planeVertex = `
attribute vec2 corner;
varying vec2 pos;
void main(){
  pos=(corner+1.)*vec2(.55,-.5)+vec2(0.,1.);
  gl_Position=vec4(corner,0.,1.);
}`;
const sky = `
precision highp float;
varying vec2 pos;
`+camera+light+`
float gaussian(vec2 d){return exp(-dot(d,d));}
void main(){
  vec2 d=pos-vec2(.55,.188)+gaze*.011-drift*.33;
  d=rot(.071+.018*sin(t*.24)+gaze.x*.03)*d;
  vec2 coord=.5+d/vec2(.78,.242)*(1.+.31*d.y+.18*d.x*gaze.x);
  vec2 neon=lettering(coord);
  vec2 p=pos-center+vec2(-.07,.266);
  float lightField=gaussian(p*vec2(4.2,3.9))*.135+gaussian(p*vec2(9.,9.))*.25;
  float rays=0.;
  float az=(p.x+.065+gaze.x*.026)/(pos.y+.16);
  for(int i=0;i<5;i++){
    float k=float(i);
    float delta=(az+.47-k*.234+.053*sin(.19*t+k*1.45))*(9.+1.68*k);
    rays+=exp(-delta*delta)*(.037+.016*cos(2.1*k+t*.24));
  }
  float haze=gaussian((pos-vec2(.55,.32))*vec2(2.65,2.25));
  float ink=lightField*(.56+energy*.44+pulse*.35)+haze*(.026+rays)+.108*energy*gaussian(d*vec2(3.4,8.));
  float mask=smoothstep(0.,.13,min(pos.y,1.-pos.y))*smoothstep(0.,.15,min(pos.x,1.1-pos.x));
  float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  float value=(ink+noise*.009)*reveal*mask+(neon.x*.88+neon.y*.34);
  gl_FragColor=vec4(vec3(value),clamp(value,0.,1.));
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
  float nearLayer=smoothstep(.84,1.,z);
  gl_PointSize=scale*(.002+.004*z+.021*nearLayer);
  sizeLight=vec2(nearLayer,mask*reveal*(.41+.2*sin(p.x*42.+t*.62))*(1.-nearLayer*.84));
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
const flareFragment = `
precision highp float;
varying vec2 pos;
`+camera+`
void main(){
  vec2 p=pos-project(vec3(.61,.033,.164));
  vec2 f=p-vec2(.044*sin(t*.45)+.054*gaze.x,-.012+.015*gaze.y);
  float v=.12*exp(-dot(p,p)*123.)+.56*exp(-dot(f,f)*2600.);
  v+=.29*exp(-abs(f.y)*740.-abs(f.x)*18.);
  v+=.15*exp(-abs(length(p-vec2(-.15,.219))-.029)*400.)*pulse;
  gl_FragColor=vec4(v*(.36+.21*energy+.65*pulse)*reveal);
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
    gl.uniform1i(loc('fabric'),0);
    const uniforms = ['t','reveal','energy','ignition','pulse','sweep','scale','center','gaze','drift','angles','source']
      .map(key=>[key,loc(key)]).filter(([,id])=>id!==null);
    return settings => {
      gl.useProgram(program);
      gl.bindBuffer(array,b);
      let offset=0;
      for (const [index,n] of locations) {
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
  const lens=pass(planeVertex,flareFragment,quad,{corner:2});
  const {vertices,faces}=suit(compact?72:100);
  const actor=pass(bodyVertex,bodyFragment,buffer(vertices),{position:3,slope:2,weights:4});
  buffer(faces,gl.ELEMENT_ARRAY_BUFFER);
  const count=compact?194:326, back=Math.floor(count*.87), specks=[];
  let seed=1489;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<count;i++) specks.push(1.1*random(),random(),i/count,.6+.8*random());
  const dust=pass(dustVertex,dustFragment,buffer(specks),{mote:4});
  texture(0,image);
  const lines = Array.from(poster.querySelector('span').childNodes)
    .filter(el=>el.nodeType===Node.TEXT_NODE).map(el=>el.textContent);
  texture(1,neon(lines));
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
    gl.blendFunc(gl.ONE,gl.ONE);
    lens(settings); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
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
    const drift=[.017*sin(t*.43)+.027*gaze[0], .022*cos(t*.62)+.008*sin(t*.36)+.022*gaze[1]];
    const start=smooth(t/1.72);
    const pulse=smooth(pulseTime/.48)*Math.exp(-Math.max(0,pulseTime-.48)*1.52);
    const energy=smooth((t-.35)/1.74)*(.89+.067*sin(t*1.36)+.04*cos(t*.77)+.32*pulse);
    draw({
      t, drift, gaze, pulse, energy, reveal:start, ignition:(t-.38)*.69, sweep:(t*.115)%1.6-.35,
      center:[.558+drift[0],.613+drift[1]+(1-start)*.068],
      angles:[.044*cos(.54*t)-.105*gaze[1],.066*sin(.33*t)+.115*gaze[0],.055*sin(.36*t)+gaze[0]*.04],
      source:[.34*sin(.39*t)+gaze[0]*.5+intensity*.13,-.81+gaze[1]*.24,.50],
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
      try {draw=renderer(gl,button.querySelector('.orbit-poster'),image,compact);}
      catch(error){ console.warn('Escena en modo estático',error); unavailable=true; fallback(); return; }
    }
    const w=Math.min(1440,Math.round(button.clientWidth*Math.min(2.5,Math.max(1.55,devicePixelRatio))));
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
    await Promise.all([image.decode(),document.fonts.load('600 32px "Space Grotesk"')]);
    ready=true; sync();
  } catch {fallback();}
}
