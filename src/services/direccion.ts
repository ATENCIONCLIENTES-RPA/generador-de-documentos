/* Normalización de direcciones físicas.
   Las direcciones del SAC o escritas a mano llegan abreviadas y con símbolos
   («Cra 25 b - 47 bis 67 Mnz a Cas 14»). Aquí se escriben completas, con la
   nomenclatura en Mayúscula inicial y las letras del número en mayúscula y
   pegadas al número, salvo la manzana que conserva su letra separada. */

const NOMENCLATURAS: Record<string, string> = {
  cl: 'Calle', cll: 'Calle', calle: 'Calle',
  cr: 'Carrera', cra: 'Carrera', kra: 'Carrera', kr: 'Carrera', carrera: 'Carrera',
  ap: 'Apto', apt: 'Apto', apto: 'Apto', apartamento: 'Apto',
  trr: 'Torre', torre: 'Torre',
  trv: 'Transversal', tv: 'Transversal', trans: 'Transversal', transversal: 'Transversal',
  dgn: 'Diagonal', dg: 'Diagonal', diag: 'Diagonal', diagonal: 'Diagonal',
  peat: 'Peatonal', pet: 'Peatonal', peatonal: 'Peatonal',
  vda: 'Vereda', vereda: 'Vereda',
  fca: 'Finca', finca: 'Finca',
  lot: 'Lote', lt: 'Lote', lote: 'Lote',
  mnz: 'Manzana', mza: 'Manzana', mz: 'Manzana', manzana: 'Manzana',
  cas: 'Casa', cs: 'Casa', casa: 'Casa',
  cjr: 'Conjunto Residencial',
  urb: 'Urbanización', urbanizacion: 'Urbanización',
  cgt: 'Corregimiento', corregimiento: 'Corregimiento',
};

/* Clave sin tildes ni mayúsculas para reconocer la abreviatura. */
const clave = (s: string): string => s
  .normalize('NFD').replace(/\p{Diacritic}/gu, '')
  .toLowerCase().trim();

/* Símbolos y separadores que no forman parte de la dirección. */
const SIMBOLOS = /[\u2010-\u2015\u2212#*%°º.,;:()[\]{}<>/\\|_=+~^`"'!?¿¡&@-]+/g;

/* «bis» y las letras sueltas se pegan al número anterior. */
const SUFIJO = /^(bis|bis\d*)$/;

export function normalizaDireccion(valor: unknown): string {
  const original = String(valor == null ? '' : valor).replace(/\s+/g, ' ').trim();
  if (!original) return '';

  const tokens = original.replace(SIMBOLOS, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const salida: string[] = [];

  const pegaAlAnterior = (t: string): boolean => {
    if (!salida.length) return false;
    const prev = salida[salida.length - 1];
    if (!/\d$/.test(prev)) return false;
    const k = clave(t);
    return /^[a-z]$/.test(k) || SUFIJO.test(k);
  };

  for (const token of tokens) {
    const k = clave(token);
    const nombre = NOMENCLATURAS[k];

    if (nombre) {
      salida.push(nombre);
      continue;
    }

    /* Letra o «bis» inmediatamente después de un número: 25 b → 25B, 47 bis → 47BIS */
    if (pegaAlAnterior(token)) {
      salida[salida.length - 1] += token.toLocaleUpperCase('es-CO');
      continue;
    }

    /* Número con letras ya pegadas: 25b → 25B, 47bis → 47BIS */
    const junto = /^(\d+)([a-z]+)$/i.exec(token);
    if (junto) {
      salida.push(junto[1] + junto[2].toLocaleUpperCase('es-CO'));
      continue;
    }

    /* Letras sueltas de la nomenclatura (Torre B, Manzana A) en mayúscula. */
    salida.push(/^[a-z]$/i.test(token) ? token.toLocaleUpperCase('es-CO') : token);
  }

  return salida.join(' ').trim();
}
