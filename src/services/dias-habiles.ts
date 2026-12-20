/* Días hábiles y plazos de respuesta del SAC (día 10 y día 15) y correspondencia (5 días).
   El cálculo es el mismo que usa el Cuadro de Mando: cuentan solo los días de
   lunes a viernes que no sean festivos en Colombia, y el día seleccionado cuenta
   como día 1. Así, el día 15 de un radicado es la fecha en que vence su respuesta
   y el día 20 es el quinto y último día de correspondencia. */

export interface PlazosDia {
  /** El día seleccionado cae en un día hábil. */
  readonly esHabil: boolean;
  /** Fecha de radicación que cumple 10 días hábiles de respuesta el día seleccionado. */
  readonly vence10: Date;
  /** Fecha de radicación cuyo día 15 de respuesta es el día seleccionado. */
  readonly vence15: Date;
  /** Fecha de radicación cuyo día 5 de correspondencia (día 20) es el día seleccionado. */
  readonly llego20: Date;
}

const cacheFestivos = new Map<number, ReadonlySet<string>>();

const pad = (n: number): string => String(n).padStart(2, '0');
const clave = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sumaDias = (d: Date, n: number): Date => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
};

function pascua(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mes - 1, dia);
}

function aLunes(d: Date): Date {
  const w = d.getDay();
  return w === 1 ? d : sumaDias(d, (8 - w) % 7);
}

/** Festivos de Colombia (Ley 51 de 1983, con traslado a lunes). */
export function festivosDe(y: number): ReadonlySet<string> {
  const guardado = cacheFestivos.get(y);
  if (guardado) return guardado;
  const p = pascua(y);
  const fechas = [
    new Date(y, 0, 1), aLunes(new Date(y, 0, 6)), aLunes(new Date(y, 2, 19)),
    sumaDias(p, -3), sumaDias(p, -2), new Date(y, 4, 1),
    sumaDias(p, 43), sumaDias(p, 64), sumaDias(p, 71),
    aLunes(new Date(y, 5, 29)), new Date(y, 6, 20), new Date(y, 7, 7),
    aLunes(new Date(y, 7, 15)), aLunes(new Date(y, 9, 12)), aLunes(new Date(y, 10, 1)),
    aLunes(new Date(y, 10, 11)), new Date(y, 11, 8), new Date(y, 11, 25),
  ];
  const set = new Set(fechas.map(clave));
  cacheFestivos.set(y, set);
  return set;
}

export function esDiaHabil(d: Date): boolean {
  const w = d.getDay();
  return w !== 0 && w !== 6 && !festivosDe(d.getFullYear()).has(clave(d));
}

/** Enésimo día hábil contando hacia atrás; el día de partida cuenta como 1. */
export function restarDiasHabiles(desde: Date, n: number): Date {
  if (!Number.isFinite(n) || n < 1) throw new RangeError('n debe ser un entero positivo');
  let d = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  let cuenta = 0;
  for (;;) {
    if (esDiaHabil(d)) {
      cuenta += 1;
      if (cuenta === n) return d;
    }
    d = sumaDias(d, -1);
  }
}

/** Plazos de respuesta y correspondencia para la fecha indicada. */
export function plazosDe(fecha: Date): PlazosDia {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  return {
    esHabil: esDiaHabil(d),
    vence10: restarDiasHabiles(d, 10),
    vence15: restarDiasHabiles(d, 15),
    llego20: restarDiasHabiles(d, 20),
  };
}

export function formatearFecha(d: Date): string {
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });
}
