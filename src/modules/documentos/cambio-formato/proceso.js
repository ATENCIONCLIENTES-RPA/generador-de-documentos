/* Número de proceso y cuenta de la carta.
   En las cartas el proceso puede venir como «Proceso No. 73430206»,
   «Proceso 73430206», «ID 73430206», «ID No. 73430206», «ID Proceso 73430206»
   o «ID Proceso No. 73430206». El radicado (14 dígitos) y los ID de correo
   cortos no se toman como proceso. */

const RE_PROCESO = /\bProceso\b\s*(?:No\.?|N[°º]|#)?\s*:?\s*(\d{5,12})(?!\d)/i;
const RE_ID = /\bID\b\s*(?:No\.?|N[°º]|#)?\s*:?\s*(\d{6,10})(?!\d)/i;
const RE_CUENTA = /\bCuenta\b\s*(?:No\.?|N[°º]|#)?\s*:?\s*(\d{3,14})(?!\d)/i;

export function procesoDe(texto) {
  const t = String(texto == null ? '' : texto);
  const p = RE_PROCESO.exec(t);
  if (p) return p[1];
  const i = RE_ID.exec(t);
  return i ? i[1] : '';
}

export function cuentaDe(texto) {
  const t = String(texto == null ? '' : texto);
  const c = RE_CUENTA.exec(t);
  return c ? c[1] : '';
}

export const RE_PROCESO_CARTA = RE_PROCESO;
export const RE_ID_CARTA = RE_ID;
export const RE_CUENTA_CARTA = RE_CUENTA;
