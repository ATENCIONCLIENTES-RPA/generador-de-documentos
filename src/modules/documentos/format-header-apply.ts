// @ts-nocheck
// Actualiza el encabezado de formato de las plantillas de «Peticiones» al vigente:
//   · Comunicaciones (sin hoja de citación)  → FPSAC064
//   · Decisiones (primera hoja de citación)  → FPSAC058 en la hoja de citación
// Se reemplazan las tablas de formato (las que contienen «PROCESO ATENCIÓN CLIENTES» y
// «Código: FPSACxxx») tanto si están en el cuerpo como en un encabezado de Word. Si la
// plantilla no trae ninguna, se agrega el encabezado oficial. Nada más del documento cambia.
import { FORMAT_HEADERS } from './format-headers';

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const PR = 'http://schemas.openxmlformats.org/package/2006/relationships';
const RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
const HDR_CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml';
const NS_WRAP = 'xmlns:w="' + W + '" xmlns:r="' + RT + '" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';

const txt = (n) => Array.from(n.getElementsByTagNameNS(W, 't')).map((t) => t.textContent || '').join('');
const isFormat = (s) => /PROCESO\s*ATENCI[OÓ]N\s*CLIENTES/i.test(s) && /FPSAC\s*\d{3}/i.test(s);
const codeOf = (s) => { const m = s.replace(/\s+/g, '').match(/FPSAC(\d{3})/i); return m ? m[1] : ''; };
const kids = (el, name) => Array.from(el.childNodes).filter((n) => n.nodeType === 1 && n.namespaceURI === W && n.localName === name);
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function cleanTbl(code, rid) {
  const h = FORMAT_HEADERS['FPSAC' + code].hdr;
  let t = h.slice(h.indexOf('<w:tbl>'), h.lastIndexOf('</w:tbl>') + 8);
  t = t.replace(/\s(?:w14|wp14):\w+="[^"]*"/g, '').replace(/<a:extLst>[\s\S]*?<\/a:extLst>/g, '').replace(/r:embed="rId1"/g, 'r:embed="' + rid + '"');
  return t;
}
const cleanHdr = (code) => FORMAT_HEADERS['FPSAC' + code].hdr;

/* v83 · plantillas de terminación de contrato, suspensión, daños en electrodomésticos y cambio de uso:
   envío por correo electrónico → FPSAC069; envío por correo físico → FPSAC058. Solo cambia el encabezado. */
const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function esGrupoCitacion(name) { return /terminacion\s+(de(l)?\s+)?contrato|suspension|dan(o|os)\b.*electro|electrodomestic|cambio\s+de\s+uso/.test(sinTildes(name)); }
export function envioFisico(doc, name) {
  if (/fisic/.test(sinTildes(name))) return true;
  if (/correo/.test(sinTildes(name))) return false;
  const body = doc.getElementsByTagNameNS(W, 'body')[0]; let s = '';
  if (body) Array.from(body.childNodes).forEach((n) => { if (n.nodeType === 1) { const t = txt(n); if (!(n.localName === 'tbl' && isFormat(t))) s += t + '\n'; } });
  return /citaci[oó]n\s*para\s*notificaci[oó]n\s*personal/i.test(s);
}

/** Devuelve 'decision' | 'comunicacion'. */
export function formatKind(doc, name) {
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  let s = '';
  if (body) Array.from(body.childNodes).forEach((n) => { if (n.nodeType === 1) { const t = txt(n); if (!(n.localName === 'tbl' && isFormat(t))) s += t + '\n'; } });
  if (/citaci[oó]n\s*para\s*notificaci[oó]n\s*personal/i.test(s)) return 'decision';
  if (/decisi[oó]n/i.test(name || '') && !/comunicaci[oó]n/i.test(name || '')) return 'decision';
  return 'comunicacion';
}

