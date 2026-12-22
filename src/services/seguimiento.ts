/* v71 · Seguimiento de radicados (compartido por el Calendario, el Cuadro de Mando y el shell).
   Los radicados en seguimiento y las notas viven en el repositorio local del Asistente Documental,
   separados por firmante (misma clave que usa el calendario: ?u=Nombre del firmante). */
import { esDiaHabil } from './dias-habiles';

export const SEG_KEY = 'essa_calendario_rad_v1';
export const NOTAS_KEY = 'essa_calendario_v2';
export const EVENTO_CAMBIO = 'ad-seg-cambio';

export interface Repo { getItem(k: string): string | null; setItem(k: string, v: string): unknown }
export interface Seguimiento {
  id: string; rad: string; desde: string; tipo?: string; nota?: string; recordar?: string; cuenta?: string; notaId?: string; creado?: number; mod?: number;
}
export interface InfoRad { n: number; fase: string; texto: string; d10: string; d15: string; d16: string; d20: string; restan: number; pasados: number }

/* Tipos de seguimiento (botones rápidos) */
export const TIPOS_SEG: ReadonlyArray<{ id: string; lb: string }> = [
  { id: 'insumo', lb: 'Pedir insumo' },
  { id: 'area', lb: 'Esperar respuesta de área' },
  { id: 'visita', lb: 'Visita técnica' },
  { id: 'proyectar', lb: 'Proyectar respuesta' },
  { id: 'firma', lb: 'Pendiente de firma' },
  { id: 'notificar', lb: 'Notificación / correspondencia' },
  { id: 'otro', lb: 'Otro' },
];
export const tipoLb = (id?: string): string => (TIPOS_SEG.find(t => t.id === id) || { lb: 'Seguimiento' }).lb;

