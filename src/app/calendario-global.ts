/* v71 · Calendario global del Asistente Documental.
   - Abre el Calendario (modules/calendario.html) en una ventana flotante del shell, sobre cualquier módulo.
   - Muestra en el botón «Calendario» un contador de radicados en seguimiento (como «Revisiones»).
   - Cuando un radicado en seguimiento está a 3 días hábiles o menos de vencer (días 12 a 15),
     abre el calendario automáticamente con el aviso de vencimiento (una vez por día y por grupo de radicados). */
import * as SG from '../services/seguimiento';
import { byId } from '../utils/dom';

interface Deps { repo: SG.Repo; dueno: () => string; listo: Promise<unknown> }
declare global { interface Window { __adCalendario?: { abrir(alerta?: boolean): void; refrescar(): void; dueno?: () => string; repo?: SG.Repo; seguir?: (rad: string, desde?: string) => void } } }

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
#adAvisos{position:fixed;right:18px;bottom:18px;z-index:9900;display:flex;flex-direction:column;gap:10px;width:min(380px,calc(100vw - 24px));pointer-events:none}
#adAvisos .adAv{pointer-events:auto;position:relative;padding:14px 14px 12px 16px;border-radius:16px;background:#fff;color:#1B2433;border:1px solid #F3C089;border-left:5px solid #EA580C;
  box-shadow:0 24px 50px -18px rgba(10,30,60,.55),0 0 0 4px rgba(234,88,12,.12);font:13px/1.4 "Segoe UI",system-ui,sans-serif;animation:adAvIn .42s cubic-bezier(.22,1,.36,1) both}
