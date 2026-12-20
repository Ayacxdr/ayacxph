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

// Reference camera for saludo.webp. Joint coordinates are normalized to the
// texture. Capsule depths blend at the shoulders, elbows, hips and knees.
function suit(cols) {
  const rows=cols*1.5, stride=cols+1, vertices=[], faces=[];
  const heights=new Float32Array(stride*(rows+1)), weights=[];
  const segments=[
    [.32,.242,.07, .17,.356,.17,.086], [.17,.356,.17, .071,.50,.234,.061],
    [.66,.265,.085, .887,.252,.176,.084],[.887,.252,.176, .883,.096,.295,.077],
    [.40,.527,.063, .37,.69,.105,.114],[.37,.69,.105, .463,.948,-.003,.089],
    [.574,.54,.093,.667,.642,.213,.122],[.667,.642,.213,.621,.887,.029,.094],
    [.502,.257,.10, .50,.493,.038,.19],
  ];
  for(let r=0;r<=rows;r++) for(let c=0;c<=cols;c++){
    const x=c/cols,y=r/rows;
    let z=-.048;
    for(const [ax,ay,az,bx,by,bz,radius] of segments) {
      const dx=bx-ax,dy=1.5*(by-ay);
      const u=Math.max(0, Math.min(1,((x-ax)*dx+1.5*(y-ay)*dy)/(dx*dx+dy*dy)));
      const d=((x-ax-u*dx)**2+(1.5*(y-ay)-u*dy)**2)/(radius*radius);
      const surface=az+u*(bz-az)+radius*Math.sqrt(Math.max(0,1-d))-.14*Math.max(0,d-1);
      z=Math.max(z,surface)+.014*Math.max(0,1-Math.abs(z-surface)/.056)**2;
    }
    const helmet=Math.hypot(x-.498,(y-.103)*1.5);
    const head=smooth((.206-helmet)/.054);
    heights[r*stride+c]=z+head*(.20+.16*Math.sqrt(Math.max(0,1-(helmet/.16)**2))-z);
    const salute=smooth((x-.70)/.115)*smooth((.278-y)/.058);
    const glove=salute*smooth((.191-y)/.046);
    const cable=smooth((y-.334)/.067)*smooth((.559-y)/.037)*
      (smooth((x-.126)/.047)*smooth((.376-x)/.105)-smooth((x-.671)/.08));
    weights.push([salute,glove,cable,head]);
  }
  for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
    const i=r*stride+c;
    const nx=(heights[i-(c>0)]-heights[i+(c<cols)])*cols*.5;
    const ny=(heights[i-(r>0?stride:0)]-heights[i+(r<rows?stride:0)])*cols*.5;
    vertices.push(c/cols,r/rows,heights[i],nx,ny,...weights[i]);
    if(c&&r)faces.push(i-stride-1,i-stride,i,i-stride-1,i,i-1);
  }
  return {vertices,faces};
}

const camera = `
uniform float t, reveal, pulse, energy, sweep, movement;
uniform vec2 gaze, drift;
uniform vec3 angles;
mat2 rot(float a) { float c=cos(a),s=sin(a);return mat2(c,s,-s,c); }
float bell(vec2 d){return exp(-dot(d,d));}
float lobe(float x){return exp(-x*x);}
vec4 screen(vec2 p) {return vec4(p.x/0.55-1.,1.-p.y*2.,0.,1.);}
`;

const greetingVertex = `
attribute vec3 position;
attribute vec2 slope;
attribute vec4 weights;
varying vec2 uv;
varying vec3 normal;
`+camera+`
void main(){
  uv=position.xy;
  vec3 p=vec3(uv.x-.5,(uv.y-.5)*1.5,position.z-.16);
  vec3 n=normalize(vec3(slope,1.));
  // Reconstruct the original silhouette before rotating the camera.
  p.xy*=1.-.12*p.z;
  float wave=sin(t*2.30+.29*sin(.61*t))*(.67+.33*cos(.72*t));
  float wrist=weights.y*(.137*wave+.032*gaze.x);
  float elbow=weights.x*(.052*sin(t*1.43)+.021*gaze.y);
  vec2 cuff=vec2(.377,-.511),joint=vec2(.369,-.359);
  p.xy=rot(wrist)*(p.xy-cuff)+cuff;
  p.xy=rot(elbow)*(p.xy-joint)+joint;
  n.xy=rot(wrist+elbow)*n.xy;
  float cable=weights.z;
  p.xy+=vec2(.013*sin(t*1.14+uv.y*9.),.009*cos(t*1.47+uv.x*6.))*cable;
  float leg=smoothstep(.56,.81,uv.y);
  p.x+=leg*.019*sin(.64*t+uv.x*3.);
  p.z+=leg*.034*cos(t*.69+uv.x*4.);
  float shoulder=(1.-weights.w)*bell((uv-vec2(.49,.27))*vec2(2.8,9.));
  p.y-=shoulder*.006*sin(1.07*t);
  p.yz=rot(angles.x)*p.yz;
  p.xz=rot(angles.y)*p.xz;
  p.xy=rot(angles.z)*p.xy;
  n.yz=rot(angles.x)*n.yz;
  n.xz=rot(angles.y)*n.xz;
  normal=n;
  gl_Position=screen(p.xy*.604/(1.-.12*p.z)+vec2(.55,.5)+drift);
}`;

