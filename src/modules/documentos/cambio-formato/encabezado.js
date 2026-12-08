/* Encabezado FPSAC058 tomado del formato «Citación para notificación personal».
   Se inyecta en la primera página de todas las conversiones, idéntico al original:
   la tabla, sus medidas y el logo van tal como están en el formato. */
import { HEADER_FPSAC058_B64, LOGO_FPSAC058_B64 } from './encabezado-datos.js';

let CACHE = null;

function bytesDe(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encabezadoFpsac058() {
  if (CACHE) return CACHE;
  const xml = new TextDecoder('utf-8').decode(bytesDe(HEADER_FPSAC058_B64));
  CACHE = { xml, logo: bytesDe(LOGO_FPSAC058_B64) };
  return CACHE;
}
