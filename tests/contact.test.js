import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../worker/contact.js';
import {compose} from '../worker/notification.js';
import {eml, html, preview, text} from '../scripts/reply-template.mjs';
import {logoId} from '../worker/mail-frame.js';
import {templates, validate} from '../dist/inquiry.js';

const origin='https://ayacxph.com';

test('la plantilla conservará el logo AY y un solo enlace directo al portafolio',()=>{
  assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),[origin+'/#portafolio']);
  assert.deepEqual([...html.matchAll(/src="([^"]+)"/g)].map(m=>m[1]),['cid:'+logoId]);
  for(const content of [html,text]){
    assert.ok(content.includes('Anthony Yaguana') && content.includes('AYACX PH'));
    assert.ok(content.includes('¿Qué te gustaría que cuenten las fotos?'));
    assert.doesNotMatch(content,/ayacx75@|mailto:|tel:|<script|<form|<iframe/i);
  }
  assert.match(preview(),/src="data:image\/png;base64,iVBOR/);
  assert.doesNotMatch(preview(), /src="cid:/);
});

test('el archivo de respaldo es un borrador sin destinatarios y con las dos versiones del mensaje',()=>{
  const raw=eml();
  assert.match(raw,/^X-Unsent: 1\r\n/);
  assert.doesNotMatch(raw,/^(?:To|Cc|Bcc|From|Reply-To):/im);
  assert.ok(raw.includes('Content-ID: <'+logoId+'>'));
  const blocks=[...raw.matchAll(/Content-Transfer-Encoding: base64\r\n\r\n([A-Za-z0-9+/=\r\n]+)\r\n--/g)];
  assert.equal(blocks.length,3);
  const [plain,body,logo]=blocks.map(m=>Buffer.from(m[1],'base64'));
  assert.equal(plain.toString().replaceAll('\r',''),text);
  assert.equal(body.toString().replaceAll('\r',''),html);
  assert.deepEqual(logo,readFileSync(new URL('../dist/favicon.png',import.meta.url)));
});
const sample={name:'Prueba local',email:'foto@example.com',phone:'',session:'Evento',
  subject:'Una sesión de fotos',message:'Cuéntame más sobre tu trabajo.',website:''};
const receipts=new Map();
globalThis.caches={default:{
  match: async key=>receipts.get(key),
  put:async(key,value)=>receipts.set(key,value)
}};
function post(env, change={}, options={}) {
  return worker.fetch(new Request(origin+'/api/contacto',{
    method:'POST',
    headers:{Origin:origin,'CF-Connecting-IP':'192.0.2.1','Content-Type':'application/json'},
    body:JSON.stringify({...sample,...change}), ...options,
  }),env);
}
const allow={limit:async()=>({success:true})};
const deny={limit:async()=>({success:false})};
const env={INQUIRIES:allow,RETRIES:allow,EMAIL:{send:async()=>{throw Error('offline')}}};

test('las seis consultas y sus plantillas son válidas para el Worker', () => {
  assert.deepEqual([...templates.keys()], ['Retrato','Evento','Fotografía artística',
    'Proyecto comercial','Colaboración creativa','Otra idea']);
  for (const [session, draft] of templates) {
    const request={...sample,...draft,session};
    const {data}=validate(request);
    assert.equal(data.session,session);
    assert.equal(data.subject,draft.subject);
    assert.equal(data.message,draft.message);
    assert.ok(data.message.startsWith('¡Hola, Anthony!'));
  }
});

test('rechaza entradas inválidas antes de enviar',async()=>{
  for(const fields of [{website:'spam'},{email:'test@example.com\r\nBcc: foo@example.com'},
    {name:'  '},{email:'invalid'},{session:'otro'},{subject:'a\nb'},{message:' '},
    {phone:'555'},{phone:'x'.repeat(29)},{message:'A'.repeat(2501)}]){
    assert.equal((await post(env,fields)).status,400);
  }
  assert.equal((await post(env,{}, {headers:{Origin:'https://example.com'}})).status,403);
  assert.equal((await post(env,{}, {headers:{Origin:origin}})).status,415);
  assert.equal((await post(env,{}, {headers:{Origin:origin,'Content-Type':'application/json','Content-Length':'18000'}})).status,413);
  assert.equal((await post(env,{}, {body:'{'})).status,400);
  assert.equal((await worker.fetch(new Request(origin+'/api/contacto'),env)).status,405);
  assert.equal((await worker.fetch(new Request(origin+'/otra'),env)).status,404);
});
test('el proveedor debe aceptar el envío',async()=>{
  for (const [options,status] of [[{EMAIL:null},503],[{INQUIRIES:deny},429],[{RETRIES:deny},429],[{},502],[{EMAIL:{send:async()=>({})}},502]]) {
    const res=await post({...env,...options});
    assert.equal(res.status,status);
    assert.deepEqual(await res.json(),{sent:false});
  }
});
test('el correo incluye prioridad, logo AY local, contenido accesible y respuesta al visitante',()=>{
  const mail=compose(sample);
  assert.deepEqual(mail.from,{name:'AYACX PH',email:'contacto@avisos.ayacxph.com'});
  assert.equal(mail.headers['X-Priority'],'1');
  assert.ok(!('Importance' in mail.headers));
  assert.ok(mail.html.includes('mailto:'+sample.email));
  assert.ok(mail.text.includes(sample.subject) && mail.html.includes(sample.subject));
  assert.match(mail.text,/Sin indicar/);
  assert.doesNotMatch(mail.html,/tel:|<img[^>]+src="https?:/);
  const [image]=mail.attachments;
  assert.equal(image.disposition,'inline');
  assert.equal(image.type,'image/png');
  assert.ok(mail.html.includes('src="cid:'+image.contentId+'"'));
  assert.ok(image.content instanceof Uint8Array, 'El adjunto debe contener los bytes del PNG');
  assert.deepEqual(Buffer.from(image.content),readFileSync(new URL('../dist/favicon.png',import.meta.url)));
  assert.notEqual(compose(sample).subject,mail.subject);
});

test('cada entrega recibe bytes PNG independientes incluso si el proveedor transfiere el adjunto',()=>{
  const first=compose(sample).attachments[0].content;
  structuredClone(first,{transfer:[first.buffer]});
  const next=compose(sample).attachments[0].content;
  assert.equal(Buffer.from(next).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
});

test('los campos del visitante no se interpretan como HTML, enlaces inyectados ni cabeceras',()=>{
  const {data}=validate({...sample,name:'Ana & <Luis>',email:"o'neil+foto@example.org",
    message:'Primera línea\r\n<img src=x onerror="x">',phone:'+593 99 123 4567',subject:'<a href="x">ver</a>'});
  const mail=compose(data);
  assert.match(mail.html,/Ana &amp; &lt;Luis&gt;/);
  assert.match(mail.html,/Primera línea<br>&lt;img/);
  assert.match(mail.html,/href="tel:\+593991234567"/);
  assert.match(mail.html,/mailto:o'neil%2Bfoto@example\.org/);
  assert.ok(mail.html.includes('&lt;a href=&quot;x&quot;&gt;'));
  assert.ok(!mail.subject.includes(data.subject));
  assert.ok(mail.text.includes(data.message));
  assert.equal(mail.replyTo,data.email);
});

test('el destino es fijo y un reintento usa el recibo anterior',async()=>{
  let sent=0;
  const mail={...env,EMAIL:{send:async data=>{
    sent++;
    assert.equal(data.to,'ayacx75@gmail.com');
    assert.equal(data.replyTo,sample.email);
    assert.match(data.subject,/^Nueva solicitud de fotografía \| AYACX PH · Evento #[A-F0-9]{8}$/);
    assert.ok(data.html.includes(sample.message));
    assert.ok(data.text.includes(sample.message));
    return {messageId:'local-only'};
  }}};
  for(let i=0;i<2;i++)assert.deepEqual(await(await post(mail,{to:'other@example.org'})).json(),{sent:true});
  assert.equal(sent,1);
  assert.ok(![...receipts.keys()][0].includes(sample.email));
});
