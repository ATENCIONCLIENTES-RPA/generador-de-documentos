/* v45 · Generación documental se ajusta a pantallas pequeñas (portátiles).
   El módulo se dibuja con su tamaño de diseño y se reduce en bloque según el ancho de la PANTALLA
   (screen.availWidth), no según el ancho de la ventana: así el zoom del navegador (Ctrl + / Ctrl −)
   sigue agrandando o achicando la página como siempre. */
const ANCHO_DISENO = 1880;   // ancho para el que está diseñado el módulo (pantalla de 1920)
const MINIMO = 0.72;         // no se reduce por debajo de este tamaño para que el texto siga legible
function calcular(): number {
  const w = (window.screen && (window.screen.availWidth || window.screen.width)) || window.innerWidth || ANCHO_DISENO;
  const s = Math.min(1, Math.max(MINIMO, w / ANCHO_DISENO));
  return Math.round(s * 1000) / 1000;
}
let actual = 0;
function aplicar(): void {
  const s = calcular(); if (s === actual) return; actual = s;
  document.documentElement.style.setProperty('--ad-fit', String(s));
  document.documentElement.toggleAttribute('data-ad-fit', s < 1);
}
aplicar();
let t = 0;
window.addEventListener('resize', () => { clearTimeout(t); t = window.setTimeout(aplicar, 150); });
try { window.matchMedia('(resolution: ' + window.devicePixelRatio + 'dppx)').addEventListener('change', aplicar); } catch { /* sin soporte */ }
export {};
