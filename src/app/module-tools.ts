import type { ModuleHost } from './module-host';
import { byId } from '../utils/dom';
import { formatearFecha, plazosDe } from '../services/dias-habiles';

type ToolAction = 'mat' | 'ciiu' | 'cal' | 'rev' | 'guia';
interface ToolDeps { host: ModuleHost; go: (id: 'cuadro') => void }

/* Consultas: páginas independientes que se abren en una pestaña/ventana nueva.
   Así conservan su propio documento y sus estilos, sin cargarse dentro del shell. */
const CONSULTAS = {
  mat: 'modules/consultas/matrices.html',
  ciiu: 'modules/consultas/ciiu.html',
} as const;

function abrirConsulta(tipo: 'mat' | 'ciiu'): void {
  const url = new URL(CONSULTAS[tipo], document.baseURI).href;
  const win = window.open(url, '_blank');
  if (win) {
    try { win.opener = null; } catch { /* pestaña ya abierta en otro origen */ }
    return;
  }
  // Ventana emergente bloqueada: se abre en la pestaña actual.
  window.location.assign(url);
}

export function bindModuleTools({ host, go }: ToolDeps): void {
  // El Cuadro de Mando vive en un iframe y delega aquí la apertura de consultas.
  window.addEventListener('ad-open-consulta', (e: Event) => {
    const id = (e as CustomEvent).detail?.id;
    if (id === 'mat' || id === 'matrices') abrirConsulta('mat');
    else if (id === 'ciiu') abrirConsulta('ciiu');
  });

  const cuadroFrame = (): Window | null => host.frameOf('cuadro')?.contentWindow ?? null;
  const dispara = (accion: ToolAction): void => {
    go('cuadro');
    void host.whenLoaded('cuadro').then(() => {
      try { cuadroFrame()?.dispatchEvent(new CustomEvent('ad-cuadro-tool', { detail: { action: accion } })); }
      catch { }
    });
  };
  const botones = ['adMat', 'adCiiu', 'adCal', 'adRev'].map(id => byId(id)).filter((b): b is HTMLElement => !!b);
  const activa = (id: string): void => { botones.forEach(b => b.classList.toggle('is-active', b.id === id)); };
  const bind = (id: string, accion: ToolAction): void => {
    const b = byId(id); if (!b) return;
    b.addEventListener('click', () => {
      activa(id);
      if (accion === 'mat' || accion === 'ciiu') abrirConsulta(accion);
      else if (accion === 'cal' && window.__adCalendario) window.__adCalendario.abrir(false);  /* v71: ventana global */
      else dispara(accion);
    });
  };
  bind('adMat', 'mat'); bind('adCiiu', 'ciiu'); bind('adCal', 'cal'); bind('adRev', 'rev');
  byId('adHelp').addEventListener('click', () => dispara('guia'));
  function pintarFecha(): void {
    const d = new Date();
    byId('adCalMes').textContent = d.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '').toUpperCase();
    byId('adCalDia').textContent = String(d.getDate()).padStart(2, '0');
    byId('adCalSem').textContent = d.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', '').toUpperCase();
    byId('adCalTip').textContent = d.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
    pintarPlazos(d);
    const manana = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - d.getTime();
    window.setTimeout(pintarFecha, manana + 1000);
  }
  /* Fecha y plazo de hoy en la barra superior, junto a los módulos. */
  function pintarPlazos(d: Date): void {
    const p = plazosDe(d);
    const fecha = d.toLocaleDateString('es-CO', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }).replace(',', '');
    byId('adHoyFecha').textContent = fecha.charAt(0).toUpperCase() + fecha.slice(1);
    byId('adHoyPlazo').innerHTML = (p.esHabil ? 'Hoy vence lo que llegó el <b>' : 'Último día hábil: venció lo que llegó el <b>')
      + formatearFecha(p.vence15) + '</b>';
  }
  pintarFecha();
  let ultimoConteo = -1;
  window.addEventListener('ad-rev-count', (e) => {
    const n = Math.max(0, Math.trunc(Number((e as CustomEvent).detail?.n) || 0));
    const badge = byId('adRevBadge'), boton = byId('adRev');
    badge.textContent = n > 99 ? '99+' : String(n); badge.hidden = n === 0;
    boton.setAttribute('aria-label', n ? 'Alertas de revisión · ' + n + (n === 1 ? ' pendiente' : ' pendientes') : 'Alertas de revisión');
    if (n !== ultimoConteo) {
      ultimoConteo = n;
      badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump');
    }
  });
}