const cache = new WeakMap();
export async function applyFormatHeaders(ZIP, blob, name) {
  if (cache.has(blob)) return cache.get(blob);
  const zip = await ZIP.loadAsync(await blob.arrayBuffer(), { checkCRC32: false });
  const P = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const S = (d) => new XMLSerializer().serializeToString(d);
  const docF = zip.file('word/document.xml'), relF = zip.file('word/_rels/document.xml.rels'), ctF = zip.file('[Content_Types].xml');
  if (!docF || !relF || !ctF) return { blob, info: null };
  const doc = P(await docF.async('string')), rels = P(await relF.async('string')), ct = P(await ctF.async('string'));
  if ([doc, rels, ct].some((d) => d.getElementsByTagName('parsererror').length)) return { blob, info: null };
  const grupo = esGrupoCitacion(name);
  const codGrupo = grupo ? (envioFisico(doc, name) ? '058' : '069') : '';
  const kind = grupo ? (codGrupo === '058' ? 'citacion-fisico' : 'citacion-correo') : formatKind(doc, name);
  const target = (code) => (grupo ? codGrupo : kind === 'comunicacion' ? '064' : (code === '058' ? '058' : ''));
  const info = { kind, inline: 0, headers: 0, added: false };
  const relEls = () => Array.from(rels.getElementsByTagNameNS(PR, 'Relationship'));
  const usedIds = new Set(relEls().map((r) => r.getAttribute('Id')));
  const newId = (base) => { let i = 1, id = base; while (usedIds.has(id)) id = base + (i++); usedIds.add(id); return id; };
  const addRel = (type, tgt) => { const r = rels.createElementNS(PR, 'Relationship'); const id = newId('rIdFmt'); r.setAttribute('Id', id); r.setAttribute('Type', RT + '/' + type); r.setAttribute('Target', tgt); rels.documentElement.appendChild(r); return id; };
  const media = {};
  const ensureMedia = (code) => { if (!media[code]) { media[code] = 'media/fpsac' + code + '_logo.jpeg'; zip.file('word/' + media[code], b64(FORMAT_HEADERS['FPSAC' + code].img)); } return media[code]; };
  const imgRid = {};
  const docImg = (code) => imgRid[code] || (imgRid[code] = addRel('image', ensureMedia(code)));

  // 1) Tablas de formato dentro del cuerpo
  const body = doc.getElementsByTagNameNS(W, 'body')[0];
  let found = false;
  kids(body, 'tbl').forEach((tb) => {
    const s = txt(tb); if (!isFormat(s)) return; found = true;
    const code = target(codeOf(s)); if (!code) return;
    const w = P('<w:document ' + NS_WRAP + '><w:body>' + cleanTbl(code, docImg(code)) + '</w:body></w:document>');
    const nt = doc.importNode(w.getElementsByTagNameNS(W, 'tbl')[0], true);
    body.replaceChild(nt, tb); info.inline++;
  });

  // 2) Encabezados de Word que contienen una tabla de formato
  const hdrRels = relEls().filter((r) => /\/header$/.test(r.getAttribute('Type') || ''));
  for (const r of hdrRels) {
    const part = 'word/' + (r.getAttribute('Target') || '').replace(/^\/?word\//, '').replace(/^\.\//, '');
    const f = zip.file(part); if (!f) continue;
    const h = P(await f.async('string')); if (h.getElementsByTagName('parsererror').length) continue;
    const s = txt(h); if (!isFormat(s)) continue; found = true;
    const code = target(codeOf(s)); if (!code) continue;
    const fname = part.split('/').pop();
    zip.file(part, cleanHdr(code));
    zip.file('word/_rels/' + fname + '.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + RT + '/image" Target="' + ensureMedia(code) + '"/></Relationships>');
    info.headers++;
  }

  // 3) Sin encabezado de formato: se agrega el oficial
  if (!found) {
    const code = grupo ? codGrupo : kind === 'comunicacion' ? '064' : '058';
    const fname = 'header_fpsac' + code + '.xml';
    zip.file('word/' + fname, cleanHdr(code));
    zip.file('word/_rels/' + fname + '.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="' + PR + '"><Relationship Id="rId1" Type="' + RT + '/image" Target="' + ensureMedia(code) + '"/></Relationships>');
    const o = ct.createElementNS(CT, 'Override'); o.setAttribute('PartName', '/word/' + fname); o.setAttribute('ContentType', HDR_CT); ct.documentElement.appendChild(o);
    const hid = addRel('header', fname);
    const sects = Array.from(doc.getElementsByTagNameNS(W, 'sectPr'));
    const setRef = (sp, type) => {
      kids(sp, 'headerReference').filter((x) => x.getAttributeNS(W, 'type') === type).forEach((x) => sp.removeChild(x));
      const n = doc.createElementNS(W, 'w:headerReference'); n.setAttributeNS(W, 'w:type', type); n.setAttributeNS(RT, 'r:id', hid); sp.insertBefore(n, sp.firstChild);
    };
    if (kind === 'comunicacion') sects.forEach((sp) => { setRef(sp, 'default'); if (kids(sp, 'titlePg').length) setRef(sp, 'first'); });
    else if (sects.length) {
      const sp = sects[0]; setRef(sp, 'first');
      if (!kids(sp, 'titlePg').length) { const tp = doc.createElementNS(W, 'w:titlePg'); const after = kids(sp, 'textDirection')[0] || kids(sp, 'bidi')[0] || kids(sp, 'rtlGutter')[0] || kids(sp, 'docGrid')[0] || null; sp.insertBefore(tp, after && ['textDirection','bidi','rtlGutter','docGrid'].includes(after.localName) ? after : null); }
    }
    info.added = true;
  }
  if (!info.inline && !info.headers && !info.added) { const res = { blob, info }; cache.set(blob, res); return res; }

  if (Object.keys(media).length && !Array.from(ct.getElementsByTagNameNS(CT, 'Default')).some((d) => /^jpe?g$/i.test(d.getAttribute('Extension') || '') && (d.getAttribute('Extension') || '').toLowerCase() === 'jpeg')) {
    const d = ct.createElementNS(CT, 'Default'); d.setAttribute('Extension', 'jpeg'); d.setAttribute('ContentType', 'image/jpeg'); ct.documentElement.insertBefore(d, ct.documentElement.firstChild);
  }
  zip.file('word/document.xml', S(doc)); zip.file('word/_rels/document.xml.rels', S(rels)); zip.file('[Content_Types].xml', S(ct));
  const out = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
  const res = { blob: out, info }; cache.set(blob, res); return res;
}
