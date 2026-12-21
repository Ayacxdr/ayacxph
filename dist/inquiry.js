// These drafts live only in the open page. The Worker uses the same allowed categories.
export const templates = new Map([
  ['Retrato', {
    subject: 'Sesión de retrato',
    message: '¡Hola, Anthony! Estoy interesado/a en realizar una sesión de retrato contigo. Me gustaría conocer tu disponibilidad, tarifas y más detalles sobre la experiencia fotográfica.',
  }],
  ['Evento', {
    subject: 'Cobertura de mi evento',
    message: '¡Hola, Anthony! Tengo un próximo evento y me gustaría contar con tus servicios fotográficos. Quisiera conocer tu disponibilidad y recibir información sobre tus paquetes.',
  }],
  ['Fotografía artística', {
    subject: 'Sesión fotográfica conceptual',
    message: '¡Hola, Anthony! Tengo una idea para una sesión fotográfica conceptual y me gustaría desarrollarla contigo. Quisiera conversar sobre la dirección artística y las posibilidades creativas.',
  }],
  ['Proyecto comercial', {
    subject: 'Fotografía para mi marca',
    message: '¡Hola, Anthony! Estoy interesado/a en desarrollar un proyecto fotográfico para mi marca. Me gustaría conocer tus servicios y conversar sobre una posible colaboración.',
  }],
  ['Colaboración creativa', {
    subject: 'Colaboración creativa',
    message: '¡Hola, Anthony! Me interesa tu trabajo y me gustaría proponerte una colaboración creativa. Creo que podríamos desarrollar algo interesante juntos.',
  }],
  ['Otra idea', {
    subject: 'Una idea para compartir',
    message: '¡Hola, Anthony! Me llamó la atención tu portafolio y tengo una idea que me gustaría compartir contigo. ¿Podemos conversar?',
  }],
]);

