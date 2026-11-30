/* eslint-disable @typescript-eslint/ban-ts-comment -- integración heredada sin tipos; se valida en ejecución */
// @ts-nocheck
/* Cambio de formato: monta el convertidor dentro del Módulo 3, en un Shadow DOM
   para que sus estilos no interfieran con documentos.css. */
import cssBase from './styles.css?raw';
import cssIntegrador from './integrador.css?raw';
import vistaHtml from './vista.html?raw';

const HOST_ID = 'cambioFormatoOverlay';
let host: HTMLElement | null = null;
let shadow: ShadowRoot | null = null;
let api: any = null;
let montaje: Promise<void> | null = null;
let abriendo: Promise<void> | null = null;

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

async function monta(): Promise<void> {
  const ad = resuelveAD();
  host = document.createElement('div');
  host.id = HOST_ID;
  host.className = 'cf-overlay';
  host.hidden = true;
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-label', 'Cambio de formato');
  host.dataset.theme = (ad && ad.theme && ad.theme.get && ad.theme.get()) || document.documentElement.getAttribute('data-theme') || 'light';
  document.body.appendChild(host);

  shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<style>' + acotaCss(cssBase) + '\n' + cssIntegrador + '</style>' + vistaHtml;

  const mod: any = await import('./main.js');
  api = mod.montaCambioFormato({ root: shadow, host, ad, onClose: cierra });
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
  /* El menú «Más» se cierra al elegir la opción: el foco vuelve a su botón visible. */
  const item = document.getElementById('btnCambioFormato');
  const destino = (item && item.offsetParent) ? item : document.getElementById('btnMore');
  if (destino) destino.focus();
}
