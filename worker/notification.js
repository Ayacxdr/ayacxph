import logoBase64 from './logo.js';

// The Workers binding sent a string as literal text in the PNG MIME part.
// Decode the bundled asset once and give each send its own binary payload.
const logo = Uint8Array.from(atob(logoBase64), c => c.charCodeAt(0));

const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
const escape = text => text.replace(/[&<>"']/g, c => entities[c]);
const logoId = 'ay-monograma@avisos.ayacxph.com';
const stamp = new Intl.DateTimeFormat('es-EC', {
  dateStyle:'long', timeStyle:'short', timeZone:'America/Guayaquil',
});

// Use inline styles and a fluid table for Gmail, Outlook and mobile clients.
// Keep the wordmark, address and message readable even with images disabled.
function layout(data, date, ref) {
  const name = escape(data.name);
  const subject = escape(data.subject);
  const message = escape(data.message).replace(/\r\n?|\n|[\u2028\u2029]/g,'<br>');
  const address = encodeURIComponent(data.email).replace('%40','@');
  const link = 'color:#18191d;text-decoration:underline;text-underline-offset:3px';
  const phone = data.phone
    ? `<br><a href="tel:${data.phone.replace(/[^+0-9]/g,'')}" style="${link}">${escape(data.phone)}</a>`
    : '';
  const label = 'font:700 11px/16px Arial,sans-serif;letter-spacing:2px';
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eceef0;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${name} · ${subject}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eceef0"><tr>
<td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;table-layout:fixed;text-align:left;background:#ffffff;color:#111216;border-radius:16px;overflow:hidden">
<tr><td bgcolor="#08090b" style="color:#fff;padding:25px 6% 30px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
    <td width="44"><img src="cid:${logoId}" alt="AY" width="38" height="38" style="display:block;border:0"></td>
    <td style="color:#fff;font:bold 18px Arial,sans-serif;letter-spacing:-1px">AYACX <span style="color:#c5c7cb;font-size:12px;letter-spacing:0">PH</span></td>
    <td align="right" style="color:#b9bec5;font:12px monospace">#${ref}</td>
  </tr></table>
  <p style="margin:32px 0 8px;color:#bec2c8;${label}">NUEVA CONSULTA</p>
  <h1 style="font:bold 34px/1.09 Arial,sans-serif;letter-spacing:-1.4px;margin:0;color:#fff">${escape(data.session)}</h1>
</td></tr>
<tr><td style="padding:26px 6% 24px;overflow-wrap:anywhere;word-break:break-word">
  <p style="margin:0 0 7px;color:#60656d;${label}">CONTACTO</p>
  <h2 dir="auto" style="font:bold 23px/1.25 Arial,sans-serif;letter-spacing:-.6px;margin:0 0 7px">${name}</h2>
  <p style="margin:0;font:16px/1.65 Arial,sans-serif"><a style="${link}" href="mailto:${address}">${escape(data.email)}</a>${phone}</p>
  <div style="border-top:1px solid #dfe1e4;margin:23px 0"></div>
  <p style="margin:0 0 8px;color:#60656d;${label}">MENSAJE</p>
  <h2 dir="auto" style="margin:0 0 12px;font:bold 20px/1.3 Arial,sans-serif;letter-spacing:-.4px">${subject}</h2>
  <div dir="auto" style="font:16px/1.6 Arial,sans-serif;color:#33373d">${message}</div>
  <a href="mailto:${address}" style="margin-top:25px;display:inline-block;background:#111216;color:#fff;border-radius:30px;padding:15px 22px;font:bold 15px/20px Arial,sans-serif;text-decoration:none">Responder por correo &nbsp;↗</a>
</td></tr>
<tr><td bgcolor="#f7f7f8" style="padding:17px 6%;font:13px/1.6 Arial,sans-serif;color:#575c64">
  <a href="https://ayacxph.com/#contacto" style="color:#202328;text-decoration:none;font-weight:bold">ayacxph.com</a> &nbsp;·&nbsp; Quito, Ecuador<br>${escape(date)}
</td></tr>
</table></td></tr></table></body></html>`;
}

export function compose(data) {
  const date = stamp.format(new Date());
  // Keep separate clients out of the same conversation. No free-form input
  // is copied into the subject, only a validated category and a reference.
  const ref = crypto.randomUUID().slice(0,8).toUpperCase();
  return {
    to:'ayacx75@gmail.com',
    from:{name:'AYACX PH', email:'contacto@avisos.ayacxph.com'},
    replyTo:data.email,
    subject:`Nueva solicitud de fotografía | AYACX PH · ${data.session} #${ref}`,
    headers:{'X-Priority':'1', 'X-MSMail-Priority':'High'},
    text:[
      `AYACX PH · ${data.session} #${ref}`, '',
      'Cliente: '+data.name, 'Correo: '+data.email, 'Teléfono: '+(data.phone || 'Sin indicar'),
      '', 'Asunto: '+data.subject, '', data.message, '',
      'Formulario de ayacxph.com · '+date+' (Quito, Ecuador)',
    ].join('\n'),
    html:layout(data,date,ref),
    attachments:[{filename:'ayacx-ph.png', type:'image/png', disposition:'inline', contentId:logoId, content:logo.slice()}],
  };
}