html[data-theme="dark"] #adAvisos .adAv{background:#161F2E;color:#E5ECF7;border-color:#7C3A12}
#adAvisos .adAv h4{margin:0 26px 2px 0;font-size:14.5px;display:flex;align-items:center;gap:7px}
#adAvisos .adAv h4 i{width:9px;height:9px;border-radius:50%;background:#EA580C;box-shadow:0 0 0 0 rgba(234,88,12,.6);animation:adAvPulse 1.6s ease-out infinite}
#adAvisos .adAv .sub{font-size:12px;opacity:.75;margin-bottom:6px}
#adAvisos .adAv .mot{padding:7px 9px;border-radius:10px;background:rgba(234,88,12,.08);font-weight:600;white-space:pre-wrap;word-break:break-word}
#adAvisos .adAv .pnd{margin-top:5px;font-size:12px;color:#B45309;white-space:pre-wrap}
#adAvisos .adAv .acc{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
#adAvisos .adAv .acc button{height:30px;padding:0 11px;border-radius:9px;border:1px solid rgba(120,140,170,.4);background:transparent;color:inherit;font:inherit;font-size:12px;font-weight:600;cursor:pointer}
#adAvisos .adAv .acc button:hover{background:rgba(22,100,176,.1)}
#adAvisos .adAv .acc .p{background:linear-gradient(180deg,#2680D4,#1664B0);color:#fff;border-color:transparent}
#adAvisos .adAv .x{position:absolute;top:8px;right:8px;width:26px;height:26px;border-radius:50%;border:0;background:transparent;color:inherit;font-size:17px;cursor:pointer;opacity:.6}
#adAvisos .adAv .x:hover{opacity:1;background:rgba(200,16,46,.12)}
@keyframes adAvIn{from{opacity:0;transform:translateY(18px) scale(.97)}to{opacity:1;transform:none}}
@keyframes adAvPulse{70%{box-shadow:0 0 0 8px rgba(234,88,12,0)}100%{box-shadow:0 0 0 0 rgba(234,88,12,0)}}
@media (prefers-reduced-motion:reduce){#adAvisos .adAv,#adAvisos .adAv h4 i{animation:none}}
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
    frame = ov.querySelector('iframe'); frame!.addEventListener('load', () => { if (frame) frame.dataset.cargado = '1'; });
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

  /* v72 · recordatorios con hora: ventana emergente sobre cualquier módulo + aviso del sistema (sobre otras pestañas/programas) */
  let caja: HTMLDivElement | null = null; const mostrados = new Set<string>(); const tituloBase = document.title; let tTit = 0;
  const escH = (v: unknown): string => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
  const parpadeaTitulo = (n: number): void => {
    clearInterval(tTit); if (!n) { document.title = tituloBase; return; }
    let on = false; tTit = window.setInterval(() => { on = !on; document.title = on ? '🔔 ' + n + (n === 1 ? ' recordatorio' : ' recordatorios') : tituloBase; if (document.hasFocus() && !document.querySelector('#adAvisos .adAv')) parpadeaTitulo(0); }, 1100);
  };
  function cierraAviso(id: string, patch?: Partial<SG.Seguimiento>): void {
    const el = caja && caja.querySelector('[data-av="' + id + '"]'); if (el) el.remove(); mostrados.delete(id);
    if (patch) { try { SG.actualizarSeg(repo, dueno(), id, patch); } catch { } }
    if (caja && !caja.children.length) parpadeaTitulo(0);
  }
  function avisa(sg: SG.Seguimiento): void {
    if (mostrados.has(sg.id)) return; mostrados.add(sg.id);
    if (!caja) { caja = document.createElement('div'); caja.id = 'adAvisos'; caja.setAttribute('aria-live', 'assertive'); document.body.appendChild(caja);
      caja.addEventListener('click', e => {
        const b = (e.target as HTMLElement).closest('button'); const av = b && b.closest('[data-av]') as HTMLElement | null; if (!b || !av) return;
        const id = av.dataset.av || '', a = b.dataset.a; const s0 = SG.cargar<SG.Seguimiento>(repo, SG.SEG_KEY, dueno()).find(x => x.id === id);
        const clave = s0 ? SG.claveAviso(s0) : '';
        if (a === 'ver') { cierraAviso(id, { avisado: clave }); abrir(false); setTimeout(() => { try { frame?.contentWindow?.postMessage({ tipo: 'essa-cal-seg', id }, '*'); } catch { } }, 500); }
        else if (a === 'p15') cierraAviso(id, { pospuesto: Date.now() + 15 * 60000 });
        else if (a === 'p60') cierraAviso(id, { pospuesto: Date.now() + 60 * 60000 });
        else if (a === 'man') { const sig = SG.enesimo(SG.hoyK(), 1, false); cierraAviso(id, { recordar: sig, avisado: '', pospuesto: 0 }); }
        else cierraAviso(id, { avisado: clave });
      });
    }
    const r = SG.infoRad(sg.desde);
    const d = document.createElement('div'); d.className = 'adAv'; d.dataset.av = sg.id; d.setAttribute('role', 'alertdialog');
    d.innerHTML = '<button type="button" class="x" data-a="ok" aria-label="Cerrar recordatorio" title="Marcar como visto">×</button>'
      + '<h4><i></i>Recordatorio · ' + escH(sg.rad || 'Radicado del ' + SG.fCorta(sg.desde)) + '</h4>'
      + '<div class="sub">' + (r.n ? 'Va en el día ' + r.n + ' · ' + escH(r.texto) : escH(r.texto)) + ' · vence el ' + escH(SG.fCorta(r.d15)) + '</div>'
      + '<div class="mot">' + escH(SG.motivo(sg)) + '</div>' + (sg.pend ? '<div class="pnd">Pendiente: ' + escH(sg.pend) + '</div>' : '')
      + '<div class="acc"><button type="button" class="p" data-a="ver">Abrir en el calendario</button><button type="button" data-a="p15">En 15 min</button><button type="button" data-a="p60">En 1 hora</button><button type="button" data-a="man">Mañana</button><button type="button" data-a="ok">Listo</button></div>';
    caja!.appendChild(d); parpadeaTitulo(caja!.children.length);
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const n = new Notification('Recordatorio · ' + (sg.rad || 'radicado'), { body: SG.motivo(sg) + (r.n ? '\nDía ' + r.n + ' · vence el ' + SG.fCorta(r.d15) : ''), tag: 'ad-seg-' + sg.id, requireInteraction: true });
        n.onclick = () => { try { window.focus(); n.close(); } catch { } };
      }
    } catch { }
  }
  function revisaAvisos(): void {
    let segs: SG.Seguimiento[] = []; try { segs = SG.cargar<SG.Seguimiento>(repo, SG.SEG_KEY, dueno()); } catch { return; }
    SG.avisosPendientes(segs).forEach(avisa);
  }
  window.setInterval(revisaAvisos, 30 * 1000);
  void listo.then(() => { setTimeout(revisaAvisos, 1500); });
  window.addEventListener(SG.EVENTO_CAMBIO, () => setTimeout(revisaAvisos, 200));

  const seguir = (rad: string, desde?: string): void => {
    abrir(false); const msg = { tipo: 'essa-cal-seguir', rad, desde: desde || '' };
    setTimeout(() => { try { frame?.contentWindow?.postMessage(msg, '*'); } catch { } }, frame && frame.dataset.cargado ? 60 : 700);
  };
  window.__adCalendario = { abrir, refrescar: programa, dueno, repo, seguir };
  window.addEventListener(SG.EVENTO_CAMBIO, programa);
  window.addEventListener('storage', programa);
  void listo.then(() => { setTimeout(refrescar, 600); });
  /* revisa cada 30 min (cambio de día, nuevos vencimientos) */
  window.setInterval(refrescar, 30 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') programa(); });
}
