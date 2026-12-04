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

export function encabezadoFpsac069() {
  if (CACHE) return CACHE;
  const xml = new TextDecoder('utf-8').decode(bytesDe(HEADER_FPSAC069_B64));
  CACHE = { xml, logo: bytesDe(LOGO_FPSAC069_B64) };
  return CACHE;
}
