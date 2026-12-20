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
      $('#contact-strip .photo-open').click();
      await wait(()=>$('#lightbox-image')?.naturalWidth,'Original');
      if ($('#lightbox-image').src!==$('#lightbox-original').href) throw Error('Foto distinta');
      $('#lightbox-close').click();
      await wait(()=>!$('dialog[open]'),'Cerrar foto');
      $('#service-filters button:nth-child(2)').click();
      $('#contacto').scrollIntoView({behavior:'instant'});
      await wait(()=>['webgl','poster'].includes($('#oni').dataset.renderer),'Oni');
      result.contact=$('#oni').dataset.renderer;
      $('#email-link').click();
      await wait(()=>$('#inquiry[open] select').value==='Evento' && $('#inquiry textarea').value.includes('evento'),'Plantilla');
      const select=$('#inquiry select'), message=$('#inquiry textarea');
      message.value='Texto de prueba';
      const change=value=>{select.value=value;select.dispatchEvent(new Event('change'));};
      change('Colaboración creativa');
      if(!message.value.includes('colaboración')) throw Error('Colaboración');
      change('Evento');
      if(message.value!=='Texto de prueba') throw Error('Borrador');
      $('#inquiry-blank').click();
      if(message.value) throw Error('Vaciar');
      $('#inquiry-reset').click();
      if(!message.value.includes('evento')) throw Error('Restaurar');
      $('#inquiry-close').click();
      await wait(()=>!$('dialog[open]'),'Cerrar formulario');
      if(!$('#contact-link').href.startsWith('https://wa.me/')) throw Error('WhatsApp');
      result.ok=!result.errors.length;
    }catch(e){result.errors.push(String(e));}
    await fetch('/result',{method:'POST',body:JSON.stringify(result)});
  });
})();
