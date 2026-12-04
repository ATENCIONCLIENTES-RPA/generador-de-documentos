/* eslint-disable @typescript-eslint/ban-ts-comment -- integración heredada sin tipos; se valida en ejecución */
// @ts-nocheck
/* Cambio de formato: se monta como ventana flotante sobre el Módulo 3, en un
   Shadow DOM para que sus estilos no interfieran con documentos.css.
   La ventana se puede mover desde el encabezado, redimensionar desde la esquina
   y se ajusta sola al tamaño de la pantalla. */
import cssBase from './styles.css?raw';
import cssIntegrador from './integrador.css?raw';
import vistaHtml from './vista.html?raw';

const HOST_ID = 'cambioFormatoOverlay';
const LS_GEOM = 'essa.cambioFormato.geom.v1';
const MARGEN = 14;
const MIN_W = 380;
const MIN_H = 300;

let host: HTMLElement | null = null;
let shadow: ShadowRoot | null = null;
let api: any = null;
let montaje: Promise<void> | null = null;
let abriendo: Promise<void> | null = null;
let geometria: { x: number; y: number; w: number; h: number } | null = null;

/* Los estilos originales usan :root, html[data-theme], html y body.
   Dentro del Shadow DOM se reescriben a :host y a .cf-app. */
function acotaCss(css: string): string {
  return css
    .replace(/:root\b/g, ':host')
    .replace(/html\[data-theme="dark"\]/g, ':host([data-theme="dark"])')
    .replace(/(^|\})\s*html\s*\{/g, '$1\n:host{')
    .replace(/(^|\})\s*body::before/g, '$1\n.cf-app::before')
    .replace(/(^|\})\s*body\s*\{/g, '$1\n.cf-app{');
}

function resuelveAD(): any {
  if (window.AD) return window.AD;
  try { return (window.parent as any)?.AsistenteDocumental || null; } catch { return null; }
}

/* ============================== Ventana flotante ============================== */
function limites() {
  const maxW = Math.max(MIN_W, Math.min(1180, innerWidth - MARGEN * 2));
  const maxH = Math.max(MIN_H, Math.min(880, innerHeight - MARGEN * 2));
  return { maxW, maxH };
}

function aplicaGeometria() {
  const win = shadow?.getElementById('cfWin') as HTMLElement | null;
  if (!win || !geometria) return;
  const { maxW, maxH } = limites();
  const w = Math.min(Math.max(MIN_W, geometria.w), maxW);
  const h = Math.min(Math.max(MIN_H, geometria.h), maxH);
  const x = Math.min(Math.max(MARGEN, geometria.x), Math.max(MARGEN, innerWidth - w - MARGEN));
  const y = Math.min(Math.max(MARGEN, geometria.y), Math.max(MARGEN, innerHeight - h - MARGEN));
  /* Se conserva el tamaño deseado: al encoger la ventana solo se recorta la vista,
     de modo que al maximizar de nuevo recupere el tamaño anterior. */
  geometria = { x, y, w: geometria.w, h: geometria.h };
  win.style.width = w + 'px';
  win.style.height = h + 'px';
  win.style.left = x + 'px';
  win.style.top = y + 'px';
  win.style.transform = 'none';
}

function guardaGeometria() {
  if (!geometria) return;
  try { sessionStorage.setItem(LS_GEOM, JSON.stringify(geometria)); } catch { /* sin almacenamiento */ }
}

function geometriaInicial() {
  try {
    const g = JSON.parse(sessionStorage.getItem(LS_GEOM) || 'null');
    if (g && [g.x, g.y, g.w, g.h].every(n => Number.isFinite(+n)) && g.w >= MIN_W && g.h >= MIN_H) {
      geometria = { x: +g.x, y: +g.y, w: +g.w, h: +g.h };
      aplicaGeometria();
      return;
    }
  } catch { /* geometría no válida */ }
  const { maxW, maxH } = limites();
  geometria = { x: Math.round((innerWidth - maxW) / 2), y: Math.round((innerHeight - maxH) / 2), w: maxW, h: maxH };
  aplicaGeometria();
}

