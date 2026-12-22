// cf's directory build writes the assets-only Build Output v1. Attach only
// the contact modules in the Worker bundle, outside the public assets.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import logo from '../worker/logo.js';

const base = '.cloudflare/output/v1/workers/default';
const config = join(base,'worker.config.json');
const worker = JSON.parse(await readFile(config,'utf8'));
const live = worker.name === 'ayacxph';
if ((!live && worker.name !== 'ayacxph-prueba') || !worker.assets) {
  throw Error('Se esperaba el paquete estático recién generado de AYACX PH.');
}
const bundle = join(base,'bundle');
await mkdir(bundle,{recursive:true});
const source = await readFile('worker/contact.js','utf8');
await writeFile(join(bundle,'index.js'),source.replace('../dist/inquiry.js','./inquiry.js'));
await copyFile('dist/inquiry.js',join(bundle,'inquiry.js'));
await copyFile('worker/notification.js',join(bundle,'notification.js'));
await copyFile('worker/mail-frame.js',join(bundle,'mail-frame.js'));
await writeFile(join(bundle,'logo.js'),`export default ${JSON.stringify(logo)};\n`);
worker.manifest = {type:'complete',mainModule:'index.js',modules:{
  'index.js':{type:'esm'}, 'inquiry.js':{type:'esm'},
  'notification.js':{type:'esm'}, 'mail-frame.js':{type:'esm'}, 'logo.js':{type:'esm'},
}};
worker.assets.runWorkerFirst = ['/api/contacto'];
worker.env = {
  INQUIRIES: { type:'rate-limit', namespace:'4911', simple:{limit:6,period:60} },
  RETRIES: { type:'rate-limit', namespace:'4912', simple:{limit:1,period:10} },
};
if (live && process.argv.includes('--email')) {
  worker.env.EMAIL = {
    type:'send-email',
    destinationAddress:'ayacx75@gmail.com',
    allowedSenderAddresses:['contacto@avisos.ayacxph.com'],
  };
}
await writeFile(config,JSON.stringify(worker));
