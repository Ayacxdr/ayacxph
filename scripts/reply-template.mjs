// Local export only. There is no endpoint for sending mail to arbitrary addresses.
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { escape, mailFrame, logoId } from '../worker/mail-frame.js';
import logo from '../worker/logo.js';

const portfolio = 'https://ayacxph.com/#portafolio';
export const subject = 'Sobre tu proyecto fotográfico';
const intro = 'Gracias por escribirme y por pensar en mí para tu proyecto.';
const question = 'Me encantaría conocer un poco más de tu idea. ¿Qué te gustaría que cuenten las fotos?';
const greeting = '¡Hola!';

export const html = mailFrame({
  heading: 'Tu consulta', kicker: 'FOTOGRAFÍA DE AUTOR', corner: 'QUITO · EC',
  inner: `  <p style="margin:0 0 14px;font:bold 21px/1.3 Arial,sans-serif;color:#111216">${escape(greeting)}</p>
  <div dir="auto" style="font:16px/1.65 Arial,sans-serif;color:#33373d">
    <p style="margin:0 0 15px">${escape(intro)}</p>
    <p style="margin:0 0 24px">${escape(question)}</p>
  </div>
  <div style="border-top:1px solid #dfe1e4;padding-top:22px">
    <p style="font:bold 18px/1.4 Arial,sans-serif;letter-spacing:-.4px;margin:0;color:#111216">Anthony Yaguana</p>
    <p style="font:14px/1.6 Arial,sans-serif;margin:1px 0 0;color:#575c64">Fotógrafo · AYACX PH</p>
  </div>
  <a href="${portfolio}" style="margin-top:21px;display:inline-block;background:#111216;color:#fff;border-radius:30px;padding:15px 22px;font:bold 15px/20px Arial,sans-serif;text-decoration:none">Ver portafolio &nbsp;↗</a>`,
  footer: '<strong style="color:#202328">ayacxph.com</strong> &nbsp;·&nbsp; Quito, Ecuador',
});

export const text = [
  greeting, intro, question, 'Anthony Yaguana\nFotógrafo · AYACX PH', 'Ver portafolio\n' + portfolio, 'Quito, Ecuador',
].join('\n\n');

// Keep the PNG local, with a matching Content-ID. Data URLs are for preview only.
const encode = value => Buffer.from(value,'utf8').toString('base64');
const wrap = value => value.match(/.{1,76}/g).join('\r\n');
export function eml() {
  return [
    'X-Unsent: 1', 'Subject: =?UTF-8?B?' + encode(subject) + '?=', 'MIME-Version: 1.0',
    'Content-Type: multipart/related; boundary="ay-related"', '',
    '--ay-related', 'Content-Type: multipart/alternative; boundary="ay-alternative"', '',
    '--ay-alternative', 'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64', '', wrap(encode(text.replaceAll('\n','\r\n'))),
    '--ay-alternative', 'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64', '', wrap(encode(html.replaceAll('\n','\r\n'))),
    '--ay-alternative--', '',
    '--ay-related', 'Content-Type: image/png; name="AY.png"',
    'Content-ID: <' + logoId + '>', 'Content-Disposition: inline; filename="AY.png"',
    'Content-Transfer-Encoding: base64', '', wrap(logo), '--ay-related--', '',
  ].join('\r\n');
}

export function preview() {
  return html.replace('cid:' + logoId, 'data:image/png;base64,' + logo)
    .replace('<head>', '<head><title>AYACX PH · Tu consulta</title>');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const folder = process.argv[2];
  if (!folder) throw Error('Indica una carpeta de salida para la plantilla.');
  const path = resolve(folder);
  await mkdir(path,{recursive:true});
  for (const [ext,body] of [['eml',eml()],['html',preview()]]) {
    await writeFile(join(path,'Plantilla-AYACX-PH.' + ext),body, {flag:'wx'});
  }
}
