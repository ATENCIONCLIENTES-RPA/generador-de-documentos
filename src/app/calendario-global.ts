/* v71 · Calendario global del Asistente Documental.
   - Abre el Calendario (modules/calendario.html) en una ventana flotante del shell, sobre cualquier módulo.
   - Muestra en el botón «Calendario» un contador de radicados en seguimiento (como «Revisiones»).
   - Cuando un radicado en seguimiento está a 3 días hábiles o menos de vencer (días 12 a 15),
     abre el calendario automáticamente con el aviso de vencimiento (una vez por día y por grupo de radicados). */
import * as SG from '../services/seguimiento';
import { byId } from '../utils/dom';

interface Deps { repo: SG.Repo; dueno: () => string; listo: Promise<unknown> }
declare global { interface Window { __adCalendario?: { abrir(alerta?: boolean): void; refrescar(): void } } }

const CSS = `
#adCalOv{position:fixed;inset:0;z-index:9800;display:none;place-items:center;padding:12px;background:rgba(14,24,40,.42);backdrop-filter:blur(3px)}
#adCalOv.on{display:grid;animation:adCalFade .2s ease both}
#adCalOv .adCalBox{position:relative;width:min(1240px,94vw);height:min(860px,92vh);border-radius:18px;overflow:hidden;background:#F4F7FB;
  box-shadow:0 30px 70px -20px rgba(10,30,60,.55);animation:adCalIn .32s cubic-bezier(.22,1,.36,1) both}
html[data-theme="dark"] #adCalOv .adCalBox{background:#0E141E}
#adCalOv.alerta .adCalBox{box-shadow:0 0 0 3px rgba(234,88,12,.55),0 30px 70px -20px rgba(10,30,60,.55)}
#adCalOv iframe{width:100%;height:100%;border:0;display:block}
#adCalOv .adCalX{position:absolute;top:8px;right:10px;z-index:2;width:30px;height:30px;border-radius:50%;border:1px solid rgba(120,140,170,.35);
  background:rgba(255,255,255,.88);color:#1B2433;font-size:18px;line-height:1;cursor:pointer}
#adCalOv .adCalX:hover{background:#C8102E;color:#fff;border-color:#C8102E}
@keyframes adCalFade{from{opacity:0}to{opacity:1}}
@keyframes adCalIn{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
.ad-cal-badge{position:absolute;right:-5px;bottom:-5px;min-width:19px;height:19px;padding:0 5px;display:grid;place-items:center;border-radius:10px;
  font-size:9.5px;font-weight:700;line-height:1;color:#fff;background:linear-gradient(180deg,#2680D4,#1664B0);border:2px solid var(--dk-tile-top,#fff);
  box-shadow:0 4px 7px -2px rgba(22,100,176,.6);z-index:3;transition:transform .4s cubic-bezier(.22,1,.36,1)}
.ad-cal-badge.urg{background:linear-gradient(180deg,#F97316,#EA580C);box-shadow:0 4px 7px -2px rgba(234,88,12,.7)}
.ad-cal-badge.urg::before{content:"";position:absolute;inset:-2px;border-radius:inherit;z-index:-1;background:#EA580C;opacity:.5;animation:adBadgePulse 2s ease-out infinite}
.ad-cal-badge.bump{animation:adBadgeBump .5s cubic-bezier(.22,1,.36,1)}
.ad-cal-badge[hidden]{display:none}
@media (prefers-reduced-motion:reduce){#adCalOv .adCalBox,.ad-cal-badge.urg::before{animation:none}}
`;

