// Loaded only by tests/safari.py on the isolated runner. No third-party requests.
(() => {
  const result = {ok:false, errors:[]};
  const $ = selector => document.querySelector(selector);
  const wait = async (test, label) => {
    for (let i=0; i<150; i++) {
      if (test()) return;
      await new Promise(resolve=>setTimeout(resolve,80));
    }
    throw new Error(label);
  };
  window.addEventListener('error', e=>result.errors.push(e.message || e.target.tagName), true);
  window.addEventListener('unhandledrejection', e=>result.errors.push(String(e.reason)));
  const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
  const intro = result.intro = {frames:0, starts:0, ends:0, reversals:0, fontSwaps:0};
  const reveals = result.reveals = {starts:0, unloaded:0, flashes:0};
  document.addEventListener('animationstart', e => {
    if (e.animationName !== 'expose') return;
    const image=e.target.matches('img') ? e.target : e.target.querySelector('img');
    reveals.starts++;
    if (!image?.naturalWidth) reveals.unloaded++;
  });
  let measuring = true, last;
  for (const [event,key] of [['animationstart','starts'],['animationend','ends']]) {
    document.addEventListener(event,e=>{
      if (measuring && e.animationName==='title-rise') intro[key]++;
    });
  }
  // Start in the head, before the deferred gallery scripts can run.
  requestAnimationFrame(function sample() {
    if (!measuring) return;
    const lines=Array.from(document.querySelectorAll('#hero-title .title-line > span'));
    if (lines.length===3 && getComputedStyle(lines[0]).visibility==='visible') {
      if (document.body.dataset.motion==='on' && matchMedia('(prefers-reduced-motion: no-preference)').matches &&
          !document.fonts.check('600 1em "Space Grotesk"')) intro.fontSwaps++;
      const shifts=lines.map(el=>el.getBoundingClientRect().top-el.parentElement.getBoundingClientRect().top);
      if (last && shifts.some((v,i)=>v>last[i]+8)) intro.reversals++;
      last=shifts;
      intro.frames++;
    }
    requestAnimationFrame(sample);
  });

  async function checkCovers(filter) {
    $(`[data-filter="${filter}"]`).click();
    await wait(()=>!$('#gallery[aria-busy]') && $('.album-list'), filter+' portadas');
    const list=$('.album-list'), cards=Array.from(list.children);
    const [back,next]=document.querySelectorAll('.archive-controls button');
    const jump=id=>$(id).scrollIntoView({behavior:'instant',block:'start'});
    jump('#retratos');
    await wait(()=>back.disabled && !next.disabled,filter+' controles');
    const size=innerWidth<=640 ? 1 : innerWidth<=950 ? 2 : 3;
    const end=list.scrollWidth-list.clientWidth;
    const visible=()=>{
      const bounds=list.getBoundingClientRect();
      return cards.filter(card=>{
        const r=card.getBoundingClientRect();
        return Math.min(r.right,bounds.right)-Math.max(r.left,bounds.left)>6;
      });
    };
    const ready=()=>{
      const active=visible();
      return active.length>=size && active.every(card=>{
        const frame=card.querySelector('.album-frame'), img=frame.querySelector('img');
        const rect=frame.getBoundingClientRect(), css=getComputedStyle(frame);
        return card.classList.contains('is-visible') && rect.top<innerHeight && rect.bottom>0 &&
          css.clipPath==='none' && +css.opacity===1 && img.complete && img.naturalWidth>0 &&
          getComputedStyle(img).visibility==='visible';
      });
    };
    const state={filter,width:innerWidth,returns:0,cancels:0};
    result.rails.push(state);
    const heading=$('#retratos');
    const previous=new WeakMap();
    let frame;
    function sampleFrames() {
      const bounds=list.getBoundingClientRect();
      for (const el of [heading,...cards]) {
        const r=el.getBoundingClientRect();
        if (r.bottom<=0 || r.top>=innerHeight ||
            (el!==heading && (r.left>=bounds.right || r.right<=bounds.left))) {
          previous.delete(el);
          continue;
        }
        const part=el===heading ? el : el.querySelector('.album-frame');
        const opacity=+getComputedStyle(part).opacity;
        if (previous.get(el)-opacity>.35) reveals.flashes++;
        previous.set(el,opacity);
      }
      frame=requestAnimationFrame(sampleFrames);
    }
    sampleFrames();
    const interrupted=e=>{if(e.animationName==='rise') state.cancels++;};
    heading.addEventListener('animationcancel',interrupted);
    await wait(ready,filter+' primera página');
    const animated = document.body.dataset.motion === 'on';
    const starts = [];
    list.addEventListener('animationstart', event=>{
      if(event.animationName==='expose') starts.push(cards.indexOf(event.target.closest('.album-cover')));
    });
    if(animated && cards.some(card=>!visible().includes(card) && card.classList.contains('is-visible')))
      throw Error(filter+' portada animada durante la precarga');
    next.click();
    await pause(55);
    next.click();
    const target=Math.min(size*2,cards.length-size);
    const at=i=>Math.abs(list.scrollLeft-(i===cards.length-size ? end : cards[i].offsetLeft))<=3;
    await wait(()=>at(target) && ready(),filter+' avance rápido');
    state.forward=target;
    state.entered=starts.splice(0);
    if(animated && !state.entered.includes(target+size-1)) throw Error(filter+' falta el revelado de entrada');
    back.click();
    await wait(()=>at(Math.max(0,target-size)) && ready(),filter+' retroceso');
    state.returned=starts.splice(0);
    if(animated && !state.returned.includes(Math.max(0,target-size))) throw Error(filter+' falta el revelado de regreso');
    list.addEventListener('animationcancel',e=>{if(e.animationName==='expose') state.cancels++;});
    for(let i=0;i<6;i++) {
      jump('#vision');
      await pause(100);
      // Mobile Safari can commit a scroll after the timer, especially at low frame rates.
      await wait(()=>list.getBoundingClientRect().bottom < -8,filter+' sigue en pantalla');
      jump('#retratos');
      await pause(90);
      await wait(()=>list.getBoundingClientRect().top>=0 && list.getBoundingClientRect().top<innerHeight,
        filter+' no volvió a pantalla');
      state.returns++;
    }
    await wait(ready,filter+' portadas al volver');
    await wait(()=>+getComputedStyle(heading).opacity===1,filter+' título al volver');
    cancelAnimationFrame(frame);
    heading.removeEventListener('animationcancel',interrupted);
    state.visible=visible().length;
    if(state.cancels) throw Error(filter+' revelado interrumpido');
  }
  async function checkSeries() {
    const {photos, portraitSeries} = window.AYACX_CONFIG;
    const series = result.series = [];
    $('[data-filter="retrato"]').click();
    await wait(()=>!$('#gallery[aria-busy]') && $('.album-list'),'Volver a Retratos');
    $('.album-cover').click();
    const at = id => location.hash === '#retratos/'+id && !$('#gallery[aria-busy]');
    const advance = n => {
      for(let i=0; i<Math.abs(n); i++) document.querySelectorAll('.archive-bar .series-control')[n<0?0:1].click();
    };
    await wait(()=>at(portraitSeries[0].id),'Abrir retratos');
    for (const [steps,id] of [[1,'complicidad'],[4,'umbral'],[1,'contraste-blanco'],[1,'pasillo-claro'],[-1,'contraste-blanco']]) {
      advance(steps);
      await wait(()=>at(id),'Cambio a '+id);
      const shots=photos.filter(f=>f.category==='retrato' && f.series===id);
      const index=portraitSeries.findIndex(s=>s.id===id);
      const images=Array.from(document.querySelectorAll('.series-grid img'));
      if ($('#series-title').textContent!==portraitSeries[index].title ||
          $('.series-position').textContent!==(index+1)+' / '+portraitSeries.length ||
          images.length!==shots.length || $('.series-grid .photo-outgoing')) throw Error('Serie cruzada '+id);
      for(const [i,img] of images.entries()) {
        const urls=shots[i].srcset.split(',').map(s=>new URL(s.trim().split(' ')[0],location.href).href);
        img.parentElement.scrollIntoView({behavior:'instant',block:'center'});
        await wait(()=>img.complete && img.naturalWidth && urls.includes(img.currentSrc) &&
          +getComputedStyle(img).opacity===1 && getComputedStyle(img).clipPath==='none',id+' foto '+i);
      }
      series.push(id);
    }
    $('.series-back').click();
    await wait(()=>$('.album-cover'),'Salir de la serie');
  }
  document.addEventListener('DOMContentLoaded', async () => {
    try {
      await wait(()=>$('#orbital-art')?.dataset.renderer, 'Portada');
      result.cover=$('#orbital-art').dataset.renderer;
      if(result.cover==='webgl') {
        if(!$('#orbital-art.webgl-ready #orbital-canvas')?.width) throw Error('Órbita');
      } else if($('#orbital-art').dataset.rendererReason!=='unsupported') {
        throw Error('No se pudo dibujar la escena orbital');
      } else {
        const bg=getComputedStyle($('.orbital-scene')).backgroundImage;
        if(!bg.includes('orbital.png')) throw Error('Órbita sin WebGL');
        const frame=new Image();
        frame.src=bg.slice(4,-1).replace(/["']/g,'');
        await frame.decode();
      }
      if (document.documentElement.scrollWidth>innerWidth+1) throw Error('Ancho de portada');
      await wait(()=>$('#contact-strip .photo-open img')?.naturalWidth,'Cinta');
      await wait(()=>intro.frames && (document.body.dataset.motion==='off' || intro.ends>=3),'Entrada del título');
      measuring=false;
      if (intro.reversals || intro.fontSwaps || intro.starts!==intro.ends) throw Error('Parpadeo del título');
      await fetch('/cover-ready');
      $('#contact-strip .photo-open').click();
      await wait(()=>$('#lightbox-image')?.naturalWidth,'Original');
      if ($('#lightbox-image').src!==$('#lightbox-original').href) throw Error('Foto distinta');
      await wait(()=>$('#orbital-art').dataset.animated==='false','Pausa bajo la galería');
      const first=$('#lightbox-image').src;
      const viewer=result.viewer={frames:0,blank:0,layers:0,fades:0};
      const countFade=e=>{if(e.target.matches('.viewer-outgoing')) viewer.fades++;};
      const media=$('#lightbox-media');
      media.addEventListener('animationstart',countFade);
      let sampleId,lastFrame;
      const intervals=[];
      function sampleViewer(now) {
        if(lastFrame) intervals.push(now-lastFrame);
        lastFrame=now;
        const photos=Array.from(media.querySelectorAll('img'));
        viewer.frames++;
        viewer.layers=Math.max(viewer.layers,photos.length);
        if(!photos.some(img=>img.naturalWidth && img.clientWidth && +getComputedStyle(img).opacity===1)) viewer.blank++;
        sampleId=requestAnimationFrame(sampleViewer);
      }
      sampleViewer();
      $('#lightbox-next').click();
      await wait(()=>$('#lightbox-original').href!==first,'Cambio de fotografía');
      for (const dir of ['next','prev','prev']) {
        $('#lightbox-'+dir).click();
        await pause(45);
      }
      await wait(()=>$('#lightbox-image')?.src===first && !$('.viewer-outgoing'),'Regreso al original');
      cancelAnimationFrame(sampleId);
      intervals.sort((a,b)=>a-b);
      viewer.medianMs=Math.round(intervals[Math.floor(intervals.length/2)]);
      viewer.p95Ms=Math.round(intervals[Math.floor(intervals.length*.95)]);
      media.removeEventListener('animationstart',countFade);
      if(viewer.blank || viewer.layers>2 || (document.body.dataset.motion==='on' && !viewer.fades)) throw Error('Fundido del visor');
      $('#lightbox-close').click();
      await wait(()=>!$('dialog[open]'),'Cerrar foto');
      result.rails=[];
      for(const category of ['retrato','evento']) await checkCovers(category);
      await checkSeries();
      for(const plan of document.querySelectorAll('.service-card')) {
        const price=plan.querySelector('.service-price');
        if(plan.open || getComputedStyle(price).visibility!=='hidden') throw Error('Precio abierto '+plan.id);
        plan.querySelector('summary').click();
        if(!plan.open || getComputedStyle(price).visibility!=='visible') throw Error('Precio oculto '+plan.id);
        plan.open=false;
      }
      if (reveals.unloaded || reveals.flashes ||
          (document.body.dataset.motion==='on' && !reveals.starts)) throw Error('Revelado de fotografías');
      $('#service-filters button:nth-child(2)').click();
      $('#contacto').scrollIntoView({behavior:'instant'});
      if ($('#contact-topics') || !decodeURIComponent($('#contact-link').href).includes('cobertura de un evento'))
        throw Error('Acciones de contacto');
      await wait(()=>+getComputedStyle($('.contact-copy')).opacity===1,'Título de contacto');
      await wait(()=>['webgl','poster'].includes($('#oni').dataset.renderer),'Oni');
      result.contact=$('#oni').dataset.renderer;
      $('#email-link').click();
      const loading=$('#inquiry select');
      if (!loading.disabled || loading.value!=='Evento' || !$('#inquiry textarea').disabled ||
          !$('#inquiry [name=subject]').disabled || !$('#inquiry-reset').disabled ||
          !$('#inquiry [type=submit]').disabled) throw Error('Edición antes de recibir las plantillas');
      await wait(()=>$('#inquiry[open] select').value==='Evento' && $('#inquiry textarea').value.includes('evento'),'Plantilla');
      const form=$('#inquiry-form'), {session:select,subject,message}=form.elements;
      const draft='Un evento en Quito el 15 de abril';
      subject.value='Mi consulta';
      message.value=draft;
      const change=value=>{select.value=value;select.dispatchEvent(new Event('change'));};
      const subjects=new Set();
      for (const [topic,keyword] of [
        ['Retrato','retrato'],['Fotografía artística','conceptual'],['Proyecto comercial','marca'],
        ['Colaboración creativa','colaboración'],['Otra idea','portafolio']
      ]) {
        change(topic);
        if (!message.value.startsWith('¡Hola, Anthony!') || !message.value.includes(keyword) || !subject.value)
          throw Error(topic);
        subjects.add(subject.value);
      }
      change('Evento');
      if (message.value!==draft || subject.value!=='Mi consulta') throw Error('Borrador');
      $('#inquiry-blank').click();
      if(message.value || subject.value) throw Error('Vaciar');
      change('Retrato');
      change('Evento');
      if(message.value || subject.value || $('#inquiry-undo').hidden) throw Error('Vacío por categoría');
      $('#inquiry-reset').click();
      if(!message.value.includes('evento')) throw Error('Restaurar');
      subjects.add(subject.value);
      if (subjects.size!==6) throw Error('Asuntos distintos');
      $('#inquiry-undo').click();
      if (message.value!==draft || subject.value!=='Mi consulta') throw Error('Deshacer');
      result.templates=subjects.size;
      form.elements.namedItem('name').value='Prueba local';
      form.elements.email.value='prueba@example.com';
      form.requestSubmit();
      if ($('#inquiry-review').hidden) throw Error('Revisar');
      $('#inquiry-edit').click();
      form.requestSubmit();
      $('#inquiry-close').click();
      await wait(()=>!$('dialog[open]') && $('#inquiry-review').hidden,'Cancelar revisión');
      $('#email-link').click();
      await wait(()=>!select.disabled && message.value===draft && subject.value==='Mi consulta','Reabrir');
      $('#inquiry-close').click();
      await wait(()=>!$('dialog[open]'),'Cerrar formulario');
      if(!$('#contact-link').href.startsWith('https://wa.me/')) throw Error('WhatsApp');
      const urls=performance.getEntriesByType('resource').map(e=>new URL(e.name));
      result.external=urls.filter(u=>/^https?:$/.test(u.protocol) && u.origin!==location.origin).length;
      result.sends=urls.filter(u=>u.pathname==='/api/contacto').length;
      result.ok=!result.errors.length && !result.external && !result.sends;
    }catch(e){result.errors.push(String(e));}
    await fetch('/result',{method:'POST',body:JSON.stringify(result)});
  });
})();