const greetingFragment = `
precision highp float;
varying vec2 uv;
varying vec3 normal;
uniform sampler2D portraitMap,signMap;
uniform vec3 source;
`+camera+`
void main(){
  vec4 tex=texture2D(portraitMap,uv);
  if(tex.a<.005) discard;
  vec3 n=normalize(normal);
  float lum=dot(tex.rgb,vec3(.299,.587,.114));
  float key=max(0.,dot(n,normalize(source)));
  float rim=pow(max(0.,1.-abs(n.z)),2.);
  float top=1.-smoothstep(.42,1.,uv.y);
  float value=lum*(.67+.3*key+.14*top+.05*sin(t*.62))+.092*rim*(.2+lum);
  // Confine the moving highlight to the actual embroidered badge.
  vec2 badge=(uv-vec2(.448,.306))/vec2(.049,.029);
  float patch=1.-smoothstep(.87,1.03,max(abs(badge.x),abs(badge.y)));
  float passLight=lobe(4.*(badge.x+.27*badge.y-4.*(sweep-.5)));
  value+=patch*(.09*lum+(.11+.48*lum)*passLight);
  // Convex black chrome. The lower strip of the static type atlas contains
  // the same outlined FORMA as the heading. Mirror and foreshorten it here.
  vec2 d=(uv-vec2(.501,.118))/vec2(.12,.070);
  if(dot(d,d)<1.){
    vec3 dome=normalize(vec3(d,sqrt(max(.0,1.-dot(d,d)))));
    dome.xz=rot(angles.y+.046*sin(.50*t))*dome.xz;
    dome.yz=rot(angles.x+.034*cos(.71*t))*dome.yz;
    vec3 ray=reflect(vec3(0.,0.,-1.),dome);
    vec2 coord=vec2(.5-.47*(ray.x+.36),.5+2.18*(ray.y-.125*ray.x*ray.x-.09));
    float letters=texture2D(signMap,vec2(clamp(coord.x,0.,1.),(2.+clamp(coord.y,.015,.98))/3.)).r;
    float bounce=smoothstep(.12,.8,ray.z)*letters*(.14+.17*lobe(5.*(coord.x-sweep)));
    float panel=lobe(12.*(ray.x+.48+.18*sin(t*.51)+.14*ray.y))*smoothstep(-.5,.5,ray.z);
    float arc=lobe((ray.y+.24+.078*sin(.52*t)+.33*ray.x)*20.);
    float reflection=lum+bounce+.112*panel+.061*arc+.11*pow(max(0.,dot(ray,normalize(source))),16.);
    value=mix(value,reflection,1.-smoothstep(.82,1.,length(d)));
  }
  gl_FragColor=vec4(vec3(value),tex.a);
}`;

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
  p.x+=movement*(abs(weights.x)*breeze*.014+weights.x*.005*sin(t*1.74));
  p.z+=weights.x*.019*breeze;
  p.y-=.007*movement*breath*(1.-smoothstep(.45,.86,uv.y));
  p.xy+=weights.y*movement*vec2(.021*p.x*breath+.003*sin(18.*uv.y+t),-.011*breath);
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
  float lacquer=bell((uv-vec2(.687,.211))*vec2(7.,4.5));
  float strip=lobe(31.*(softbox+.047*n.y-.072));
  float shine=polish*(reflection*(1.6+pulse)+.5*key+.32*diffuse);
  shine+=lacquer*movement*strip*(.14+.4*edge+.24*lum);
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
  // Upper two thirds encode ignition order, letter contours and diffusion.
  vec3 tex=texture2D(signMap,clamp(coord,0.,1.)*vec2(1.,.6666)).rgb;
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
function renderer(gl, lettering, image, compact, greeting) {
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
    const uniforms = ['t','movement','reveal','energy','ignition','pulse','sweep','scale','gaze','drift','angles','source']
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
  const title=greeting ? null : pass(planeVertex,titleFragment,quad,{corner:2});
  const {vertices,faces}=(greeting ? suit : portrait)(compact?64:96);
  const actor=pass(greeting?greetingVertex:bodyVertex,greeting?greetingFragment:bodyFragment,
    buffer(vertices),{position:3,slope:2,weights:4});
  buffer(faces,gl.ELEMENT_ARRAY_BUFFER);
  const count=compact?106:182, back=Math.floor(count*.87), specks=[];
  let seed=1489;
  const random=()=> (seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<count;i++) specks.push(1.1*random(),random(),i/count,.6+.8*random());
  const dust=pass(dustVertex,dustFragment,buffer(specks),{mote:4});
  texture(0,image);
  texture(1,lettering);
  const noise=new Uint8Array(128*128*4);
  for(let i=0;i<noise.length;i++) noise[i]=random()*256;
  gl.activeTexture(gl.TEXTURE2);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,128,0,gl.RGBA,gl.UNSIGNED_BYTE,noise);
  gl.enable(gl.BLEND);
  const draw = settings => {
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    settings.scale=gl.drawingBufferHeight;
    gl.blendFunc(gl.ONE,gl.ZERO);
    background(settings); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.blendFunc(gl.ONE,gl.ONE);
    dust(settings); gl.drawArrays(gl.POINTS,0,back);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    actor(settings); gl.drawElements(gl.TRIANGLES,faces.length,gl.UNSIGNED_SHORT,0);
    if(title) {
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      title(settings); gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    gl.blendFunc(gl.ONE,gl.ONE);
    dust(settings); gl.drawArrays(gl.POINTS,back,count-back);
  };
  draw.refresh = () => {
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  };
  return draw;
}

