/* v72 · Chip de seguimiento junto al campo «Radicado» de Generación documental.
   Muestra en qué día va el radicado (según el Cuadro de Mando), si está en seguimiento y su motivo,
   y permite agregarlo o abrirlo en el Calendario con un clic. */
import * as SG from '../../services/seguimiento';

const esc = (v: unknown): string => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
function cal(): any { for (const w of [window.top, window.parent, window]) { try { const c = w && (w as any).__adCalendario; if (c) return c; } catch { } } return null; }
const CSS = `.segChip{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:5px;font:600 11.5px/1.3 "Segoe UI",system-ui,sans-serif}
.segChip:empty{display:none}
.segChip .scD{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:99px;background:rgba(22,100,176,.1);color:#1664B0}
.segChip .scD.d15{background:rgba(234,88,12,.12);color:#C2410C}.segChip .scD.corr{background:rgba(109,40,217,.1);color:#6D28D9}.segChip .scD.venc{background:rgba(200,16,46,.1);color:#B4121F}
.segChip .scS{max-width:100%;padding:3px 8px;border-radius:8px;background:rgba(21,128,61,.1);color:#15803D;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.segChip button{display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border-radius:99px;border:1px solid rgba(120,140,170,.45);background:transparent;color:inherit;font:inherit;cursor:pointer}
.segChip button:hover{border-color:#1664B0;color:#1664B0;background:rgba(22,100,176,.08)}
.segChip svg{width:12px;height:12px}`;
const PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>';

export function montarChipSeguimiento(input: HTMLInputElement | null): void {
  if (!input || input.dataset.segChip) return; input.dataset.segChip = '1';
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const chip = document.createElement('div'); chip.className = 'segChip'; chip.setAttribute('aria-live', 'polite');
  input.insertAdjacentElement('afterend', chip);
  function pinta(): void {
    const rad = input!.value.trim(), dig = rad.replace(/\D/g, '');
    if (dig.length < 6) { chip.innerHTML = ''; return; }
    const info = SG.buscarRad(dig), c = cal();
    let seg: SG.Seguimiento | undefined;
    try { if (c && c.repo && c.dueno) seg = SG.cargar<SG.Seguimiento>(c.repo, SG.SEG_KEY, c.dueno()).find(s => (s.rad || '').replace(/\D/g, '') === dig); } catch { }
    const desde = (info && info.desde) || (seg && seg.desde) || '';
    let h = '';
    if (desde) { const r = SG.infoRad(desde); h += '<span class="scD ' + r.fase + '" title="Llegó el ' + esc(SG.fLarga(desde)) + '">Día ' + (r.n || '—') + ' · vence ' + esc(SG.fCorta(r.d15)) + '</span>'; }
    if (seg) h += '<span class="scS" title="' + esc(SG.motivo(seg) + (seg.pend ? ' · Pendiente: ' + seg.pend : '')) + '">En seguimiento · ' + esc(SG.motivo(seg)) + '</span>';
    if (c && c.seguir) h += '<button type="button" data-sc="1" title="' + (seg ? 'Ver o editar el seguimiento en el calendario' : 'Agregar al calendario para hacerle seguimiento') + '">' + PIN + (seg ? 'Ver seguimiento' : 'Seguir') + '</button>';
    chip.innerHTML = h;
  }
  chip.addEventListener('click', e => { if (!(e.target as HTMLElement).closest('[data-sc]')) return; const c = cal(); const dig = input!.value.replace(/\D/g, ''); const i = SG.buscarRad(dig); if (c && c.seguir) c.seguir(input!.value.trim(), i ? i.desde : ''); });
  let t = 0; const prog = (): void => { clearTimeout(t); t = window.setTimeout(pinta, 150); };
  input.addEventListener('input', prog); input.addEventListener('change', prog);
  /* los valores asignados por código (al cargar un registro) no disparan «input»: se revisa el valor con un observador liviano */
  let ult = ''; window.setInterval(() => { if (input!.value !== ult) { ult = input!.value; pinta(); } }, 1000);
  for (const w of [window, window.parent, window.top]) { try { w && w.addEventListener(SG.EVENTO_CAMBIO, prog); w && w.addEventListener(SG.IDX_EVENTO, prog); } catch { } }
  pinta();
}
