// Both forms of mail use the same table layout and CID logo. Inner and footer
// are rendered by the caller, which must escape all free-form values.
const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
export const escape = text => text.replace(/[&<>"']/g, c => entities[c]);
export const logoId = 'ay-monograma@avisos.ayacxph.com';
export const label = 'font:700 11px/16px Arial,sans-serif;letter-spacing:2px';

export function mailFrame({heading, kicker, corner, preheader = '', inner, footer}) {
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#eceef0;font-family:Arial,Helvetica,sans-serif">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escape(preheader)}</div>` : ''}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eceef0"><tr>
<td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;table-layout:fixed;text-align:left;background:#ffffff;color:#111216;border-radius:16px;overflow:hidden">
<tr><td bgcolor="#08090b" style="color:#fff;padding:25px 6% 30px">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
    <td width="44"><img src="cid:${logoId}" alt="AY" width="38" height="38" style="display:block;border:0"></td>
    <td style="color:#fff;font:bold 18px Arial,sans-serif;letter-spacing:-1px">AYACX <span style="color:#c5c7cb;font-size:12px;letter-spacing:0">PH</span></td>
    <td align="right" style="color:#b9bec5;font:12px monospace">${escape(corner)}</td>
  </tr></table>
  <p style="margin:32px 0 8px;color:#bec2c8;${label}">${escape(kicker)}</p>
  <h1 style="font:bold 34px/1.09 Arial,sans-serif;letter-spacing:-1.4px;margin:0;color:#fff">${escape(heading)}</h1>
</td></tr>
<tr><td style="padding:26px 6% 24px;overflow-wrap:anywhere;word-break:break-word">
${inner}
</td></tr>
<tr><td bgcolor="#f7f7f8" style="padding:17px 6%;font:13px/1.6 Arial,sans-serif;color:#575c64">
${footer}
</td></tr>
</table></td></tr></table></body></html>`;
}