// Both portraits use local files. No Canvas2D, text metrics, pixel readback
// or renderer identification is needed at runtime.
export async function mount(button) {
  const greeting=button.id==='greeting';
  const area=button.closest('section');
  const lettering=new Image();
  const canvas=button.querySelector('canvas'), image=button.querySelector('img');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const small=matchMedia('(max-width: 720px)');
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
    if (last && elapsed < (small.matches?31:15)) return;
    const dt=Math.min(elapsed*.001,.08);
    last=now;
    t+=dt;
    pulseTime+=dt;
    const response=1-Math.exp(-4.2*dt);
    gaze[0]+=(pointer[0]-gaze[0])*response;
    gaze[1]+=(pointer[1]-gaze[1])*response;
    intensity+=(illumination-intensity)*response;
    const drift=greeting
      ? [.014*sin(.51*t)+.021*gaze[0], .018*sin(.74*t)+.004*sin(1.13*t)+.009*gaze[1]]
      : [.003*sin(t*.44)+.012*gaze[0],.003*cos(t*.62)+.008*gaze[1]];
    const start=greeting ? 1 : smooth(t/1.48);
    const pulse=smooth(pulseTime/.48)*Math.exp(-Math.max(0,pulseTime-.48)*1.52);
    const energy=(greeting ? 1 : smooth((t-.40)/1.18))*(.90+.05*sin(t*1.36)+.032*cos(t*.77)+.22*pulse);
    draw({
      t, drift, gaze, pulse, energy, reveal:start, ignition:(t-.64)*.79,
      movement:small.matches?1.32:1,
      sweep:greeting ? ((t%9)-.63)/2.97 : (t*.132)%1.7-.32,
      angles:greeting
        ? [.036*cos(.48*t)-.071*gaze[1],.047*sin(.44*t)+.105*gaze[0],.031*sin(.39*t)+.018*gaze[0]]
        : [.008*cos(.54*t)-.036*gaze[1],.014*sin(.33*t)+.055*gaze[0],.003*sin(.36*t)+gaze[0]*.007],
      source:[-.32+.24*sin(.39*t)+gaze[0]*.56+intensity*.46,-.67+gaze[1]*.28,.70],
    });
    if(button.dataset.renderer!=='webgl')button.dataset.renderer='webgl';
  }
  function sync() {
    cancelAnimationFrame(frame);
    last=frame=0;
    if(greeting) area.dataset.active=String(active());
    if(!moving()) { fallback(); t=Math.max(2.4,t); return; }
    if(!ready || unavailable || !active()) return;
    if(!draw){
      try {
        const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,powerPreference:'low-power'});
        if(!gl) {unavailable=true; fallback(); return;}
        draw=renderer(gl,lettering,image,small.matches,greeting);
      } catch { unavailable=true; fallback(); return; }
    }
    const w=Math.min(small.matches?960:1440,Math.round(button.clientHeight*1.1*Math.min(2.5,Math.max(1.55,devicePixelRatio||1))));
    if(w && canvas.width!==w){canvas.width=w;canvas.height=Math.round(w/1.1);}
    frame=requestAnimationFrame(render);
  }
  if(!greeting) button.addEventListener('click',()=>{
    button.dataset.lit=String(button.dataset.lit!=='true');
    illumination=button.dataset.lit==='true'?1:-1;
    pulseTime=0;
  });
  if(!greeting) button.addEventListener('scene:light',e=>{
    illumination=[0,-1,1,.35][e.detail];
    button.dataset.lit=String(Boolean(e.detail));
    pulseTime=0;
  });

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
  // A rotation can switch the source selected by <picture>.
  if(greeting) image.addEventListener('load',()=>draw?.refresh());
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
  if(moving() && !greeting)button.dataset.renderer='waiting';
  try {
    image.loading='eager';
    lettering.src=button.dataset.type;
    await Promise.all([image.decode(),lettering.decode()]);
    ready=true; sync();
  } catch {fallback();}
}