// Keep browser and Worker validation in sync. The Worker always validates again.
export function validate(fields) {
  const data = {};
  for (const [field, min, max] of [
    ['name',2,100], ['email',5,254], ['phone',0,28], ['session',1,40],
    ['subject',3,120], ['message',10,2500],
  ]) {
    const raw = fields?.[field];
    if (typeof raw !== 'string' || raw.length > max || raw.trim().length < min ||
        /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(raw) ||
        (field !== 'message' && /[\r\n\u2028\u2029]/.test(raw))) return {field};
    data[field] = raw.trim();
  }
  if (!templates.has(data.session)) return {field:'session'};
  if (!/^[A-Za-z0-9_+.'%-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,63}$/.test(data.email)
    || /(^\.|\.\.|\.@|@-|[-]\.|\.-)/.test(data.email)) return {field:'email'};
  if (data.phone && (!/^\+?[0-9 ().-]+$/.test(data.phone) || !/^\d{7,15}$/.test(data.phone.replace(/\D/g,'')))) return {field:'phone'};
  return {data};
}

export function setup(dialog) {
  const form = dialog.querySelector('form');
  const status = form.querySelector('[role=status]');
  const submit = form.querySelector('[type=submit]');
  const done = form.querySelector('#inquiry-done');
  const title = form.querySelector('#inquiry-title');
  const initialTitle = title.textContent;
  const fields = form.querySelectorAll('input,textarea,select');
  const {session,subject,message} = form.elements;
  const review = form.querySelector('#inquiry-review');
  const confirm = form.querySelector('#inquiry-confirm');
  const edit = form.querySelector('#inquiry-edit');
  const undo = form.querySelector('#inquiry-undo');
  const drafts = new Map();
  let pending = false, sent = false, prepared = null;
  const revisions = new Map();
  let selected, lastSelection;
  const snapshot = () => ({subject:subject.value, message:message.value});
  function fill(draft) {
    for (const field of [subject,message]) {
      field.value = draft[field.name];
      field.setCustomValidity('');
      if (document.body.dataset.motion === 'on' && !matchMedia('(prefers-reduced-motion: reduce)').matches)
        field.animate?.([{opacity:.56},{opacity:1}],{duration:200});
    }
    status.textContent = '';
  }
  function choose(topic) {
    if (selected) drafts.set(selected,snapshot());
    selected = templates.has(topic) ? topic : 'Otra idea';
    session.value = selected;
    fill(drafts.get(selected) || templates.get(selected));
    undo.hidden = !revisions.has(selected);
  }
  function replace(draft) {
    if (prepared || pending || sent) return;
    if (subject.value === draft.subject && message.value === draft.message) return;
    // Consecutive preset changes must never overwrite the last personal draft.
    if (!revisions.has(selected)) revisions.set(selected, snapshot());
    fill(draft);
    undo.hidden = false;
    subject.focus();
  }
  session.addEventListener('change', () => choose(session.value));
  form.querySelector('#inquiry-blank').onclick = () => replace({subject:'',message:''});
  form.querySelector('#inquiry-reset').onclick = () => replace(templates.get(selected));
  function clearUndo() {
    revisions.delete(selected);
    undo.hidden = true;
  }
  undo.onclick = () => {
    if (!revisions.has(selected) || prepared || pending || sent) return;
    fill(revisions.get(selected));
    clearUndo();
    subject.focus();
  };
  form.addEventListener('input', event => {
    event.target.setCustomValidity('');
    if (event.target===subject || event.target===message) clearUndo();
  });

  function reviewing(data) {
    prepared = data;
    form.dataset.stage = data ? 'review' : 'write';
    title.textContent = initialTitle;
    done.hidden = true;
    for (const field of fields) field.disabled = !!data;
    form.querySelector('.template-actions').hidden = !!data;
    review.hidden = !data;
    submit.hidden = !!data;
    submit.disabled = !!data;
    confirm.disabled = edit.disabled = false;
    confirm.textContent = 'Confirmar envío';
  }
  function cancelReview() {
    if (prepared && !pending) reviewing(null);
  }
  dialog.addEventListener('close', cancelReview);
  window.addEventListener('pagehide', cancelReview);
  edit.onclick = () => { reviewing(null); message.focus(); };
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!dialog.open || pending || sent || prepared) return;
    const fields = Object.fromEntries(new FormData(form));
    const {field} = validate(fields);
    if (field) {
      const input = form.elements.namedItem(field);
      input.setCustomValidity(field==='phone' ? 'Introduce de 7 a 15 dígitos.' : 'Revisa este campo y evita espacios en blanco al inicio y al final.');
      input.reportValidity();
      return;
    }
    status.textContent = '';
    reviewing(fields);
    edit.focus();
  });
  // Neither Enter in a field, changing a category nor closing the dialog sends mail.
  confirm.addEventListener('click', async event => {
    if (!event.isTrusted || !dialog.open || dialog.classList.contains('closing') ||
        review.hidden || !prepared || pending || sent) return;
    pending = confirm.disabled = edit.disabled = true;
    form.dataset.stage = 'sending';
    confirm.textContent = 'Enviando…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch('/api/contacto', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify(prepared), signal:controller.signal, credentials:'omit', redirect:'error',
      });
      if (!response.ok || (await response.json()).sent !== true) throw Error('delivery');
      sent = true;
      form.reset();
      drafts.clear();
      revisions.clear();
      selected = prepared = null;
      review.hidden = true;
      form.dataset.stage = 'sent';
      title.textContent = 'Mensaje enviado';
      done.hidden = false;
      status.textContent = '¡Gracias por escribirme! Me pondré en contacto contigo pronto.';
    } catch {
      reviewing(null);
      form.dataset.stage = 'error';
      status.textContent = 'No se pudo enviar tu mensaje. Por favor, inténtalo nuevamente. También puedes escribirme a ayacx75@gmail.com.';
    } finally {
      clearTimeout(timer);
      pending = false;
      if (dialog.open) status.focus();
    }
  });
  return {
    open(selection) {
      if (pending) return;
      reviewing(null);
      if (sent || !selected || selection !== lastSelection) choose(selection?.topic);
      sent = false;
      lastSelection = selection;
    },
  };
}
