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
  if (!['Retrato','Evento','Fotografía artística','Proyecto comercial','Otra idea'].includes(data.session)) return {field:'session'};
  if (!/^[A-Za-z0-9_+.'%-]{1,64}@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,63}$/.test(data.email)
    || /(^\.|\.\.|\.@|@-|[-]\.|\.-)/.test(data.email)) return {field:'email'};
  if (data.phone && (!/^\+?[0-9 ().-]+$/.test(data.phone) || !/^\d{7,15}$/.test(data.phone.replace(/\D/g,'')))) return {field:'phone'};
  return {data};
}

export function setup(dialog) {
  const form = dialog.querySelector('form');
  const status = form.querySelector('[role=status]');
  const submit = form.querySelector('[type=submit]');
  const fields = form.querySelectorAll('input,textarea,select');
  let pending = false;
  let sent = false;
  let lastTopic;
  const lock = value => {
    for (const field of fields) field.disabled = value;
    submit.disabled = value;
  };
  form.addEventListener('input', event => event.target.setCustomValidity(''));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || sent) return;
    const fields = Object.fromEntries(new FormData(form));
    const {field} = validate(fields);
    if (field) {
      const input = form.elements.namedItem(field);
      input.setCustomValidity(field==='phone' ? 'Introduce de 7 a 15 dígitos.' : 'Revisa este campo y evita espacios en blanco al inicio y al final.');
      input.reportValidity();
      return;
    }
    pending = true;
    lock(true);
    submit.textContent = 'Enviando mensaje…';
    status.textContent = '';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const response = await fetch('/api/contacto', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body:JSON.stringify(fields), signal:controller.signal, credentials:'omit', redirect:'error',
      });
      if (!response.ok || (await response.json()).sent !== true) throw Error('delivery');
      sent = true;
      form.reset();
      status.textContent = '¡Gracias por escribirme! Me pondré en contacto contigo pronto.';
      if (dialog.open) status.focus();
    } catch {
      status.textContent = 'No se pudo enviar tu mensaje. Por favor, inténtalo nuevamente. También puedes escribirme a ayacx75@gmail.com.';
    } finally {
      clearTimeout(timer);
      pending = false;
      submit.textContent = sent ? 'Mensaje enviado' : 'Enviar mensaje';
      lock(sent);
    }
  });
  return {
    open(topic) {
      if (pending) return;
      if (sent || !lastTopic) {
        status.textContent = '';
        submit.textContent = 'Enviar mensaje';
        lastTopic = null;
        sent = false;
      }
      lock(false);
      if (topic !== lastTopic) form.elements.session.value = topic;
      lastTopic = topic;
    }
  };
}
