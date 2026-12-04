/* Encabezado FPSAC069 tomado del documento de referencia «Respuesta».
   Se inyecta en la primera página de todas las conversiones. */
import { HEADER_FPSAC069_B64, LOGO_FPSAC069_B64 } from './encabezado-datos.js';

let CACHE = null;

function bytesDe(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/* El encabezado original hereda la fuente y el espaciado de SU documento (Arial,
   sin espacio después del párrafo). La plantilla de destino usa la fuente del
   tema y deja el espacio posterior del documento, lo que cambia el alto de las
   filas y el aspecto de la tabla. Se fijan de forma explícita para que la tabla
   mida y se vea exactamente igual en cualquier plantilla. */
function fijaFormatoTabla(xml) {
  return xml
    .replace(/<w:spacing\b([^>]*)\/>/g, (m, attrs) =>
      !/\bw:line=/.test(attrs) || /\bw:after=/.test(attrs) ? m : `<w:spacing w:after="0"${attrs}/>`)
    .replace(/<w:rFonts\b([^>]*)\/>/g, (m, attrs) => {
      let out = attrs;
      if (!/\bw:ascii=/.test(out)) out += ' w:ascii="Arial"';
      if (!/\bw:hAnsi=/.test(out)) out += ' w:hAnsi="Arial"';
      if (!/\bw:cs=/.test(out)) out += ' w:cs="Arial"';
      return `<w:rFonts${out}/>`;
    });
}

export function encabezadoFpsac069() {
  if (CACHE) return CACHE;
  const xml = fijaFormatoTabla(new TextDecoder('utf-8').decode(bytesDe(HEADER_FPSAC069_B64)));
  CACHE = { xml, logo: bytesDe(LOGO_FPSAC069_B64) };
  return CACHE;
}