export function bindCalendarioGlobal({ repo, dueno, listo }: Deps): void {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const boton = byId('adCal');
  const tile = boton.querySelector('.ad-tile') as HTMLElement | null;
  const badge = document.createElement('span'); badge.className = 'ad-cal-badge'; badge.hidden = true; badge.setAttribute('aria-hidden', 'true');
  (tile || boton).appendChild(badge);

  let ov: HTMLDivElement | null = null, frame: HTMLIFrameElement | null = null, devuelve: Element | null = null;
  const url = (alerta: boolean): string => {
    const u = new URL('modules/calendario.html', document.baseURI);
    u.searchParams.set('u', dueno()); if (alerta) u.searchParams.set('alerta', '1');
    return u.href;
  };
  const cerrar = (): void => {
    if (!ov || !ov.classList.contains('on')) return;
    ov.classList.remove('on', 'alerta'); boton.classList.remove('is-active');
    try { (devuelve as HTMLElement | null)?.focus?.(); } catch { }
  };
  function monta(): void {
    if (ov) return;
    ov = document.createElement('div'); ov.id = 'adCalOv';
    ov.innerHTML = '<div class="adCalBox" role="dialog" aria-modal="true" aria-label="Calendario de gestión PQRS">'
      + '<button type="button" class="adCalX" aria-label="Cerrar calendario" title="Cerrar (Esc)">×</button><iframe title="Calendario de gestión PQRS"></iframe></div>';
    document.body.appendChild(ov);
    frame = ov.querySelector('iframe');
    (ov.querySelector('.adCalX') as HTMLElement).onclick = cerrar;
    ov.addEventListener('mousedown', e => { if (e.target === ov) cerrar(); });
    window.addEventListener('message', e => { if (e.data && e.data.tipo === 'essa-cal-cerrar') cerrar(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && ov && ov.classList.contains('on')) cerrar(); });
  }
  function abrir(alerta = false): void {
    monta(); if (!ov || !frame) return;
    devuelve = document.activeElement;
    const base = url(false), actual = frame.dataset.u || '';
    if (actual !== base) {            /* primera vez o cambió el firmante */
      frame.dataset.u = base; frame.src = url(alerta);
    } else if (alerta) {
      try { frame.contentWindow?.postMessage({ tipo: 'essa-cal-alerta' }, '*'); } catch { }
    } else {
      try { frame.contentWindow?.postMessage({ tipo: 'essa-cal-refresca' }, '*'); } catch { }
    }
    ov.classList.toggle('alerta', alerta); ov.classList.add('on'); boton.classList.add('is-active');
    setTimeout(() => { try { frame?.contentWindow?.focus(); } catch { } }, 80);
  }

  /* contador + alerta automática */
  let ultimo = '';
  function refrescar(): void {
    let segs: SG.Seguimiento[] = [];
    try { segs = SG.cargar<SG.Seguimiento>(repo, SG.SEG_KEY, dueno()); } catch { segs = []; }
    const hoy = SG.hoyK();
    const activos = segs.filter(s => SG.diaEn(s.desde, hoy) <= 20);
    const urg = segs.filter(s => SG.esUrgente(s, hoy));
    const n = activos.length;
    badge.textContent = n > 99 ? '99+' : String(n); badge.hidden = n === 0;
    badge.classList.toggle('urg', urg.length > 0);
    boton.setAttribute('aria-label', 'Calendario de gestión PQRS' + (n ? ' · ' + n + (n === 1 ? ' radicado en seguimiento' : ' radicados en seguimiento') : '')
      + (urg.length ? ' · ' + urg.length + ' por vencer' : ''));
    const firma = n + '|' + urg.length;
    if (firma !== ultimo) { ultimo = firma; badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump'); }
    if (!urg.length) return;
    /* abre solo una vez por día para el mismo grupo de radicados urgentes */
    const marca = 'ad_cal_alerta:' + SG.canon(dueno()) + ':' + hoy + ':' + urg.map(s => s.id).sort().join(',');
    let visto = false; try { visto = sessionStorage.getItem('ad_cal_alerta') === marca; } catch { }
    if (visto) return;
    try { sessionStorage.setItem('ad_cal_alerta', marca); } catch { }
    abrir(true);
  }
  let t = 0;
  const programa = (): void => { clearTimeout(t); t = window.setTimeout(refrescar, 120); };

  window.__adCalendario = { abrir, refrescar: programa };
  window.addEventListener(SG.EVENTO_CAMBIO, programa);
  window.addEventListener('storage', programa);
  void listo.then(() => { setTimeout(refrescar, 600); });
  /* revisa cada 30 min (cambio de día, nuevos vencimientos) */
  window.setInterval(refrescar, 30 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') programa(); });
}