export const canon = (s: unknown): string => String(s == null ? '' : s).replace(/\(.*?\)/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const pad = (n: number): string => String(n).padStart(2, '0');
export const K = (d: Date): string => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const D = (k: string): Date => { const [a, m, d] = k.split('-').map(Number); return new Date(a, m - 1, d); };
export const okK = (k: unknown): k is string => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(D(k).getTime());
export const addK = (k: string, n: number): string => { const d = D(k); d.setDate(d.getDate() + n); return K(d); };
export const hoyK = (): string => K(new Date());
const habil = (k: string): boolean => esDiaHabil(D(k));
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIA3 = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const fCorta = (k: string): string => { const d = D(k); return DIA3[d.getDay()] + ' ' + d.getDate() + ' ' + MES[d.getMonth()].slice(0, 3) + '.'; };
export const fLarga = (k: string): string => { const d = D(k); return d.getDate() + ' de ' + MES[d.getMonth()] + ' de ' + d.getFullYear(); };

/* Conteo (mismo criterio del Cuadro de Mando): el día de llegada es el día 1 si es hábil. */
export function diaEn(desde: string, al: string): number {
  if (!okK(desde) || !okK(al) || al < desde) return 0;
  let n = 0; for (let k = desde, g = 0; k <= al && g < 4000; k = addK(k, 1), g++) if (habil(k)) n++;
  return n;
}
export function enesimo(desde: string, n: number, cuentaPartida = true): string {
  let k = cuentaPartida ? desde : addK(desde, 1), c = 0;
  for (let g = 0; g < 4000; g++) { if (habil(k)) { c++; if (c === n) return k; } k = addK(k, 1); }
  return desde;
}
/* fase: ok (1–14), d15 (vence), corr (16–20), venc (>20), fut (aún no llega) */
export function fase(n: number): { c: string; t: string } {
  if (n <= 0) return { c: 'fut', t: 'Aún no ha llegado' };
  if (n < 10) return { c: 'ok', t: 'En término' };
  if (n === 10) return { c: 'ok', t: 'Día 10 · en término' };
  if (n < 15) return { c: 'ok', t: 'Por vencer' };
  if (n === 15) return { c: 'd15', t: 'Día de vencimiento' };
  if (n <= 20) return { c: 'corr', t: 'Correspondencia · día ' + (n - 15) + ' de 5' };
  return { c: 'venc', t: 'Vencido · fuera de correspondencia' };
}
export function infoRad(desde: string, al: string = hoyK()): InfoRad {
  const n = diaEn(desde, al), f = fase(n);
  return { n, fase: f.c, texto: f.t, d10: enesimo(desde, 10), d15: enesimo(desde, 15), d16: enesimo(desde, 16), d20: enesimo(desde, 20), restan: n > 0 && n < 15 ? 15 - n : 0, pasados: n > 15 ? n - 15 : 0 };
}
/* urgente: faltan 3 días hábiles o menos para el vencimiento (días 12 a 15) */
export const esUrgente = (s: Seguimiento, al: string = hoyK()): boolean => { const n = diaEn(s.desde, al); return n >= 12 && n <= 15; };

/* ---------- almacenamiento por firmante ---------- */
function leeTodo(repo: Repo, key: string): Record<string, unknown[]> {
  try { const v = JSON.parse(repo.getItem(key) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
export function cargar<T = Seguimiento>(repo: Repo, key: string, dueno: string): T[] {
  const a = leeTodo(repo, key)[canon(dueno) || '__sin_perfil']; return Array.isArray(a) ? (a as T[]) : [];
}
export function guardar(repo: Repo, key: string, dueno: string, lista: unknown[]): void {
  const t = leeTodo(repo, key); t[canon(dueno) || '__sin_perfil'] = lista; repo.setItem(key, JSON.stringify(t));
}
export const uid = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export function avisaCambio(): void {
  for (const w of [window, window.parent, window.top]) { try { w && w.dispatchEvent(new CustomEvent(EVENTO_CAMBIO)); } catch { /* otro origen */ } }
}

/* Crea o actualiza un seguimiento y su nota en el calendario (en la fecha «recordar»). */
export function guardarSeguimiento(repo: Repo, dueno: string, dato: Partial<Seguimiento> & { rad: string; desde: string }): Seguimiento {
  const segs = cargar<Seguimiento>(repo, SEG_KEY, dueno);
  const notas = cargar<any>(repo, NOTAS_KEY, dueno);
  let s = (dato.id && segs.find(x => x.id === dato.id)) || segs.find(x => x.rad && x.rad === dato.rad && x.desde === dato.desde) || null;
  if (!s) { s = { id: uid(), rad: '', desde: dato.desde, creado: Date.now() }; segs.push(s); }
  Object.assign(s, { rad: String(dato.rad || '').trim(), desde: dato.desde, tipo: dato.tipo || 'otro', nota: String(dato.nota || '').trim(),
    recordar: okK(dato.recordar) ? dato.recordar : '', cuenta: dato.cuenta || s.cuenta || '', mod: Date.now() });
  /* nota vinculada en el calendario */
  let nt = s.notaId ? notas.find((x: any) => x.id === s!.notaId) : null;
  if (s.recordar) {
    const titulo = tipoLb(s.tipo) + (s.rad ? ' · ' + s.rad : '');
    if (!nt) { nt = { id: uid(), creado: Date.now(), tipo: 'nota' }; notas.push(nt); s.notaId = nt.id; }
    Object.assign(nt, { titulo, fecha: s.recordar, rad: s.rad, desc: s.nota || '', segId: s.id, ini: null, fin: null, mod: Date.now() });
  } else if (nt) { notas.splice(notas.indexOf(nt), 1); s.notaId = ''; }
  guardar(repo, NOTAS_KEY, dueno, notas); guardar(repo, SEG_KEY, dueno, segs); avisaCambio();
  return s;
}
export function quitarSeguimiento(repo: Repo, dueno: string, id: string): Seguimiento | null {
  const segs = cargar<Seguimiento>(repo, SEG_KEY, dueno), i = segs.findIndex(x => x.id === id);
  if (i < 0) return null;
  const [s] = segs.splice(i, 1);
  if (s.notaId) { const notas = cargar<any>(repo, NOTAS_KEY, dueno).filter((x: any) => x.id !== s.notaId); guardar(repo, NOTAS_KEY, dueno, notas); }
  guardar(repo, SEG_KEY, dueno, segs); avisaCambio();
  return s;
}
/* Fechas sugeridas para «Recordarme el…» */
export function sugerenciasRecordar(desde: string): Array<{ k: string; lb: string }> {
  const h = hoyK(), out: Array<{ k: string; lb: string }> = [];
  const sig = enesimo(h, 1, false);
  out.push({ k: h, lb: 'Hoy' }, { k: sig, lb: 'Siguiente día hábil' });
  const d10 = enesimo(desde, 10), d13 = enesimo(desde, 13), d15 = enesimo(desde, 15);
  if (d10 > h) out.push({ k: d10, lb: 'Día 10' });
  if (d13 > h) out.push({ k: d13, lb: '2 días antes de vencer' });
  if (d15 >= h) out.push({ k: d15, lb: 'Día de vencimiento' });
  return out.filter((x, i, a) => a.findIndex(y => y.k === x.k) === i);
}
