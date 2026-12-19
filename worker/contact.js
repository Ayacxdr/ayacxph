import { validate } from '../dist/inquiry.js';

const recipient = 'ayacx75@gmail.com';
const sender = 'contacto@avisos.ayacxph.com';
const subject = 'Nueva solicitud de fotografía | AYACX PH';
const response = status => Response.json({sent:status===200}, {
  status, headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'},
});

// Reject oversized requests even when no Content-Length was supplied.
async function read(request) {
  const reader = request.body.getReader();
  const bytes = new Uint8Array(16384);
  let length = 0;
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    if (length + value.length > bytes.length) {
      await reader.cancel();
      return null;
    }
    bytes.set(value,length);
    length += value.length;
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
}

function compose(data) {
  const date = new Intl.DateTimeFormat('es-EC',{
    dateStyle:'long', timeStyle:'short', timeZone:'America/Guayaquil',
  }).format(new Date());
  return {
    to: recipient, from: sender, replyTo:data.email, subject,
    text: [
      'Cliente: '+data.name,
      'Correo: '+data.email,
      'Teléfono: '+(data.phone || 'Sin indicar'),
      'Tipo de sesión: '+data.session,
      'Asunto: '+data.subject,
      'Fecha de recepción: '+date+' (Quito)',
      'Procedencia: formulario de contacto de AYACX PH',
      '', 'Mensaje:', data.message,
    ].join('\n'),
  };
}

// Short-lived, local edge receipts contain only a success bit. Personal data
// never goes into the URL, logs or cached response. A retry after a lost reply
// can reuse a confirmed receipt without sending another email.
async function deliver(data, env, origin) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(data)));
  const key = origin+'/api/contacto/recibo/'+Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  const cache = caches.default;
  if (await cache.match(key)) return response(200);
  if (!(await env.RETRIES.limit({key})).success) return response(429);
  const result = await env.EMAIL.send(compose(data));
  if (!result?.messageId) return response(502);
  await cache.put(key,new Response('ok',{headers:{'Cache-Control':'public, max-age=300'}})).catch(()=>{});
  return response(200);
}

export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/contacto') return new Response(null,{status:404});
    if (request.method !== 'POST') return response(405);
    if (url.origin !== 'https://ayacxph.com' || request.headers.get('Origin') !== url.origin) return response(403);
    if (!/^application\/json\s*(;|$)/i.test(request.headers.get('Content-Type')||'')) return response(415);
    if (Number(request.headers.get('Content-Length')) > 16384) return response(413);
    if (!env.EMAIL) return response(503);
    try {
      const ip = request.headers.get('CF-Connecting-IP');
      if (!ip || !(await env.INQUIRIES.limit({key:ip})).success) return response(429);
      let fields;
      try { fields = await read(request); } catch { return response(400); }
      if (fields?.website !== '') return response(400);
      const {data} = validate(fields);
      if (!data) return response(400);
      return await deliver(data,env,url.origin);
    } catch {
      return response(502);
    }
  }
};
