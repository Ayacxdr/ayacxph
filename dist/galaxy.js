/* A miniature voxel sky, projected onto three faces of a floating block.
   Only the visible scene repaints. Textures and voxel surfaces are built once. */
(() => {
  'use strict';
  const button = document.getElementById('galaxy');
  const canvas = button?.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) { if (button) button.hidden = true; return; }
  const tau = Math.PI * 2;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let seed = 2734;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const jitter = () => random() + random() + random() - 1.5;
  const pick = list => list[Math.floor(random()*list.length)];
  const starlight = ['#fff9db','#a4dcff','#f4b3ee','#fff','#afa9ff'];
  const accents = ['#e6d0ff','#fba9c7','#ffd586','#82e2ff'];
  const radius = 156;
  const depth = 144;
  const surface = (w,h) => {
    const image = document.createElement('canvas');
    image.width = w;
    image.height = h;
    return image.getContext('2d');
  };
  function glow(g,x,y,r,color) {
    const light = g.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,color);
    light.addColorStop(1,color.slice(0,7)+'00');
    g.fillStyle = light;
    g.fillRect(x-r,y-r,r*2,r*2);
  }
  function speckle(g,count,w,h) {
    for(let i=0;i<count;i++) {
      const size = .7 + random()**4*3;
      g.fillStyle = pick(starlight);
      g.globalAlpha = .16 + random()*.8;
      g.fillRect(random()*w,random()*h,size,size);
    }
    g.globalAlpha = 1;
  }
  function nebula() {
    const g = surface(1440,336);
    g.fillStyle='#090b19';
    g.fillRect(0,0,1440,336);
    // A single continuous ribbon folds over the corner of the cube.
    const wave = x => 133 + Math.sin(x*.0095+1.2)*30 + Math.sin(x*.021)*10 + Math.sin(x*.053)*5;
    for(let x=0;x<1440;x+=16) {
      glow(g,x,wave(x),127,'#354abd23');
      glow(g,x,wave(x)+32,78,'#b136a926');
    }
    const tones = ['#497cce','#72e5ff','#e6ffff','#fff5fe','#fe9beb','#cd53dd','#7145b9'];
    for(let x=0;x<1440;x+=8) {
      const mid = wave(x)+jitter()*9;
      const change = Math.sin(x*.008-1)*1.3;
      for(let y=0;y<336;y+=8) {
        const d = (y-mid)/14;
        const heat = Math.exp(-Math.abs(d)*.38);
        if(random() > heat*1.7+.06) continue;
        const t = Math.max(0, Math.min(6,Math.round(d+change+3+jitter()*.9)));
        g.globalAlpha = Math.min(1,heat*(.6+random()*.92));
        g.fillStyle = tones[t];
        g.fillRect(x,y,8,8);
      }
    }
    g.globalAlpha=1;
    g.globalCompositeOperation='lighter';
    for(let x=0;x<1440;x+=10) glow(g,x,wave(x),38,'#afa3ff29');
    speckle(g,1200,1440,336);
    return g.canvas;
  }
  function spiral() {
    const g=surface(768,768);
    g.translate(384,384);
    glow(g,0,0,382,'#754ddd80');
    glow(g,0,0,265,'#d84fbea8');
    glow(g,0,0,156,'#ff8059ee');
    g.globalCompositeOperation='lighter';
    // Spiral arms, clusters of stepped dust, then finer photographic grain.
    for(let i=0;i<9600;i++) {
      const r=random()*346;
      const angle=(i%3)*tau/3 + Math.log(1+r/85)*4.7 + jitter()*.41;
      const size=i<3000 ? 8 : 1+random()*2;
      const x=Math.round((Math.cos(angle)*r+jitter()*16)/size)*size;
      const y=Math.round((Math.sin(angle)*r+jitter()*16)/size)*size;
      g.fillStyle=r<96 ? '#ffbd82' : r<210 ? pick(['#f25992','#ffaca7','#bb65e9']) : pick(['#529bfa','#ab69ff','#7a56e7']);
      g.globalAlpha=(.05+random()*.51)*(1-(r/358)**3)*Math.min(1,.16+r/120);
      g.fillRect(x,y,size,size);
    }
    g.globalAlpha=1;
    glow(g,0,0,128,'#fa934e74');
    glow(g,0,0,58,'#fff7bbeb');
    return g.canvas;
  }

  // Only draw exposed faces. At this viewing angle the axes facing the
  // camera stay positive, so the back-to-front order is stable.
  function globe(r, palette, rings=false) {
    const cells=[];
    const inside=(x,h,z)=>x*x+h*h+z*z <= r*r;
    for(let x=-r;x<=r;x++) for(let h=-r;h<=r;h++) for(let z=-r;z<=r;z++) {
      if(!inside(x,h,z)) continue;
      const faces=[!inside(x+1,h,z), !inside(x,h,z+1), !inside(x,h+1,z)];
      if(!faces.some(Boolean)) continue;
      const level = (h-.28*x+.32*z)/r + jitter()*.25;
      const color=palette[Math.max(0,Math.min(palette.length-1,Math.floor((level+.95)*palette.length/2)))];
      cells.push({x,h,z,color,faces});
    }
    if(rings) {
      for(let x=-2*r;x<=2*r;x++) for(let z=-2*r;z<=2*r;z++) {
        const d=Math.hypot(x,z);
        if(d>1.42*r && d<1.92*r) cells.push({x,h:0,z,color:pick(['#fbd89a','#ffc060','#ffa85b'])});
      }
    }
    return cells.sort((a,b)=>a.x+a.z+a.h-b.x-b.z-b.h);
  }
  const palettes=[
    ['#282041','#553475','#8353a9','#bd8de0','#f2ccff'],
    ['#362e53','#83759a','#cec1d8','#f7edea','#fffcee'],
    ['#10223f','#1b4286','#4f76bb','#83bfec','#d4f6ff'],
    ['#0a2540','#175c72','#338f97','#83d9cb','#e6fff0'],
    ['#693042','#ac4920','#f48730','#ffc14e','#ffedab'],
  ];
  let textures, planets, sparks, debris;
  function build() {
    const top=surface(720,720);
    top.fillStyle='#111121';
    top.fillRect(0,0,720,720);
    glow(top,550,125,380,'#a89acc48');
    speckle(top,1350,720,720);
    textures={top:top.canvas, sky:spiral(), sides:nebula()};
    // Positions in world coordinates (x, height, z), followed by voxel size.
    planets=[
      [-147,55,77,4.5,globe(4,palettes[0],true)],
      [-54,49,-88,4.9,globe(4,palettes[1])],
      [164,-72,-88,4.4,globe(4,palettes[2])],
      [70,-103,165,4.7,globe(3,palettes[3])],
      [81,24,121,4.1,globe(3,palettes[4])],
      [94,47,-106,3.1,globe(2,palettes[4])],
      [93,18,7,3.4,globe(2,palettes[3])],
    ];
    sparks=Array.from({length:135},(_,i)=>({
      angle:random()*tau, distance:35+random()*176,
      height:5+random()**2*62, size:i<13 ? 2.9+random()*2 : .6+random()*1.9,
      color:pick(starlight.concat(['#ffb446','#6fd9ff'])),
    }));
    debris=Array.from({length:95},()=>({
      x:random()*265-103, z:random()*265-103, h:-depth-12-random()*40,
      size:1+random()**2*6.4, color:pick(['#746486','#5c4f6e','#c0b2cf','#797391']),
    })).sort((a,b)=>a.x+a.z-b.x-b.z);
  }

  let clock=0, yaw=0, pitch=0, pulse=0, tone=0;
  function render() {
    const angle=.785+yaw+.032*Math.sin(clock*.45);
    const elevation=.415+pitch;
    const a=Math.cos(angle), b=Math.sin(angle), c=Math.sin(elevation), d=Math.cos(elevation);
    const u=[a,b*c], v=[-b,a*c];
    const project=(x,h,z)=>[270+a*x-b*z,178+c*(b*x+a*z)-d*h];
    ctx.clearRect(0,0,540,470);
    function facet(color, vertices) {
      ctx.fillStyle=color;
      ctx.beginPath();
      ctx.moveTo(vertices[0],vertices[1]);
      for(let i=2;i<vertices.length;i+=2) ctx.lineTo(vertices[i],vertices[i+1]);
      ctx.closePath();
      ctx.fill();
    }
    // A voxel is three projected quads with directional shading.
    function block(x,y,s,color,faces) {
      const k=s*.51, h=d*k;
      const l=x-(a+b)*k, r=x+(a+b)*k, f=x+(a-b)*k, back=x-(a-b)*k;
      const left=y+(a-b)*c*k, right=y-(a-b)*c*k, front=y+(a+b)*c*k, rear=y-(a+b)*c*k;
      if(!faces || faces[0]) {
        const side=[f,front-h,r,right-h,r,right+h,f,front+h];
        facet(color,side);
        facet('#03051c86',side);
      }
      if(!faces || faces[1]) {
        const side=[l,left-h,f,front-h,f,front+h,l,left+h];
        facet(color,side);
        facet('#16082c44',side);
      }
      if(!faces || faces[2]) facet(color,[l,left-h,back,rear-h,r,right-h,f,front-h]);
    }
    function wall(x,z,ax,az,offset) {
      const [px,py]=project(x,0,z);
      ctx.save();
      ctx.transform(ax,az,0,d,px,py);
      ctx.drawImage(textures.sides,offset,0,720,336,0,0,radius*2,depth);
      ctx.fillStyle=offset ? '#07081b22' : '#100b2414';
      ctx.fillRect(0,0,radius*2,depth);
      ctx.restore();
    }
    glow(ctx,270,195,234,accents[tone]+(pulse>.5?'40':'1a'));
    glow(ctx,270,350,122,'#6e4eb71d');
    for(const rock of debris) {
      const [x,y]=project(rock.x,rock.h+Math.sin(clock+rock.x)*6,rock.z);
      block(x,y,rock.size,rock.color);
    }
    wall(-radius,radius,u[0],u[1],0);
    wall(radius,radius,-v[0],-v[1],720);
    ctx.save();
    ctx.transform(u[0],u[1],v[0],v[1],270,178);
    ctx.drawImage(textures.top,-radius,-radius,2*radius,2*radius);
    ctx.strokeStyle='#c6cbff57';ctx.lineWidth=.85;
    ctx.strokeRect(-radius,-radius,2*radius,2*radius);
    ctx.save();
    // Tip the luminous disk towards the observer, independently of the block.
    ctx.transform(.88,-.10,-.10,.98,0,0);
    ctx.rotate(-clock*.055);
    ctx.drawImage(textures.sky,-154,-154,308,308);
    ctx.restore();
    for(let i=0;i<6;i++) {
      const distance=36+i*20;
      ctx.beginPath();ctx.arc(0,0,distance,0,tau);
      ctx.lineWidth=.8;
      ctx.strokeStyle=i%2 ? '#e1d3ff65' : '#b5dfff88';
      ctx.stroke();
    }
    ctx.restore();
    // Raised orbital paths and a moving highlight in each orbit.
    for(let i=0;i<3;i++) {
      const r=144+i*27, tilt=-.16+i*.12, t=clock*(.17+i*.035)+i*2.1;
      ctx.save();
      ctx.translate(270,165-i*5);
      ctx.rotate(tilt);
      ctx.beginPath();ctx.ellipse(0,0,r,r*c*.79,0,0,tau);
      ctx.strokeStyle=i===1 ? '#b2dafda1' : '#e7d8fd68';
      ctx.lineWidth=.7;ctx.stroke();
      ctx.fillStyle=accents[tone];
      ctx.fillRect(r*Math.cos(t)-1.6,r*c*.79*Math.sin(t)-1.6,3.2,3.2);
      ctx.restore();
    }
    ctx.globalCompositeOperation='lighter';
    ctx.save();
    ctx.translate(270,178);
    ctx.rotate(-.12);
    ctx.scale(1,.42);
    glow(ctx,0,0,106+35*pulse,accents[tone]+(tone ? '63' : '22'));
    glow(ctx,0,0,37,'#ffca6274');
    ctx.restore();
    ctx.globalCompositeOperation='source-over';
    for(const star of sparks) {
      const phase=clock*.028+star.angle;
      const [x,y]=project(star.distance*Math.cos(phase),star.height+Math.sin(phase*3+clock)*4,star.distance*Math.sin(phase));
      const size=star.size;
      if(size>2.8) {
        for(const offset of [-1,1]) {
          block(x+offset*size*1.12,y,size,star.color);
          block(x,y+offset*size*1.1,size,star.color);
        }
        block(x,y,size,tone ? accents[tone] : star.color);
      } else {
        ctx.globalAlpha=.7+.3*Math.sin(clock*2+star.angle*4);
        ctx.fillStyle=star.color;ctx.fillRect(x,y,size,size);
        ctx.globalAlpha=1;
      }
    }
    for(const [px,h,pz,step,cells] of planets) {
      const drift=clock*.75+px;
      const [ox,oy]=project(px+Math.cos(drift*.67)*5,h+Math.sin(drift)*5+8*pulse,pz);
      for(const cell of cells) {
        block(ox+step*(a*cell.x-b*cell.z),oy+step*(c*(b*cell.x+a*cell.z)-d*cell.h),step,cell.color,cell.faces);
      }
    }
    if(pulse>0) {
      ctx.globalAlpha=pulse;
      for(let i=0;i<28;i++) {
        const ray=i*2.4, length=(1-pulse)*(142+54*Math.sin(i));
        ctx.fillStyle=i%2 ? '#fff' : accents[tone];
        ctx.fillRect(270+length*Math.cos(ray),178+.58*length*Math.sin(ray),3,3);
      }
      ctx.globalAlpha=1;
    }
  }

  let frame=0, last=0, targetYaw=0, targetPitch=0;
  let visible=!('IntersectionObserver' in window);
  const moving=()=>document.body.dataset.motion!=='off' && !reduced.matches;
  function tick(now) {
    frame=0;
    if(!visible || document.hidden) return;
    const animate=moving();
    if(animate) frame=requestAnimationFrame(tick);
    if(last && now-last<32 && animate) return;
    if(!textures) build();
    const dt=last ? Math.min((now-last)/1000,.07) : 0;
    last=now;
    if(animate) {
      clock+=dt;
      pulse=Math.max(0,pulse-dt*1.15);
      yaw+=(targetYaw-yaw)*.11;
      pitch+=(targetPitch-pitch)*.11;
    } else {
      pulse=0;
      pitch=yaw=0;
    }
    render();
  }
  function refresh() {
    if(frame) cancelAnimationFrame(frame);
    frame=last=0;
    if(visible && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function resize() {
    const w=button.clientWidth;
    if(!w) return;
    const width=Math.min(1404,Math.round(w*Math.min(Math.max(window.devicePixelRatio||1,1.5),2.5)));
    if(canvas.width===width && last) return;
    canvas.width=width;
    canvas.height=Math.round(width*470/540);
    ctx.setTransform(width/540,0,0,canvas.height/470,0,0);
    refresh();
  }
  function illuminate(next) {
    tone=next;
    pulse=1;
    if(!frame) refresh();
  }
  button.addEventListener('galaxy:light',event=>illuminate(event.detail));
  button.addEventListener('click',()=>illuminate((tone+1)%accents.length));
  button.addEventListener('pointermove',event=>{
    if(!moving()) return;
    const box=button.getBoundingClientRect();
    targetYaw=((event.clientX-box.left)/box.width-.5)*.42;
    targetPitch=((event.clientY-box.top)/box.height-.5)*.18;
  },{passive:true});
  button.addEventListener('pointerleave',()=>{ targetYaw=targetPitch=0; });
  button.addEventListener('pointercancel',()=>{ targetYaw=targetPitch=0; });
  if('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      refresh();
    }).observe(button);
  }
  document.addEventListener('visibilitychange',refresh);
  reduced.addEventListener?.('change',refresh);
  new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['data-motion']});
  if('ResizeObserver' in window) new ResizeObserver(resize).observe(button);
  else window.addEventListener('resize',resize,{passive:true});
  resize();
})();
