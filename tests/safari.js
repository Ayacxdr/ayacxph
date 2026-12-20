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
      await fetch('/cover-ready');
      $('#contact-strip .photo-open').click();
      await wait(()=>$('#lightbox-image')?.naturalWidth,'Original');
      if ($('#lightbox-image').src!==$('#lightbox-original').href) throw Error('Foto distinta');
      await wait(()=>$('#orbital-art').dataset.animated==='false','Pausa bajo la galería');
      $('#lightbox-close').click();
      await wait(()=>!$('dialog[open]'),'Cerrar foto');
      $('#service-filters button:nth-child(2)').click();
      $('#contacto').scrollIntoView({behavior:'instant'});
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
