import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/contact.js';
import {templates, validate} from '../dist/inquiry.js';

const origin='https://ayacxph.com';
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
test('el destino es fijo y un reintento usa el recibo anterior',async()=>{
  let sent=0;
  const mail={...env,EMAIL:{send:async data=>{
    sent++;
    assert.equal(data.to,'ayacx75@gmail.com');
    assert.equal(data.replyTo,sample.email);
    assert.equal(data.subject,'Nueva solicitud de fotografía | AYACX PH');
    assert.ok(data.text.includes(sample.message));
    return {messageId:'local-only'};
  }}};
  for(let i=0;i<2;i++)assert.deepEqual(await(await post(mail,{to:'other@example.org'})).json(),{sent:true});
  assert.equal(sent,1);
  assert.ok(![...receipts.keys()][0].includes(sample.email));
});