function instalaVentana() {
  if (!shadow) return;
  const win = shadow.getElementById('cfWin') as HTMLElement | null;
  const bar = shadow.querySelector('.top') as HTMLElement | null;
  const grip = shadow.getElementById('cfResize') as HTMLElement | null;
  if (!win || !bar || !grip) return;

  /* Mover: solo desde el encabezado y sin empezar sobre un control. */
  bar.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || !geometria) return;
    const t = e.target as HTMLElement;
    if (t.closest('button, input, select, textarea, label, a')) return;
    const sx = e.clientX, sy = e.clientY, ox = geometria!.x, oy = geometria!.y, ancho = geometria!.w, alto = geometria!.h;
    host?.classList.add('cf-drag');
    const mueve = (ev: PointerEvent) => {
      /* Mover no cambia el tamaño deseado (aunque la vista esté recortada). */
      geometria = { x: ox + ev.clientX - sx, y: oy + ev.clientY - sy, w: ancho, h: alto };
      aplicaGeometria();
    };
    const suelta = () => {
      window.removeEventListener('pointermove', mueve);
      window.removeEventListener('pointerup', suelta);
      window.removeEventListener('pointercancel', suelta);
      host?.classList.remove('cf-drag');
      guardaGeometria();
    };
    window.addEventListener('pointermove', mueve);
    window.addEventListener('pointerup', suelta);
    window.addEventListener('pointercancel', suelta);
    e.preventDefault();
  });

  /* Redimensionar desde la esquina inferior derecha. */
  grip.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || !geometria) return;
    const sx = e.clientX, sy = e.clientY, ow = geometria!.w, oh = geometria!.h;
    const mueve = (ev: PointerEvent) => {
      const { maxW, maxH } = limites();
      geometria = { ...geometria!, w: Math.min(Math.max(MIN_W, ow + ev.clientX - sx), maxW),
        h: Math.min(Math.max(MIN_H, oh + ev.clientY - sy), maxH) };
      aplicaGeometria();
    };
    const suelta = () => {
      window.removeEventListener('pointermove', mueve);
      window.removeEventListener('pointerup', suelta);
      window.removeEventListener('pointercancel', suelta);
      guardaGeometria();
    };
    window.addEventListener('pointermove', mueve);
    window.addEventListener('pointerup', suelta);
    window.addEventListener('pointercancel', suelta);
    e.preventDefault();
    e.stopPropagation();
  });

  window.addEventListener('resize', () => { if (geometria) aplicaGeometria(); });
}

async function monta(): Promise<void> {
  const ad = resuelveAD();
  host = document.createElement('div');
  host.id = HOST_ID;
  host.className = 'cf-overlay';
  host.hidden = true;
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-label', 'Cambio de formato');
  host.dataset.theme = (ad && ad.theme && ad.theme.get && ad.theme.get()) || document.documentElement.getAttribute('data-theme') || 'light';
  document.body.appendChild(host);

  shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<style>' + acotaCss(cssBase) + '\n' + cssIntegrador + '</style>' +
    '<div class="cf-win" id="cfWin" role="document">' + vistaHtml +
    '<div class="cf-resize" id="cfResize" title="Redimensionar" aria-hidden="true"></div></div>';

  /* La ventana solo se cierra con la X: ni el clic en el fondo ni Escape la cierran. */
  const mod: any = await import('./main.js');
  api = mod.montaCambioFormato({ root: shadow, host, ad, onClose: cierra });
  instalaVentana();
}

function aseguraMontado(): Promise<void> {
  if (!montaje) {
    montaje = monta().catch(e => { montaje = null; throw e; });
  }
  return montaje;
}

export async function openCambioFormato(): Promise<void> {
  if (abriendo) return abriendo;
  abriendo = (async () => {
    await aseguraMontado();
    if (!host || !shadow) return;
    host.hidden = false;
    document.documentElement.classList.add('cf-open');
    geometriaInicial();
    try { api?.aplicaTema?.(); } catch { }
    try { api?.refrescaRecursos?.(); } catch { }
    const btn = shadow.getElementById('btnCerrar') as HTMLElement | null;
    if (btn) btn.focus();
  })().finally(() => { abriendo = null; });
  return abriendo;
}

function cierra(): void {
  if (!host) return;
  host.hidden = true;
  document.documentElement.classList.remove('cf-open');
  /* El foco vuelve al botón que abrió la ventana. */
  const item = document.getElementById('btnCambioFormato');
  const destino = (item && item.offsetParent) ? item : document.getElementById('btnMore');
  if (destino) destino.focus();
}
