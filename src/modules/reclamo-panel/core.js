/* Núcleo del generador (convertido a módulo ES para Vite; código sin cambios). */


/* =====================================================================
   NÚCLEO (sin interfaz): lectura de reportes, metodología CREG 101 120
   de 2026, estimación de ajustes y motor de marcadores para Word.
   Todo local: sin API y sin inteligencia artificial.
   ===================================================================== */
  /* contenido protegido: plantillas, encabezados, logo y textos van codificados (no legibles en el código) */
const des = (function () { const K = [35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35,35]; const td = new TextDecoder('utf-8'); return (s) => { const b = atob(s); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i) ^ K[i % K.length] ^ ((i * 131) & 255); return JSON.parse(td.decode(u)); }; })();
const Core = (function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Utilidades de formato                                               */
  /* ------------------------------------------------------------------ */
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const isEmpty = (v) => v === null || v === undefined || v === '' || (typeof v === 'number' && !isFinite(v));

  function fmtInt(n) {
    const neg = n < 0; let s = String(Math.abs(Math.round(n)));
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '-' : '') + s;
  }
  function fmtDec(n, dec) {
    dec = dec === undefined ? 2 : dec;
    if (Math.abs(n - Math.round(n)) < 1e-9) return fmtInt(n);
    const f = Math.pow(10, dec);
    const parts = (Math.round(n * f) / f).toFixed(dec).split('.');
    const dpart = parts[1].replace(/0+$/, '');
    return fmtInt(Number(parts[0])) + (dpart ? ',' + dpart : '');
  }
  const fmtMoney = (n) => '$' + fmtInt(n);
  const trunc2 = (n) => Math.floor(n * 100 + 1e-6) / 100;
  const round2 = (n) => Math.round(n * 100) / 100;

  function moneyToInt(s) {
    if (isEmpty(s)) return null;
    const neg = /^\s*[-(]/.test(String(s));
    const d = String(s).replace(/[^\d]/g, '');
    return d ? (neg ? -1 : 1) * parseInt(d, 10) : null;
  }
  // kWh: la coma es decimal; el punto seguido de 3 dígitos es separador de miles
  function kwhNum(s) {
    if (isEmpty(s)) return null;
    let t = String(s).trim().replace(/\s+/g, '');
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const n = parseFloat(t);
    return isFinite(n) ? n : null;
  }

  /* ---------- nombres del SAC («APELLIDOS NOMBRES») ---------- */
  const PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'da', 'di', 'van', 'von', 'san']);
  const TILDES = {
    sanchez: 'sánchez', lopez: 'lópez', martinez: 'martínez', diaz: 'díaz', gomez: 'gómez', rodriguez: 'rodríguez', perez: 'pérez', gonzalez: 'gonzález',
    hernandez: 'hernández', ramirez: 'ramírez', jimenez: 'jiménez', munoz: 'muñoz', alvarez: 'álvarez', fernandez: 'fernández', suarez: 'suárez', nunez: 'núñez',
    garcia: 'garcía', marquez: 'márquez', vasquez: 'vásquez', velasquez: 'velásquez', ordonez: 'ordóñez', pena: 'peña', penaloza: 'peñaloza', nino: 'niño', castano: 'castaño',
    ibanez: 'ibáñez', benitez: 'benítez', gutierrez: 'gutiérrez', dominguez: 'domínguez', bermudez: 'bermúdez', rincon: 'rincón', avila: 'ávila', mejia: 'mejía', rios: 'ríos',
    mendez: 'méndez', patino: 'patiño', cardenas: 'cárdenas', quinones: 'quiñones', leon: 'león', montanez: 'montañez', maria: 'maría', jose: 'josé', jesus: 'jesús',
    andres: 'andrés', sebastian: 'sebastián', julian: 'julián', ivan: 'iván', angel: 'ángel', angela: 'ángela', nicolas: 'nicolás', tomas: 'tomás', adrian: 'adrián',
    german: 'germán', fabian: 'fabián', hernan: 'hernán', ruben: 'rubén', ramon: 'ramón', alvaro: 'álvaro', oscar: 'óscar', cesar: 'césar', dario: 'darío', lucia: 'lucía',
    sofia: 'sofía', monica: 'mónica', veronica: 'verónica', estefania: 'estefanía', hector: 'héctor', victor: 'víctor', efrain: 'efraín', joaquin: 'joaquín', martin: 'martín'
  };
  function nameWord(w, first) {
    const l = w.toLowerCase();
    if (!first && PARTICLES.has(l)) return l;
    const t = TILDES[l] || l;
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function titleCase(s) {
    return String(s || '').trim().replace(/\s+/g, ' ').split(' ').filter(Boolean).map((w, i) => nameWord(w, i === 0)).join(' ');
  }
  /* ------------------------------------------------------------------ */
  /* Direcciones: abreviaturas → escritura completa, sin símbolos         */
  /* ------------------------------------------------------------------ */
  const quitaTildes = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // clave (sin tildes, mayúscula) → texto correcto. `man:true` marca la manzana (su letra no se pega al número).
  const DIR_ABREV = (function () {
    const d = {}; const add = (txt, claves) => claves.split(' ').forEach((k) => { d[k] = txt; });
    // vías
    add('Calle', 'CLL CL CLE CLLE CALLE'); add('Carrera', 'CR CRA CRR KRA KR KRR CRRA CARR CARRERA CRAA KRRA');
    add('Avenida', 'AV AVD AVDA AVENIDA AVEN'); add('Avenida Carrera', 'AK AVK AVCRA'); add('Avenida Calle', 'AC AVC AVCLL');
    add('Diagonal', 'DG DGN DIAG DIAGO DIAGONAL DGL'); add('Transversal', 'TV TRV TRANSV TRANSVERSAL TRVL TRANS TRNSV');
    add('Peatonal', 'PEAT PET PEATONAL PTN'); add('Circular', 'CIR CIRC CIRCULAR CRCL'); add('Circunvalar', 'CV CIRCUNV CIRCUNVALAR CVAR');
    add('Autopista', 'AUT AUTOP AUTOPISTA'); add('Vía', 'VIA'); add('Carretera', 'CRT CTRA CARRET CARRETERA'); add('Kilómetro', 'KM KMS KILOMETRO KLM');
    add('Pasaje', 'PSJ PJE PASAJE'); add('Camino', 'CAM CMNO CAMINO'); add('Troncal', 'TRC TRONCAL'); add('Paralela', 'PRL PARALELA'); add('Glorieta', 'GLO GLORIETA');
    add('Sendero', 'SDR SENDERO'); add('Callejón', 'CLJ CALLEJON'); add('Esquina', 'ESQ ESQUINA'); add('Frente', 'FTE FRENTE'); add('Entrada', 'ENT ENTRADA');
    // unidades y viviendas
    add('Apto', 'APT APTO AP APARTAMENTO APTOS APARTAM DPTO DTO DEPTO'); add('Torre', 'TRR TRRE TO TORRE TORR');
    add('Casa', 'CAS CS CASA CSA'); add('Lote', 'LOT LT LTE LOTE LTS'); add('Manzana', 'MNZ MZA MZ MZN MANZ MANZANA MNZA MZNA');
    add('Conjunto Residencial', 'CJR CONJRES CJRES'); add('Conjunto', 'CJ CONJ CJTO CONJUNTO'); add('Urbanización', 'URB URBANIZ URBANIZACION URBAN');
    add('Corregimiento', 'CGT CORREG CORREGIMIENTO CORR CRG CGTO'); add('Vereda', 'VDA VRDA VEREDA VRD'); add('Finca', 'FCA FNC FINCA');
    add('Barrio', 'BRR BR BARR BARRIO BO BRIO'); add('Sector', 'SEC SECT SECTOR'); add('Edificio', 'ED EDF EDIF EDIFICIO EDI');
    add('Interior', 'INT INTERIOR'); add('Local', 'LC LOC LCL LOCAL'); add('Oficina', 'OF OFC OFI OFICINA'); add('Bloque', 'BL BLQ BLOQ BLOQUE BQ');
    add('Piso', 'PI PISO'); add('Ciudadela', 'CD CDLA CIUD CIUDADELA'); add('Centro Comercial', 'CC CCIAL CCO CENTROCOMERCIAL'); add('Etapa', 'ET ETP ETAPA');
    add('Agrupación', 'AGR AGRUP AGRUPACION'); add('Parque', 'PRQ PQE PARQUE'); add('Garaje', 'GJ GAR GARAJE'); add('Depósito', 'DEPOSITO DPS'); add('Módulo', 'MD MOD MODULO');
    add('Semisótano', 'SS SEMISOTANO'); add('Zona', 'ZN ZONA'); add('Unidad', 'UN UNID UNIDAD'); add('Supermanzana', 'SMZ SUPERMANZANA'); add('Parcela', 'PCA PARC PARCELA');
    add('Hacienda', 'HAC HDA HACIENDA'); add('Plaza', 'PLZ PZA PLAZA'); add('Villa', 'VLLA VILLA'); add('Apartado', 'APDO APARTADO'); add('Bodega', 'BDG BOD BODEGA');
    add('Habitación', 'HAB HABITACION'); add('Predio', 'PRD PRED PREDIO'); add('Quebrada', 'QDA QBDA QUEBRADA'); add('Granja', 'GRJ GJA GRANJA'); add('Condominio', 'COND CONDO CONDOMINIO'); add('Cabaña', 'CBN CABANA CABAÑA'); add('Mezzanine', 'MZZ MEZZANINE'); add('Sótano', 'SOT SOTANO');
    // puntos cardinales
    add('Sur', 'SUR'); add('Norte', 'NORTE'); add('Este', 'ESTE'); add('Oeste', 'OESTE'); add('Oriente', 'ORIENTE ORI'); add('Occidente', 'OCCIDENTE OCC');
    return d;
  })();
  const DIR_NUMMARK = new Set(['NO', 'NRO', 'NUM', 'NUMERO', 'NR', 'NUMER']);
  const DIR_PARTIC = new Set(['DE', 'DEL', 'Y']), DIR_ART = new Set(['LA', 'LAS', 'LOS', 'EL']);
  const DIR_ORD = new Set(['RA', 'DA', 'ER', 'TA', 'VA', 'MA']);
  const DIR_TILDE = {
    JOSE: 'José', MARIA: 'María', BOLIVAR: 'Bolívar', GARCIA: 'García', RODRIGUEZ: 'Rodríguez', GOMEZ: 'Gómez', MARTINEZ: 'Martínez', HERNANDEZ: 'Hernández', FERNANDEZ: 'Fernández',
    LOPEZ: 'López', PEREZ: 'Pérez', GONZALEZ: 'González', SANCHEZ: 'Sánchez', RAMIREZ: 'Ramírez', JIMENEZ: 'Jiménez', DIAZ: 'Díaz', ALVAREZ: 'Álvarez', VELEZ: 'Vélez', SUAREZ: 'Suárez',
    NUNEZ: 'Núñez', MUNOZ: 'Muñoz', IBANEZ: 'Ibáñez', NINO: 'Niño', PENA: 'Peña', FATIMA: 'Fátima', PARAISO: 'Paraíso', AMERICA: 'América', JARDIN: 'Jardín', BALCON: 'Balcón',
    CORAZON: 'Corazón', CAFE: 'Café', GIRON: 'Girón', MALAGA: 'Málaga', SURATA: 'Suratá', CHARALA: 'Charalá', ANDRES: 'Andrés', MARTIN: 'Martín', BENITO: 'Benito', JOAQUIN: 'Joaquín',
    ESTACION: 'Estación', UNION: 'Unión', REPUBLICA: 'República', LIBANO: 'Líbano', MEDELLIN: 'Medellín', CUCUTA: 'Cúcuta', BOGOTA: 'Bogotá', ATLANTICO: 'Atlántico', CORDOBA: 'Córdoba',
    NARINO: 'Nariño', CHOCO: 'Chocó', QUINDIO: 'Quindío', GUAJIRA: 'Guajira', VAUPES: 'Vaupés', GUAINIA: 'Guainía', AMAZONAS: 'Amazonas', BOYACA: 'Boyacá', CAQUETA: 'Caquetá', BELEN: 'Belén',
    TERESA: 'Teresa', LUCIA: 'Lucía', SOFIA: 'Sofía', RAFAEL: 'Rafael', ANTONIO: 'Antonio', MONTANA: 'Montaña', MONTANAS: 'Montañas', CAÑAVERAL: 'Cañaveral', CANAVERAL: 'Cañaveral',
    CATALUNA: 'Cataluña', ESPERANZA: 'Esperanza', PROVIDENCIA: 'Providencia', PINZON: 'Pinzón', PAEZ: 'Páez', ROMAN: 'Román', CESPEDES: 'Céspedes', GUTIERREZ: 'Gutiérrez', MENDEZ: 'Méndez', ALAMOS: 'Álamos', CAMPINA: 'Campiña', ORQUIDEAS: 'Orquídeas', COLON: 'Colón', CARACOLI: 'Caracolí', RINCON: 'Rincón', PENON: 'Peñón', ALCAZAR: 'Alcázar', ANGELES: 'Ángeles', PORTON: 'Portón', PARAMO: 'Páramo', MIRAFLORES: 'Miraflores'
  };
  const DIR_SINVOCAL = /^[^AEIOUÁÉÍÓÚ]+$/i;
  function palabraDir(w, ant) {
    const l = w.toLowerCase(), k = quitaTildes(w).toUpperCase();
    if (DIR_PARTIC.has(k)) return l;
    if (DIR_ART.has(k)) return ant && DIR_PARTIC.has(ant) ? l : l.charAt(0).toUpperCase() + l.slice(1);
    if (DIR_TILDE[k] && !/[áéíóúñ]/i.test(w)) return DIR_TILDE[k];
    if (k.length <= 3 && DIR_SINVOCAL.test(k)) return k;             // sigla sin identificar (PH, BRK…): se deja en mayúscula
    return l.charAt(0).toUpperCase() + l.slice(1);
  }
  /* «Cra 25 b - 47 bis 67 Mnz a Cas 14» → «Carrera 25B 47BIS 67 Manzana A Casa 14» */
  function dirCorrecta(raw) {
    let s = String(raw === null || raw === undefined ? '' : raw).replace(/\u00a0/g, ' ').trim(); if (!s) return '';
    s = s.replace(/\bS\s*\/\s*N\b/gi, ' SIN NUMERO ').replace(/(^|\s)B\s*\/\s*/g, '$1BARRIO ')
      .replace(/\bN\s*[º°]\s*\.?\s*/gi, ' ').replace(/[º°ª]/g, ' ');
    s = s.replace(/[^0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]/g, ' ');                 // quita # - * % . , ; : / ( ) _ + = ' " y demás símbolos
    const toks = s.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+|\d+/g) || [];
    const out = []; let ctxMz = false, prevDic = false;
    const last = () => out[out.length - 1];
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i]; const sig = toks[i + 1];
      if (/^\d+$/.test(t)) { out.push({ n: t, bis: false }); continue; }
      const k = quitaTildes(t).toUpperCase(); const p = last();
      // «No.», «Nro», «Núm.» antes de un número: se omiten
      if (DIR_NUMMARK.has(k) && sig && /^\d+$/.test(sig)) continue;
      // «RES» después de «Conjunto» = Residencial
      if (k === 'RES' && p && p.w === 'Conjunto') { p.w = 'Conjunto Residencial'; continue; }
      if (k === 'RESIDENCIAL' && p && p.w === 'Conjunto') { p.w = 'Conjunto Residencial'; continue; }
      // sufijo ordinal pegado al número: 1ra, 2da, 3er
      if (p && p.n !== undefined && !p.bis && DIR_ORD.has(k) && p.n.length <= 2 && !p.suf) { p.ord = t.toLowerCase(); continue; }
      // BIS → junto al número (y a su letra)
      if (k === 'BIS' && p && p.n !== undefined && !p.bis && !p.suf) { p.bis = true; p.suf = 'BIS'; continue; }
      if (k === 'BIS') { out.push({ w: 'BIS' }); continue; }
      const exp = DIR_ABREV[k] || (k === 'K' && !out.length && sig && /^\d/.test(sig) ? 'Carrera' : (k === 'C' && !out.length && sig && /^\d/.test(sig) ? 'Calle' : null));
      if (exp) { out.push({ w: exp, dic: true }); ctxMz = exp === 'Manzana'; prevDic = true; continue; }
      if (t.length === 1) {                                              // una sola letra
        const L = t.toUpperCase();
        if (L === 'Y') { out.push({ w: 'y' }); continue; }
        if (p && p.n !== undefined && !ctxMz && !p.bis && !p.suf && !p.ord) { p.suf = L; continue; }
        out.push({ w: L, letra: true }); continue;
      }
      const ant = p && p.w ? p.w.toLowerCase() : null;
      out.push({ w: palabraDir(t, ant) });
    }
    return out.map((x, i) => x.n !== undefined ? x.n + (x.ord || '') + (x.suf || '') : (i === 0 && x.w === 'y' ? 'Y' : x.w)).join(' ').replace(/\s+/g, ' ').trim();
  }
  /* Municipio y departamento: mayúscula inicial, partículas en minúscula y tildes de uso común */
  function lugarCorrecto(raw) {
    const s = String(raw || '').replace(/[^0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s]/g, ' ').replace(/\s+/g, ' ').trim(); if (!s) return '';
    const ws = s.split(' '); return ws.map((w, i) => { const r = palabraDir(w, i ? ws[i - 1].toLowerCase() : null); return i === 0 ? r.charAt(0).toUpperCase() + r.slice(1) : r; }).join(' ');
  }

  const isNit = (doc) => /^[89]\d{8}$/.test(String(doc || '').replace(/\D/g, '')) && String(doc || '').replace(/\D/g, '').length === 9;
  // agrupa partículas con la palabra que sigue: «maría | del pilar | sánchez | cristo»
  function nameBlocks(raw) {
    const toks = String(raw || '').trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
    const out = []; let pend = [];
    toks.forEach((t) => { if (PARTICLES.has(t.toLowerCase())) pend.push(t); else { out.push(pend.concat(t).join(' ')); pend = []; } });
    if (pend.length) { if (out.length) out[out.length - 1] += ' ' + pend.join(' '); else out.push(pend.join(' ')); }
    return out;
  }
  // Reglas del usuario: 2 bloques → se invierten; 3 → el último pasa al inicio; 4 o más → los bloques
  // posteriores a los dos primeros (apellidos) pasan al inicio. Si el documento es NIT, el nombre no cambia.
  function splitName(full, doc) {
    const raw = String(full || '').trim().replace(/\s+/g, ' ');
    if (!raw) return { nombre: '', pila: '', nit: false };
    if (isNit(doc)) return { nombre: raw, pila: raw, nit: true };
    const b = nameBlocks(raw); const n = b.length; let given, sur;
    if (n === 1) { given = b; sur = []; }
    else if (n === 2) { given = [b[1]]; sur = [b[0]]; }
    else if (n === 3) { given = [b[2]]; sur = [b[0], b[1]]; }
    else { given = b.slice(2); sur = b.slice(0, 2); }
    const fix = (arr) => arr.map((blk) => blk.split(' ').map((w) => nameWord(w, false)).join(' '));
    const cap = (x) => x.replace(/^([a-záéíóúñ])/, (m) => m.toUpperCase());
    const g = fix(given), s = fix(sur);
    return { nombre: cap(g.concat(s).join(' ')), pila: cap(g.join(' ')), nit: false };
  }
  const guessFirstName = (full, doc) => splitName(full, doc).pila;

  /* ---------- fechas (UTC, formato dd/mm/aaaa) ---------- */
  function parseDMY(s) {
    const m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!m) return null;
    return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  }
  function fmtDMY(d) { const p = (n) => String(n).padStart(2, '0'); return p(d.getUTCDate()) + '/' + p(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
  const normDMY = (s) => { const d = parseDMY(s); return d ? fmtDMY(d) : ''; };
  function addDays(dmy, n) { const d = parseDMY(dmy); if (!d) return ''; d.setUTCDate(d.getUTCDate() + n); return fmtDMY(d); }
  function diffDays(a, b) { const x = parseDMY(a), y = parseDMY(b); return x && y ? Math.round((x - y) / 86400000) : null; }
  function longDate(dmy) { const d = parseDMY(dmy); return d ? d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()] + ' de ' + d.getUTCFullYear() : ''; }
  function dayMonth(dmy) { const d = parseDMY(dmy); return d ? d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()] : ''; }
  const mesDeFecha = (dmy) => { const d = parseDMY(dmy); return d ? MESES[d.getUTCMonth()] : ''; };
  const anioDeFecha = (dmy) => { const d = parseDMY(dmy); return d ? String(d.getUTCFullYear()) : ''; };
  const mesDePeriodo = (p) => { const m = String(p || '').match(/(\d{4})-(\d{2})/); return m ? MESES[+m[2] - 1] : ''; };

  /* ------------------------------------------------------------------ */
  /* PDF → texto (reconstrucción de líneas desde pdf.js)                 */
  /* ------------------------------------------------------------------ */
  function pageTextFromItems(items) {
    const its = items.filter((i) => i.str && String(i.str).trim() !== '').map((i) => ({ s: i.str, x: i.transform[4], y: i.transform[5], w: i.width || 0 }));
    its.sort((a, b) => (Math.abs(b.y - a.y) > 3 ? b.y - a.y : a.x - b.x));
    const lines = []; let cur = null;
    for (const it of its) { if (!cur || Math.abs(cur.y - it.y) > 3) { cur = { y: it.y, items: [] }; lines.push(cur); } cur.items.push(it); }
    const unir = (arr) => { let out = '', prevEnd = null; for (const it of arr) { if (prevEnd !== null && it.x - prevEnd > 1) out += ' '; out += it.s; prevEnd = it.x + it.w; } return out.replace(/\s+/g, ' ').trim(); };
    /* v69 · R_HISFAC: la tabla de conceptos tiene las columnas Cantidad · Valor · Saldo Anterior alineadas a la derecha.
       Cuando una casilla está vacía el texto plano pierde su posición (con dos números no se sabe si son cantidad y valor
       o valor y saldo anterior). Aquí se ubica cada número por su columna y las casillas vacías se escriben como «-». */
    let hdr = null;
    return lines.map((l) => {
      l.items.sort((a, b) => a.x - b.x);
      const ss = l.items.map((i) => i.s.trim());
      const iCant = ss.indexOf('Cantidad'), iVal = ss.indexOf('Valor'), iSal = ss.findIndex((t) => /^Saldo\s+Anterior$/i.test(t)), iInd = ss.findIndex((t) => /^Ind\.?$/i.test(t));
      if (iCant >= 0 && iVal >= 0 && iSal >= 0) { hdr = { cant: l.items[iCant].x, val: l.items[iVal].x, sal: l.items[iSal].x, ind: iInd >= 0 ? l.items[iInd].x : l.items[iSal].x + 90 }; return unir(l.items); }
      const n = l.items.length;
      if (hdr && n >= 4 && /^\d{1,2}\/\d{2}\/\d{4}$/.test(ss[n - 1]) && /^[A-Z]$/.test(ss[n - 2]) && /^\d{1,4}$/.test(ss[0])) {
        const esNum = (t) => /^-?(\d{1,3}(\.\d{3})+(,\d+)?|\d+(,\d+)?)$/.test(t);
        const slots = ['-', '-', '-']; const resto = []; let ok = true;
        for (let k = 0; k < n - 2; k++) {
          const it = l.items[k], t = ss[k], R = it.x + it.w;
          if (k >= 2 && esNum(t) && R >= hdr.cant - 2 && R < hdr.ind) { const c = R < hdr.val ? 0 : R < hdr.sal ? 1 : 2; if (slots[c] !== '-') { ok = false; break; } slots[c] = t; }
          else resto.push(it);
        }
        if (ok) return (unir(resto) + ' ' + slots.join(' ') + ' ' + ss[n - 2] + ' ' + ss[n - 1]).replace(/\s+/g, ' ').trim();
      }
      return unir(l.items);
    }).join('\n');
  }

  /* ------------------------------------------------------------------ */
  /* R_HISFAC · Histórico de facturación                                 */
  /* ------------------------------------------------------------------ */
  const CLASES = { 1: 'residencial', 2: 'comercial', 3: 'industrial' };
  const AJUSTE_RE = /^(AJUSTE ENERGIA|AJUS IMP AL PUBL|AJUSTE SUBSIDIO|AJUSTE CONTRIB)/i;
  // kWh del R_HISFAC: desde 1000 en adelante el número trae punto de miles (1.000 = 1000); la coma es decimal; «0.500» sigue siendo decimal
  const KWH_MILES = /^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/;
  function kwhHis(x) { x = String(x).trim(); if (/^-/.test(x)) return -kwhHis(x.slice(1)); if (KWH_MILES.test(x)) return parseFloat(x.replace(/\./g, '').replace(',', '.')); return parseFloat(x.replace(',', '.')); }
  function parseHisfac(textRaw) {
    const text = String(textRaw || '').replace(/\u00a0/g, ' ');
    const out = { cliente: {}, facturas: [] };
    let m; const c = out.cliente;
    c.codigo = (m = text.match(/C[oó]digo Cliente\s*:\s*(\d+)/i)) ? m[1] : '';
    c.nombre = (m = text.match(/Nombre\s*:\s*([^\n]+?)(?:\s{2,}|\n|$)/i)) ? m[1].trim() : '';
    c.saldoActual = (m = text.match(/Saldo Actual\s*:\s*\$\s*([\d.,]+)/i)) ? moneyToInt(m[1]) : null;
    c.estrato = (m = text.match(/Estrato\s*\/\s*Nivel\s*:\s*(\d)/i)) ? +m[1] : null;
    c.clase = (m = text.match(/Clase Servicio\s*:\s*(\d)\s+([A-Za-záéíóúÁÉÍÓÚ]+)/i)) ? +m[1] : null;
    c.claseTxt = m ? m[2].toLowerCase() : '';
    c.municipio = (m = text.match(/Municipio\s*:\s*\d+\s+([A-Za-zÁÉÍÓÚÑáéíóúñ .]+?)\s+(?:Urbano|Rural)/i)) ? m[1].trim() : '';
    c.zona = (m = text.match(/\b(Urbano|Rural)\b/)) ? m[1] : '';
    c.grupoCU = (m = text.match(/Grupo CU\s*:\s*(\d+)/i)) ? m[1] : '';
    c.fechaUltPago = (m = text.match(/Fecha [UÚ]lt\.? Pago\s*:\s*(\d{1,2}\/\d{2}\/\d{4})/i)) ? m[1] : '';
    c.valorUltPago = (m = text.match(/Valor [UÚ]lt\.? Pago\s*:\s*\$\s*([\d.,]+)/i)) ? moneyToInt(m[1]) : null;
    const re = /Facturaci[oó]n de\s*:\s*(\d{4})-(\d{2})/g; const starts = [];
    while ((m = re.exec(text))) starts.push({ idx: m.index, anio: m[1], mes: m[2] });
    const byNum = new Map();
    starts.forEach((st, i) => {
      const block = text.slice(st.idx, i + 1 < starts.length ? starts[i + 1].idx : text.length);
      const g = (r) => { const x = block.match(r); return x ? x[1] : ''; };
      const num = (r) => { const v = g(r); return v === '' ? null : parseInt(v, 10); };
      const numKwh = (r) => { const v = g(r); if (v === '') return null; const n = kwhHis(v); return isFinite(n) ? Math.trunc(n) : null; };
      const f = {
        periodo: st.anio + '-' + st.mes, numero: g(/N[uú]mero de Factura\s*:\s*(\d+)/i), total: moneyToInt(g(/Total Facturado\s*:\s*\$\s*([\d.,]+)/i)),
        fechaLectura: normDMY(g(/Fecha Lectura\s*:\s*(\d{1,2}\/\d{2}\/\d{4})/i)), fechaFact: g(/Fecha Facturaci[oó]n\s*:\s*(\d{1,2}\/\d{2}\/\d{4})/i), vence: g(/Fecha Vencimiento\s*:\s*(\d{1,2}\/\d{2}\/\d{4})/i),
        consumo: numKwh(/Consumo Activa\s*:\s*(\d[\d.,]*)/i), reactiva: numKwh(/Consumo Reactiva\s*:\s*(\d[\d.,]*)/i), consecutivo: g(/Consecutivo\s*:\s*(\d+)/i),
        dias: num(/D[ií]as Fact\.?\s*:\s*(\d+)/i), atrasos: num(/Atrasos\s*:\s*(\d+)/i), estrato: num(/Estrato\s*:\s*(\d)\b/i), conceptos: []
      };
      /* v50 · «Atrasos» de cada factura es su antigüedad: cuenta los periodos adeudados
         incluido el mes facturado. Atrasos 1 = solo el mes actual (sin mora);
         Atrasos 2 = un mes en mora; etc. */
      f.mesesMora = f.atrasos !== null ? Math.max(0, f.atrasos - 1) : 0;
      block.split('\n').forEach((ln) => {
        const k = ln.match(/^\s*(\d{1,4})\s+(.+?)\s+([A-Z])\s+\d{1,2}\/\d{2}\/\d{4}\s*$/);
        if (!k || /Fecha|Cant|Concepto/i.test(k[2])) return;
        // el nombre puede llevar números propios (CREG 101 120 2026, L1955/19, DEC517 MME): se protegen
        let body = k[2].trim(), nombre = '', resto = body;
        const prot = body.match(/^(.*?(?:CREG\s+\d{3}\s+\d{3}\s+\d{4}|L\d+\/\d+|DEC\.?\s*\d+\s+MME))(?:\s+(.*))?$/i);
        if (prot) { nombre = prot[1]; resto = prot[2] || ''; }
        const toks = resto.split(/\s+/).filter(Boolean); const nums = [];
        const NUM = /^-?(\d{1,3}(\.\d{3})+(,\d+)?|\d+(,\d+)?)$/;
        // v69 · texto con casillas por columna (Cantidad · Valor · Saldo anterior; «-» = casilla vacía): ver pageTextFromItems
        let slots = null;
        if (toks.length >= 3 && toks.slice(-3).every((t) => t === '-' || NUM.test(t)) && toks.slice(-3).indexOf('-') >= 0) slots = toks.splice(-3);
        if (!slots) while (toks.length && nums.length < 3 && NUM.test(toks[toks.length - 1])) nums.unshift(toks.pop());
        nombre = (nombre ? nombre + (toks.length ? ' ' + toks.join(' ') : '') : toks.join(' ')).trim();
        if (!nombre || !(slots ? slots.some((t) => t !== '-') : nums.length)) return;
        // columnas: Cantidad · Valor · Saldo Anterior. Con 2 números (texto sin columnas) depende de si el concepto lleva cantidad
        const llevaCant = /CONSUMO|CONTRIBUCION ACTIVA|COBRO ADICI|SOBRETASA|SUBSIDIO|COMUN|AJUS|REACTIVA|ALUM/i.test(nombre) && !/INTERES|MORA|CUOTA/i.test(nombre);
        let cant = null, val = null, saldo = null;
        if (slots) { cant = slots[0] === '-' ? null : slots[0]; val = slots[1] === '-' ? null : slots[1]; saldo = slots[2] === '-' ? null : slots[2]; }
        else if (nums.length === 3) { cant = nums[0]; val = nums[1]; saldo = nums[2]; }
        else if (nums.length === 2) { if (llevaCant) { cant = nums[0]; val = nums[1]; } else { val = nums[0]; saldo = nums[1]; } }
        else val = nums[0];
        f.conceptos.push({ codigo: k[1], nombre, cantidad: cant !== null ? Math.trunc(kwhHis(cant)) : null, valor: val !== null ? moneyToInt(val) : null, saldoAnterior: saldo !== null ? moneyToInt(saldo) : null, ind: k[3] });
      });
      if (!f.numero) return;
      // un mismo periodo puede venir en varios bloques con el MISMO número de factura: se unifican sus conceptos
      // v56 · solo se unifican bloques del MISMO periodo y consecutivo (un número repetido en otro periodo es otra factura)
      const kNum = f.numero + '|' + f.periodo; const prev = byNum.get(kNum);
      if (!prev || (prev.consecutivo && f.consecutivo && prev.consecutivo !== f.consecutivo)) { if (!prev) byNum.set(kNum, f); else byNum.set(kNum + '|' + f.consecutivo, f); out.facturas.push(f); return; }
      const key = (k) => [k.codigo, k.nombre, k.cantidad, k.valor, k.saldoAnterior].join('|');
      const cnt = {}; prev.conceptos.forEach((k) => { cnt[key(k)] = (cnt[key(k)] || 0) + 1; });
      const vistos = {}; f.conceptos.forEach((k) => { const q = key(k); vistos[q] = (vistos[q] || 0) + 1; if (vistos[q] > (cnt[q] || 0)) prev.conceptos.push(k); });
      Object.keys(f).forEach((x) => { if (x !== 'conceptos' && (prev[x] === null || prev[x] === undefined || prev[x] === '')) prev[x] = f[x]; });
      prev.bloques = (prev.bloques || 1) + 1;
    });
    out.facturas.forEach(netearComun);
    // v56 · dos o más facturas en el mismo mes (p. ej. por cambio de medidor): cada una queda con su propio periodo
    //       «AAAA-MM-1», «AAAA-MM-2»… en el orden en que se emitieron (consecutivo); se muestran como «Octubre 2026 (1)» y «(2)»
    { const porMes = {}; out.facturas.forEach((f) => { (porMes[f.periodo] = porMes[f.periodo] || []).push(f); });
      Object.keys(porMes).forEach((p) => { const L = porMes[p]; if (L.length < 2) return;
        L.sort((a, b) => ((+a.consecutivo || 0) - (+b.consecutivo || 0)) || ((parseDMY(a.fechaLectura) || 0) - (parseDMY(b.fechaLectura) || 0)));
        L.forEach((f, i) => { f.periodoBase = p; f.dupMes = i + 1; f.dupDe = L.length; f.periodo = p + '-' + (i + 1); }); }); }
    out.facturas.sort((a, b) => (a.periodo < b.periodo ? 1 : a.periodo > b.periodo ? -1 : 0));
    return out;
  }
  /* Cuentas de áreas comunes: el medidor registra todo el edificio. Los descuentos comunes son lo que registraron
     los demás medidores y se restan del concepto principal para obtener lo propio de la cuenta:
     CONSUMO ACTIVA − DESCUENTO COMUN A · CONTRIBUCION ACTIVA − DESC COMUN CONTRIB A · IMPTO MUNIC ALUM PUB − DESC COMUN IMP A.PUB.
     Todos los cálculos (tarifa, desviación, meta y cobro CREG, redistribución, sumas y discriminación) usan los valores netos. */
  const COMUN = [
    { base: /^CONSUMO ACTIVA/i, desc: /^DESC(?:UENTO)?\.?\s*COMUN\s*A\b(?!.*(?:CONTRIB|IMP|A\.?\s*PUB))/i, clave: 'energia', kwh: true },
    { base: /^CONTRIBUCION ACTIVA/i, desc: /^DESC(?:UENTO)?\.?\s*COMUN\s*CONTRIB/i, clave: 'contribucion', kwh: true },
    { base: /ALUM/i, desc: /^DE?SC(?:UENTO)?\.?\s*COMUN\s*IMP|^DEC\.?\s*COMUN\s*IMP/i, clave: 'alumbrado', kwh: false }
  ];
  function netearComun(f) {
    if (!f || !f.conceptos || !f.conceptos.length || f.comun) return f;
    const hay = f.conceptos.some((k) => /COMUN/i.test(k.nombre)); if (!hay) return f;
    const com = { energia: null, contribucion: null, alumbrado: null, kwh: 0, consumoBruto: f.consumo };
    COMUN.forEach((r) => {
      const ds = f.conceptos.filter((k) => r.desc.test(k.nombre) && !r.base.test(k.nombre)); if (!ds.length) return;
      const b = f.conceptos.find((k) => r.base.test(k.nombre) && !/COMUN/i.test(k.nombre));
      // el R_HISFAC trae la cantidad del descuento en positivo y el valor en negativo: se toma siempre su magnitud y se resta
      const dv = ds.reduce((t, k) => t + Math.abs(+k.valor || 0), 0), dc = ds.reduce((t, k) => t + Math.abs(+k.cantidad || 0), 0);
      com[r.clave] = { valorBruto: b ? b.valor : null, cantidadBruta: b ? b.cantidad : null, descValor: -dv, descCantidad: -dc };
      if (b) { b.valorBruto = b.valor; b.cantidadBruta = b.cantidad; b.valor = (b.valor || 0) - dv; if (r.kwh && b.cantidad !== null && dc) b.cantidad = b.cantidad - dc; }
      ds.forEach((k) => { k.comunAplicado = true; });
      if (r.clave === 'energia' && dc) com.kwh = dc;
    });
    if (!com.energia && !com.contribucion && !com.alumbrado) return f;
    f.conceptosOriginales = f.conceptos.slice();
    f.conceptos = f.conceptos.filter((k) => !k.comunAplicado);
    if (com.kwh && f.consumo !== null && f.consumo !== undefined) {
      // si el histórico ya trae el consumo neto no se descuenta dos veces
      const bruto = com.energia && com.energia.cantidadBruta;
      if (bruto === null || bruto === undefined || f.consumo === bruto) f.consumo = f.consumo - com.kwh;
    }
    f.comun = com; return f;
  }
  // el concepto de reconexión no siempre se llama igual en el HISFAC (RECONEXION, COBRO RECONEXION, RECONECCION, REINSTALACION, CORTE Y RECONEXION…)
  const sinTilde = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  const RECONEX_RE = /RECONE(X|CC|CT)|RE[\s.-]*CONEX|REINSTAL|RESTABLEC|REACTIVACION\s*(DEL\s*)?SERV|CORTE\s*Y\s*RECO|SUSP(ENSION)?\.?\s*Y\s*RECO|(COBRO|CARGO|DERECHO|SERV(ICIO)?)\s*(DE\s*)?REC(ON)?\b|\bREC\.?\s*(Y\s*)?CON(EX)?\b/;
  const esReconexionConc = (nombre) => RECONEX_RE.test(sinTilde(nombre));
  const concept = (f, re) => (f && f.conceptos ? f.conceptos.find((k) => re.test(k.nombre)) : null) || null;
  const tieneAjustes = (f) => !!(f && f.conceptos && f.conceptos.some((k) => AJUSTE_RE.test(k.nombre) && ((k.valor || 0) !== 0 || (k.cantidad || 0) !== 0)));

  /* ------------------------------------------------------------------ */
  /* R_ANACOM · Análisis de consumos                                     */
  /* ------------------------------------------------------------------ */
  function tipoDe(txt) {
    const t = String(txt || '').toLowerCase();
    if (/promedio|^cpi$/.test(t)) return 'CPI';
    if (/modific|^mod$/.test(t)) return 'MOD';
    if (/estimad/.test(t)) return 'EST';
    if (/lectura tomada|^clt$/.test(t)) return 'CLT';
    return '';
  }
  /* R_ANACOM en Excel (AnalisisConsumosDetallados): filas ya leídas de la hoja; se ubican las columnas por su encabezado */
  function parseAnacomFilas(rows, dmy) {
    const nrm = (x) => String(x === null || x === undefined ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[_\s]+/g, ' ').replace(/^F (?=LECTURA|FACTURA)/, 'FECHA ').trim();
    const num = (v) => { if (typeof v === 'number') return v; const t = String(v || '').trim(); if (!t) return null; const n = kwhHis(t); return isFinite(n) ? n : null; };
    const out = { cliente: {}, rows: [] }; const c = out.cliente; c.factorMult = 1;
    // datos del encabezado (pares «etiqueta: valor» en cualquier celda)
    const plano = rows.slice(0, 40).map((r) => (r || []).map((v) => String(v === null || v === undefined ? '' : v)).join('  ')).join('\n');
    let m;
    if ((m = plano.match(/C[oó]digo\s*(?:del\s*)?Cliente\s*:?\s*(\d{4,})/i) || plano.match(/Cuenta\s*:?\s*(\d{4,})/i))) c.codigo = m[1];
    if ((m = plano.match(/Estrato[^0-9\n]{0,12}(\d)/i))) c.estrato = +m[1];
    if ((m = plano.match(/Clase\s*(?:de\s*)?Servicio\s*:?\s*(\d)/i))) c.clase = +m[1];
    if ((m = plano.match(/Saldo\s*Actual\s*:?\s*\$?\s*([\d.,]+)/i))) c.saldoActual = moneyToInt(m[1]);
    if ((m = plano.match(/\b(Urbano|Rural)\b/i))) c.zona = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
    if ((m = plano.match(/F(?:actor)?\.?\s*(?:de\s*)?Multiplicaci[oó]n\s*:?\s*(\d+)/i))) c.factorMult = +m[1];
    if ((m = plano.match(/(?:N[uú]mero\s*(?:de(?:l)?\s*)?)?Medidor\s*(?:No\.?|N[uú]mero)?\s*:?\s*([A-Z0-9][A-Z0-9-]{4,})/i)) && /\d/.test(m[1])) c.medidor = m[1];
    // fila de encabezados: la que tenga una columna de fecha y una de consumo
    let h = -1, H = [];
    for (let i = 0; i < Math.min(rows.length, 60); i++) { const r = (rows[i] || []).map(nrm); if (r.some((x) => /FECHA/.test(x)) && r.some((x) => /CONSUMO|KWH/.test(x))) { h = i; H = r; break; } }
    if (h < 0) return out;
    const col = (re, no) => H.findIndex((x) => re.test(x) && !(no && no.test(x)));
    const iF = (function () { let i = col(/FECHA.*LECT/); if (i < 0) i = col(/^FECHA$/); if (i < 0) i = col(/FECHA/, /FACTUR|VENC|PAGO|EXPED/); return i; })();
    const iC = (function () { let i = col(/CONSUMO.*(FACTUR|ACTIV)/, /REACT/); if (i < 0) i = col(/^CONSUMO/, /REACT|PROM|DIAR/); if (i < 0) i = col(/KWH/, /REACT/); return i; })();
    const iLT = col(/LECT.*TOMAD/); const iLF = col(/LECT.*FACTUR/); const iL = iLT < 0 && iLF < 0 ? col(/^LECTURA|LECTURA ACTUAL/, /FECHA|ANTERIOR|TIPO|FORMA/) : -1;
    const iT = (function () { let i = col(/FORMA|TIPO.*(CALC|CONS|LECT)|CALCULAD|CALCULO|CLASE.*LECT|SOLUCION/); if (i < 0) i = col(/^TIPO/); return i; })();
    const iOc = col(/COD.*OBS|OBS.*COD/); const iO = col(/OBSERV|NOVEDAD|CAUSA/, /COD|VERIFIC/);
    const iFac = col(/FACTOR/); const iCta = col(/CUENTA|CLIENTE/, /NOMBRE/); const iMed = col(/MEDIDOR/, /MARCA|TIPO/); const iMar = col(/MARCA/);
    const seen = new Set();
    for (let i = h + 1; i < rows.length; i++) {
      const r = rows[i] || []; const f = iF >= 0 ? dmy(r[iF]) : '';
      if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(f)) continue;
      const fecha = normDMY(f); if (seen.has(fecha)) continue;
      const cons = iC >= 0 ? num(r[iC]) : null; if (cons === null) continue;
      seen.add(fecha);
      let tipo = iT >= 0 ? tipoDe(String(r[iT] || '').trim()) : '';
      if (!tipo && iT >= 0 && /^\s*(1|L|LT)\s*$/i.test(String(r[iT]))) tipo = 'CLT';
      const ot = iO >= 0 ? String(r[iO] || '').trim() : ''; let oc = iOc >= 0 ? num(r[iOc]) : null;
      let obsTxt = ot; if (oc === null && /^\d{1,3}$/.test(ot)) { oc = +ot; obsTxt = ''; } else { const mo = ot.match(/^(\d{1,3})\s*[-–:]\s*(.+)$|^(\d{1,3})\s+([A-Za-zÁÉÍÓÚÑ].*)$/); if (oc === null && mo) { oc = +(mo[1] || mo[3]); obsTxt = mo[2] || mo[4]; } }
      out.rows.push({ tipoRaw: iT >= 0 ? String(r[iT] || '').trim() : '', fecha, lecTomada: iLT >= 0 ? num(r[iLT]) : null, lecFact: iLF >= 0 ? num(r[iLF]) : (iL >= 0 ? num(r[iL]) : null), consumo: Math.trunc(cons), tipo, obsCode: oc, obsTxt });
      if (!c.codigo && iCta >= 0 && /\d{4,}/.test(String(r[iCta]))) c.codigo = String(r[iCta]).replace(/\D/g, '');
      if (iFac >= 0 && num(r[iFac]) > 1) c.factorMult = num(r[iFac]);
      if (!c.medidor && iMed >= 0 && r[iMed]) c.medidor = String(r[iMed]).trim(); if (!c.marca && iMar >= 0 && r[iMar]) c.marca = String(r[iMar]).trim();
    }
    out.rows.sort((a, b) => parseDMY(b.fecha) - parseDMY(a.fecha));
    out.excel = true; return out;
  }
  function parseAnacom(textRaw) {
    const text = String(textRaw || '').replace(/\u00a0/g, ' ');
    const out = { cliente: {}, rows: [] };
    let m; const c = out.cliente;
    c.codigo = (m = text.match(/C[oó]digo Cliente\s*:\s*(\d+)/i)) ? m[1] : '';
    c.estrato = (m = text.match(/Estrato\s*\/\s*Nivel\s*:\s*(\d)/i)) ? +m[1] : null;
    c.clase = (m = text.match(/Clase Servicio\s*:\s*(\d)\s+([A-Za-záéíóúÁÉÍÓÚ]+)/i)) ? +m[1] : null;
    c.saldoActual = (m = text.match(/Saldo Actual\s*:\s*\$\s*([\d.,]+)/i)) ? moneyToInt(m[1]) : null;
    c.zona = (m = text.match(/\b(Urbano|Rural)\b/)) ? m[1] : '';
    c.medidor = (m = text.match(/N[uú]mero\s*:\s*(\d{5,})\s+Marca/i)) ? m[1] : '';
    c.marca = (m = text.match(/Marca\s*:\s*([A-Za-z0-9\-]+)\s+Tipo/i)) ? m[1] : '';
    c.factorMult = (m = text.match(/F\.?\s*Multiplicaci[oó]n\s*:\s*(\d+)/i)) ? +m[1] : 1;
    const seen = new Set();
    text.split('\n').forEach((raw) => {
      const ln = raw.replace(/\s+/g, ' ').trim();
      const r = ln.match(/^(\d{1,2}\/\d{2}\/\d{4})\s+((?:\d+(?:[.,]\d+)?\s+)+?)(Lectura Tomada|Lectura Modificada|Promedio Individual|Lectura Estimada|Promedio|Estimad[oa]|CLT|CPI|MOD)\b(.*)$/i);
      if (!r) return;
      const nums = r[2].trim().split(' ').filter(Boolean);
      if (nums.length < 2) return;
      // en el informe, desde 1000 en adelante el número trae punto de miles (1.000 = 1000); la coma es decimal
      const anaNum = kwhHis;
      const consumo = Math.trunc(anaNum(nums[nums.length - 1]));
      const lects = nums.slice(0, -1).map(anaNum);
      let lecTomada = null, lecFact = null;
      if (lects.length >= 2) { lecTomada = lects[0]; lecFact = lects[1]; } else { lecFact = lects[0]; }
      const o = r[4].trim().match(/(\d{1,3})\s+([A-ZÁÉÍÓÚÑ=+][^\n]*)$/);
      const fecha = normDMY(r[1]);
      if (seen.has(fecha)) return; seen.add(fecha);
      out.rows.push({ fecha, lecTomada, lecFact, consumo, tipo: tipoDe(r[3]), obsCode: o ? +o[1] : null, obsTxt: o ? o[2].trim() : '' });
    });
    out.rows.sort((a, b) => parseDMY(b.fecha) - parseDMY(a.fecha));
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Ciclos: fusión de R_HISFAC + R_ANACOM                               */
  /* ------------------------------------------------------------------ */
  const TIPO_TXT = { CLT: 'Lectura tomada', CPI: 'Promedio individual', MOD: 'Lectura modificada', EST: 'Lectura estimada' };
  function buildCycles(hisfac, anacom) {
    const list = []; const warns = [];
    const mk = (fecha) => ({ fecha, date: parseDMY(fecha), consumo: null, dias: null, tipo: '', lecTomada: null, lecFact: null, factura: null, obs: '' });
    // si el encabezado del R_HISFAC trae consumo 0 o la fecha de lectura es la de facturación, se toma la lectura real del R_ANACOM del mismo periodo
    if (hisfac && anacom) hisfac.facturas.forEach((f) => {
      const ff = normDMY(f.fechaFact);
      if (f.fechaCorregida || !(f.consumo === 0 || (ff && ff === f.fechaLectura))) return;
      const [y, mo] = f.periodo.split('-');
      const r = anacom.rows.find((x) => { const p = x.fecha.split('/'); return p[2] === y && p[1] === mo; });
      if (!r || r.fecha === f.fechaLectura) return;
      warns.push('Periodo ' + f.periodo + ': el R_HISFAC trae fecha de lectura ' + f.fechaLectura + ' y consumo ' + f.consumo + '; se tomó la lectura del R_ANACOM (' + r.fecha + ', ' + r.consumo + ' kWh).');
      f.fechaLecturaHis = f.fechaLectura; f.fechaLectura = r.fecha; if (!f.comun) f.consumo = r.consumo; f.diasHis = f.dias; f.dias = null; f.fechaCorregida = true;
    });
    if (hisfac) hisfac.facturas.forEach((f) => { if (!f.fechaLectura || list.some((x) => x.fecha === f.fechaLectura && x.factura && x.factura.periodo === f.periodo && x.factura.numero === f.numero)) return; /* v56 · dos facturas con la misma fecha de lectura (p. ej., cambio de medidor) se conservan */ const c = mk(f.fechaLectura); c.consumo = f.consumo; c.dias = f.dias; c.factura = f; c.srcH = true; const kq = concept(f, /^CONSUMO ACTIVA/i); c.cantFact = kq && kq.cantidad !== null ? kq.cantidad : null; c.diasFact = f.diasHis || f.dias; list.push(c); });
    if (anacom) anacom.rows.forEach((r) => {
      let c = list.find((x) => x.fecha === r.fecha) || list.find((x) => x.date && r.fecha && Math.abs(diffDays(x.fecha, r.fecha)) <= 2);
      if (!c) { c = mk(r.fecha); list.push(c); }
      const brutoH = c.factura && c.factura.comun ? c.factura.comun.consumoBruto : null;
      if (c.srcH && c.consumo !== null && r.consumo !== null && c.consumo !== r.consumo && r.consumo !== brutoH) warns.push('El consumo del ' + c.fecha + ' difiere entre R_HISFAC (' + c.consumo + ') y R_ANACOM (' + r.consumo + ').');
      if (c.consumo === null) { c.consumo = r.consumo; c.sinNeteo = true; }
      c.tipo = r.tipo; c.lecTomada = r.lecTomada; c.lecFact = r.lecFact; c.obs = r.obsTxt; c.obsCode = r.obsCode; c.srcA = true;
    });
    const cycles = list.sort((a, b) => (a.date - b.date) || ((+(a.factura && a.factura.consecutivo) || 0) - (+(b.factura && b.factura.consecutivo) || 0)));
    const esComun = hisfac && hisfac.facturas.some((f) => f.comun);
    if (esComun) {
      const sinNeto = cycles.filter((c) => c.sinNeteo && c.consumo);
      if (sinNeto.length) warns.push('Cuenta de áreas comunes: ' + sinNeto.length + ' periodo(s) solo vienen en el R_ANACOM (' + sinNeto.map((c) => c.fecha).join(', ') + ') y su consumo incluye el de los demás predios. Descargue un R_HISFAC que los incluya o corrija el consumo en «Facturas».');
    }
    cycles.forEach((c, i) => {
      const prev = cycles[i - 1];
      c.diasCalc = prev ? diffDays(c.fecha, prev.fecha) : null;
      if (c.dias === null || c.dias === undefined || c.dias <= 0) c.dias = c.diasCalc;
      else if (c.diasCalc && Math.abs(c.diasCalc - c.dias) > 2) warns.push('Los días facturados del ' + c.fecha + ' (' + c.dias + ') no coinciden con la diferencia entre lecturas (' + c.diasCalc + ').');
      c.inicio = prev ? addDays(prev.fecha, 1) : (c.dias ? addDays(c.fecha, -(c.dias - 1)) : '');
      c.idx = i;
    });
    return { cycles, warns };
  }
  const lectura = (c) => (c ? (c.lecFact !== null ? c.lecFact : c.lecTomada) : null);

  /* ------------------------------------------------------------------ */
  /* Metodología CREG 101 120 de 2026 (Flash Informativo 94 v4)          */
  /* ------------------------------------------------------------------ */
  // Metas de referencia diarias (kWh/día) por clase-estrato-área. Fuente: diapositiva 8 del Flash 94 v4.
  const META_REF = {
    '1-1-Urbano': 5.766667, '1-1-Rural': 4.333333, '1-2-Urbano': 5.766667, '1-2-Rural': 4.333333, '1-3-Urbano': 5.766667, '1-3-Rural': 4.333333,
    '1-4-Urbano': 3.864368, '1-4-Rural': 3.188393, '1-5-Urbano': 4.535715, '1-5-Rural': 5.588653, '1-6-Urbano': 5.097869, '1-6-Rural': 11.480646,
    '2-0-Urbano': 6.186024, '2-0-Rural': 9.483871, '3-0-Urbano': 12.648474, '3-0-Rural': 7.891667
  };
  const CRO_KWH = 1898.37; // tope del cobro adicional por kWh (estrato 4, julio)
  function metaReferencia(clase, estrato, zona) {
    const z = /rural/i.test(zona) ? 'Rural' : /urbano/i.test(zona) ? 'Urbano' : ''; if (!z || !clase) return null;
    const v = META_REF[clase + '-' + (clase === 1 ? estrato : 0) + '-' + z]; return v === undefined ? null : v;
  }
  function claseInfo(clase, estrato, facturaConContrib) {
    if (clase === 1) {
      const est = estrato || 0;
      return { factor: est <= 3 ? 0.3 : 0.5, contribuye: facturaConContrib !== null ? facturaConContrib : est >= 5, label: 'Residencial ' + est, subsidiado: est >= 1 && est <= 3 };
    }
    if (clase === 2) return { factor: 0.7, contribuye: facturaConContrib !== null ? facturaConContrib : true, label: 'Comercial', subsidiado: false };
    if (clase === 3) return { factor: 0.7, contribuye: facturaConContrib !== null ? facturaConContrib : false, label: 'Industrial', subsidiado: false };
    return { factor: null, contribuye: false, label: 'Clase no cubierta por el programa', subsidiado: false };
  }
  // Consumo > 110 % de la meta → excedente × factor × tarifa (el valor se trunca al peso, como en el ejemplo oficial)
  function cregCobro(consumo, dias, metaDiaria, factor, tarifa) {
    const meta = metaDiaria * dias; const limite = meta * 1.1;
    const exc = consumo > limite ? consumo - limite : 0;
    let unit = factor * tarifa; let tope = false;
    if (unit > CRO_KWH) { unit = CRO_KWH; tope = true; }
    return { meta, limite, excedente: trunc2(exc), excedenteExacto: exc, pct: meta > 0 ? (consumo / meta) * 100 : null, cobro: Math.round(exc * unit), tope }; // v56 · redondeo al peso, igual que la TablaSimulacionCobroCreg101-120-2026
  }
  function tarifaDe(inv, info) {
    const k = concept(inv, /^CONSUMO ACTIVA/i);
    if (!k || !k.cantidad || k.valor === null) return null;
    const cu = k.valor / k.cantidad;
    return { cu, tarifa: cu * (info.contribuye ? 1.2 : 1) };
  }
  // Excedente exacto implícito en el cobro facturado → meta del ciclo (método inverso)
  /* v56 · el cobro CREG lo liquida el sistema con los kWh FACTURADOS (cantidad del concepto CONSUMO ACTIVA) y los días
     facturados de la factura, no con el consumo del encabezado (que puede venir en 0, p. ej. en cambio de medidor) */
  const consCreg = (cy) => (cy && cy.cantFact !== null && cy.cantFact !== undefined ? cy.cantFact : cy ? cy.consumo : null);
  const diasCreg = (cy) => (cy ? (cy.diasFact || cy.dias) : null);
  function metaImplicita(cycle, info) {
    const inv = cycle.factura; if (!inv || !info.factor) return null;
    const k = concept(inv, /CREG/i); const t = tarifaDe(inv, info); const cc = consCreg(cycle), dd = diasCreg(cycle);
    if (!k || !t || !k.valor || !cc || !dd) return null;
    const exc = k.valor / (info.factor * t.tarifa); const meta = (cc - exc) / 1.1;
    const md4 = Math.round((meta / dd) * 10000) / 10000; // meta diaria a 4 decimales, como se digita en la calculadora CREG
    return { excedente: exc, metaCiclo: meta, metaDiaria: md4, metaDiariaExacta: meta / dd, cu: t.cu, tarifa: t.tarifa, concordaCantidad: k.cantidad === null || Math.abs(exc - k.cantidad) <= 0.75 };
  }
  function median(arr) { const a = arr.slice().sort((x, y) => x - y); const n = a.length; if (!n) return null; return n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2; }
  // Meta diaria = mediana del consumo diario de los 12 últimos periodos con fecha de lectura ≤ corte,
  // sin los periodos de consumo cero (art. 6); en estratos 1-3 no puede ser menor a la subsistencia diaria.
  function metaMediana(cycles, corte, info, subsistencia, opts) {
    opts = opts || {}; const cut = parseDMY(corte); if (!cut) return null;
    // con R_HISFAC la mediana usa los periodos facturados: cantidad del concepto CONSUMO ACTIVA y días facturados (así lo liquida el sistema)
    const conFact = cycles.some((c) => c.factura && c.cantFact !== null && c.cantFact !== undefined);
    const base = conFact ? cycles.filter((c) => c.factura && c.cantFact !== null && c.cantFact !== undefined).map((c) => Object.assign({}, c, { consumo: c.cantFact, dias: c.diasFact || c.dias })) : cycles;
    const upto = base.filter((c) => c.date <= cut && c.consumo !== null && c.dias > 0).sort((a, b) => b.date - a.date).slice(0, 12).reverse();
    const ceros = upto.filter((c) => c.consumo === 0);
    const used = upto.filter((c) => c.consumo > 0 && !(opts.sinPromedio && c.tipo === 'CPI'));
    const serie = used.map((c) => ({ fecha: c.fecha, periodo: c.factura ? c.factura.periodo : '', consumo: c.consumo, dias: c.dias, tipo: c.tipo, diaria: c.consumo / c.dias }));
    const diasLectura = upto.filter((c) => c.tipo !== 'CPI').reduce((s, c) => s + (c.dias || 0), 0);
    const med = median(serie.map((s) => s.diaria));
    let piso = null, diaria = med;
    if (info.subsidiado && subsistencia) { piso = subsistencia / 30; if (med === null || med < piso) diaria = piso; }
    return {
      cerosLista: ceros.map((c) => ({ fecha: c.fecha, periodo: c.factura ? c.factura.periodo : '' })), corte, desde: upto.length ? upto[0].fecha : '', hasta: upto.length ? upto[upto.length - 1].fecha : '', n: serie.length, nPeriodos: upto.length, ceros: ceros.length, serie, diasLectura, mediana: med, piso,
      aplicoPiso: piso !== null && (med === null || med < piso), diaria, fuenteSerie: conFact ? 'cantidad facturada (R_HISFAC)' : 'consumo leído', tipo: diasLectura >= 180 ? 'Individual' : 'Referencia', completa: upto.length >= 12,
      promedios: upto.filter((c) => c.tipo === 'CPI').map((c) => c.fecha)
    };
  }

  /* ------------------------------------------------------------------ */
  /* Análisis integral del caso                                          */
  /* ------------------------------------------------------------------ */
  function analyze(S) {
    const A = { warns: [], notes: [] };
    const params = Object.assign({ corte: '03/08/2026', subsistencia: 173, cobroDesde: '2026-10', sinPromedio: false, neutralizar: false, K: 0, modoPar: false }, S.params || {});
    A.params = params;
    const hisfac = S.hisfac || null, anacom = S.anacom || null;
    const bc = buildCycles(hisfac, anacom); A.cycles = bc.cycles; A.warns.push(...bc.warns); A.anacomRows = anacom ? anacom.rows : [];
    const cycles = A.cycles;
    const cli = (hisfac && hisfac.cliente) || {}; const cliA = (anacom && anacom.cliente) || {};
    A.cliente = {
      codigo: cli.codigo || cliA.codigo || '', estrato: cli.estrato !== undefined && cli.estrato !== null ? cli.estrato : cliA.estrato,
      clase: cli.clase || cliA.clase, saldoActual: cli.saldoActual !== null && cli.saldoActual !== undefined ? cli.saldoActual : cliA.saldoActual,
      municipio: cli.municipio || '', zona: cli.zona || cliA.zona || '', nombre: cli.nombre || ''
    };
    if (hisfac && anacom && cli.codigo && cliA.codigo && cli.codigo !== cliA.codigo) A.warns.push('La cuenta de R_HISFAC (' + cli.codigo + ') no coincide con la de R_ANACOM (' + cliA.codigo + ').');
    const withInv = cycles.filter((c) => c.factura);
    const conAjustes = withInv.filter((c) => tieneAjustes(c.factura));
    if (conAjustes.length) A.warns.push('El R_HISFAC ya contiene ajustes aplicados (' + conAjustes.map((c) => c.factura.periodo).join(', ') + '): las facturas pueden mostrar consumos ya modificados. Para calcular el ajuste genere el R_HISFAC antes de aplicarlo.');

    // factura de referencia (la reclamada): la elegida, o la última emitida hasta la fecha de la solicitud
    const pool = withInv.length ? withInv : cycles;
    let ref = null;
    if (S.refNumero) ref = /^c:/.test(S.refNumero) ? cycles.find((c) => c.fecha === S.refNumero.slice(2)) || null : cycles.find((c) => c.factura && c.factura.numero === S.refNumero) || null;
    // v51 · si se seleccionaron facturas reclamadas, la de referencia es la más reciente de ellas
    if (!ref && (S.reclamados || []).length) { const selP = new Set(S.reclamados); const sel = cycles.filter((c) => c.factura && selP.has(c.factura.periodo)).sort((a, b) => b.date - a.date); if (sel.length) ref = sel[0]; }
    if (!ref) {
      const fs = parseDMY(S.caso && S.caso.fechaSolicitud);
      const hasta = fs ? pool.filter((c) => { const d = parseDMY(c.factura ? c.factura.fechaFact : c.fecha); return !d || d <= fs; }) : pool;
      ref = hasta.length ? hasta[hasta.length - 1] : (pool.length ? pool[pool.length - 1] : null);
    }
    A.ref = ref;
    // ---- facturas en reclamación (más reciente primero): tabla, textos con meses y saldo ----
    const reclP = new Set(S.reclamados || []);
    let recl = cycles.filter((c) => c.factura && reclP.has(c.factura.periodo)).sort((a, b) => b.date - a.date);
    if (!recl.length && ref) recl = [ref];
    A.recl = recl; A.ultimaReclamada = recl[0] || ref || null;
    // el saldo pendiente es el valor de la última factura reclamada (no el saldo actual de la cuenta, que puede incluir facturas posteriores)
    A.saldoFactura = A.ultimaReclamada && A.ultimaReclamada.factura && A.ultimaReclamada.factura.total !== null && A.ultimaReclamada.factura.total !== undefined ? A.ultimaReclamada.factura.total : null;
    A.saldoBase = A.saldoFactura !== null ? A.saldoFactura : (A.cliente.saldoActual !== undefined ? A.cliente.saldoActual : null);   // v62 · el saldo manual se retiró: el saldo sale del R_HISFAC
    // cobro(s) CREG facturados en esa misma factura: no hacen parte de las sumas no objeto de reclamo ni de los valores en reclamación
    A.cregFactura = A.ultimaReclamada && A.ultimaReclamada.factura && A.ultimaReclamada.factura.conceptos
      ? A.ultimaReclamada.factura.conceptos.filter((k) => /CREG/i.test(k.nombre)).reduce((t, k) => t + (+k.valor || 0) + ((A.recl || []).length > 1 ? Math.max(0, +k.saldoAnterior || 0) : 0), 0) : 0;   // con varias facturas reclamadas también sale el CREG que viene en saldo anterior
    // v83 · cobro CREG de cada factura reclamada (concepto «COBRO ADICI. CREG», sin ajustes ni intereses)
    A.cregPorFactura = recl.filter((c) => c.factura && c.factura.conceptos).map((c) => ({ periodo: c.factura.periodo, numero: c.factura.numero, valor: c.factura.conceptos.filter((k) => /CREG/i.test(k.nombre) && !/^AJ|INTER/i.test(String(k.nombre).trim())).reduce((t, k) => t + (+k.valor || 0), 0) })).filter((x) => x.valor > 0).sort((a, b) => (a.periodo < b.periodo ? -1 : 1));
    // facturas emitidas después de la última reclamada (durante el trámite)
    const maxP = recl.reduce((m, c) => (c.factura && c.factura.periodo > m ? c.factura.periodo : m), '');
    const fSolic = parseDMY(S.caso && S.caso.fechaSolicitud);
    A.posteriores = maxP ? cycles.filter((c) => { if (!c.factura || c.factura.periodo <= maxP) return false; const ff = parseDMY(c.factura.fechaFact); return !(fSolic && ff && ff <= fSolic); }).sort((a, b) => a.date - b.date) : [];
    // factor de multiplicación del medidor (la lectura se multiplica por el factor para obtener el consumo real)
    A.factor = S.factor && S.factor > 1 ? S.factor : (anacom && anacom.cliente && anacom.cliente.factorMult > 1 ? anacom.cliente.factorMult : 1);
    const inv0 = ref && ref.factura;
    const hasContrib = inv0 ? !!concept(inv0, /CONTRIBUCION ACTIVA/i) : null;
    A.info = claseInfo(A.cliente.clase, A.cliente.estrato, hasContrib);
    let sub = null;
    cycles.forEach((c) => { const k = concept(c.factura, /^SUBSIDIO/i); if (k && k.cantidad) sub = Math.max(sub || 0, k.cantidad); });
    A.subsistenciaFactura = sub;
    // subsistencia: 1) kWh subsidiados que trae la factura; 2) listado de municipios (municipio del predio o del SAC, departamento del SAC); 3) valor elegido
    { const cs = S.caso || {}; const munP = A.cliente.municipio || cs.municipio || '';
      let tm = subsMunicipio(munP, cs.departamento); if ((!tm || tm.valor === null) && cs.municipio && normMun(cs.municipio) !== normMun(munP)) { const t2 = subsMunicipio(cs.municipio, cs.departamento); if (t2 && t2.valor !== null) tm = t2; }
      A.subsTabla = tm; A.subsMun = munP;
      if (sub === 173 || sub === 130) { A.subsistencia = sub; A.subsFuente = 'factura'; }
      else if (tm && tm.valor !== null) { A.subsistencia = tm.valor; A.subsFuente = 'tabla'; }
      else { A.subsistencia = params.subsistencia; A.subsFuente = 'seleccion'; }
      if (A.info.subsidiado && sub !== null && sub !== 173 && sub !== 130) A.notes.push('Los kWh subsidiados de la factura (' + sub + ') no equivalen a 173 ni 130; se usó ' + (A.subsFuente === 'tabla' ? 'el listado de municipios (' + A.subsistencia + ' kWh).' : 'el valor seleccionado (' + params.subsistencia + ' kWh).'));
      if (tm && tm.ambiguo && A.subsFuente !== 'factura') A.notes.push('El municipio «' + munP + '» existe en dos departamentos con distinto consumo de subsistencia; cargue el SAC (departamento del solicitante) para definirlo.'); }

    // ---- meta ----
    A.med = (cycles.length && A.info.factor) ? metaMediana(cycles, params.corte, A.info, A.subsistencia, { sinPromedio: params.sinPromedio }) : null;
    const cregCycle = (() => {
      const cand = withInv.filter((c) => concept(c.factura, /CREG/i));
      if (ref && ref.factura && concept(ref.factura, /CREG/i)) return ref;
      return cand.length ? cand[cand.length - 1] : ref;
    })();
    A.cregCycle = cregCycle;
    A.impl = cregCycle ? metaImplicita(cregCycle, A.info) : null;
    A.refTabla = metaReferencia(A.cliente.clase, A.cliente.estrato, A.cliente.zona);
    let sel = null; const MARG = 0.6;
    const concuerda = (diaria) => (A.impl && cregCycle ? Math.abs(A.impl.metaCiclo - diaria * diasCreg(cregCycle)) : null);
    if (S.metaManualDiaria > 0) sel = { fuente: 'manual', diaria: S.metaManualDiaria, revisar: false };
    else if (A.med && A.med.completa && A.med.tipo === 'Individual' && A.med.diaria) {
      sel = { fuente: 'historico', diaria: A.med.diaria, revisar: false };
      const d = concuerda(A.med.diaria); if (d !== null) { sel.concuerda = d <= MARG; if (!sel.concuerda) { sel.revisar = true; sel.diferencia = d; } }
    } else if (A.med && A.med.tipo === 'Referencia' && A.refTabla) {
      sel = { fuente: 'referencia', diaria: A.refTabla, revisar: false };
      const d = concuerda(A.refTabla); if (d !== null) { sel.concuerda = d <= MARG; if (!sel.concuerda) { sel.revisar = true; sel.diferencia = d; } }
    } else if (A.med && A.med.tipo === 'Individual' && A.med.diaria && A.impl && concuerda(A.med.diaria) !== null && concuerda(A.med.diaria) <= MARG) sel = { fuente: 'historico', diaria: A.med.diaria, revisar: false, concuerda: true };
    else if (A.impl) sel = { fuente: 'factura', diaria: A.impl.metaDiaria, revisar: false };
    else if (A.refTabla && !A.med) sel = { fuente: 'referencia', diaria: A.refTabla, revisar: true };
    else if (A.med && A.med.diaria && A.med.tipo === 'Individual') sel = { fuente: 'historico-parcial', diaria: A.med.diaria, revisar: true };
    /* v56 · si la meta del histórico no coincide con la que aplicó el sistema en la factura con cobro CREG, el cálculo se hace
       con la meta de la factura (así cuadra con lo facturado y con la calculadora CREG) y se deja la diferencia como observación */
    if (sel && sel.revisar && sel.diferencia !== undefined && A.impl && !(S.metaManualDiaria > 0)) {
      A.notes.push('La meta calculada con el histórico (' + Core_fmt(sel.diaria) + ' kWh/día) difiere de la aplicada en la factura con cobro CREG (' + Core_fmt(A.impl.metaDiaria) + ' kWh/día); el cálculo se realizó con la meta de la factura. Verifique si la meta facturada es correcta.');
      sel = { fuente: 'factura', diaria: A.impl.metaDiaria, revisar: false, metaHistorico: sel.diaria };
    }
    A.metaSel = sel;
    if (A.med && !A.med.completa && sel && sel.fuente === 'factura') A.notes.push('El histórico trae ' + A.med.nPeriodos + ' de los 12 periodos anteriores al ' + params.corte + '; la meta se dedujo del cobro CREG facturado.');
    if (A.med && A.med.tipo === 'Referencia') A.notes.push('Con ' + A.med.diasLectura + ' días por lectura (menos de 180) corresponde meta de referencia: ' + (A.refTabla ? 'se tomó de la tabla oficial (' + Core_fmt(A.refTabla) + ' kWh/día).' : 'falta clase, estrato o zona para ubicarla en la tabla.'));
    if (A.med && A.med.promedios.length) A.notes.push('Hay periodos por promedio dentro de los 12 de la meta (' + A.med.promedios.join(', ') + '). La norma no los excluye de la mediana.');
    if (A.med && A.med.ceros) A.notes.push(A.med.ceros + ' periodo(s) con consumo cero se excluyen de la mediana (art. 6).');

    // ---- cobro CREG del ciclo reclamado ----
    A.creg = null;
    const cregDe = (cy) => {
      const t = cy.factura ? tarifaDe(cy.factura, A.info) : null;
      const base = cy.factura && concept(cy.factura, /CREG/i);
      const cc = consCreg(cy), dd = diasCreg(cy);
      const calc = t ? cregCobro(cc, dd, sel.diaria, A.info.factor, t.tarifa) : (() => { const meta = sel.diaria * dd; const lim = meta * 1.1; const exc = cc > lim ? cc - lim : 0; return { meta, limite: lim, excedente: trunc2(exc), excedenteExacto: exc, pct: (cc / meta) * 100, cobro: null }; })();
      return Object.assign({ ciclo: cy, factura: cy.factura, facturado: base ? base.valor : null, cu: t ? t.cu : null, tarifa: t ? t.tarifa : null, consumo: cc, dias: dd }, calc);
    };
    // varias facturas reclamadas con cobro CREG: un análisis por cada una (de la más antigua a la más reciente)
    A.cregList = (sel && A.info.factor) ? (A.recl || []).filter((c) => c.factura && concept(c.factura, /CREG/i) && consCreg(c) !== null && diasCreg(c)).slice().sort((a, b) => a.date - b.date).map(cregDe) : [];
    if (sel && cregCycle && consCreg(cregCycle) !== null && diasCreg(cregCycle) && A.info.factor) {
      A.creg = cregDe(cregCycle);
      if (cregCycle.tipo === 'CPI') { A.creg.neutral = true; A.notes.push('El ciclo ' + cregCycle.fecha + ' se facturó por promedio: queda neutralizado y no genera cobro adicional.'); }
      if (A.creg.facturado !== null && A.creg.cobro !== null) A.creg.difCobro = A.creg.cobro - A.creg.facturado;
      if (A.creg.tope) A.notes.push('El cobro por kWh supera el CRO (' + CRO_KWH + ') y se limitó a ese valor.');
    }

    // ---- ventana de periodos ----
    const K = params.K || 1;
    const refIdx = ref ? cycles.indexOf(ref) : -1;
    const lastK = (k) => { const out = []; for (let i = refIdx; i >= 0 && out.length < k; i--) if (cycles[i].factura || !withInv.length) out.unshift(cycles[i]); return out; };
    A.par = null; let win = [];
    const par = (() => {
      for (let i = Math.min(refIdx >= 0 ? refIdx : cycles.length - 1, cycles.length - 1); i >= 1; i--) {
        if (cycles[i - 1].tipo === 'CPI' && cycles[i].tipo !== 'CPI' && (!withInv.length || (cycles[i].factura && cycles[i - 1].factura))) {
          // v82 · varios periodos por promedio seguidos: se toman todos hasta el último liquidado por lectura tomada (referencia)
          let j = i - 1; while (j - 1 >= 0 && cycles[j - 1].tipo === 'CPI' && (!withInv.length || cycles[j - 1].factura)) j--;
          return { c1: cycles[j], c2: cycles[i], cpis: cycles.slice(j, i) };
        }
      }
      return null;
    })();
    if (params.modoPar) {
      if (par) { A.par = par; win = par.cpis.concat([par.c2]); if (!S.refNumero) A.ref = par.c2; if (par.cpis.length > 1) A.notes.push('Se detectaron ' + par.cpis.length + ' periodos seguidos por promedio; la lectura de referencia es la del último periodo con lectura tomada anterior a ellos.'); }
      else { win = lastK(2); A.notes.push('No se detectó un periodo por promedio individual seguido de una lectura tomada (cargue R_ANACOM). Se usaron las dos últimas facturas.'); if (win.length === 2) A.par = { c1: win[0], c2: win[1], cpis: [win[0]], supuesto: true }; }
    } else win = lastK(Math.max(K, 1));
    A.win = win; A.K = K;
    const first = win[0] || null, last = win[win.length - 1] || null;
    const iFirst = first ? cycles.indexOf(first) : -1; const iLast = last ? cycles.indexOf(last) : -1;
    A.antes = iFirst > 0 ? cycles[iFirst - 1] : null;
    A.despues = iLast >= 0 && iLast + 1 < cycles.length ? cycles[iLast + 1] : null;
    A.last = last; A.first = first;
    const prevs = iFirst > 0 ? cycles.slice(Math.max(0, iFirst - 6), iFirst).filter((c) => c.consumo !== null) : [];
    A.prom6 = prevs.length ? prevs.reduce((s, c) => s + c.consumo, 0) / prevs.length : null; A.prom6n = prevs.length;

    // ---- redistribución y ajustes (reproduce el cálculo del sistema comercial) ----
    A.redis = null; A.ajuste = null;
    const parList = A.par ? (A.par.cpis || [A.par.c1]).concat([A.par.c2]) : [];
    if (A.par && parList.every((c) => c.consumo !== null)) {
      const tot = parList.reduce((t, c) => t + c.consumo, 0); const nP = parList.length;
      // reparto en partes iguales; el residuo de la división queda en el último periodo (lectura tomada)
      const base = Math.floor(tot / nP); let rs = parList.map((c, i) => (i === nP - 1 ? tot - base * (nP - 1) : base));
      if (nP === 2 && S.redis && !S.redis.auto && S.redis.r1 !== null && S.redis.r2 !== null && S.redis.r1 + S.redis.r2 === tot) rs = [S.redis.r1, S.redis.r2];
      const r1 = rs[0], r2 = rs[nP - 1];
      A.redis = { total: tot, r1, r2, rs, n: nP };
      const lec1 = lectura(A.antes), lec2 = lectura(A.par.c2);
      A.redis.difLecturasBruta = (lec1 !== null && lec2 !== null) ? lec2 - lec1 : null;
      A.redis.difLecturas = A.redis.difLecturasBruta !== null ? A.redis.difLecturasBruta * A.factor : null;
      const comunKwh = parList.reduce((t, c) => t + (c.factura && c.factura.comun ? c.factura.comun.kwh : 0), 0);
      A.redis.comunKwh = comunKwh;
      A.redis.coincide = A.redis.difLecturas !== null ? A.redis.difLecturas === tot + comunKwh : null;
      // lecturas: anterior al periodo por promedio, la que queda al redistribuir y la final (lectura tomada)
      const fac = A.factor || 1; const k1 = A.par.c1.factura && A.par.c1.factura.comun ? A.par.c1.factura.comun.kwh : 0;
      A.redis.lecAnterior = lec1; A.redis.lecFinal = lec2; A.redis.lecFacturada1 = lectura(A.par.c1);
      A.redis.lecNueva1 = lec1 !== null ? Math.round((lec1 + (r1 + k1) / fac) * 100) / 100 : null;
      // v82 · lecturas que quedan en cada periodo por promedio tras la redistribución
      { let acc = lec1; A.redis.lecNuevas = parList.slice(0, -1).map((c, i) => { if (acc === null) return null; const k = c.factura && c.factura.comun ? c.factura.comun.kwh : 0; acc = acc + (rs[i] + k) / fac; return Math.round(acc * 100) / 100; }); }
      A.redis.fechaAnterior = A.antes ? A.antes.fecha : ''; A.redis.fecha1 = A.par.c1.fecha; A.redis.fecha2 = A.par.c2.fecha;
      const rows = [];
      parList.map((c, i) => [c, rs[i]]).forEach(([c, nuevo]) => {
        const inv = c.factura; const t = inv ? tarifaDe(inv, A.info) : null; const row = { ciclo: c, antes: c.consumo, despues: nuevo, dias: c.dias };
        if (t) {
          const kE = concept(inv, /^CONSUMO ACTIVA/i), kI = concept(inv, /ALUM/i), kC = concept(inv, /CONTRIBUCION ACTIVA/i), kS = concept(inv, /^SUBSIDIO/i), kR = concept(inv, /CREG/i);
          row.cu = t.cu; row.tarifa = t.tarifa;
          // energía nueva = valor facturado × kWh nuevos ÷ kWh facturados, redondeada al peso (igual que el ajuste del sistema comercial)
          const newE = Math.round((kE.valor * nuevo) / kE.cantidad);
          row.energiaDelta = newE - kE.valor;
          const rate = (k) => Math.round((k.valor / kE.valor) * 1000) / 1000;
          row.iapDelta = kI ? Math.round(rate(kI) * newE) - kI.valor : 0;
          row.contribDelta = kC ? Math.round(rate(kC) * newE) - kC.valor : 0;
          let sDelta = 0;
          if (kS && kS.cantidad && kS.valor) { const L = A.subsistencia; const sr = Math.abs(kS.valor) / (kS.cantidad * t.cu); sDelta = Math.round(-sr * (Math.min(nuevo, L) - Math.min(c.consumo, L)) * t.cu); }
          row.subsidioDelta = sDelta;
          row.asocDelta = row.energiaDelta + row.iapDelta + row.contribDelta + row.subsidioDelta;
          row.cregFacturado = kR ? kR.valor : 0;
          const aplica = !!kR || (inv.periodo >= params.cobroDesde);
          row.cregAplica = aplica; row.cregNeutral = !!params.neutralizar;
          if (params.neutralizar) { row.cregNuevo = 0; row.excNuevo = 0; }
          else if (sel && A.info.factor) { const n = cregCobro(nuevo, c.dias, sel.diaria, A.info.factor, t.tarifa); row.cregNuevo = aplica ? n.cobro : 0; row.excNuevo = n.excedente; row.limite = n.limite; }
          else row.cregNuevo = null;
        }
        rows.push(row);
      });
      A.ajuste = { rows };
      const okC = rows.every((r) => r.cregNuevo !== null && r.cregNuevo !== undefined);
      const okA = rows.every((r) => r.asocDelta !== undefined);
      if (okC) A.ajuste.creg = Math.round(rows.reduce((s, r) => s + (r.cregFacturado - r.cregNuevo), 0));
      if (okA) A.ajuste.asoc = Math.round(-rows.reduce((s, r) => s + r.asocDelta, 0));
      if (okC && okA) A.ajuste.total = A.ajuste.creg + A.ajuste.asoc;
      if (A.ajuste.creg !== undefined && A.ajuste.creg < 0) A.notes.push('El recálculo AUMENTA el cobro CREG; revise el texto de la plantilla (habla de un ajuste a favor).');
      A.ajuste.saldoAntes = A.saldoBase;
      // v82 · solo procede si la redistribución reduce lo cobrado (CREG, subsidio o conceptos asociados)
      A.ajuste.sinMayorCobro = A.ajuste.total !== undefined && A.ajuste.total <= 0;
      if (A.ajuste.sinMayorCobro) A.notes.push('La redistribución no reduce el cobro (CREG ni subsidio): no se evidencia mayor cobro por el promedio, por lo que no procede ajuste.');
      A.ajuste.saldoDespues = (A.ajuste.total !== undefined && A.saldoBase !== null && A.saldoBase !== undefined) ? A.saldoBase - A.ajuste.total : null;
    }
    return A;
  }
  function Core_fmt(n) { return fmtDec(n, 6); }

  /* ------------------------------------------------------------------ */
  /* Diccionario de marcadores                                           */
  /* ------------------------------------------------------------------ */
  // v45 · si la factura trae meses en mora (campo «Atrasos» del R_HISFAC), su valor total los incluye
  const MORA_PAL = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];
  const moraTxt = (n) => { n = +n; if (!isFinite(n) || n < 1) return ''; n = Math.trunc(n); const w = MORA_PAL[n] || String(n); return n === 1 ? ' incluido un mes en mora' : ' incluidos ' + w + ' meses en mora'; };
  // v82 · periodos facturados por promedio (uno o varios seguidos), lectura tomada anterior (referencia) y lectura tomada posterior
  function promedioInfo(A) {
    if (!A || !A.cycles) return null; const cy = A.cycles;
    let cpis = [];
    if (A.par && A.par.cpis && !A.par.supuesto) cpis = A.par.cpis.slice();
    else {
      const rc = (A.recl || []).filter((c) => c.tipo === 'CPI').sort((a, b) => a.date - b.date);
      if (rc.length) { // se completa el tramo seguido de promedios que incluye las facturas reclamadas
        let i0 = rc[0].idx, i1 = rc[rc.length - 1].idx;
        while (i0 - 1 >= 0 && cy[i0 - 1].tipo === 'CPI') i0--; while (i1 + 1 < cy.length && cy[i1 + 1].tipo === 'CPI') i1++;
        cpis = cy.slice(i0, i1 + 1).filter((c) => c.tipo === 'CPI');
      } else if (A.ref) {
        let i = A.ref.idx; if (cy[i] && cy[i].tipo !== 'CPI') i--;
        while (i >= 0 && cy[i].tipo === 'CPI') { cpis.unshift(cy[i]); i--; }
      }
    }
    if (!cpis.length) return { cpis: [] };
    const iA = cpis[0].idx, iB = cpis[cpis.length - 1].idx;
    let refC = null; for (let i = iA - 1; i >= 0; i--) if (cy[i].tipo !== 'CPI') { refC = cy[i]; break; }
    let real = null; for (let i = iB + 1; i < cy.length; i++) if (cy[i].tipo !== 'CPI') { real = cy[i]; break; }
    return { cpis, refC, real };
  }
  function buildAutoValues(S, A) {
    const V = {}; const set = (k, v, st) => { if (!isEmpty(v) && v !== '') V[k] = { text: String(v), status: st || 'auto' }; };
    const c = S.caso || {};
    set('NOMBRE_SOLICITANTE', c.nombre); set('PRIMER_NOMBRE', c.primerNombre); set('CORREO_SOLICITANTE', c.correo);
    set('RADICADO_ENTRADA', c.radicado); set('NUMERO_CUENTA', c.cuenta); set('NUMERO_PROCESO', c.proceso);
    set('FECHA_SOLICITUD', longDate(c.fechaSolicitud)); set('RADICADO_SALIDA', c.radicadoSalida); set('FECHA_RAD_SALIDA', c.fechaSalida);
    set('TELEFONO_SOLICITANTE', c.telefono); set('DIRECCION_SOLICITANTE', c.direccion); set('MUNICIPIO_SOLICITANTE', c.municipio); set('DEPARTAMENTO_SOLICITANTE', c.departamento);
    set('DISTINTIVO', 'Señor(a)');
    { const hc = S.hisfac && S.hisfac.cliente, ac = S.anacom && S.anacom.cliente, rv0 = S.rev || {};
      if (hc && hc.municipio) set('MUNICIPIO_PREDIO', titleCase(hc.municipio), 'review');
      const marca = (ac && ac.marca) || rv0.marca, serie = (ac && ac.medidor) || rv0.serie;
      if (marca) set('MARCA_MEDIDOR', marca, 'review'); if (serie) set('SERIE_MEDIDOR', serie, 'review'); }
    if (!A) return V;
    const win = A.win || []; const last = A.last, first = A.first; const cl = A.cliente;
    const money = (n) => (n === null || n === undefined || !isFinite(n) ? null : fmtMoney(n));
    const kwh = (n) => (n === null || n === undefined || !isFinite(n) ? null : fmtDec(n));
    const lec = (x) => (x === null || x === undefined ? null : fmtInt(x));
    win.forEach((cy, i) => {
      const n = i + 1; const inv = cy.factura || {};
      set('MES_' + n, inv.periodo ? mesDePeriodo(inv.periodo) : mesDeFecha(cy.fecha)); set('NUMERO_FACTURA_' + n, inv.numero);
      set('PERIODO_FACTURADO_' + n, cy.inicio && cy.fecha ? cy.inicio + ' al ' + cy.fecha : null);
      set('CONSUMO_KWH_' + n, cy.consumo !== null ? fmtInt(cy.consumo) : null); set('VALOR_TOTAL_FACTURA_' + n, money(inv.total));
      const prev = A.cycles[cy.idx - 1];
      set('LECTURA_' + n, lec(lectura(prev))); set('FECHA_LECTURA_' + n, prev ? dayMonth(prev.fecha) : null);
      set('LECTURA_' + (n + 1), lec(lectura(cy))); set('FECHA_LECTURA_' + (n + 1), dayMonth(cy.fecha));
      set('TIPO_CALCULO_' + n, TIPO_TXT[cy.tipo]);
    });
    if (last) {
      const inv = last.factura || {};
      set('MES_FACTURA', inv.periodo ? mesDePeriodo(inv.periodo) : mesDeFecha(last.fecha)); set('NUMERO_FACTURA', inv.numero);
      set('PERIODO_FACTURADO', last.inicio && last.fecha ? last.inicio + ' al ' + last.fecha : null);
      set('CONSUMO_KWH', last.consumo !== null ? fmtInt(last.consumo) : null); set('VALOR_TOTAL_FACTURA', money(inv.total));
      set('DIAS_FACTURADOS', last.dias); set('DIAS_DEL_CICLO', last.dias); set('FECHA_INICIO_CICLO', last.inicio); set('FECHA_FIN_CICLO', last.fecha);
      set('ANIO', anioDeFecha(last.fecha)); set('LECTURA_ACTUAL', lec(lectura(last)));
      { const rf = resumenFactura(inv); if (rf && rf.pctAlumbrado) set('PORCENTAJE_ALUMBRADO_PUBLICO', fmtDec(Math.round(rf.pctAlumbrado * 1000) / 10) + '%', 'review'); }
      set('LECTURA_SIGUIENTE', lec(lectura(A.despues))); set('CONSUMO_SIGUIENTE_KWH', A.despues && A.despues.consumo !== null ? fmtInt(A.despues.consumo) : null);
      set('ULTIMA_LECTURA_FACTURADA', lec(lectura(last))); set('FECHA_ULTIMA_LECTURA_FACTURADA', dayMonth(last.fecha));
    }
    if (first) { set('LECTURA_ANTERIOR', lec(lectura(A.antes))); set('MES_ANTERIOR', A.antes ? mesDeFecha(A.antes.fecha) : null); }
    // histórico para la meta (bloque «Análisis y decisión de la PQR» del formato CREG 101 120)
    if (A.med && A.med.nPeriodos) { const nLect = A.med.nPeriodos - ((A.med.promedios || []).length); set('CICLOS_COMPLETOS_LECTURA', String(nLect), 'review'); set('DIAS_CICLOS_COMPLETOS', String(A.med.diasLectura), 'review'); set('CICLOS_CUBREN_MINIMO', A.med.diasLectura >= 180 ? 'sí' : 'no', 'review'); }
    set('PROMEDIO_CONSUMO_CUENTA', A.prom6 !== null ? fmtInt(A.prom6) : null, A.prom6n < 6 ? 'review' : 'auto');
    set('ESTRATO', cl.estrato !== null && cl.estrato !== undefined ? String(cl.estrato) : null); set('CLASE_DE_SERVICIO', CLASES[cl.clase]);
    if (A.redis) { set('CONSUMO_TOTAL', fmtInt(A.redis.total)); set('KWH_REDISTRIBUIDO_1', fmtInt(A.redis.r1)); set('KWH_REDISTRIBUIDO_2', fmtInt(A.redis.r2)); if (A.redis.lecNueva1 !== null && A.redis.lecNueva1 !== undefined) set('LECTURA_REDISTRIBUIDA', fmtDec(A.redis.lecNueva1), 'review'); if (A.redis.coincide === false) set('LECTURA_ANTERIOR', lec(lectura(A.antes)), 'review'); }
    if (A.ajuste) {
      const a = A.ajuste;
      if (a.creg !== undefined) set('VALOR_AJUSTE_CREG', money(Math.abs(a.creg)), 'review');
      if (a.asoc !== undefined) set('VALOR_AJUSTE_CONSUMOS', money(Math.abs(a.asoc)), 'review');
      if (a.total !== undefined) set('VALOR_AJUSTE_TOTAL', money(Math.abs(a.total)), 'review');
      if (a.saldoAntes !== null && a.saldoAntes !== undefined) set('SALDO_ANTES_DEL_AJUSTE', money(a.saldoAntes), 'review');
      if (a.saldoDespues !== null && a.saldoDespues !== undefined) set('SALDO_DESPUES_DEL_AJUSTE', money(a.saldoDespues), 'review');
    }
    if (A.creg) {
      const g = A.creg; const st = A.metaSel && A.metaSel.revisar ? 'review' : 'auto';
      set('META_INDIVIDUAL_DEL_CICLO', kwh(round2(g.meta)), st); set('LIMITE_110_POR_CIENTO', kwh(round2(g.limite)), st);
      set('CONSUMO_EXCEDENTE_KWH', kwh(g.excedente), st); set('PORCENTAJE_DE_LA_META', g.pct !== null ? fmtDec(g.pct) : null, st);
      const val = g.facturado !== null && g.facturado !== undefined ? g.facturado : g.cobro;
      set('VALOR_COBRO_CREG', money(val), g.facturado !== null && g.facturado !== undefined ? 'auto' : 'review');
      if (g.factura && g.facturado !== null && g.facturado !== undefined) set('NUMERO_FACTURA_CON_COBRO_CREG', g.factura.numero);
      set('CONSUMO_REGISTRADO_CREG', kwh(g.consumo !== undefined ? g.consumo : g.ciclo.consumo)); if (g.dias && g.ciclo === last) set('DIAS_DEL_CICLO', g.dias);
      set('VALOR_CREG_DECISION', money(val), 'review');
    }
    // un juego de valores por cada factura con cobro CREG (sufijo __n): se usan cuando se reclaman dos o más
    if (A.cregList && A.cregList.length > 1) A.cregList.forEach((g, i) => {
      const n = '__' + (i + 1); const cy = g.ciclo; const inv = cy.factura || {}; const st = A.metaSel && A.metaSel.revisar ? 'review' : 'auto';
      set('MES_FACTURA' + n, inv.periodo ? mesDePeriodo(inv.periodo) : mesDeFecha(cy.fecha)); set('NUMERO_FACTURA' + n, inv.numero);
      set('PERIODO_FACTURADO' + n, cy.inicio && cy.fecha ? cy.inicio + ' al ' + cy.fecha : null); set('CONSUMO_KWH' + n, cy.consumo !== null ? fmtInt(cy.consumo) : null);
      set('VALOR_TOTAL_FACTURA' + n, money(inv.total)); set('ANIO' + n, anioDeFecha(cy.fecha));
      set('DIAS_FACTURADOS' + n, g.dias || cy.dias); set('DIAS_DEL_CICLO' + n, g.dias || cy.dias); set('FECHA_INICIO_CICLO' + n, cy.inicio); set('FECHA_FIN_CICLO' + n, cy.fecha);
      set('META_INDIVIDUAL_DEL_CICLO' + n, kwh(round2(g.meta)), st); set('LIMITE_110_POR_CIENTO' + n, kwh(round2(g.limite)), st);
      set('CONSUMO_EXCEDENTE_KWH' + n, kwh(g.excedente), st); set('PORCENTAJE_DE_LA_META' + n, g.pct !== null ? fmtDec(g.pct) : null, st);
      const val = g.facturado !== null && g.facturado !== undefined ? g.facturado : g.cobro;
      set('VALOR_COBRO_CREG' + n, money(val), g.facturado !== null && g.facturado !== undefined ? 'auto' : 'review');
      if (g.factura && g.facturado !== null && g.facturado !== undefined) set('NUMERO_FACTURA_CON_COBRO_CREG' + n, g.factura.numero);
      set('CONSUMO_REGISTRADO_CREG' + n, kwh(g.consumo !== undefined ? g.consumo : cy.consumo)); set('VALOR_CREG_DECISION' + n, money(val), 'review');
    });
    // v51 · valores por factura reclamada (sufijo __Rn, de la más antigua a la más reciente) y de la factura con cobro CREG (__C)
    { const rcA = (A.recl || []).slice().sort((x, y) => x.date - y.date);
      if (rcA.length > 1) rcA.forEach((cy, i) => {
        const sx = '__R' + (i + 1); const inv = cy.factura || {}; const ix = A.cycles.indexOf(cy); const prev = ix > 0 ? A.cycles[ix - 1] : null; const nx = ix >= 0 && ix + 1 < A.cycles.length ? A.cycles[ix + 1] : null;
        set('NUMERO_FACTURA' + sx, inv.numero); set('MES_FACTURA' + sx, inv.periodo ? mesDePeriodo(inv.periodo) : mesDeFecha(cy.fecha)); set('ANIO' + sx, inv.periodo ? inv.periodo.slice(0, 4) : anioDeFecha(cy.fecha));
        set('LECTURA_ANTERIOR' + sx, lec(lectura(prev))); set('LECTURA_ACTUAL' + sx, lec(lectura(cy))); set('CONSUMO_KWH' + sx, cy.consumo !== null && cy.consumo !== undefined ? fmtInt(cy.consumo) : null);
        set('DIAS_FACTURADOS' + sx, cy.dias); set('LECTURA_SIGUIENTE' + sx, lec(lectura(nx))); set('CONSUMO_SIGUIENTE_KWH' + sx, nx && nx.consumo !== null && nx.consumo !== undefined ? fmtInt(nx.consumo) : null);
        set('PERIODO_FACTURADO' + sx, cy.inicio && cy.fecha ? cy.inicio + ' al ' + cy.fecha : null); set('VALOR_TOTAL_FACTURA' + sx, money(inv.total));
      });
      const gC = A.cregList && A.cregList.length === 1 ? A.cregList[0] : null;
      if (gC) { const cy = gC.ciclo; const inv = cy.factura || {};
        set('MES_FACTURA__C', inv.periodo ? mesDePeriodo(inv.periodo) : mesDeFecha(cy.fecha)); set('NUMERO_FACTURA__C', inv.numero); set('PERIODO_FACTURADO__C', cy.inicio && cy.fecha ? cy.inicio + ' al ' + cy.fecha : null);
        set('CONSUMO_KWH__C', cy.consumo !== null ? fmtInt(cy.consumo) : null); set('VALOR_TOTAL_FACTURA__C', money(inv.total)); set('ANIO__C', inv.periodo ? inv.periodo.slice(0, 4) : anioDeFecha(cy.fecha));
        set('DIAS_FACTURADOS__C', gC.dias || cy.dias); set('DIAS_DEL_CICLO__C', gC.dias || cy.dias); set('FECHA_INICIO_CICLO__C', cy.inicio); set('FECHA_FIN_CICLO__C', cy.fecha);
        const stC = A.metaSel && A.metaSel.revisar ? 'review' : 'auto'; const valC = gC.facturado !== null && gC.facturado !== undefined ? gC.facturado : gC.cobro;
        set('META_INDIVIDUAL_DEL_CICLO__C', kwh(round2(gC.meta)), stC); set('LIMITE_110_POR_CIENTO__C', kwh(round2(gC.limite)), stC); set('CONSUMO_EXCEDENTE_KWH__C', kwh(gC.excedente), stC);
        set('PORCENTAJE_DE_LA_META__C', gC.pct !== null ? fmtDec(gC.pct) : null, stC); set('VALOR_COBRO_CREG__C', money(valC), gC.facturado !== null && gC.facturado !== undefined ? 'auto' : 'review');
        if (gC.factura && gC.facturado !== null && gC.facturado !== undefined) set('NUMERO_FACTURA_CON_COBRO_CREG__C', gC.factura.numero);
        set('CONSUMO_REGISTRADO_CREG__C', kwh(gC.consumo !== undefined ? gC.consumo : cy.consumo)); set('VALOR_CREG_DECISION__C', money(valC), 'review'); } }
    if (last && last.factura) { set('NUMERO_FACTURA_RECLAMADA', last.factura.numero); set('MES_FACTURA_RECLAMADA', mesDePeriodo(last.factura.periodo)); set('PERIODO_FACTURA_RECLAMADA', last.inicio && last.fecha ? last.inicio + ' al ' + last.fecha : null); }
    if (cl.saldoActual !== null && cl.saldoActual !== undefined) set('SALDO_ACTUAL_DE_LA_CUENTA', money(cl.saldoActual));
    if (A.saldoBase !== null && A.saldoBase !== undefined) set('SALDO_PENDIENTE', money(A.saldoBase), 'review');
    // ---- tabla «Factura en reclamación»: una fila por mes reclamado, del más reciente al más antiguo ----
    const rc = A.recl || []; const anios = new Set(rc.map((c) => (c.factura && c.factura.periodo ? c.factura.periodo.slice(0, 4) : anioDeFecha(c.fecha)))); const variosAnios = anios.size > 1;
    rc.forEach((cy, i) => {
      const n = i + 1; const inv = cy.factura || {};
      set('TABLA_MES_' + n, inv.periodo ? mesDePeriodo(inv.periodo) + (variosAnios ? ' de ' + inv.periodo.slice(0, 4) : '') : mesDeFecha(cy.fecha));
      set('TABLA_NUMERO_FACTURA_' + n, inv.numero);
      set('TABLA_PERIODO_FACTURADO_' + n, cy.inicio && cy.fecha ? cy.inicio + ' al ' + cy.fecha : null);
      set('TABLA_CONSUMO_KWH_' + n, cy.consumo !== null && cy.consumo !== undefined ? fmtInt(cy.consumo) : null);
      set('TABLA_VALOR_TOTAL_FACTURA_' + n, money(inv.total) !== null ? money(inv.total) + moraTxt(inv.mesesMora) : null);
      if (TIPO_TXT[cy.tipo]) set('TABLA_TIPO_CALCULO_' + n, TIPO_TXT[cy.tipo]);
    });
    const perR = rc.map((c) => (c.factura ? c.factura.periodo : null)).filter(Boolean);
    if (perR.length) {
      set('FACTURAS_RECLAMADAS_TEXTO', facturasTexto(perR)); set('MESES_RECLAMADOS_TEXTO', mesesTexto(perR));
      set('INTRO_ANALISIS_FACTURAS', introAnalisis(perR));
      const nR = new Set(perR).size;
      set('FRASE_PERIODOS_ANALIZADOS', nR === 1 ? 'se analiza el periodo facturado objeto de reclamación, correspondiente a ' + mesesTexto(perR) : 'se analizan los ' + (NUM_PAL[nR] || nR) + ' periodos facturados objeto de reclamación, correspondientes a ' + mesesTexto(perR));
    }
    if (A.factor > 1) { set('FACTOR_MULTIPLICACION', fmtDec(A.factor)); if (A.redis && A.redis.difLecturasBruta !== null && A.redis.difLecturasBruta !== undefined) set('DIFERENCIA_LECTURAS', fmtDec(A.redis.difLecturasBruta)); }
    // v83 · varios cobros CREG reclamados: «las facturas de noviembre y diciembre de 2026 por $173.291 y $243.979»
    if (A.cregList && A.cregList.length > 1) {
      const cl = A.cregList.filter((g) => g.factura && g.facturado !== null && g.facturado !== undefined);
      const lst = (arr) => (arr.length < 2 ? arr[0] : arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1]);
      if (cl.length > 1) set('CREG_COBROS_TEXTO', 'las facturas de ' + mesesTexto(cl.map((g) => g.factura.periodo)) + ' por ' + lst(cl.map((g) => money(g.facturado))));
    }
    // v82 · cobro por promedio con uno o varios periodos: lectura de referencia (última lectura tomada antes de los promedios),
    //        lectura real posterior, enumeración de periodos y reparto
    { const P = promedioInfo(A);
      if (P && P.cpis.length) {
        const perOf = (cy) => (cy.factura && cy.factura.periodo ? cy.factura.periodo : (cy.date ? cy.date.getFullYear() + '-' + String(cy.date.getMonth() + 1).padStart(2, '0') : ''));
        const anios = new Set(P.cpis.map((cy) => perOf(cy).slice(0, 4)));
        const mesCorto = (cy) => { const p = perOf(cy); return mesDePeriodo(p) + (anios.size > 1 ? ' de ' + p.slice(0, 4) : ''); };
        const colaAnio = anios.size === 1 ? ' de ' + [...anios][0] : '';
        const lst = (arr) => (arr.length < 2 ? arr[0] : arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1]);
        const n = P.cpis.length; set('NUM_PERIODOS_PROMEDIO', String(n));
        set('PERIODOS_PROMEDIO_TEXTO', mesesTexto(P.cpis.map(perOf)));
        set('CONSUMOS_PROMEDIO_TEXTO', n === 1 ? fmtInt(P.cpis[0].consumo) + ' kWh' : lst(P.cpis.map((cy) => fmtInt(cy.consumo) + ' kWh en ' + mesCorto(cy))) + colaAnio);
        const nf = (cy) => (cy.factura && cy.factura.numero ? 'No. ' + cy.factura.numero : 'No. [NUMERO_FACTURA]');
        set('PERIODOS_PROMEDIO_DETALLE', n === 1
          ? 'la factura ' + nf(P.cpis[0]) + ' del mes de ' + mesesTexto([perOf(P.cpis[0])]) + ' registró ' + fmtInt(P.cpis[0].consumo) + ' kWh'
          : 'las facturas ' + lst(P.cpis.map((cy) => nf(cy) + ' de ' + mesCorto(cy))) + colaAnio + ' registraron ' + lst(P.cpis.map((cy) => fmtInt(cy.consumo))) + ' kWh, respectivamente,');
        const ult = P.cpis[n - 1]; set('MES_ULTIMO_PROMEDIO', mesesTexto([perOf(ult)])); set('LECTURA_FACTURADA_PROMEDIO', lec(lectura(ult)));
        if (P.refC) { set('MES_LECTURA_REFERENCIA', mesesTexto([perOf(P.refC)])); set('LECTURA_REFERENCIA', lec(lectura(P.refC))); }
        if (P.real) {
          set('MES_LECTURA_REAL', mesesTexto([perOf(P.real)])); set('LECTURA_REAL', lec(lectura(P.real)));
          set('CONSUMO_LECTURA_REAL', P.real.consumo !== null ? fmtInt(P.real.consumo) : null); set('FACTURA_LECTURA_REAL', P.real.factura ? P.real.factura.numero : null);
          const todos = P.cpis.concat([P.real]); const nT = todos.length;
          set('NUM_PERIODOS_TEXTO', nT === 2 ? 'ambos periodos' : 'los ' + (NUM_PAL[nT] || nT) + ' periodos');
          set('PERIODOS_REDISTRIBUIDOS_TEXTO', mesesTexto(todos.map(perOf)));
          const fact = todos.reduce((t, cy) => t + (cy.consumo || 0), 0);
          const lr = lectura(P.refC), lx = lectura(P.real); const real = lr !== null && lx !== null ? Math.round((lx - lr) * (A.factor || 1)) : null;
          const st = real !== null && real !== fact ? 'review' : 'auto';
          set('CONSUMO_FACTURADO_PERIODOS', fmtInt(fact), st); if (real !== null) set('CONSUMO_REAL_PERIODOS', fmtInt(real), st);
          if (A.redis && A.redis.rs && A.redis.rs.length === nT) {
            const anT = new Set(todos.map((cy) => perOf(cy).slice(0, 4)));
            const mc = (cy) => { const p = perOf(cy); return mesDePeriodo(p) + (anT.size > 1 ? ' de ' + p.slice(0, 4) : ''); };
            set('REDISTRIBUCION_TEXTO', lst(todos.map((cy, i) => fmtInt(A.redis.rs[i]) + ' kWh a ' + mc(cy))) + (anT.size === 1 ? ' de ' + [...anT][0] : ''));
            if (nT > 2) A.redis.rs.forEach((r, i) => set('KWH_REDISTRIBUIDO_' + (i + 1), fmtInt(r)));
          }
        }
        // soporte del ajuste (cobro por promedio, accede): lectura real posterior inferior a la facturada o visita de verificación
        const lf = lectura(ult), lx2 = P.real ? lectura(P.real) : null; const rvv = S.rev || {};
        if (lx2 !== null && lf !== null && lx2 < lf) {
          const d = Math.round((lf - lx2) * (A.factor || 1)); set('KWH_DESCONTADOS', fmtInt(d), 'review'); set('LECTURA_VERIFICADA', lec(lx2), 'review');
          set('SOPORTE_AJUSTE_PROMEDIO', 'Posteriormente, en la factura de ' + mesesTexto([perOf(P.real)]) + ' se tomó la lectura real del equipo de medida, registrando ' + lec(lx2) + ' kWh, la cual se observa inferior a la lectura facturada por promedio en el mes de ' + mesesTexto([perOf(ult)]) + ' (' + lec(lf) + ' kWh); por lo cual, se procedió a realizar un ajuste de los consumos facturados, descontando ' + fmtInt(d) + ' kWh', 'review');
        } else {
          const lv = rvv.lectura ? kwhNum(rvv.lectura) : null; const d = lv !== null && lf !== null && lv < lf ? Math.round((lf - lv) * (A.factor || 1)) : null;
          if (d !== null) { set('KWH_DESCONTADOS', fmtInt(d), 'review'); set('LECTURA_VERIFICADA', lec(lv), 'review'); }
          set('SOPORTE_AJUSTE_PROMEDIO', 'Cabe precisar que el día ' + (rvv.fecha ? longDate(rvv.fecha) : '(fecha de la visita)') + ' fue realizada visita de verificación de las lecturas, encontrando una lectura de ' + (lv !== null ? lec(lv) : '(lectura encontrada)') + ' kWh, la cual se observa inferior a la lectura facturada en el mes de ' + mesesTexto([perOf(ult)]) + ' (' + (lf !== null ? lec(lf) : '(lectura facturada)') + ' kWh); por lo cual, se procedió a realizar un ajuste de los consumos facturados, descontando ' + (d !== null ? fmtInt(d) : '(kWh a descontar)') + ' kWh', 'review');
        }
        if (A.ajuste && A.ajuste.rows) {
          const cr = A.ajuste.rows.filter((r) => r.cregFacturado && r.cregNuevo !== null && r.cregNuevo !== undefined && r.cregFacturado !== r.cregNuevo && r.ciclo.factura);
          if (cr.length) set('FACTURAS_AJUSTE_CREG_TEXTO', (cr.length === 1 ? 'la factura No. ' : 'las facturas ') + (cr.length === 1 ? cr[0].ciclo.factura.numero : lst(cr.map((r) => 'No. ' + r.ciclo.factura.numero))));
          else if (A.par && A.par.c2.factura) set('FACTURAS_AJUSTE_CREG_TEXTO', 'la factura No. ' + A.par.c2.factura.numero);
        }
        if (A.saldoBase !== null && A.saldoBase !== undefined && !V.SALDO_ANTES_DEL_AJUSTE) set('SALDO_ANTES_DEL_AJUSTE', money(A.saldoBase), 'review');
      }
    }
    const rv = S.rev;
    if (rv) {
      if (rv.fecha) { set('FECHA_DE_LA_VISITA', dayMonth(rv.fecha)); set('FECHA_VISITA', longDate(rv.fecha)); }
      if (rv.acta) set('NUMERO_ACTA', rv.acta); if (rv.obs) set('OBSERVACION_DE_LO_ENCONTRADO_EN_LA_VISITA', rv.obs);
      if (rv.marca) set('MARCA_MEDIDOR_RETIRADO', rv.marca); if (rv.serie) set('SERIE_MEDIDOR_RETIRADO', rv.serie);
    }
    if (S.sac && S.sac.valorReclamado && S.sac.valorReclamado > 0) set('TOTAL_RECLAMACION', fmtMoney(S.sac.valorReclamado), 'review');
    return V;
  }
  function kindOf(name) {
    if (/^FECHA_/.test(name)) return 'fecha';
    if (/^(VALOR|SALDO|SUMAS|TOTAL)_|(^|_)(VALOR|SALDO)(_|$)/.test(name)) return 'dinero';
    if (/KWH|LECTURA|DIAS/.test(name)) return 'numero';
    return 'texto';
  }
  function formatManual(name, raw) {
    const t = String(raw).trim(); if (!t) return '';
    const k = kindOf(name);
    if (k === 'dinero' && /^[\s$\d.,]+$/.test(t)) { const n = moneyToInt(t); return n === null ? t : fmtMoney(n); }
    if (k === 'fecha' && /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(t)) return longDate(t);
    return t;
  }
  function resolve(names, auto, manual, validated) {
    const out = {};
    names.forEach((n) => {
      const man = manual && manual[n] !== undefined && String(manual[n]).trim() !== '' ? formatManual(n, manual[n]) : null;
      if (man) { out[n] = { text: man, status: 'manual', yellow: false }; return; }
      const a = auto && auto[n];
      if (a && a.text) { const rev = a.status === 'review' && !(validated && validated[n]); out[n] = { text: a.text, status: a.status === 'review' ? (rev ? 'review' : 'validado') : 'auto', yellow: rev }; return; }
      out[n] = { text: '[' + n + ']', status: 'pending', yellow: true };
    });
    return out;
  }


  /* ------------------------------------------------------------------ */
  /* Formato «dirección física»: página 1 = citación para notificación   */
  /* personal (FPSAC058); página 2 = respuesta con los datos del usuario */
  /* ------------------------------------------------------------------ */
  const CORREO_P1 = des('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');
  const FISICO = (function () {
    const xe = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const AR = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>';
    const run = (r) => '<w:r><w:rPr>' + AR + (r.b ? '<w:b/><w:bCs/>' : '') + (r.sz ? '<w:sz w:val="' + r.sz + '"/><w:szCs w:val="' + r.sz + '"/>' : '') + (r.u ? '<w:u w:val="single"/>' : '') + '</w:rPr>' + (r.tab ? '<w:tab/>' : '') + (r.t ? '<w:t xml:space="preserve">' + xe(r.t) + '</w:t>' : '') + '</w:r>';
    const par = (runs, o) => { o = o || {}; return '<w:p><w:pPr><w:spacing w:after="0"' + (o.sz ? ' w:line="240" w:lineRule="auto"' : '') + '/>' + (o.ind ? '<w:ind w:left="708" w:firstLine="708"/>' : '') + '<w:jc w:val="' + (o.jc || 'both') + '"/></w:pPr>' + (runs || []).map(run).join('') + '</w:p>'; };
    const T = (t, o) => Object.assign({ t }, o || {});
    const blank = () => par([]);
    const portada = [
      par([T('[RADICADO_SALIDA] [FECHA_RAD_SALIDA]', { sz: 20 })], { jc: 'right', sz: 20 }), blank(),
      par([T('7200 7280', { sz: 16 })], { sz: 16 }), blank(), blank(),
      par([T('Señor(a)')]), par([T('[NOMBRE_SOLICITANTE]', { b: 1 })]), par([T('[DIRECCION_SOLICITANTE]')]), par([T('[MUNICIPIO_SOLICITANTE]')]), par([T('[DEPARTAMENTO_SOLICITANTE]')]), par([T('[TELEFONO_SOLICITANTE]')]), par([T('[CORREO_SOLICITANTE]')]),
      blank(), blank(),
      par([T('Referencia:'), { tab: 1 }, T('Citación para notificación personal')]),
      par([T('Radicado número [RADICADO_ENTRADA] del [FECHA_SOLICITUD]')], { ind: 1 }),
      par([T('Cuenta No. [NUMERO_CUENTA] ID Proceso No. [NUMERO_PROCESO]')], { ind: 1 }),
      blank(), blank(),
      par([T('Electrificadora de Santander S.A. E.S.P., en cumplimiento de lo establecido en el artículo 67 de la Ley 1437 de 2011, le informa que '), T('si lo desea usted tiene la opción de presentarse', { u: 1 }), T(' a cualquiera de nuestras oficinas de atención al cliente, dentro de los cinco (5) días hábiles siguientes a la fecha de envío de esta citación, a fin de notificarlo personalmente de la respuesta a su requerimiento identificado con el número de la referencia.')]), blank(),
      par([T('Sin embargo, se informa que no es necesario su desplazamiento a las oficinas presenciales, por lo que se sugiere si es su decisión esperar en casa la notificación por aviso.')]), blank(),
      par([T('La notificación por aviso quiere decir, que a la dirección de notificación aportada en su escrito recibirá nuevamente la respuesta, para dar cumplimiento a lo establecido en el artículo 69 de la Ley 1437 de 2011.  En caso de presentarse alguna devolución por correo certificado la publicaremos en nuestra página web\u00A0'), T('www.essa.com.co', { b: 1 }), T(':\u00A0a través de la opción\u00A0'), T('“transacciones” – “notificación por aviso”. ', { b: 1 })]), blank(),
      par([T('Atentamente, ')])
    ];
    return { portada, headerXml: '', img: '' };
  })();

  /* ------------------------------------------------------------------ */
  /* Motor de marcadores en Word (OOXML mediante DOM)                    */
  /* ------------------------------------------------------------------ */
  const WNS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const XNS = 'http://www.w3.org/XML/1998/namespace';
  const MARK_RE = /\[([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]{2,})\]/g;
  function domLib() { if (typeof DOMParser !== 'undefined') return { P: DOMParser, S: XMLSerializer }; throw new Error('Se requiere un navegador (DOMParser).'); }  // la ruta para Node (xmldom) no aplica en Vite
  function parseXml(s) { const L = domLib(); return new L.P().parseFromString(s, 'application/xml'); }
  function serializeXml(doc) { const L = domLib(); let s = new L.S().serializeToString(doc); if (!/^<\?xml/.test(s)) s = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + s; return s; }
  const byTag = (el, tag) => Array.prototype.slice.call(el.getElementsByTagNameNS(WNS, tag));
  const childNS = (el, tag) => { for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 1 && n.localName === tag && n.namespaceURI === WNS) return n; return null; };
  function paraSegs(p) { const segs = []; let pos = 0; byTag(p, 't').forEach((t) => { const s = t.textContent || ''; segs.push({ t, start: pos, end: pos + s.length }); pos += s.length; }); return { segs, text: segs.map((s) => s.t.textContent || '').join('') }; }
  function paraText(p) {
    let out = '';
    (function walk(n) { for (let c = n.firstChild; c; c = c.nextSibling) { if (c.nodeType !== 1) continue; if (c.namespaceURI === WNS && c.localName === 't') out += c.textContent || ''; else if (c.namespaceURI === WNS && c.localName === 'tab') out += '\t'; else walk(c); } })(p);
    return out;
  }
  const HL_AFTER = ['u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];
  function addHighlight(run) {
    const doc = run.ownerDocument; let rPr = childNS(run, 'rPr');
    if (!rPr) { rPr = doc.createElementNS(WNS, 'w:rPr'); run.insertBefore(rPr, run.firstChild); }
    let h = childNS(rPr, 'highlight');
    if (!h) { h = doc.createElementNS(WNS, 'w:highlight'); let before = null; for (let n = rPr.firstChild; n; n = n.nextSibling) if (n.nodeType === 1 && HL_AFTER.indexOf(n.localName) >= 0) { before = n; break; } rPr.insertBefore(h, before); }
    h.setAttributeNS(WNS, 'w:val', 'yellow');
  }
  function appendText(run, text) {
    const doc = run.ownerDocument;
    String(text).split('\n').forEach((part, i) => { if (i > 0) run.appendChild(doc.createElementNS(WNS, 'w:br')); const t = doc.createElementNS(WNS, 'w:t'); t.setAttributeNS(XNS, 'xml:space', 'preserve'); t.appendChild(doc.createTextNode(part)); run.appendChild(t); });
  }
  function runLike(run, text, hl) { const r = run.cloneNode(false); const rPr = childNS(run, 'rPr'); if (rPr) r.appendChild(rPr.cloneNode(true)); if (hl) addHighlight(r); appendText(r, text); return r; }
  const insertAfter = (ref, node) => ref.parentNode.insertBefore(node, ref.nextSibling);
  function setT(t, s) { t.textContent = s; t.setAttributeNS(XNS, 'xml:space', 'preserve'); }
  function replaceSpan(p, a, b, text, hl) {
    const { segs } = paraSegs(p); let fi = -1, li = -1;
    segs.forEach((s, i) => { if (s.end > s.start) { if (fi < 0 && s.end > a) fi = i; if (s.start < b) li = i; } });
    if (fi < 0 || li < 0) return false;
    const F = segs[fi], L = segs[li];
    const pre = (F.t.textContent || '').slice(0, a - F.start), post = (L.t.textContent || '').slice(b - L.start);
    const runF = F.t.parentNode; const nr = runLike(runF, text, hl);
    if (fi === li) { setT(F.t, pre); insertAfter(runF, nr); if (post) insertAfter(nr, runLike(runF, post, false)); }
    else { setT(F.t, pre); for (let i = fi + 1; i < li; i++) setT(segs[i].t, ''); setT(L.t, post); insertAfter(runF, nr); }
    return nr;
  }
  function paragraphMarkers(p) { const { text } = paraSegs(p); const out = []; let m; MARK_RE.lastIndex = 0; while ((m = MARK_RE.exec(text))) out.push({ name: m[1], a: m.index, b: m.index + m[0].length }); return out; }
  function listMarkers(xml) { const doc = parseXml(xml); const seen = []; const set = new Set(); byTag(doc.documentElement, 'p').forEach((p) => paragraphMarkers(p).forEach((m) => { if (!set.has(m.name)) { set.add(m.name); seen.push(m.name); } })); return seen; }
  const IDX_RE = /^(MES|NUMERO_FACTURA|PERIODO_FACTURADO|CONSUMO_KWH|VALOR_TOTAL_FACTURA|TIPO_CALCULO)_(\d+)$/;
  function maxIndex(names) { let k = 0; names.forEach((n) => { const m = n.match(IDX_RE); if (m) k = Math.max(k, +m[2]); }); return k; }
  function usesPairFamily(names) { return names.some((n) => /^(KWH_REDISTRIBUIDO_\d|CONSUMO_TOTAL|VALOR_AJUSTE_(CREG|CONSUMOS|TOTAL))$/.test(n)); }
  /* tipo y tamaño de letra elegidos en el Creador de plantillas para un campo: se conservan aunque el documento pase a Arial */
  function fmtRunGen(run, f) {
    const doc = run.ownerDocument; let rPr = childNS(run, 'rPr'); if (!rPr) { rPr = doc.createElementNS(WNS, 'w:rPr'); run.insertBefore(rPr, run.firstChild); }
    const ORD = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];
    const put = (name) => { let el = childNS(rPr, name); if (!el) { el = doc.createElementNS(WNS, 'w:' + name); const my = ORD.indexOf(name); let nx = null; for (let n = rPr.firstChild; n; n = n.nextSibling) if (n.nodeType === 1 && ORD.indexOf(n.localName) > my) { nx = n; break; } rPr.insertBefore(el, nx); } return el; };
    if (f.font) { const rf = put('rFonts'); ['asciiTheme', 'hAnsiTheme', 'cstheme', 'eastAsiaTheme'].forEach((a) => { if (rf.hasAttributeNS(WNS, a)) rf.removeAttributeNS(WNS, a); }); ['ascii', 'hAnsi', 'eastAsia'].forEach((a) => rf.setAttributeNS(WNS, 'w:' + a, f.font)); rf.setAttributeNS(WNS, 'w:cs', 'KEEP§' + f.font); }
    if (f.size) { const v = String(Math.round(f.size * 2)); put('sz').setAttributeNS(WNS, 'w:val', v); put('szCs').setAttributeNS(WNS, 'w:val', v); }
  }
  function applyMarkers(xml, values, nPeriods, fmt) {
    const doc = parseXml(xml);
    byTag(doc.documentElement, 'tr').forEach((tr) => { let remove = false; byTag(tr, 'p').forEach((p) => paragraphMarkers(p).forEach((m) => { const x = m.name.match(IDX_RE); if (x && +x[2] > nPeriods) remove = true; })); if (remove) tr.parentNode.removeChild(tr); });
    const stats = { reemplazados: 0, pendientes: 0 };
    byTag(doc.documentElement, 'p').forEach((p) => {
      const ms = paragraphMarkers(p);
      for (let i = ms.length - 1; i >= 0; i--) { const m = ms[i]; const v = values[m.name]; const txt = v ? v.text : '[' + m.name + ']'; const hl = v ? v.yellow : true; const nr = replaceSpan(p, m.a, m.b, txt, hl); if (nr) { stats.reemplazados++; if (hl) stats.pendientes++; if (fmt && fmt[m.name] && (fmt[m.name].font || fmt[m.name].size)) fmtRunGen(nr, fmt[m.name]); } }
    });
    return { xml: serializeXml(doc), stats };
  }
  function plainReplace(xml, values) {
    return xml.replace(/\[([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]{2,})\]/g, (all, n) => { const v = values[n]; if (!v || v.status === 'pending') return ''; return String(v.text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); });
  }
  function previewParagraphs(xml, values) {
    const doc = parseXml(xml); const out = [];
    byTag(doc.documentElement, 'p').forEach((p) => {
      const t = paraText(p); if (!t.trim()) return; if (!/\[[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]{2,}\]/.test(t)) return;
      const parts = []; let last = 0; let m; MARK_RE.lastIndex = 0;
      while ((m = MARK_RE.exec(t))) { if (m.index > last) parts.push({ s: t.slice(last, m.index) }); const v = values[m[1]]; parts.push({ s: v ? v.text : m[0], y: v ? v.yellow : true }); last = m.index + m[0].length; }
      if (last < t.length) parts.push({ s: t.slice(last) }); out.push(parts);
    });
    return out;
  }
  async function analyzeTemplate(JSZipLib, data) {
    const zip = await JSZipLib.loadAsync(data); const f = zip.file('word/document.xml');
    if (!f) throw new Error('El archivo no parece un documento Word (.docx).');
    const xml = await f.async('string'); const names = listMarkers(xml); const set = new Set(names); const extra = [];
    for (const n of Object.keys(zip.files)) {
      if (/^customXml\/item\d+\.xml$/.test(n) || n === 'docProps/core.xml' || n === 'docProps/app.xml') {
        const t = await zip.file(n).async('string'); let m; const re = /\[([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]{2,})\]/g;
        while ((m = re.exec(t))) if (!set.has(m[1]) && extra.indexOf(m[1]) < 0) extra.push(m[1]);
      }
    }
    return { names, extra, K: maxIndex(names), pair: usesPairFamily(names) };
  }

  /* Todo el texto del documento generado va en Arial (los tamaños no se tocan; los símbolos de viñeta conservan su fuente) */
  const FUENTE_SIMBOLO = /Symbol|Wingdings|Webdings|MT Extra/i;
  const RFONTS_ARIAL = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/>';
  function arialXml(xml, esEstilos) {
    let out = xml.replace(/<w:rFonts\b[^>]*\/>/g, (m) => (m.indexOf('KEEP§') >= 0 ? m.replace('KEEP§', '') : FUENTE_SIMBOLO.test(m) ? m : RFONTS_ARIAL));
    if (esEstilos) {
      // fuente predeterminada del documento: si no declara rFonts, se agrega
      out = out.replace(/<w:rPrDefault>\s*<w:rPr>([\s\S]*?)<\/w:rPr>\s*<\/w:rPrDefault>/, (m, inner) => (/<w:rFonts\b/.test(inner) ? m : '<w:rPrDefault><w:rPr>' + RFONTS_ARIAL + inner + '</w:rPr></w:rPrDefault>'));
      if (!/<w:rPrDefault>/.test(out) && /<w:docDefaults>/.test(out)) out = out.replace(/<w:docDefaults>/, '<w:docDefaults><w:rPrDefault><w:rPr>' + RFONTS_ARIAL + '</w:rPr></w:rPrDefault>');
    }
    return out;
  }
  async function arialTodo(zip) {
    const partes = Object.keys(zip.files).filter((n) => /^word\/(document|header\d*|footer\d*|footnotes|endnotes|styles)\.xml$/.test(n));
    for (const n of partes) { const f = zip.file(n); if (!f) continue; const x = await f.async('string'); zip.file(n, arialXml(x, n === 'word/styles.xml')); }
  }

  /* Párrafos de la plantilla (solo los que tienen texto) para poder editarlos */
  async function templateParagraphs(JSZipLib, data) {
    const zip = await JSZipLib.loadAsync(data); const f = zip.file('word/document.xml'); if (!f) throw new Error('El archivo no parece un documento Word (.docx).');
    const doc = parseXml(await f.async('string')); const body = doc.getElementsByTagNameNS(WNS, 'body')[0];
    const out = [];
    byTag(body, 'p').forEach((p, i) => {
      const text = paraSegs(p).text; if (!text.trim()) return;
      let tbl = false; for (let x = p.parentNode; x && x !== body; x = x.parentNode) if (x.nodeType === 1 && x.localName === 'tc') { tbl = true; break; }
      const bloq = byTag(p, 'sectPr').length > 0 || byTag(p, 'drawing').length > 0 || byTag(p, 'pict').length > 0;
      out.push({ i, text, tbl, bloq });
    });
    return out;
  }
  // ops: { edits: {indice: texto}, del: [indice], adds: [{after: indice, text}] }. Conserva el formato: solo se reemplaza el tramo que cambió.

  /* ===== Plantilla base: todo lo anterior a «Para ESSA es muy importante…» (página 1, datos del solicitante, radicados,
     asunto y saludo) es siempre el de la plantilla base de correo. El formato de dirección física se arma desde ahí. ===== */
  const BASE_PREFIJO = des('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');
  const inicioCaso = (body) => {
    const ks = Array.prototype.slice.call(body.childNodes).filter((n) => n.nodeType === 1 && !isEl(n, 'sectPr'));
    let i = ks.findIndex((n) => isEl(n, 'p') && /Para ESSA es muy importante/i.test(normT(paraText(n))));
    if (i < 0) { const c = ks.findIndex((n) => isEl(n, 'p') && /^Cordial saludo/i.test(normT(paraText(n)))); if (c >= 0) { i = c + 1; while (i < ks.length && isEl(ks[i], 'p') && !normT(paraText(ks[i]))) i++; } }
    return { ks, i };
  };
  async function normalizarPlantilla(JSZipLib, data, soloCaso) {
    const zip = await JSZipLib.loadAsync(data); const f = zip.file('word/document.xml'); if (!f) return { bytes: data, ok: false };
    const doc = parseXml(await f.async('string')); const body = doc.getElementsByTagNameNS(WNS, 'body')[0]; if (!body) return { bytes: data, ok: false };
    let { ks, i } = inicioCaso(body); if (soloCaso) i = 0;   // del Creador llega solo el caso: todo el cuerpo es el caso
    if (i < 0 || i >= ks.length) return { bytes: data, ok: false };
    ks.slice(0, i).forEach((n) => body.removeChild(n));
    const NS = 'xmlns:w="' + WNS + '" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"';
    const frag = parseXml('<w:body ' + NS + '>' + BASE_PREFIJO.xml.join('') + '</w:body>');
    const ref = ks[i];
    Array.prototype.slice.call(frag.documentElement.childNodes).filter((n) => n.nodeType === 1).forEach((n) => body.insertBefore(doc.importNode(n, true), ref));
    // márgenes y tamaño de página de la plantilla base; encabezado de la primera página de la base; sin encabezados propios
    let sect = childNS(body, 'sectPr'); if (!sect) { sect = doc.createElementNS(WNS, 'w:sectPr'); body.appendChild(sect); }
    Array.prototype.slice.call(sect.childNodes).filter((n) => n.nodeType === 1 && /^(headerReference|pgSz|pgMar)$/.test(n.localName)).forEach((n) => sect.removeChild(n));
    const pg = BASE_PREFIJO.pag.map((x) => doc.importNode(parseXml('<w:x xmlns:w="' + WNS + '">' + x + '</w:x>').documentElement.firstChild, true));
    const after = Array.prototype.find.call(sect.childNodes, (n) => n.nodeType === 1 && !/^(headerReference|footerReference|footnotePr|endnotePr|type)$/.test(n.localName)) || null;
    pg.forEach((n) => sect.insertBefore(n, after));
    const hr = doc.createElementNS(WNS, 'w:headerReference'); hr.setAttributeNS(WNS, 'w:type', 'first'); hr.setAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'r:id', 'rIdBaseHdr'); sect.insertBefore(hr, sect.firstChild);
    if (!childNS(sect, 'titlePg')) { const tp = doc.createElementNS(WNS, 'w:titlePg'); const nx = Array.prototype.find.call(sect.childNodes, (n) => n.nodeType === 1 && /^(textDirection|bidi|rtlGutter|docGrid|printerSettings|sectPrChange)$/.test(n.localName)) || null; sect.insertBefore(tp, nx); }
    zip.file('word/document.xml', serializeXml(doc));
    // relación, parte y contenido del encabezado base
    const rf = zip.file('word/_rels/document.xml.rels'); let rels = rf ? await rf.async('string') : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    rels = rels.replace(/<Relationship [^>]*Id="rIdBaseHdr"[^>]*\/>/g, '').replace('</Relationships>', '<Relationship Id="rIdBaseHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="headerBase.xml"/></Relationships>');
    zip.file('word/_rels/document.xml.rels', rels);
    zip.file('word/headerBase.xml', ENC_OFICIAL.correo.headerXml);
    zip.file('word/_rels/headerBase.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/imgBaseHdr.jpg"/></Relationships>');
    zip.file('word/media/imgBaseHdr.jpg', ENC_OFICIAL.correo.img, { base64: true });
    const ctf = zip.file('[Content_Types].xml');
    if (ctf) { let ct = await ctf.async('string'); if (!/PartName="\/word\/headerBase.xml"/.test(ct)) ct = ct.replace('</Types>', '<Override PartName="/word/headerBase.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>'); if (!/Extension="jpg"/i.test(ct)) ct = ct.replace('<Default ', '<Default Extension="jpg" ContentType="image/jpeg"/><Default '); zip.file('[Content_Types].xml', ct); }
    // estilos que usa la parte base y que la plantilla no tiene
    const sf = zip.file('word/styles.xml');
    if (sf) { let st = await sf.async('string'); const faltan = Object.keys(BASE_PREFIJO.estilos).filter((id) => st.indexOf('w:styleId="' + id + '"') < 0);
      if (faltan.length) { st = st.replace('</w:styles>', faltan.map((id) => BASE_PREFIJO.estilos[id]).join('') + '</w:styles>'); zip.file('word/styles.xml', st); } }
    return { bytes: await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), ok: true };
  }
  async function editTemplate(JSZipLib, data, ops) {
    const zip = await JSZipLib.loadAsync(data); const f = zip.file('word/document.xml'); if (!f) throw new Error('El archivo no parece un documento Word (.docx).');
    const doc = parseXml(await f.async('string')); const body = doc.getElementsByTagNameNS(WNS, 'body')[0];
    const ps = byTag(body, 'p');
    Object.keys(ops.edits || {}).forEach((k) => {
      const p = ps[+k]; if (!p) return; const old = paraSegs(p).text; const nw = String(ops.edits[k]);
      if (nw === old) return;
      let a = 0; while (a < old.length && a < nw.length && old[a] === nw[a]) a++;
      let b = 0; while (b < old.length - a && b < nw.length - a && old[old.length - 1 - b] === nw[nw.length - 1 - b]) b++;
      const mid = nw.slice(a, nw.length - b);
      if (a < old.length - b) { replaceSpan(p, a, old.length - b, mid, false); return; }                       // se cambió o quitó texto
      if (!mid) return;
      if (a > 0) replaceSpan(p, a - 1, a, old[a - 1] + mid, false);                                              // solo se agregó texto
      else if (old.length) replaceSpan(p, 0, 1, mid + old[0], false);
    });
    const ultimo = {};
    (ops.adds || []).forEach((x) => {
      const ref = ps[+x.after]; if (!ref || !String(x.text || '').trim()) return;
      const modelo = ref; const blank = nextEl(ref) && isBlankP(nextEl(ref)) ? nextEl(ref) : null;
      let ancla = ultimo[x.after] || blank || ref; const par = ancla.parentNode;
      const np = makePara(modelo, String(x.text)); par.insertBefore(np, ancla.nextSibling);
      let fin = np; if (blank) { const b2 = makeBlank(blank, modelo); par.insertBefore(b2, np.nextSibling); fin = b2; }
      ultimo[x.after] = fin;
    });
    (ops.del || []).forEach((k) => {
      const p = ps[+k]; if (!p || !p.parentNode) return;
      if (byTag(p, 'sectPr').length || byTag(p, 'drawing').length || byTag(p, 'pict').length) return;
      let enTabla = false; for (let x = p.parentNode; x && x !== body; x = x.parentNode) if (x.nodeType === 1 && x.localName === 'tc') { enTabla = true; break; }
      if (enTabla) return; removeWithBlank(p);
    });
    zip.file('word/document.xml', serializeXml(doc));
    return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  // la primera página del formato físico usa el encabezado «FORMATO CITACIÓN PARA NOTIFICACIÓN PERSONAL · FPSAC058»
  const ENC_OFICIAL = des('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');
  /* ===== Plantilla base (correo / dirección física): inicio + contenido del caso + cierre ===== */
  let BASE_ACT = null; function setBase(b) { BASE_ACT = b; }
  const STOP_CASO = /^\s*(Entendemos su inconformidad|Se adjunta factura|No se adjunta factura|Teniendo en cuenta los ajustes realizados|(Sr\(a\)\.|Señor\(a\))\s.*si usted no est|Es decir, que,? para presentar|De acuerdo con lo expuesto, ESSA emite|La presente decisi[oó]n se profiere|Finalmente, (respetado|se procede|se notifica)|Respetado Cliente|Atentamente|\[SUMAS_NO_OBJETO_DE_RECLAMO\])/i;
  function ensamblarXml(xml, formato) {
    if (!BASE_ACT) return xml;
    const doc = parseXml(xml); const body = doc.getElementsByTagNameNS(WNS, 'body')[0]; if (!body) return xml;
    const ks = Array.prototype.slice.call(body.childNodes).filter((n) => n.nodeType === 1 && !isEl(n, 'sectPr'));
    const tx = (n) => normT(isEl(n, 'p') ? paraText(n) : byTag(n, 't').map((t) => t.textContent).join(' '));
    let ini = ks.findIndex((n) => isEl(n, 'p') && /Para ESSA es muy importante/i.test(tx(n)));
    if (ini >= 0) ini += 1; else { const c = ks.findIndex((n) => isEl(n, 'p') && /^Cordial saludo/i.test(tx(n))); ini = c >= 0 ? c + 1 : 0; }
    let fin = ks.length;
    for (let k = ini; k < ks.length; k++) { const n = ks[k]; if (isEl(n, 'p') && STOP_CASO.test(tx(n))) { fin = k; break; } if (isEl(n, 'tbl') && /\[(VALOR_RECLAMACION_|TOTAL_RECLAMACION|VALOR_EN_RECLAMACION)/.test(tx(n))) { fin = k; break; } }
    let caso = ks.slice(ini, fin);
    while (caso.length && isBlankP(caso[0])) caso.shift(); while (caso.length && isBlankP(caso[caso.length - 1])) caso.pop();
    ks.forEach((n) => body.removeChild(n));
    const f = formato === 'fisico' ? 'fisico' : 'correo'; const P = BASE_ACT.partes;
    const NS = 'xmlns:w="' + WNS + '" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
    const nodos = (lista) => Array.prototype.slice.call(parseXml('<w:body ' + NS + '>' + (lista || []).join('') + '</w:body>').documentElement.childNodes).filter((n) => n.nodeType === 1).map((n) => doc.importNode(n, true));
    const sect = childNS(body, 'sectPr');
    const blanco = () => doc.createElementNS(WNS, 'w:p');
    nodos(P['ini_' + f]).forEach((n) => body.insertBefore(n, sect));
    body.insertBefore(blanco(), sect); caso.forEach((n) => body.insertBefore(n, sect)); body.insertBefore(blanco(), sect);
    nodos(P['cierre_' + f]).forEach((n) => body.insertBefore(n, sect));
    // página: tamaño y márgenes de la base, encabezado propio en la primera página
    if (sect) {
      Array.prototype.slice.call(sect.childNodes).filter((n) => n.nodeType === 1 && /^(pgSz|pgMar)$/.test(n.localName)).forEach((n) => sect.removeChild(n));
      const pg = BASE_ACT.pag.map((x) => doc.importNode(parseXml('<w:x xmlns:w="' + WNS + '">' + x + '</w:x>').documentElement.firstChild, true));
      const after = Array.prototype.find.call(sect.childNodes, (n) => n.nodeType === 1 && !/^(headerReference|footerReference|footnotePr|endnotePr|type)$/.test(n.localName)) || null;
      pg.forEach((n) => sect.insertBefore(n, after));
      const hasFirst = Array.prototype.some.call(sect.childNodes, (n) => n.nodeType === 1 && n.localName === 'headerReference' && n.getAttributeNS(WNS, 'type') === 'first');
      if (!hasFirst) { const hr = doc.createElementNS(WNS, 'w:headerReference'); hr.setAttributeNS(WNS, 'w:type', 'first'); hr.setAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'r:id', 'rIdBaseHdr'); sect.insertBefore(hr, sect.firstChild); }
      if (!childNS(sect, 'titlePg')) { const tp = doc.createElementNS(WNS, 'w:titlePg'); const nx = Array.prototype.find.call(sect.childNodes, (n) => n.nodeType === 1 && /^(textDirection|bidi|rtlGutter|docGrid|printerSettings|sectPrChange)$/.test(n.localName)) || null; sect.insertBefore(tp, nx); }
    }
    // colores guía de los formatos (turquesa, fucsia, verde) no van en la carta; el amarillo sí (datos por validar)
    byTag(body, 'highlight').forEach((h) => { if (/^(cyan|magenta|green|darkCyan|darkMagenta|darkGreen)$/.test(h.getAttributeNS(WNS, 'val'))) h.parentNode.removeChild(h); });
    return serializeXml(doc);
  }
  // partes del paquete que necesita la base: estilos y encabezado de la primera página
  async function prepararBase(zip) {
    if (!BASE_ACT) return;
    const sf = zip.file('word/styles.xml');
    if (sf) { let st = await sf.async('string'); const fl = Object.keys(BASE_ACT.estilos).filter((id) => st.indexOf('w:styleId="' + id + '"') < 0); if (fl.length) { st = st.replace('</w:styles>', fl.map((id) => BASE_ACT.estilos[id]).join('') + '</w:styles>'); zip.file('word/styles.xml', st); } }
    const dx = await zip.file('word/document.xml').async('string');
    if (dx.indexOf('rIdBaseHdr') >= 0) {
      const rf = zip.file('word/_rels/document.xml.rels'); let rels = rf ? await rf.async('string') : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
      if (rels.indexOf('Id="rIdBaseHdr"') < 0) { rels = rels.replace('</Relationships>', '<Relationship Id="rIdBaseHdr" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="headerBase.xml"/></Relationships>'); zip.file('word/_rels/document.xml.rels', rels); }
      if (!zip.file('word/headerBase.xml')) { zip.file('word/headerBase.xml', ENC_OFICIAL.correo.headerXml); }
      const ctf = zip.file('[Content_Types].xml'); if (ctf) { let ct = await ctf.async('string'); if (!/PartName="\/word\/headerBase.xml"/.test(ct)) { ct = ct.replace('</Types>', '<Override PartName="/word/headerBase.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>'); zip.file('[Content_Types].xml', ct); } }
    }
  }
  const REC_INS = des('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');
  async function fisicoEncabezado(zip, src) {
    src = src || FISICO;
    const f = zip.file('word/document.xml'); if (!f) return false; const docXml = await f.async('string');
    const mm = docXml.match(/<w:headerReference\b[^>]*w:type="first"[^>]*>/); if (!mm) return false;
    const rid = (mm[0].match(/r:id="([^"]+)"/) || [])[1]; const rf = zip.file('word/_rels/document.xml.rels'); if (!rid || !rf) return false;
    const rels = await rf.async('string'); let target = null;
    (rels.match(/<Relationship\b[^>]*>/g) || []).forEach((r) => { if (new RegExp('Id="' + rid + '"').test(r)) { const t = r.match(/Target="([^"]+)"/); if (t) target = t[1]; } });
    if (!target) return false;
    const part = 'word/' + target.replace(/^\/?word\//, '');
    zip.file(part, src.headerXml);
    zip.file(part.replace(/([^\/]+)$/, '_rels/$1.rels'), '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/imgFisHeader.jpg"/></Relationships>');
    zip.file('word/media/imgFisHeader.jpg', src.img, { base64: true });
    const ctf = zip.file('[Content_Types].xml');
    if (ctf) { let ct = await ctf.async('string'); if (!/Extension="jpg"/i.test(ct)) { ct = ct.replace('<Default ', '<Default Extension="jpg" ContentType="image/jpeg"/><Default '); zip.file('[Content_Types].xml', ct); } }
    return true;
  }
  /* ---------- firma del analista ---------- */
  const NS_WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main', NS_PIC = 'http://schemas.openxmlformats.org/drawingml/2006/picture', NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  // ancho ≈ 17 veces el tamaño de la letra del documento (11 pt → 6,6 cm), conservando la proporción de la imagen
  function firmaTam(f, pt) {
    const r = f.w && f.h ? f.w / f.h : 3; const P = 12700; pt = pt || 11;
    let w = Math.round(pt * 17 * P), h = Math.round(w / r); const mh = Math.round(pt * 7 * P);
    if (h > mh) { h = mh; w = Math.round(h * r); }
    return { cx: w, cy: h };
  }
  function letraDoc(doc) {
    const c = {}; byTag(doc.documentElement, 'r').forEach((r) => { if (!byTag(r, 't').length) return; const rp = childNS(r, 'rPr'); const sz = rp && childNS(rp, 'sz'); const v = sz ? +sz.getAttributeNS(WNS, 'val') : 0; if (v) c[v] = (c[v] || 0) + paraText(r).length; });
    let best = 0, n = 0; Object.keys(c).forEach((k) => { if (c[k] > n) { n = c[k]; best = +k; } }); return best ? best / 2 : 11;
  }
  function firmaRun(doc, rid, f, pt) {
    const z = firmaTam(f, pt);
    const x = '<w:r xmlns:w="' + WNS + '" xmlns:wp="' + NS_WP + '" xmlns:a="' + NS_A + '" xmlns:pic="' + NS_PIC + '" xmlns:r="' + NS_R + '"><w:rPr><w:noProof/></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + z.cx + '" cy="' + z.cy + '"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="4242" name="Firma del analista"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="' + NS_PIC + '"><pic:pic><pic:nvPicPr><pic:cNvPr id="4242" name="firma_analista.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + z.cx + '" cy="' + z.cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>';
    return doc.importNode(parseXml(x).documentElement, true);
  }
  // [FIRMA_DOCUMENTO] → imagen de la firma; si la plantilla no tiene el campo, se cambia la imagen que está debajo de «Atentamente»
  async function ponerFirma(zip, xml, firma) {
    const doc = parseXml(xml); const body = doc.getElementsByTagNameNS(WNS, 'body')[0]; if (!body) return { xml, n: 0 };
    const relF = zip.file('word/_rels/document.xml.rels'); if (!relF) return { xml, n: 0 };
    const rels = parseXml(await relF.async('string')); const rid = 'rIdFirmaAnalista'; const pt = letraDoc(doc);
    let n = 0;
    const esAten = (p) => /^\s*Atentamente\b/i.test(paraText(p));
    const imgRuns = (p) => byTag(p, 'r').filter((r) => byTag(r, 'drawing').length || byTag(r, 'pict').length);
    const vacio = (p) => !paraText(p).trim() && !imgRuns(p).length;
    const sig = (p) => { let x = p.nextSibling; while (x && x.nodeType !== 1) x = x.nextSibling; return x; };
    // 1) un solo «Atentamente» por bloque: los repetidos (con su firma) se quitan
    let ps = byTag(body, 'p');
    ps.forEach((p, i) => { if (!esAten(p) || !p.parentNode) return; for (let k = i + 1; k < Math.min(ps.length, i + 5); k++) { const q = ps[k]; if (!q.parentNode) continue; if (esAten(q)) { imgRuns(q).forEach((r) => r.parentNode.removeChild(r)); q.parentNode.removeChild(q); continue; } if (paraText(q).trim() && !/\[FIRMA_DOCUMENTO\]/.test(paraText(q))) break; } });
    // 2) bajo cada «Atentamente»: se quitan las firmas que traiga la plantilla y se pone la del analista en el renglón siguiente
    byTag(body, 'p').filter(esAten).forEach((pa) => {
      imgRuns(pa).forEach((r) => r.parentNode.removeChild(r));
      // si la plantilla trae [FIRMA_DOCUMENTO], la firma va justo ahí y se respetan las líneas en blanco que haya antes;
      // si no, va en el primer renglón vacío debajo de «Atentamente»
      let marca = null, blanco = null; let q = sig(pa); let k = 0;
      while (q && k < 8 && isEl(q, 'p')) {
        const t = paraText(q);
        if (/\[FIRMA_DOCUMENTO\]/.test(t)) { marca = q; break; }
        if (t.trim()) break;
        imgRuns(q).forEach((r) => r.parentNode.removeChild(r));
        if (!blanco) blanco = q;
        q = sig(q); k++;
      }
      let target = marca || blanco;
      // firmas viejas en los renglones vacíos que siguen (no queda una segunda firma)
      { let y = sig(target || pa); let j = 0; while (y && j < 6 && isEl(y, 'p') && !paraText(y).trim() && !/\[FIRMA_DOCUMENTO\]/.test(paraText(y))) { imgRuns(y).forEach((r) => r.parentNode.removeChild(r)); y = sig(y); j++; } }
      if (marca) { imgRuns(marca).forEach((r) => r.parentNode.removeChild(r)); byTag(marca, 't').forEach((x) => { x.textContent = x.textContent.replace(/\[FIRMA_DOCUMENTO\]/g, ''); }); }
      if (!target) { target = doc.createElementNS(WNS, 'w:p'); const pp = childNS(pa, 'pPr'); if (pp) { const c = pp.cloneNode(true); stripNumPr(c); target.appendChild(c); } pa.parentNode.insertBefore(target, sig(pa)); }
      { let pp = childNS(pa, 'pPr'); if (!pp) { pp = doc.createElementNS(WNS, 'w:pPr'); pa.insertBefore(pp, pa.firstChild); } if (!childNS(pp, 'keepNext')) { const kn = doc.createElementNS(WNS, 'w:keepNext'); const ref = childNS(pp, 'pStyle'); pp.insertBefore(kn, ref ? ref.nextSibling : pp.firstChild); } }   // «Atentamente» y la firma no se separan de página
      target.appendChild(firmaRun(doc, rid, firma, pt)); n++;
    });
    // 3) campos [FIRMA_DOCUMENTO] que no estén bajo un «Atentamente»
    byTag(body, 'p').forEach((p) => {
      for (let g = 0; g < 5; g++) {
        const t = paraSegs(p).text; const i = t.indexOf('[FIRMA_DOCUMENTO]'); if (i < 0) break;
        const nr = replaceSpan(p, i, i + 17, '', false); if (!nr) break;
        nr.parentNode.replaceChild(firmaRun(doc, rid, firma, pt), nr); n++;
      }
    });
    if (!n) return { xml, n: 0 };
    const root = rels.documentElement; Array.prototype.slice.call(root.getElementsByTagName('Relationship')).forEach((r) => { if (r.getAttribute('Id') === rid) root.removeChild(r); });
    const r = rels.createElementNS(root.namespaceURI, 'Relationship'); r.setAttribute('Id', rid); r.setAttribute('Type', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'); r.setAttribute('Target', 'media/firma_analista.png'); root.appendChild(r);
    zip.file('word/_rels/document.xml.rels', serializeXml(rels));
    zip.file('word/media/firma_analista.png', firma.data.replace(/^data:[^,]*,/, ''), { base64: true });
    const ctf = zip.file('[Content_Types].xml'); if (ctf) { let ct = await ctf.async('string'); if (!/Extension="png"/i.test(ct)) { ct = ct.replace('<Default ', '<Default Extension="png" ContentType="image/png"/><Default '); zip.file('[Content_Types].xml', ct); } }
    return { xml: serializeXml(doc), n };
  }
  /* ===== Tablas uniformes: centradas, mismo diseño (Grid Table 4 Accent 1 en azul) y texto centrado ===== */
  const TBL_STY = 'Tablaconcuadrcula4-nfasis1';
  function tblEstilosXml() { const q = (x) => String(x).replace(/\s+w:theme(Color|Fill|FillTint|FillShade|Tint|Shade)="[^"]*"/g, ''); return { tbl: q(REC_INS.estilos[TBL_STY]), normal: q(REC_INS.estilos.Tablanormal || '') }; }
  function uniformarTablasDoc(doc) {
    const mk = (tag) => doc.createElementNS(WNS, 'w:' + tag);
    const setA = (el, k, v) => el.setAttributeNS(WNS, 'w:' + k, v);
    const kids = (el, tag) => Array.prototype.filter.call(el.childNodes, (n) => n.nodeType === 1 && n.localName === tag && n.namespaceURI === WNS);
    const quita = (el, re) => Array.prototype.slice.call(el.childNodes).forEach((n) => { if (n.nodeType === 1 && re.test(n.localName)) el.removeChild(n); });
    const insAntes = (par, el, nombres) => { const ref = Array.prototype.find.call(par.childNodes, (n) => n.nodeType === 1 && nombres.indexOf(n.localName) >= 0) || null; par.insertBefore(el, ref); };
    let n = 0;
    byTag(doc, 'tbl').forEach((tbl) => {
      if (byTag(tbl, 'drawing').length || byTag(tbl, 'pict').length || byTag(tbl, 'object').length) return;   // tablas de diseño con logos o imágenes: no se tocan
      let tp = childNS(tbl, 'tblPr'); if (!tp) { tp = mk('tblPr'); tbl.insertBefore(tp, tbl.firstChild); }
      quita(tp, /^(tblStyle|tblpPr|tblOverlap|jc|tblInd|tblBorders|shd|tblLook)$/);
      const st = mk('tblStyle'); setA(st, 'val', TBL_STY); tp.insertBefore(st, tp.firstChild);
      const jc = mk('jc'); setA(jc, 'val', 'center'); insAntes(tp, jc, ['tblCellSpacing', 'tblInd', 'tblBorders', 'shd', 'tblLayout', 'tblCellMar', 'tblLook', 'tblCaption', 'tblDescription', 'tblPrChange']);
      const lk = mk('tblLook'); [['val', '0420'], ['firstRow', '1'], ['lastRow', '0'], ['firstColumn', '0'], ['lastColumn', '0'], ['noHBand', '0'], ['noVBand', '1']].forEach((a) => setA(lk, a[0], a[1])); insAntes(tp, lk, ['tblCaption', 'tblDescription', 'tblPrChange']);
      byTag(tbl, 'cnfStyle').forEach((c) => c.parentNode.removeChild(c));   // Word vuelve a calcular el formato condicional con el diseño
      kids(tbl, 'tr').forEach((tr, ri) => {
        kids(tr, 'tc').forEach((tc) => {
          let cp = childNS(tc, 'tcPr'); if (!cp) { cp = mk('tcPr'); tc.insertBefore(cp, tc.firstChild); }
          quita(cp, /^(tcBorders|shd|vAlign)$/);
          const va = mk('vAlign'); setA(va, 'val', 'center'); insAntes(cp, va, ['hideMark', 'headers', 'cellIns', 'cellDel', 'cellMerge', 'tcPrChange']);
          kids(tc, 'p').forEach((p) => {
            let pp = childNS(p, 'pPr'); if (!pp) { pp = mk('pPr'); p.insertBefore(pp, p.firstChild); }
            quita(pp, /^(jc|ind)$/);
            const j = mk('jc'); setA(j, 'val', 'center'); insAntes(pp, j, ['textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange']);
            byTag(p, 'rPr').forEach((rp) => quita(rp, /^(color|shd)$/));   // colores del diseño (encabezado blanco, resto negro); se conserva el resaltado amarillo
          });
        });
      });
      n++;
    });
    return n;
  }
  async function uniformarTablas(zip) {
    const f = zip.file('word/document.xml'); if (!f) return 0;
    const doc = parseXml(await f.async('string')); const n = uniformarTablasDoc(doc); if (!n) return 0;
    zip.file('word/document.xml', serializeXml(doc));
    const sf = zip.file('word/styles.xml');
    if (sf) {
      let stx = await sf.async('string'); const E = tblEstilosXml();
      const re = new RegExp('<w:style\\b[^>]*w:styleId="' + TBL_STY + '"[^>]*>[\\s\\S]*?</w:style>');
      stx = re.test(stx) ? stx.replace(re, () => E.tbl) : stx.replace('</w:styles>', () => E.tbl + '</w:styles>');
      if (stx.indexOf('w:styleId="Tablanormal"') < 0 && E.normal) stx = stx.replace('</w:styles>', () => E.normal + '</w:styles>');
      zip.file('word/styles.xml', stx);
    }
    return n;
  }
  async function generateDocx(JSZipLib, data, values, nPeriods, outType, plan, extra) {
    extra = extra || {};
    const zip = await JSZipLib.loadAsync(data); const stats = { reemplazados: 0, pendientes: 0, firma: 0 };
    const parts = Object.keys(zip.files).filter((n) => /^word\/(document|header\d*|footer\d*)\.xml$/.test(n));
    for (const n of parts) {
      let xml = await zip.file(n).async('string'); if (n === 'word/document.xml' && plan) { const ap = applyPlan(xml, plan); xml = ap.xml; if (ap.notes && ap.notes.indexOf('portada-correo') >= 0) extra.portadaCorreo = true; }
      if (n === 'word/document.xml' && extra.firma && extra.firma.data) { const f = await ponerFirma(zip, xml, extra.firma); xml = f.xml; stats.firma = f.n; }
      const r = applyMarkers(xml, values, nPeriods, extra.fmt); zip.file(n, r.xml); if (n === 'word/document.xml') Object.assign(stats, r.stats);
    }
    for (const n of Object.keys(zip.files)) {
      if (/^customXml\/item\d+\.xml$/.test(n) || n === 'docProps/core.xml' || n === 'docProps/app.xml') { const s = await zip.file(n).async('string'); if (/\[[A-ZÁÉÍÓÚÑ]/.test(s)) zip.file(n, plainReplace(s, values)); }
    }
    // la primera página lleva siempre el encabezado oficial del formato (tabla con logo, proceso, versión y código)
    if (plan && plan.esqueleto) await prepararBase(zip);
    await fisicoEncabezado(zip, plan && plan.formato === 'fisico' ? ENC_OFICIAL.fisico : ENC_OFICIAL.correo);
    if (plan && plan.insertRec) { const sf = zip.file('word/styles.xml'); if (sf) { let stx = await sf.async('string'); const f = Object.keys(REC_INS.estilos).filter((id) => stx.indexOf('w:styleId="' + id + '"') < 0); if (f.length) { stx = stx.replace('</w:styles>', f.map((id) => REC_INS.estilos[id]).join('') + '</w:styles>'); zip.file('word/styles.xml', stx); } } }
    await uniformarTablas(zip);
    await arialTodo(zip);
    const blob = await zip.generateAsync({ type: outType || 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    return { blob, stats };
  }

  /* ------------------------------------------------------------------ */
  /* Captura CREG (OCR) y revisión                                       */
  /* ------------------------------------------------------------------ */
  function parseCreg(textRaw) {
    const t = String(textRaw || '').replace(/\u00a0/g, ' ');
    const out = { cuenta: '', periodo: '', consumo: null, meta: null, excedente: null, cobro: null, pct: null, warns: [] };
    let m = t.match(/cuenta[^0-9\n]{0,20}\n?\s*(\d{5,9})\b/i);
    if (m) out.cuenta = m[1]; else { const x = t.match(/(?:^|\s)(\d{6,8})(?=\s|$)/m); if (x) out.cuenta = x[1]; }
    m = t.match(/(20\d{2})\s*[-–—]\s*(\d{2})/); if (m) out.periodo = m[1] + '-' + m[2];
    m = t.match(/Avance[^%\n]{0,40}?(\d[\d.,]*)\s*%/i);
    if (m) out.pct = kwhNum(m[1]); else { const c = [...t.matchAll(/(\d[\d.,]*)\s*%/g)].map((x) => kwhNum(x[1])).filter((v) => v !== 90 && v !== 110 && v > 0); if (c.length) out.pct = c[0]; }
    let mm = [...t.matchAll(/[$S§]\s*(\d{1,3}(?:[.,]\d{3})+|\d{3,9})/g)].map((x) => moneyToInt(x[1]));
    if (!mm.length) mm = [...t.matchAll(/(\d{1,3}(?:[.,]\d{3})+)\s*pesos/gi)].map((x) => moneyToInt(x[1]));
    if (mm.length) out.cobro = mm[0];
    const clean = t.replace(/\d{1,2}\/\d{1,2}\/\d{4}/g, ' ').replace(/20\d{2}\s*[-–—]\s*\d{2}/g, ' ').replace(/[$S§]\s*\d[\d.,]*/g, ' ').replace(/\d[\d.,]*\s*(?:pesos)/gi, ' ').replace(/\d[\d.,]*\s*%/g, ' ').replace(/\b\d{6,}\b/g, ' ');
    const cands = []; const re = /(?:^|[^\d.,])(\d{1,3}\.\d{1,2}(?!\d)|\d{1,4}(?:,\d{1,2})?)(?![\d])/g;
    while ((m = re.exec(clean))) { const v = kwhNum(m[1]); if (v !== null && v > 0 && v !== 90 && v !== 110 && !cands.includes(v)) cands.push(v); }
    const lim = (c, mt) => Math.floor((c - 1.1 * mt) * 100 + 1e-6) / 100;
    let best = null;
    for (const c of cands) for (const mt of cands) for (const e of cands) { if (c === mt || c === e || mt === e || c <= mt) continue; const d = Math.abs(e - lim(c, mt)); if (d <= 0.02 && (!best || d < best.d)) best = { c, mt, e, d }; }
    if (best) { out.consumo = best.c; out.meta = best.mt; out.excedente = best.e; }
    else if (out.pct) {
      let bp = null;
      for (const c of cands) for (const mt of cands) { if (c === mt || mt <= 0) continue; const e = Math.abs((c / mt) * 100 - out.pct); if (e < 0.06 && (!bp || e < bp.e)) bp = { c, mt, e }; }
      if (bp) { out.consumo = bp.c; out.meta = bp.mt; const calc = Math.max(0, lim(bp.c, bp.mt)); const resto = cands.filter((v) => v !== bp.c && v !== bp.mt); out.excedente = resto.length ? resto.sort((a, b) => Math.abs(a - calc) - Math.abs(b - calc))[0] : calc; }
    }
    if (out.consumo === null) out.warns.push('No fue posible identificar con certeza el consumo, la meta y el excedente.');
    if (out.cobro === null) out.warns.push('No se leyó el valor del cobro adicional.');
    return out;
  }
  /* ¿la visita encontró el medidor normal? y lectura confirmada */
  function evalVisita(obs) {
    const t = sinTildes(String(obs || '')).toLowerCase();
    const malo = /anomal|irregular|fraude|directo|conexion directa|manipul|danad|dano|averi|fall[ao]|defect|no conforme|sellos? (rot|viol|ausent)|sin sellos?|puente|desconect|frenad|bloquead|quemad|apagad|no registra|no gira|parad|retir|cambio de medidor|reemplaz|sin medidor|fuga/.test(t);
    const bueno = /buen estado|correcto funcionamiento|funcionamiento normal|funciona (correctamente|normal|bien)|normal funcionamiento|conforme|sin anomalia|sin novedad|ok\b|en orden/.test(t);
    let lectura = null; const m = String(obs || '').match(/lectura[^0-9]{0,30}(\d{1,3}(?:[.,]\d{3})+|\d+)/i); if (m) lectura = m[1].replace(/[.,](?=\d{3}\b)/g, '.');
    return { normal: bueno && !malo, anormal: malo, lectura };
  }
  // conector de cada acta, en el orden en que se cargan: 1.ª «Igualmente…», 2.ª «Así mismo… nueva visita», etc.
  const CONECTORES_VISITA = [['Igualmente', 'visita técnica'], ['Así mismo', 'nueva visita técnica'], ['Posteriormente', 'una tercera visita técnica'], ['Adicionalmente', 'una cuarta visita técnica'], ['De igual forma', 'una quinta visita técnica']];
  function textoVisita(rv, mejorada, n) {
    if (!rv || !rv.fecha && !rv.acta) return null;
    const f = rv.fecha ? longDate(rv.fecha) : '[FECHA_VISITA]'; n = n || 0;
    const cx = CONECTORES_VISITA[n] || ['De la misma manera', 'otra visita técnica'];
    const base = cx[0] + ', el día ' + f + ', ESSA realizó ' + cx[1] + ' al predio mediante acta No. ' + (rv.acta || '[NUMERO_ACTA]') + ' encontrando ';
    const ev = evalVisita(rv.obs);
    if (mejorada && String(mejorada).trim()) { let x = String(mejorada).trim().replace(/^se encontr[oó]:?\s*/i, ''); x = x.charAt(0).toLowerCase() + x.slice(1); return { text: base + x + (/[.]$/.test(x) ? '' : '.'), normal: ev.normal, ok: true }; }
    if (ev.normal) return { text: base + 'medidor en buen estado y en correcto funcionamiento' + (ev.lectura ? ', se confirma lectura en ' + ev.lectura + ' kWh' : '') + '.', normal: true, ok: true, lectura: ev.lectura };
    return { text: base + '[OBSERVACION_VISITA_MEJORADA]', normal: false, ok: false };
  }
  const MESES_AB = { ENE: 1, FEB: 2, MAR: 3, ABR: 4, MAY: 5, JUN: 6, JUL: 7, AGO: 8, SEP: 9, SEPT: 9, SET: 9, OCT: 10, NOV: 11, DIC: 12 };
  // «28/SEPT/2026», «2026/09/28», «28-09-2026», «28/09/2026» → dd/mm/aaaa
  function fechaActa(x) {
    if (!x) return ''; const p2 = (n) => String(n).padStart(2, '0'); let m;
    if ((m = x.match(/(\d{1,2})[\/\-. ]([A-Za-z]{3,4})[\/\-. ](\d{4})/))) { const mm = MESES_AB[sinTildes(m[2]).toUpperCase()]; if (mm) return p2(m[1]) + '/' + p2(mm) + '/' + m[3]; }
    if ((m = x.match(/(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/))) return p2(m[3]) + '/' + p2(m[2]) + '/' + m[1];
    if ((m = x.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/))) return p2(m[1]) + '/' + p2(m[2]) + '/' + m[3];
    return '';
  }
  function parseRevision(textRaw) {
    const t = String(textRaw || '').replace(/\u00a0/g, ' '); const u = t.replace(/[ \t]+/g, ' ');
    const out = { acta: '', fecha: '', hora: '', marca: '', modelo: '', serie: '', obs: '', atendio: '', identificacion: '', causa: '', tipo: '', revisor: '', direccion: '', municipio: '', ubicacion: '', lectura: '', pruebas: '', estado: '', valorMateriales: '', materiales: '', medidores: [] };
    let m = u.match(/acta\s*(?:n[oº°.]*|n[uú]mero|#)?\s*[:.]?\s*(\d{5,12})/i) || u.match(/revisi[oó]n\s*(?:n[oº°.]*|n[uú]mero|#)\s*[:.]?\s*(\d{5,12})/i); if (m) out.acta = m[1];
    m = u.match(/fecha\s*(?:de\s*)?(?:la\s*)?(?:revisi[oó]n|visita)\s*[:.]?\s*([^\n]{6,30})/i) || u.match(/inicio\s*revisi[oó]n\s*[:.]?\s*([^\n]{6,30})/i) || u.match(/fecha(?:\s+de)?\s*[:.]?\s*([^\n]{6,30})/i);
    out.fecha = fechaActa(m ? m[1] : '') || fechaActa((u.match(/\d{1,2}\/(?:\d{1,2}|[A-Za-z]{3,4})\/\d{4}|\d{4}\/\d{1,2}\/\d{1,2}/) || [''])[0]);
    m = u.match(/(\d{1,2}:\d{2}\s*[ap]\.?\s*m\.?)/i); if (m) out.hora = m[1];
    const l0 = t.split('\n').map((x) => x.trim()).find((x) => /REVISI[OÓ]N|VISITA/i.test(x) && x.length < 90); if (l0) out.tipo = l0.replace(/\s{2,}/g, ' ');
    // medidores (bloques «MEDIDOR … Instalado/Retirado/Encontrado»)
    const blq = t.split(/\n(?=\s*MEDIDOR\b)/i).slice(1);
    blq.forEach((b) => {
      if (/^\s*MEDIDOR[^\n]*\n[\s\S]{0,40}?\b\d+\s/.test(b) && !/serie/i.test(b.slice(0, 400))) return;   // renglón de materiales, no un medidor
      const head = b.split('\n').filter((x) => x.trim()).slice(0, 6).join('\n'); const md = { estado: '', marca: '', modelo: '', serie: '', lectura: '', ubicacion: '' };
      const e = head.match(/\b(Instalado|Retirado|Encontrado|Existente|Revisado)\b/i); if (e) md.estado = e[1].toLowerCase();
      let k = head.match(/marca\s*[:.]?\s*([A-Za-z0-9\-]{2,25})/i) || head.match(/(?:^|\n)\s*([A-ZÁÉÍÓÚÑ][A-Z0-9ÁÉÍÓÚÑ]{1,20}(?: [A-Z0-9ÁÉÍÓÚÑ]{1,15})?)\s+-\s+([A-Z0-9\-]{2,20})\s*(?:\n|$)/);
      if (k) { md.marca = k[1].trim(); if (k[2]) md.modelo = k[2].trim(); }
      k = b.match(/serie\s*(?:n[oº°.]*|#)?\s*[:.#]?\s*([0-9A-Za-z\-]{4,20})/i); if (k) md.serie = k[1];
      k = b.match(/ubicaci[oó]n\s*[:.]?\s*([^\n]{3,40})/i); if (k) md.ubicacion = k[1].trim();
      k = b.match(/ACTIVA\s*\n?\s*Lectura\s+\S+\s+([\d.,]+)/i); if (k) md.lectura = k[1].replace(/^0+(?=\d)/, '');
      if (md.marca || md.serie) out.medidores.push(md);
    });
    const ins = out.medidores.find((x) => /instal/.test(x.estado)), ret = out.medidores.find((x) => /retir/.test(x.estado)), enc = out.medidores.find((x) => /encontr|exist|revis/.test(x.estado));
    const pri = enc || ret || ins || out.medidores[0];
    if (pri) { out.marca = pri.marca; out.modelo = pri.modelo; out.serie = pri.serie; out.ubicacion = pri.ubicacion; out.estado = pri.estado; }
    if (!out.marca) { m = u.match(/marca\s*[:.]?\s*([A-Za-z0-9\-]{2,20})/i); if (m) out.marca = m[1]; }
    if (!out.serie) { m = u.match(/serie\s*(?:n[oº°.]*|#)?\s*[:.#]?\s*([0-9A-Za-z\-]{4,20})/i); if (m) out.serie = m[1]; }
    out.instalado = ins || null; out.retirado = ret || null; out.encontrado = enc || null;
    // primero «Observación:» (con dos puntos): en las actas de normalización «Observación(es)» es solo el código del reporte
    m = t.match(/observaci[oó]n\s*:\s*([\s\S]{15,1500}?)(?:\n\s*\.?\s*\n\s*_{5,}|\n\s*_{5,}|\n\s*OTROS NOTIFICADOS|\n\s*\n\s*\n|\n\s*Fecha impresi|\n\s*Firma\s*:|$)/i);
    if (!m) m = t.match(/observaci[oó]n(?:es)?\s*[:.]?\s*([\s\S]{15,1500}?)(?:\n\s*OTROS NOTIFICADOS|\n\s*\n\s*\n|\n\s*Fecha impresi|\n\s*Firma\s*:|$)/i);
    if (m) out.obs = m[1].replace(/\s+/g, ' ').replace(/\s*IC\{[^}]*\}.*$/, '').replace(/\s*\.\s*$/, '').trim();
    // lectura dentro de la observación: «con lectura (1.8.0)2.36», «lectura 16.068»
    m = (out.obs || '').match(/lectura[^0-9(]{0,20}(?:\(1\.8\.0\)\s*)?([\d]+(?:[.,]\d+)?)/i); if (m) out.lectura = m[1];
    if (!out.lectura && pri && pri.lectura && +pri.lectura.replace(',', '.') > 0) out.lectura = pri.lectura;
    m = u.match(/(?:Enterado|actu[oó] la persona|persona que atendi[oó]|atendi[oó])\s*[:.]?\s*([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ]+(?: [A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ]+){1,4})/); if (m) out.atendio = m[1].trim();
    if (!out.atendio) { m = u.match(/Nombre Usuario y\/o T[eé]cnico\s*:\s*([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ ]{3,60}?)(?:\n|Identificaci)/); if (m) out.atendio = m[1].trim(); }
    m = u.match(/Identificaci[oó]n(?:\s*y\/o\s*Matr[ií]cula)?\s*:\s*(\d{5,12})/i); if (m) out.identificacion = m[1];
    m = u.match(/Revis[oó]\s*:\s*([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ ]{4,60}?)(?:\s+Nro|\n|$)/); if (m) out.revisor = m[1].trim();
    m = u.match(/Direcci[oó]n\s*:\s*([^\n]{5,80})/i); if (m) out.direccion = m[1].trim();
    m = u.match(/Municipio\s*:\s*([A-Za-zÁÉÍÓÚÑáéíóúñ ]{3,40}?)(?:\s+Fecha|\n|$)/i); if (m) out.municipio = m[1].trim();
    // pruebas: % de error por fase
    const pr = []; t.replace(/Prueba\s+PCT\s+(\d)\s+[\d.,]+\s+[\d.,]+\s+[\d.,]+\s+\d+\s+(-?[\d.,]+)/gi, (z, f, e) => { pr.push('fase ' + f + ': ' + e + ' %'); return z; });
    if (!pr.length) { const k = (out.obs || '').match(/conformes?[^.]{0,80}/i); if (k) out.pruebas = k[0]; } else out.pruebas = pr.join(', ');
    out.pruebasConformes = /no\s+conforme/i.test(t) ? false : (/conforme/i.test(t) ? true : null);
    // materiales no facturados / facturados
    m = t.match(/Materiales[\s\S]{0,60}?ELEMENTO[\s\S]{0,80}?TOTAL\s*\n([\s\S]*?)\n\s*TOTAL\s+([\d.,]+)/i);
    if (!m) { const k = t.match(/Materiales[^\n]*\n[\s\S]{0,1500}?\n\s*TOTAL\s+([\d.,]+)/i); if (k) { m = [k[0], k[0].replace(/^[^\n]*\n/, '').replace(/ELEMENTO[^\n]*\n/i, '').replace(/\n\s*TOTAL\s+[\d.,]+\s*$/i, ''), k[1]]; m.index = k.index; } }
    if (m) { out.valorMateriales = m[2]; out.materiales = m[1].split('\n').map((x) => x.replace(/\s+\d+(?:\s+Cantidad)?\s+[\d.,]+\s+[\d.,]+\s*$/, '').replace(/\s+Cantidad\s*$/, '').trim()).filter((x) => x && !/^\d+\s*(Cantidad)?$/i.test(x) && !/^[\d.,\s]+$/.test(x)).join(' ').replace(/\s+/g, ' ').slice(0, 200); out.materialesFacturados = !/no\s+facturad/i.test(t.slice(Math.max(0, m.index - 10), m.index + 30)); }
    m = u.match(/(?:causa(?:\s+del\s+(?:incremento|aumento))?|manifest[oó])[^:\n]{0,40}:\s*([^\n]{8,240})/i); if (m) out.causa = m[1].trim();
    // formato «PREVIA-REVISION COMERCIAL» (terminal móvil): encargado, revisor, marca y observación final
    if (/Observaci[oó]n\s*:\s*Verificaci/i.test(t) || /Encargado\s*:/i.test(t)) {
      let x;
      if ((x = t.match(/Observaci[oó]n\s*:\s*([\s\S]+?)\s*Fecha Revisi[oó]n\s*:/i))) out.obs = x[1].replace(/^\s*Verificaci[oó]n Ejecutada\s*/i, '').replace(/\s+/g, ' ').trim();
      if (!out.atendio && (x = t.match(/Encargado\s*:\s*([^\n]+)/i))) out.atendio = x[1].trim();
      if (!out.revisor && (x = t.match(/Revis[oó]\s*:\s*(.+?)(?:\s+Nro terminal|\n|$)/i))) out.revisor = x[1].trim();
      if ((x = t.match(/Fecha Revisi[oó]n\s*:\s*\d{1,2}\/[A-Za-z]{3}\/\d{4}\s+(\d{1,2}:\d{2}\s*[AP]\.?\s*M\.?)/i))) out.hora = x[1].toLowerCase();
      if (!out.marca && (x = t.match(/MEDIDOR ENERG[IÍ]A[^\n]*\n\s*([A-Z][A-Z0-9 ]+?)\s*-\s*([^\n]+)/))) { out.marca = x[1].trim(); if (!out.modelo && !/SIN_DEFINIR/i.test(x[2])) out.modelo = x[2].trim(); (out.medidores || []).forEach((m) => { if (!m.marca) m.marca = out.marca; }); if (out.encontrado && !out.encontrado.marca) out.encontrado.marca = out.marca; }
    }
    return out;
  }


  /* ------------------------------------------------------------------ */
  /* Consumo de subsistencia por municipio (tablas de las calculadoras)  */
  /* ------------------------------------------------------------------ */
  /* Listado oficial de municipios por altitud (Santander, Norte de Santander, Cesar y Bolívar):
     menos de 1.000 m s. n. m. = 173 kWh; más de 1.000 m s. n. m. = 130 kWh. Los nombres repetidos en dos departamentos
     traen el valor por departamento y se resuelven con el departamento del SAC. */
  const SUBS_MUN = {"BARRANCABERMEJA":173,"AGUADA":130,"BUCARAMANGA":173,"ALBANIA":130,"CABRERA":173,"ARATOCA":130,"CEPITA":173,"BARBOSA":130,"CHIMA":173,"BARICHARA":130,"CIMITARRA":173,"BETULIA":130,"EL PLAYON":173,"BOLIVAR":130,"FLORIDABLANCA":173,"CALIFORNIA":130,"GALAN":173,"CAPITANEJO":130,"GIRON":173,"CARCASI":130,"JORDAN":173,"CERRITO":130,"PALMAR":173,"CHARALA":130,"PUERTO PARRA":173,"CHARTA":130,"PUERTO WILCHES":173,"CHIPATA":130,"RIONEGRO":173,"CONCEPCION":130,"SABANA DE TORRES":173,"CONFINES":130,"SAN VICENTE DE CHUCURI":173,"CONTRATACION":130,"COROMORO":130,"CURITI":130,"EL CARMEN DE CHUCURI":130,"EL GUACAMAYO":130,"EL PENON":{"SANTANDER":130,"BOLIVAR":173},"ENCINO":130,"ENCISO":130,"FLORIAN":130,"GAMBITA":130,"GUACA":130,"GUADALUPE":130,"GUAPOTA":130,"GUAVATA":130,"GUEPSA":130,"HATO":130,"JESUS MARIA":130,"LA BELLEZA":130,"LA PAZ":{"SANTANDER":130,"CESAR":173},"LANDAZURI":130,"LEBRIJA":130,"LOS SANTOS":130,"MACARAVITA":130,"MALAGA":130,"MATANZA":130,"MOGOTES":130,"MOLAGAVITA":130,"OCAMONTE":130,"OIBA":130,"ONZAGA":130,"PALMAS DEL SOCORRO":130,"PARAMO":130,"PIEDECUESTA":130,"PINCHOTE":130,"PUENTE NACIONAL":130,"SAN ANDRES":130,"SAN BENITO":130,"SAN GIL":130,"SAN JOAQUIN":130,"SAN JOSE DE MIRANDA":130,"SAN MIGUEL":130,"SANTA BARBARA":130,"SANTA HELENA DEL OPON":130,"SIMACOTA":130,"SOCORRO":130,"SUAITA":130,"SUCRE":130,"SURATA":130,"TONA":130,"VALLE DE SAN JOSE":130,"VELEZ":130,"VETAS":130,"VILLANUEVA":{"SANTANDER":130,"BOLIVAR":173},"ZAPATOCA":130,"ARBOLEDAS":173,"ABREGO":130,"CUCUTA":173,"BOCHALEMA":130,"DURANIA":173,"BUCARASICA":130,"EL CARMEN":173,"CACHIRA":130,"EL TARRA":173,"CACOTA":130,"EL ZULIA":173,"CHINACOTA":130,"LA ESPERANZA":173,"CHITAGA":130,"LOS PATIOS":173,"CONVENCION":130,"PUERTO SANTANDER":173,"CUCUTILLA":130,"SALAZAR DE LAS PALMAS":173,"GRAMALOTE":130,"SAN CAYETANO":173,"HACARI":130,"SANTIAGO":173,"HERRAN":130,"SARDINATA":173,"LA PLAYA DE BELEN":130,"TIBU":173,"LABATECA":130,"VILLA DEL ROSARIO":173,"LOURDES":130,"MUTISCUA":130,"OCANA":130,"PAMPLONA":130,"PAMPLONITA":130,"RAGONVALIA":130,"SAN CALIXTO":130,"SANTO DOMINGO DE SILOS":130,"TEORAMA":130,"TOLEDO":130,"VILLA CARO":130,"AGUACHICA":173,"GONZALEZ":130,"AGUSTIN CODAZZI":173,"PUEBLO BELLO":130,"ASTREA":173,"RIO DE ORO":130,"BECERRIL":173,"BOSCONIA":173,"CHIMICHAGUA":173,"CHIRIGUANA":173,"CURUMANI":173,"EL COPEY":173,"EL PASO":173,"GAMARRA":173,"LA GLORIA":173,"LA JAGUA DE IBIRICO":173,"MANAURE BALCON DEL CESAR":173,"PAILITAS":173,"PELAYA":173,"SAN ALBERTO":173,"SAN DIEGO":173,"SAN MARTIN":173,"TAMALAMEQUE":173,"VALLEDUPAR":173,"ACHI":173,"ALTOS DEL ROSARIO":173,"ARENAL":173,"ARJONA":173,"ARROYOHONDO":173,"BARRANCO DE LOBA":173,"CALAMAR":173,"CANTAGALLO":173,"CARTAGENA DE INDIAS":173,"CICUCO":173,"CLEMENCIA":173,"CORDOBA":173,"EL CARMEN DE BOLIVAR":173,"EL GUAMO":173,"HATILLO DE LOBA":173,"MAGANGUE":173,"MAHATES":173,"MARGARITA":173,"MARIA LA BAJA":173,"MONTECRISTO":173,"MORALES":173,"NOROSI":173,"PINILLOS":173,"REGIDOR":173,"RIO VIEJO":173,"SAN CRISTOBAL":173,"SAN ESTANISLAO":173,"SAN FERNANDO":173,"SAN JACINTO":173,"SAN JACINTO DEL CAUCA":173,"SAN JUAN NEPOMUCENO":173,"SAN MARTIN DE LOBA":173,"SAN PABLO":173,"SANTA CATALINA":173,"SANTA CRUZ DE MOMPOX":173,"SANTA ROSA":173,"SANTA ROSA DEL SUR":173,"SIMITI":173,"SOPLAVIENTO":173,"TALAIGUA NUEVO":173,"TIQUISIO":173,"TURBACO":173,"TURBANA":173,"ZAMBRANO":173};
  // municipios de las tablas anteriores que no están en el listado: se conservan con su valor
  const SUBS_EXTRA = {"LA AGUADA":130,"CORREG DE PRESIDENTE":130,"OLIVAL VADORREAL":130,"SABOYA":130};
  const SUBS_SUMAS = Object.assign({}, SUBS_EXTRA, SUBS_MUN), SUBS_DESV = SUBS_SUMAS;
  const sinTildes = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const normMun = (s) => sinTildes(s).toUpperCase().replace(/\s+/g, ' ').trim();
  function subsTabla(tabla, mun, depto) { const r = subsMunicipio(mun, depto); return r ? r.valor : null; }
  // consumo de subsistencia del municipio: { valor, municipio, ambiguo, extra } o null si no está en el listado
  function subsMunicipio(mun, depto) {
    let k = normMun(mun).replace(/\s*-\s*[A-Z ]+$/, '').replace(/^(MUNICIPIO DE|CORREGIMIENTO DE)\s+/, ''); if (!k) return null;
    const D = normMun(depto);
    const val = (key, extra) => { const v = (extra ? SUBS_EXTRA : SUBS_MUN)[key]; if (v === undefined) return null;
      if (typeof v === 'number') return { valor: v, municipio: key, ambiguo: false, extra: !!extra };
      const dk = Object.keys(v).find((d) => D === d) || Object.keys(v).find((d) => D && (D.indexOf(d) >= 0 || d.indexOf(D) >= 0));
      return dk ? { valor: v[dk], municipio: key, ambiguo: false, departamento: dk } : { valor: null, municipio: key, ambiguo: true, opciones: v }; };
    let r = val(k) || val(k, true); if (r) return r;
    const alias = { 'GIRON': 'GIRON', 'SAN JUAN DE GIRON': 'GIRON', 'AGUADA': 'AGUADA', 'LA AGUADA': 'AGUADA', 'CARTAGENA': 'CARTAGENA DE INDIAS', 'MOMPOS': 'SANTA CRUZ DE MOMPOX', 'MOMPOX': 'SANTA CRUZ DE MOMPOX', 'CUCUTA': 'CUCUTA', 'SAN JOSE DE CUCUTA': 'CUCUTA', 'MANAURE': 'MANAURE BALCON DEL CESAR', 'TALAIGUA': 'TALAIGUA NUEVO', 'EL CARMEN DE BOLIVAR': 'EL CARMEN DE BOLIVAR', 'VALLE DE SAN JOSE': 'VALLE DE SAN JOSE', 'PALMAS DEL SOCORRO': 'PALMAS DEL SOCORRO' };
    if (alias[k]) { r = val(alias[k]); if (r) return r; }
    // nombre más largo del listado con el que empieza el texto (p. ej. «GIRON SANTANDER»)
    const keys = Object.keys(SUBS_MUN).filter((n) => k.startsWith(n + ' ')).sort((a, b) => b.length - a.length);
    if (keys.length) return val(keys[0]);
    return null;
  }


  /* ------------------------------------------------------------------ */
  /* Comunicación de recuperación de consumos dejados de facturar       */
  /* (formato FPSAC113): cláusula, método, fecha y detalle por mes      */
  /* ------------------------------------------------------------------ */
  const MES_IDX = { ENERO: 1, FEBRERO: 2, MARZO: 3, ABRIL: 4, MAYO: 5, JUNIO: 6, JULIO: 7, AGOSTO: 8, SEPTIEMBRE: 9, SETIEMBRE: 9, OCTUBRE: 10, NOVIEMBRE: 11, DICIEMBRE: 12 };
  function esRecuperacion(text) { return /RECUPERACI[OÓ]N\s+(DE\s+)?CONSUMOS\s+DEJADOS\s+DE\s+FACTURAR|FPSAC113/i.test(String(text || '')); }
  function parseRecuperacion(textRaw) {
    const text = String(textRaw || '').replace(/\u00a0/g, ' '); const lines = text.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const one = text.replace(/\s+/g, ' ');
    const out = { fecha: '', clausula: '', metodo: '', acta: '', fechaVisita: '', cuenta: '', proceso: '', obs: '', atendio: '', col: 'subsidio', filas: [], totales: null, total: null, avisos: [] };
    let m = one.match(/Bucaramanga,?\s+(\d{1,2})\s+de\s+([A-Za-zÁÉÍÓÚáéíóú]+)\s+(?:de|del)\s+(\d{4})/i);
    if (m && MES_IDX[sinTildes(m[2]).toUpperCase()]) out.fecha = String(+m[1]).padStart(2, '0') + '/' + String(MES_IDX[sinTildes(m[2]).toUpperCase()]).padStart(2, '0') + '/' + m[3];
    m = one.match(/tipificada\s+en\s+la\s+cl[aá]usula\s+(\d{2})/i) || one.match(/cl[aá]usula\s+(4[34])\b/i); if (m) out.clausula = m[1];
    m = one.match(/se\s+utiliz[oó]\s+el\s+siguiente\s+m[eé]todo\s*:?\s*(.+?)(?=\s+CR\s*=|\s+D[oó]nde\s*:|$)/i);
    if (m) { let x = m[1].replace(/^[•·\-\s]+/, '').replace(/[•·]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.\s*$/, ''); out.metodo = x.charAt(0).toLowerCase() + x.slice(1); }
    m = one.match(/Cuenta\s+No:?\s*(\d+)/i); if (m) out.cuenta = m[1];
    m = one.match(/Proceso\s+(?:No\.?\s*)?(\d{6,})/i); if (m) out.proceso = m[1];
    m = one.match(/mediante\s+acta\s+(?:No\.?\s*)?(\d+)/i) || one.match(/Acta\s+de\s+revisi[oó]n\s+(\d+)/i); if (m) out.acta = m[1];
    m = one.match(/visita\s+t[eé]cnica\s+realizada\s+el\s+(\d{1,2})\s+de\s+([A-Za-zÁÉÍÓÚáéíóú]+)\s+(?:de|del)\s+(\d{4})/i);
    if (m && MES_IDX[sinTildes(m[2]).toUpperCase()]) out.fechaVisita = String(+m[1]).padStart(2, '0') + '/' + String(MES_IDX[sinTildes(m[2]).toUpperCase()]).padStart(2, '0') + '/' + m[3];
    // v69 · lo encontrado en la visita (párrafo de la anomalía) y quién atendió
    m = one.match(/se\s+evidenci[oó]\s+la\s+siguiente\s+anomal[ií]a\.?\s*(.+?)\s+La\s+revisi[oó]n\s+en\s+terreno\s+fue\s+atendida\s+por\s+(.+?)(?:\s+identificad[oa]|\.\s)/i);
    if (m) { out.obs = m[1].replace(/\*+/g, '').replace(/[,;]?\s*\b(?:cel(?:ular)?|tel(?:[eé]fono)?)\.?\s*:?\s*\d[\d\s-]{6,}\d/gi, '').replace(/\s+/g, ' ').trim(); out.atendio = m[2].replace(/\s+/g, ' ').trim(); }
    // detalle: desde «DETALLE DE LA RECUPERACIÓN» hasta «TOTAL RECUPERACIÓN»
    let i0 = lines.findIndex((l) => /DETALLE\s+DE\s+LA\s+RECUPERACI/i.test(l)); if (i0 < 0) i0 = 0;
    let i1 = lines.findIndex((l, k) => k > i0 && /TOTAL\s+RECUPERACI/i.test(l)); if (i1 < 0) i1 = lines.length;
    const NUM = /^-?\$?\s?\d[\d.]*(,\d+)?$/;
    // v69 · el texto leído por OCR puede traer los números sin separador de miles o con ruido: se dejan en el formato de la comunicación
    const nMiles = (x) => { x = String(x || '').trim(); if (!x) return ''; const neg = /^-/.test(x); const d = x.replace(/^-/, ''); if (/^\d+$/.test(d) && d.length > 3) return (neg ? '-' : '') + fmtInt(+d); return x; };
    const nKwh = (x) => String(x || '').replace(/^(\d{1,3})\.(\d{3})$/, '$1$2');
    const toks = (s) => s.split(' ').map((x) => x.replace(/^\$/, '')).filter((x) => NUM.test(x));
    const head = [];
    for (let k = i0 + 1; k < i1; k++) {
      const l = lines[k];
      const mm = l.match(/^([A-Za-zÁÉÍÓÚáéíóú]+)\s*(?:de|del|-|\/)?\s*(\d{4})\s+(.*)$/);
      if (mm && MES_IDX[sinTildes(mm[1]).toUpperCase()]) {
        const n = toks(mm[3]); if (n.length < 3) { out.avisos.push('Fila no reconocida en el detalle: «' + l + '».'); continue; }
        const mesTxt = sinTildes(mm[1]).toLowerCase(); const nombre = MESES[MES_IDX[sinTildes(mm[1]).toUpperCase()] - 1];
        out.filas.push({ mes: nombre.charAt(0).toUpperCase() + nombre.slice(1) + ' de ' + mm[2], periodo: mm[2] + '-' + String(MES_IDX[mesTxt.toUpperCase()]).padStart(2, '0'), kwh: nKwh(n[0]), tarifa: n[1], valor: nMiles(n[2]), ajuste: nMiles(n[3] || '') });
        continue;
      }
      if (/^TOTAL\b/i.test(l) && !/RECUPERACI/i.test(l)) { const n = toks(l.replace(/^TOTAL/i, '')); out.totales = { kwh: nKwh(n[0] || ''), valor: nMiles(n[1] || ''), ajuste: nMiles(n[2] || '') }; continue; }
      if (!out.filas.length) head.push(l);
    }
    if (/contribu/i.test(head.join(' ')) && !/subsid/i.test(head.join(' '))) out.col = 'contribucion';
    m = (lines[i1] || '').match(/TOTAL\s+RECUPERACI[OÓ]N\s*:?\s*\$?\s*(-?[\d.]+(?:,\d+)?)/i) || one.match(/TOTAL\s+RECUPERACI[OÓ]N\s*:?\s*\$?\s*(-?[\d.]+(?:,\d+)?)/i);
    if (m) out.total = moneyToInt(m[1]);
    // totales calculados si la comunicación no los trae; verificación del total
    const num = (s) => { const x = moneyToInt(String(s || '').replace(/,\d+$/, '')); return x === null ? 0 : x; };
    const sK = out.filas.reduce((a, f) => a + num(f.kwh), 0), sV = out.filas.reduce((a, f) => a + num(f.valor), 0), sA = out.filas.reduce((a, f) => a + num(f.ajuste), 0);
    if (!out.totales) out.totales = { kwh: fmtInt(sK), valor: fmtInt(sV), ajuste: out.filas.some((f) => f.ajuste) ? (sA < 0 ? '-' : '') + fmtInt(Math.abs(sA)) : '' };
    if (out.total === null && out.filas.length) out.total = sV + sA;
    if (out.filas.length && out.total !== null && Math.abs(sV + sA - out.total) > 2) out.avisos.push('La suma del detalle (' + fmtMoney(sV + sA) + ') no coincide con el total de la comunicación (' + fmtMoney(out.total) + ').');
    if (!out.clausula) out.avisos.push('No se encontró la cláusula (43 o 44) en la comunicación.');
    if (!out.metodo) out.avisos.push('No se encontró el método de cálculo del consumo real.');
    return out;
  }
  // marcadores de la fila del detalle (se repiten por mes) y de la fila TOTAL
  const RECUP_FILA = ['MES_RECUPERADO', 'CONSUMO_RECUPERADO_KWH', 'TARIFA_RECUPERACION', 'VALOR_CONSUMO_RECUPERADO', 'SUBSIDIO_RECUPERADO'];
  const RECUP_TOTAL = { CONSUMO_RECUPERADO_KWH: 'CONSUMO_TOTAL_RECUPERADO_KWH', VALOR_CONSUMO_RECUPERADO: 'VALOR_TOTAL_CONSUMO_RECUPERADO', SUBSIDIO_RECUPERADO: 'TOTAL_SUBSIDIO_RECUPERADO' };
  const RECUP_MARCAS = /^(MES_RECUPERADO|CONSUMO_RECUPERADO_KWH|TARIFA_RECUPERACION|VALOR_CONSUMO_RECUPERADO|SUBSIDIO_RECUPERADO|TOTAL_RECUPERACION|FECHA_COMUNICACION_RECUPERACION|METODO_DE_CALCULO|CONSUMO_TOTAL_RECUPERADO_KWH|VALOR_TOTAL_CONSUMO_RECUPERADO|TOTAL_SUBSIDIO_RECUPERADO|CLAUSULA_RECUPERACION)(_\d+)?$/;
  /* v69 · «ENERGÍA RECUPERADA» en el R_HISFAC (código 202) y su ajuste de contribución («RECUPERACION CONTRIB») o subsidio.
     Devuelve las facturas donde se COBRÓ (valor > 0): en las siguientes el concepto solo viaja como saldo anterior. */
  const RE_REC_ENERGIA = /ENERGIA\s+RECUPERADA|CONSUMOS?\s+DEJAD[OA]S?\s+DE\s+FACTURAR|RECUPERACION\s+(?:DE\s+)?(?:ENERGIA|CONSUMOS?)\b(?!\s*(?:CONTRIB|SUBSID))/;
  const RE_REC_AJUSTE = /^RECUPERACION\s+(CONTRIB|SUBSID)|^(CONTRIB|SUBSID)\w*\s+(?:DE\s+)?(?:ENERGIA\s+)?RECUPERAD/;
  const nomHis = (k) => sinTildes(k && k.nombre).toUpperCase().replace(/\s+/g, ' ').trim();
  function cobrosRecuperacion(his) {
    const out = []; if (!his || !his.facturas) return out;
    his.facturas.forEach((f) => {
      const cs = f.conceptos || [];
      const en = cs.filter((k) => RE_REC_ENERGIA.test(nomHis(k)) && !RE_REC_AJUSTE.test(nomHis(k)));
      const aj = cs.filter((k) => RE_REC_AJUSTE.test(nomHis(k)));
      const valor = en.reduce((t, k) => t + Math.max(0, +k.valor || 0), 0);
      if (valor <= 0) return;
      out.push({ periodo: f.periodo, numero: f.numero, kwh: en.reduce((t, k) => t + (+k.cantidad || 0), 0), valor, ajuste: aj.reduce((t, k) => t + (+k.valor || 0), 0), col: aj.some((k) => /SUBSID/.test(nomHis(k))) && !aj.some((k) => /CONTRIB/.test(nomHis(k))) ? 'subsidio' : 'contribucion' });
    });
    return out.sort((a, b) => (a.periodo < b.periodo ? -1 : 1));
  }
  const fmtTarifa4 = (v, k) => (k > 0 ? (Math.round((v / k) * 10000) / 10000).toFixed(4).replace('.', ',') : '');
  function mesAnioDe(dmy) { const d = parseDMY(dmy); return d ? MESES[d.getUTCMonth()].charAt(0).toUpperCase() + MESES[d.getUTCMonth()].slice(1) + ' de ' + d.getUTCFullYear() : ''; }
  const perTxt = (p) => { const m = /^(\d{4})-(\d{2})/.exec(p || ''); return m ? MESES[+m[2] - 1] + ' de ' + m[1] : (p || ''); };
  /* Completa y verifica la comunicación con el R_HISFAC. El detalle de la comunicación (FPSAC113) viene como IMAGEN: si no se pudo leer
     (sin OCR), se arma con el cobro del R_HISFAC y el mes se toma de la visita (queda resaltado para confirmarlo). */
  function completarRecuperacion(R0, his) {
    if (!R0) return R0;
    const R = Object.assign({}, R0, { filas: (R0.filas || []).map((f) => Object.assign({}, f)), avisos: (R0.avisos || []).slice() });
    const cob = cobrosRecuperacion(his); R.cobros = cob;
    if (!his) return R;
    if (!cob.length) { if (!R.avisos.some((a) => /ENERG[IÍ]A RECUPERADA/.test(a))) R.avisos.push('No se encontró en el R_HISFAC el concepto ENERGÍA RECUPERADA con valor facturado.'); return R; }
    const sV = cob.reduce((t, c) => t + c.valor, 0), sA = cob.reduce((t, c) => t + c.ajuste, 0), sK = cob.reduce((t, c) => t + c.kwh, 0);
    if (!R.filas.length) {
      const mesVisita = mesAnioDe(R.fechaVisita);
      cob.forEach((c) => { const m = /^(\d{4})-(\d{2})/.exec(c.periodo || ''); R.filas.push({ mes: (cob.length === 1 && mesVisita) ? mesVisita : (m ? MESES[+m[2] - 1].charAt(0).toUpperCase() + MESES[+m[2] - 1].slice(1) + ' de ' + m[1] : ''), periodo: c.periodo, kwh: String(c.kwh || ''), tarifa: fmtTarifa4(c.valor, c.kwh), valor: fmtInt(c.valor), ajuste: c.ajuste ? fmtInt(c.ajuste) : '', hisfac: true }); });
      R.col = cob[0].col; R.totales = { kwh: String(sK || ''), valor: fmtInt(sV), ajuste: sA ? fmtInt(sA) : '' }; R.total = sV + sA; R.origenDetalle = 'hisfac';
      R.avisos = R.avisos.filter((a) => !/suma del detalle/i.test(a));
      R.avisos.push('El detalle de la comunicación es una imagen y no se pudo leer: se armó con el concepto ENERGÍA RECUPERADA del R_HISFAC (factura ' + (cob.map((c) => perTxt(c.periodo)).join(', ')) + '). Confirme el mes recuperado' + (cob.length === 1 && mesVisita ? ' (se tomó de la fecha de la visita: ' + mesVisita + ')' : '') + '.');
    } else {
      const num = (x) => { const n = moneyToInt(String(x || '').replace(/,\d+$/, '')); return n === null ? 0 : n; };
      const dV = R.filas.reduce((t, f) => t + num(f.valor), 0), dA = R.filas.reduce((t, f) => t + num(f.ajuste), 0);
      if (Math.abs(dV - sV) > 2 || Math.abs(dA - sA) > 2) R.avisos.push('Lo leído en la comunicación (' + fmtMoney(dV + dA) + ') no coincide con lo facturado en el R_HISFAC como ENERGÍA RECUPERADA (' + fmtMoney(sV + sA) + '). Verifique los valores.');
      R.origenDetalle = R.origenDetalle || 'comunicacion';
    }
    return R;
  }
  function valoresRecuperacion(R, opt) {
    const V = {}; if (!R) return V; const set = (k, v) => { if (v !== undefined && v !== null && v !== '') V[k] = { text: String(v), status: 'auto' }; };
    set('FECHA_COMUNICACION_RECUPERACION', R.fecha ? longDate(R.fecha) : ''); set('METODO_DE_CALCULO', R.metodo); set('CLAUSULA_RECUPERACION', R.clausula);
    R.filas.forEach((f, i) => { const n = i + 1; set('MES_RECUPERADO_' + n, f.mes); set('CONSUMO_RECUPERADO_KWH_' + n, f.kwh); set('TARIFA_RECUPERACION_' + n, f.tarifa); set('VALOR_CONSUMO_RECUPERADO_' + n, f.valor); set('SUBSIDIO_RECUPERADO_' + n, f.ajuste); });
    if (R.filas[0]) { const f = R.filas[0]; set('MES_RECUPERADO', f.mes); set('CONSUMO_RECUPERADO_KWH', f.kwh); set('TARIFA_RECUPERACION', f.tarifa); set('VALOR_CONSUMO_RECUPERADO', f.valor); set('SUBSIDIO_RECUPERADO', f.ajuste); }
    if (R.totales) { set('CONSUMO_TOTAL_RECUPERADO_KWH', R.totales.kwh); set('VALOR_TOTAL_CONSUMO_RECUPERADO', R.totales.valor); set('TOTAL_SUBSIDIO_RECUPERADO', R.totales.ajuste); }
    if (R.total !== null && R.total !== undefined) set('TOTAL_RECUPERACION', fmtMoney(R.total));
    // v69 · datos de la visita que trae la comunicación (si se cargó el acta, esos datos salen del acta)
    if (!(opt && opt.conActa)) {
      if (R.fechaVisita) V.FECHA_VISITA = { text: longDate(R.fechaVisita), status: 'auto' };
      if (R.acta) V.NUMERO_ACTA = { text: R.acta, status: 'auto' };
      if (R.obs) V.OBSERVACION_DE_LO_ENCONTRADO_EN_LA_VISITA = { text: R.obs.replace(/[.\s]+$/, ''), status: 'review' };
    }
    if (R.origenDetalle === 'hisfac') { Object.keys(V).forEach((k) => { if (/^MES_RECUPERADO(_\d+)?$/.test(k)) V[k].status = 'review'; }); }
    return V;
  }

  /* ------------------------------------------------------------------ */
  /* Desviación significativa (Res. CREG 105 de 2024) — misma fórmula    */
  /* de la calculadora de desviaciones de ESSA                           */
  /* ------------------------------------------------------------------ */
  const V_DESV = {
    EXENTO_DATOS: 'USUARIO EXENTO DE INVESTIGACIÓN POR CANTIDAD DE DATOS', EXENTO_SUBS: 'USUARIO EXENTO DE INVESTIGACIÓN POR CONSUMOS DE SUBSISTENCIA',
    NO_DESV: 'CONSUMO ANALIZADO NO SE ENCUENTRA DESVIADO', DESV: 'CONSUMO DESVIADO POR LÍMITE SUPERIOR'
  };
  // Historia = 12 periodos anteriores. Por defecto no cuenta los periodos en cero ni los facturados por promedio
  // (página «Desviación Significativa» del SGC); con opts.sinExclusiones usa los 12 inmediatamente anteriores.
  function analizarDesviacion(cycles, claim, subs, opts) {
    opts = opts || {};
    const prev = cycles.filter((c) => c.date < claim.date && c.consumo !== null && c.dias > 0).sort((a, b) => b.date - a.date);
    const hist = []; const excl = { ceros: 0, promedios: 0 };
    for (const c of prev) {
      if (hist.length >= 12) break;
      if (!opts.sinExclusiones) { if (c.consumo === 0) { excl.ceros++; continue; } if (c.tipo === 'CPI') { excl.promedios++; continue; } }
      hist.push(c);
    }
    const nh = hist.map((x) => Math.round(x.consumo / x.dias * 30));
    const claimNorm = Math.round(claim.consumo / claim.dias * 30);
    const count = nh.length;
    const average = count ? Math.round(nh.reduce((a, b) => a + b, 0) / count) : 0;
    const variance = count ? nh.reduce((s, x) => s + (x - average) ** 2, 0) / count : 0;
    const sd = Math.round(Math.sqrt(variance));
    const upper = Math.round(average + sd * 3);
    const lower = Math.max(0, Math.round(average - sd * 3));
    const max = Math.max.apply(null, nh.concat([0])); const max110 = Math.round(max * 1.1), max90 = Math.round(max * 0.9);
    let codigo;
    if (count < 12) codigo = 'EXENTO_DATOS';
    else if (subs !== null && subs !== undefined && claimNorm < subs) codigo = 'EXENTO_SUBS';
    else if (claimNorm < max110 && claimNorm > max90) codigo = 'NO_DESV';
    else if (claimNorm < upper) codigo = 'NO_DESV';
    else codigo = 'DESV';
    return { claim, hist, nh, claimNorm, average, sd, upper, lower, subs, max, max110, max90, codigo, veredicto: V_DESV[codigo], count, desviado: codigo === 'DESV', excl, bajoInferior: count >= 12 && lower > 0 && claimNorm < lower };
  }
  function analizarDesviaciones(A, rcycles, opts) {
    opts = opts || {};
    const D = { items: [], any: false, notas: [], previas: [], previasSistema: [] };
    const tablaDesv = A.subsTabla && A.subsTabla.valor !== null && A.subsTabla.valor !== undefined ? A.subsTabla.valor : null;
    let subs = null; let fuente = '';
    if (A.subsFuente === 'factura') { subs = A.subsistencia; fuente = 'factura (concepto SUBSIDIO)'; }
    else if (A.subsFuente === 'tabla') { subs = A.subsistencia; fuente = 'listado de municipios (' + A.subsMun + ')'; }
    D.subs = subs; D.subsFuente = fuente;
    if (subs === null) D.notas.push('No se encontró el consumo de subsistencia del municipio «' + (A.subsMun || 'sin dato') + '» en el listado; no se aplica la exención por subsistencia.');
    if (subs !== null && A.subsFuente === 'factura' && tablaDesv !== null && subs !== tablaDesv) D.notas.push('La subsistencia de la factura (' + subs + ' kWh) no coincide con el listado de municipios (' + tablaDesv + ' kWh). Se usa la de la factura.');
    (rcycles || []).forEach((c) => {
      if (c.consumo === null || !(c.dias > 0)) return;
      if (c.tipo === 'CPI') { D.notas.push('El periodo ' + c.fecha + ' se facturó por promedio individual y no se analiza.'); return; }
      D.items.push(analizarDesviacion(A.cycles, c, subs, opts));
    });
    D.any = D.items.some((i) => i.desviado);
    // periodo facturado por promedio individual (mientras se verificaba una desviación) y siguiente periodo por lectura tomada
    D.cpi = [];
    (rcycles || []).forEach((c) => {
      const i = A.cycles.indexOf(c); if (i < 0) return;
      let par = null;
      if (c.tipo === 'CPI') { const nx = A.cycles[i + 1]; if (nx && nx.tipo && nx.tipo !== 'CPI' && nx.consumo !== null) par = { cpi: c, next: nx }; }
      else { const pv = A.cycles[i - 1]; if (pv && pv.tipo === 'CPI' && c.consumo !== null) par = { cpi: pv, next: c }; }
      if (par && par.cpi.consumo !== null && !D.cpi.some((x) => x.cpi === par.cpi)) D.cpi.push(par);
    });
    D.last = D.items.length ? D.items[D.items.length - 1] : null;
    if (D.last) {
      const ci = A.cycles.indexOf(D.last.claim);
      A.cycles.slice(Math.max(0, ci - 6), ci).forEach((c) => {
        if (c.consumo === null || !(c.dias > 0) || c.tipo === 'CPI') return;
        const it = analizarDesviacion(A.cycles, c, subs, opts); if (it.desviado) D.previas.push(c.fecha);
        if (/DESVIACI/i.test(c.obs || '')) D.previasSistema.push(c.fecha);
      });
      D.sistemaMarcaUltimo = /DESVIACI/i.test(D.last.claim.obs || '');
      if ((A.anacomRows || []).length && D.sistemaMarcaUltimo !== D.last.desviado && D.last.count >= 12) D.notas.push(D.sistemaMarcaUltimo ? 'R_ANACOM marca el periodo ' + D.last.claim.fecha + ' con «PRESENTÓ DESVIACIÓN», pero el cálculo no encontró desviación.' : 'El cálculo encontró desviación en ' + D.last.claim.fecha + ' y R_ANACOM no la marca.');
    }
    return D;
  }
  const fmtN = (n) => fmtInt(n);
  function textoAnalisis(D, conclusion) {
    if (!D || !D.items.length) return null;
    const base = 'Realizado el análisis del consumo conforme a la Resolución CREG 105 de 2024, ';
    const una = (i, ref) => {
      if (i.codigo === 'EXENTO_DATOS') return 'para ' + ref.para + ' se contó con ' + i.count + ' de los 12 periodos requeridos para el cálculo';
      if (i.codigo === 'EXENTO_SUBS') return 'el consumo normalizado a 30 días ' + ref.de + ' fue de ' + fmtN(i.claimNorm) + ' kWh, inferior al consumo de subsistencia de ' + fmtN(i.subs) + ' kWh';
      if (i.codigo === 'DESV') return 'el consumo normalizado a 30 días ' + ref.de + ' fue de ' + fmtN(i.claimNorm) + ' kWh, superior al límite superior de ' + fmtN(i.upper) + ' kWh (promedio de ' + fmtN(i.average) + ' kWh y desviación estándar de ' + fmtN(i.sd) + ' kWh, calculados con los ' + i.count + ' periodos anteriores)';
      return 'el consumo normalizado a 30 días ' + ref.de + ' fue de ' + fmtN(i.claimNorm) + ' kWh, frente a un promedio de ' + fmtN(i.average) + ' kWh, una desviación estándar de ' + fmtN(i.sd) + ' kWh y un límite superior de ' + fmtN(i.upper) + ' kWh, calculados con los ' + i.count + ' periodos anteriores';
    };
    let t;
    if (D.items.length === 1) {
      const it = D.items[0]; t = base + una(it, { de: 'del periodo reclamado', para: 'el periodo reclamado' });
      if (conclusion) {
        if (it.codigo === 'EXENTO_DATOS') t += ', por lo cual el usuario se encuentra exento de investigación por cantidad de datos y no se generó visita de comprobación asociada a la reclamación.';
        else if (it.codigo === 'EXENTO_SUBS') t += ', por lo cual el usuario se encuentra exento de investigación por desviación significativa y no se generó visita de comprobación asociada a la reclamación.';
        else if (it.codigo === 'NO_DESV') t += '; por lo tanto, no se evidenció una desviación significativa que hiciera procedente una revisión previa del equipo de medida y no se generó visita de comprobación asociada a la reclamación.';
        else t += '.';
      } else t += '.';
      return t;
    }
    const mes = (i) => mesDeFecha(i.claim.fecha);
    t = 'Realizado el análisis de los consumos conforme a la Resolución CREG 105 de 2024, se obtuvo para cada periodo reclamado: ' + D.items.map((i) => mes(i) + ' (' + fmtN(i.claimNorm) + ' kWh normalizados a 30 días' + (i.codigo === 'EXENTO_DATOS' ? ', ' + i.count + ' de 12 periodos para el cálculo' : i.codigo === 'EXENTO_SUBS' ? ', inferior a la subsistencia de ' + fmtN(i.subs) + ' kWh' : ', límite superior de ' + fmtN(i.upper) + ' kWh') + ')').join('; ');
    const dv = D.items.filter((i) => i.desviado);
    if (conclusion) t += dv.length ? '; se evidenció desviación significativa en ' + dv.map(mes).join(', ') + '.' : '; por lo tanto, no se evidenció una desviación significativa que hiciera procedente una revisión previa del equipo de medida y no se generó visita de comprobación asociada a la reclamación.';
    else t += '.';
    return t;
  }

  /* ------------------------------------------------------------------ */
  /* Sumas no objeto de reclamo (misma lógica del Excel SUMAS)           */
  /* ------------------------------------------------------------------ */
  const NUM_PAL = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];
  // «septiembre y octubre de 2026» · «diciembre de 2026, enero y febrero de 2027»
  function mesesTexto(periodos) {
    const ps = [...new Set(periodos.map((p) => String(p).slice(0, 7)))].sort(); if (!ps.length) return '';   // v56 · dos facturas del mismo mes se nombran una sola vez
    const grupos = []; ps.forEach((p) => { const a = p.slice(0, 4), m = mesDePeriodo(p); const g = grupos[grupos.length - 1]; if (g && g.a === a) g.m.push(m); else grupos.push({ a, m: [m] }); });
    const lista = (arr) => (arr.length < 2 ? arr[0] : arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1]);
    const txt = grupos.map((g) => lista(g.m) + ' de ' + g.a);
    if (txt.length === 1) return txt[0];
    if (txt.length === 2) return txt.join(', ');
    return txt.slice(0, -1).join(', ') + ' y ' + txt[txt.length - 1];
  }
  /* v56 · texto de los radicados de entrada cuando hay duplicados. lista: [{ r, f: 'dd/mm/aaaa' }] (el primero es el principal)
     misma fecha → «X y Y del 6 de noviembre de 2026»
     fechas distintas → «X del 3 de noviembre y radicado número Y del 6 de noviembre de 2026» */
  function radicadosTexto(lista) {
    const L = (lista || []).filter((x) => x && x.r); if (!L.length) return '';
    const grupos = []; L.forEach((x) => { const g = grupos.find((y) => y.f === (x.f || '')); if (g) g.r.push(x.r); else grupos.push({ f: x.f || '', r: [x.r] }); });
    { const t = (g) => { const d = parseDMY(g.f); return d ? d.getTime() : Infinity; }; grupos.sort((a, b) => t(a) - t(b)); } // en orden cronológico; sin fecha al final
    const yr = (f) => { const d = parseDMY(f); return d ? d.getUTCFullYear() : null; };
    const unAnio = new Set(grupos.map((g) => yr(g.f))).size === 1;
    const fecha = (g, i) => { if (!g.f) return ' del (fecha por confirmar)'; const t = longDate(g.f); return ' del ' + (unAnio && i < grupos.length - 1 ? t.replace(/ de \d{4}$/, '') : t); };
    const lista2 = (a) => (a.length < 2 ? a[0] : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]);
    return grupos.map((g, i) => (i ? (g.r.length > 1 ? 'radicados números ' : 'radicado número ') : '') + lista2(g.r) + fecha(g, i)).reduce((t, x, i, arr) => t + (i ? (i === arr.length - 1 ? ' y ' : ', ') : '') + x, '');
  }
  // descripción antes del cuadro de facturas reclamadas (según cuántas se analizan)
  function introAnalisis(periodos) {
    const n = new Set(periodos).size; if (!n) return null;
    if (n === 5) return 'De acuerdo con lo manifestado y en cuanto a los valores liquidados, ESSA se permite informar que, de conformidad con el artículo 154 de la Ley 142 de 1994, se analizan los cinco últimos periodos facturados, correspondientes a ' + mesesTexto(periodos) + ':';
    return 'De acuerdo con lo manifestado, se procede a analizar ' + facturasTexto(periodos) + ' de la siguiente manera:';
  }
  function facturasTexto(periodos) { const n = new Set(periodos).size; return (n === 1 ? 'la factura de ' : 'las facturas de ') + mesesTexto(periodos); }
  function textoPosterior(A) {
    const ps = ((A && A.posteriores) || []).map((c) => c.factura.periodo); if (!ps.length) return null;
    const cola = ' No obstante, dado que dicha facturación se produjo con posterioridad a la presentación de la reclamación, no hace parte del análisis ni de la presente decisión.';
    return ps.length === 1 ? 'Es preciso señalar que, durante el trámite de la presente reclamación, se expidió la factura correspondiente al mes de ' + mesesTexto(ps) + '.' + cola
      : 'Es preciso señalar que, durante el trámite de la presente reclamación, se expidieron las facturas correspondientes a los meses de ' + mesesTexto(ps) + '.' + cola;
  }
  function textoFactor(A) {
    if (!A || !(A.factor > 1)) return null;
    const f = A.factor; let ej = ''; const last = A.ultimaReclamada;
    if (last && last.consumo !== null && last.consumo !== undefined) {
      const l1 = lectura(A.cycles[last.idx - 1]), l2 = lectura(last);
      const brutoU = last.factura && last.factura.comun ? last.consumo + last.factura.comun.kwh : last.consumo;
      if (l1 !== null && l2 !== null && l2 > l1 && Math.abs((l2 - l1) * f - brutoU) <= 1 && brutoU === last.consumo) {
        const per = last.factura && last.factura.periodo ? mesDePeriodo(last.factura.periodo) + ' de ' + last.factura.periodo.slice(0, 4) : 'el periodo reclamado';
        ej = ' Para ' + per + ', la diferencia entre lecturas fue de ' + fmtDec(l2 - l1) + ' kWh que, multiplicada por el factor de ' + fmtDec(f) + ', equivale a los ' + fmtInt(last.consumo) + ' kWh facturados.';
      }
    }
    return { sub: true, text: 'Es preciso aclarar que el medidor instalado en el predio cuenta con un factor de multiplicación de ' + fmtDec(f) + ', por lo cual la diferencia de lecturas registrada por el equipo se multiplica por dicho factor para obtener el consumo real facturado.' + ej };
  }
  const restarMes = (p, n) => { let [a, m] = p.split('-').map(Number); m -= n; while (m < 1) { m += 12; a--; } return a + '-' + String(m).padStart(2, '0'); };
  const periodoTexto = (p) => { const [a, m, n] = String(p).split('-'); return MESES[+m - 1].charAt(0).toUpperCase() + MESES[+m - 1].slice(1) + ' ' + a + (n ? ' (' + n + ')' : ''); };
  const esAreasComunes = (hisfac) => !!(hisfac && hisfac.facturas.some((f) => f.comun));
  function resumenFactura(inv) {
    const k = (re) => concept(inv, re);
    const cons = k(/^CONSUMO ACTIVA/), sub = k(/^SUBSIDIO/), ap = k(/ALUM/), con = k(/^CONTRIBUCION ACTIVA/) || k(/^CONTRIBUCION/);
    const consumo = cons && cons.cantidad !== null ? cons.cantidad : inv.consumo;
    const tarifa = cons && cons.cantidad ? cons.valor / cons.cantidad : null;
    return {
      periodo: inv.periodo, numero: inv.numero, total: inv.total, consumo, valorConsumo: cons ? cons.valor : null, tarifa,
      pctSubsidio: sub && sub.cantidad && tarifa ? Math.abs(sub.valor) / (sub.cantidad * tarifa) : 0,
      pctAlumbrado: ap && cons && cons.valor ? ap.valor / cons.valor : 0, pctContribucion: con && cons && cons.valor ? con.valor / cons.valor : 0
    };
  }
  function detectarPeriodos(texto, facturas) {
    const disponibles = facturas.map((f) => f.periodo);
    const t = ' ' + sinTildes(texto).toLowerCase().replace(/\s+/g, ' ') + ' ';
    const hallazgos = new Map();
    const add = (p, motivo) => { if (!hallazgos.has(p)) hallazgos.set(p, []); const a = hallazgos.get(p); if (!a.includes(motivo)) a.push(motivo); };
    const masReciente = (mes) => disponibles.filter((p) => +p.split('-')[1] === mes).sort().pop();
    for (const f of facturas) if (f.numero && t.includes(f.numero)) add(f.periodo, 'factura N° ' + f.numero);
    for (const m of t.matchAll(/\b(20\d{2})[-\/](0?[1-9]|1[0-2])\b/g)) add(m[1] + '-' + m[2].padStart(2, '0'), m[0]);
    for (const m of t.matchAll(/(?<![\d\/])(0?[1-9]|1[0-2])[-\/](20\d{2})\b/g)) add(m[2] + '-' + m[1].padStart(2, '0'), m[0]);
    const M = MESES.join('|');
    const reRango = new RegExp('(desde|entre|de)\\s+(?:el\\s+mes\\s+de\\s+)?(' + M + ')(?:\\s+(?:de|del)\\s+(20\\d{2}))?\\s+(hasta|a|al|y)\\s+(?:el\\s+mes\\s+de\\s+)?(' + M + ')(?:\\s+(?:de|del)\\s+(20\\d{2}))?', 'g');
    for (const x of t.matchAll(reRango)) {
      if (x[4] === 'y' && x[1] !== 'entre') continue;
      const m1 = MESES.indexOf(x[2]) + 1, m2 = MESES.indexOf(x[5]) + 1;
      let a2 = x[6] ? +x[6] : null, a1 = x[3] ? +x[3] : null;
      if (!a2) { const r = masReciente(m2); a2 = r ? +r.split('-')[0] : null; }
      if (!a2) continue;
      if (!a1) a1 = m1 <= m2 ? a2 : a2 - 1;
      let p = a1 + '-' + String(m1).padStart(2, '0'); const fin = a2 + '-' + String(m2).padStart(2, '0');
      for (let i = 0; i < 24 && p <= fin; i++) { add(p, x[0].trim()); p = restarMes(p, -1); }
    }
    const reMes = new RegExp('(\\d{1,2}\\s+(?:de\\s+)?)?\\b(' + M + ')\\b(?:\\s*(?:de|del|-|\\/)?\\s*(20\\d{2}))?', 'g');
    for (const m of t.matchAll(reMes)) {
      if (m[1]) continue;
      const mes = MESES.indexOf(m[2]) + 1;
      const p = m[3] ? m[3] + '-' + String(mes).padStart(2, '0') : masReciente(mes);
      if (p) add(p, m[0].trim());
    }
    // v56 · si el mes mencionado tiene dos facturas («AAAA-MM-1» y «AAAA-MM-2»), se marcan las dos
    const out = new Map();
    for (const [periodo, motivos] of hallazgos) {
      const dups = /^\d{4}-\d{2}$/.test(periodo) && !disponibles.includes(periodo) ? disponibles.filter((p) => p.slice(0, 7) === periodo && p.length > 7) : [];
      (dups.length ? dups : [periodo]).forEach((p) => { if (!out.has(p)) out.set(p, motivos.slice()); else motivos.forEach((m) => { if (!out.get(p).includes(m)) out.get(p).push(m); }); });
    }
    return [...out.entries()].map(([periodo, motivos]) => ({ periodo, motivos, enHistorico: disponibles.includes(periodo) })).sort((a, b) => a.periodo.localeCompare(b.periodo));
  }
  function calcularSumas(o) {
    // v60 · cada mes reclamado se compara con su propio promedio (5 meses anteriores a ese mes); o.promedio queda como respaldo
    const detalle = o.meses.map((m) => {
      const pr = m.promedio !== undefined ? m.promedio : o.promedio;
      const r = Object.assign({}, m, { promedio: pr, aplica: pr !== null && pr !== undefined && m.consumo > pr });
      if (!r.aplica) return Object.assign(r, { vConsumo: 0, vSubsidio: 0, vAlumbrado: 0, vContribucion: 0, subtotal: 0 });
      const dif = (m.consumo - pr) * m.tarifa;
      r.vConsumo = dif;
      r.vSubsidio = (Math.min(m.consumo, o.subsistencia) - Math.min(pr, o.subsistencia)) * m.tarifa * (m.pctSubsidio || 0);
      r.vAlumbrado = dif * (m.pctAlumbrado || 0); r.vContribucion = dif * (m.pctContribucion || 0);
      r.subtotal = r.vConsumo - r.vSubsidio + r.vAlumbrado + r.vContribucion; return r;
    });
    const s = (k) => detalle.reduce((a, d) => a + d[k], 0); const total = s('subtotal');
    return { detalle, total, consumo: s('vConsumo'), subsidio: s('vSubsidio'), alumbrado: s('vAlumbrado'), contribucion: s('vContribucion'), noObjeto: o.saldo - total, entregaFactura: o.saldo >= total };
  }
  function discriminarSumas(noObjeto, pAP, pCT) {
    const ap = pAP > 0 ? Math.round(noObjeto * pAP) : 0, ct = pCT > 0 ? Math.round(noObjeto * pCT) : 0;
    return { consumo: Math.round(noObjeto) - ap - ct, ap, ct, aplicaAP: pAP > 0, aplicaCT: pCT > 0 };
  }
  /* Discriminación de las sumas no objeto de reclamo a partir de los conceptos de la última factura reclamada.
     Regla: el abono cubre primero intereses de mora, conceptos financiados, aseo, conceptos de distribución y alumbrado público
     (y la contribución con sus intereses); lo que sobra se asigna a energía. El cobro adicional CREG no recibe abono. */
  const DISC_GRUPOS = [
    { k: 'en', label: 'Energía', mk: 'ENERGIA' }, { k: 'ap', label: 'Alumbrado público', mk: 'ALUMBRADO_PUBLICO' }, { k: 'ct', label: 'Contribución', mk: 'CONTRIBUCION' },
    { k: 'ict', label: 'Intereses contribución', mk: 'INTERESES_CONTRIBUCION' }, { k: 'mora', label: 'Intereses de mora', mk: 'INTERESES_DE_MORA' },
    { k: 'fin', label: 'Conceptos financiados', mk: 'CONCEPTOS_FINANCIADOS' }, { k: 'aseo', label: 'Aseo', mk: 'ASEO' },
    { k: 'dist', label: 'Conceptos de distribución', mk: 'CONCEPTOS_DE_DISTRIBUCION' }, { k: 'otros', label: 'Otros conceptos', mk: 'OTROS_CONCEPTOS' }
  ];
  const DISC_ORDEN = ['mora', 'fin', 'aseo', 'dist', 'ap', 'ct', 'ict', 'otros'];
  function grupoConcepto(nombre) {
    const n = sinTildes(nombre).toUpperCase();
    if (/CREG/.test(n)) return 'creg';
    if (/MORA/.test(n) || (/INTER/.test(n) && !/CONTRIB/.test(n))) return 'mora';
    if (/INTER/.test(n) && /CONTRIB/.test(n)) return 'ict';
    if (/^CONTRIB/.test(n)) return 'ct';
    if (/ALUM/.test(n)) return 'ap';
    if (/ASEO/.test(n)) return 'aseo';
    if (/FINANC|CUOTA|CREDITO|PRESTAMO|CONVENIO|PLAN DE PAGO|ACUERDO DE PAGO|BRILLA/.test(n)) return 'fin';
    if (/DISTRIB|RECONEX|CONEXION/.test(n) || esReconexionConc(n)) return 'dist';
    if (/CONSUMO|SUBSIDIO|ENERGIA|REACTIVA|ACTIVA|AJUSTE|COMERCIALIZ|GENERACION|TRANSMISION|RESTRICC|PERDIDAS/.test(n)) return 'en';
    return 'otros';
  }
  function discriminarFactura(noObjeto, factura, edit) {
    const total = Math.round(noObjeto); const base = {}; DISC_GRUPOS.forEach((g) => { base[g.k] = 0; });
    const otros = []; let creg = 0;
    ((factura && factura.conceptos) || []).forEach((c) => {
      const g = grupoConcepto(c.nombre); const v = +c.valor || 0;
      if (g === 'creg') { creg += v; return; }
      base[g] += v; if (g === 'otros' && v) otros.push(c.nombre);
    });
    const ed = edit || {}; const editados = [];
    DISC_GRUPOS.forEach((g) => { const e = ed[g.k]; if (e !== undefined && e !== null && e !== '' && isFinite(e)) { base[g.k] = Math.round(+e); editados.push(g.k); } });
    let resto = total; const abono = {};
    DISC_ORDEN.forEach((k) => { const a = Math.min(Math.max(0, base[k]), Math.max(0, resto)); abono[k] = a; resto -= a; });
    abono.en = Math.max(0, resto);
    const rows = DISC_GRUPOS.map((g) => ({ k: g.k, label: g.label, mk: g.mk, base: base[g.k], abono: abono[g.k] })).filter((r) => r.base !== 0 || r.abono > 0 || editados.indexOf(r.k) >= 0);
    const sumaBase = DISC_GRUPOS.reduce((t, g) => t + base[g.k], 0);
    return { rows, total, sumaBase, creg, otros, editados, excesoEnergia: Math.max(0, abono.en - Math.max(0, base.en)) };
  }
  const discColumnas = (d) => (d && d.rows ? d.rows.filter((r) => r.abono > 0) : []);
  // st: {reclamados:[periodos], edit:{periodo:kWh}, promEdit:{periodo:kWh}, subs, pctAP, pctCT, discEdit}
  function sumasCaso(A, st) {
    const facs = A.cycles.filter((c) => c.factura).map((c) => c.factura).sort((a, b) => b.periodo.localeCompare(a.periodo));
    const res = facs.map(resumenFactura); const por = {}; res.forEach((r) => { if (!(r.periodo in por)) por[r.periodo] = r; });
    let sel = (st.reclamados || []).filter((p) => p in por).sort(); let supuesta = false;
    if (!sel.length && facs.length) { const ult = A.ultimaReclamada && A.ultimaReclamada.factura ? A.ultimaReclamada.factura.periodo : facs[0].periodo; if (ult in por) { sel = [ult]; supuesta = true; } }   // sin facturas marcadas: se usa la factura de referencia
    const Z = { activo: sel.length > 0, sel, supuesta };
    if (!sel.length) return Z;
    const meses = sel.map((p) => { const r = por[p]; const e = st.edit && st.edit[p]; return { periodo: p, factura: r.numero, consumo: e !== undefined && e !== null && e !== '' ? +e : (r.consumo === null ? 0 : r.consumo), tarifa: r.tarifa || 0, pctSubsidio: r.pctSubsidio, pctAlumbrado: r.pctAlumbrado, pctContribucion: r.pctContribucion }; });
    const anaPor = {}; (A.anacomRows || []).forEach((r) => { const m = String(r.fecha).split('/'); const p = m[2] + '-' + m[1]; if (!(p in anaPor)) anaPor[p] = r; });
    const pe = st.promEdit || {};
    const consumoMes = (p) => {
      if (p in pe && pe[p] !== '' && pe[p] !== null) return { periodo: p, consumo: +pe[p], fuente: 'Editado manualmente' };
      const fa = por[p]; const la = anaPor[p]; const ed = st.edit && st.edit[p];
      if (fa && fa.consumo !== null && fa.consumo !== undefined) return { periodo: p, consumo: ed !== undefined && ed !== '' ? +ed : fa.consumo, fuente: 'R_HISFAC', obs: la && la.tipo === 'CPI' ? 'Facturado por promedio' : '' };
      // mes con dos facturas (cambio de medidor): se suman los consumos de «AAAA-MM-1» y «AAAA-MM-2»
      const dos = Object.keys(por).filter((k) => k.length > 7 && k.slice(0, 7) === p && por[k].consumo !== null && por[k].consumo !== undefined);
      if (dos.length) return { periodo: p, consumo: dos.reduce((a, k) => a + (st.edit && st.edit[k] !== undefined && st.edit[k] !== '' ? +st.edit[k] : por[k].consumo), 0), fuente: 'R_HISFAC · ' + dos.length + ' facturas del mes', obs: la && la.tipo === 'CPI' ? 'Facturado por promedio' : '' };
      if (la) return { periodo: p, consumo: la.consumo, fuente: 'R_ANACOM · ' + (TIPO_TXT[la.tipo] || ''), obs: la.tipo === 'CPI' ? 'Facturado por promedio' : '' };
      return { periodo: p, consumo: null, fuente: 'No encontrado' };
    };
    // v60 · un solo promedio para todos los periodos reclamados: los 5 meses inmediatamente anteriores al periodo
    //       reclamado más antiguo (ej.: reclaman ago, sep, oct y nov → promedio de mar, abr, may, jun y jul)
    { const base = sel.map((x) => x.slice(0, 7)).sort()[0];
      const ms = [1, 2, 3, 4, 5].map((n) => consumoMes(restarMes(base, n)));
      const con = ms.filter((m) => m.consumo !== null);
      Z.promBase = base; Z.promPor = [{ periodo: base, meses: ms, faltan: ms.length - con.length, promedio: con.length ? con.reduce((a, m) => a + m.consumo, 0) / con.length : null, incluyeReclamados: [] }]; }
    meses.forEach((m) => { m.promedio = Z.promPor[0].promedio; });
    const uni = {}; Z.promPor.forEach((g) => g.meses.forEach((m) => { uni[m.periodo] = m; }));
    Z.promMeses = Object.keys(uni).sort((a, b) => b.localeCompare(a)).map((k) => uni[k]);
    Z.faltan = Z.promMeses.filter((m) => m.consumo === null).length;
    Z.sinProm = Z.promPor.filter((g) => g.promedio === null).map((g) => g.periodo);
    Z.promedio = Z.promPor[0].promedio;
    if (Z.promedio === null) { Z.activo = false; return Z; }
    Z.subs = A.subsistencia || 173; Z.subsFuente = A.subsFuente;
    Z.saldoBruto = A.saldoBase !== null && A.saldoBase !== undefined ? A.saldoBase : 0; Z.cregExcl = A.cregFactura > 0 ? A.cregFactura : 0;
    Z.saldo = Math.max(0, Z.saldoBruto);   /* v78 · el CREG hace parte de los valores en reclamación: el saldo es el de la factura completa */ Z.saldoFactura = A.saldoFactura; Z.saldoCuenta = A.cliente.saldoActual;
    Z.meses = meses; Z.r = calcularSumas({ meses, promedio: null, subsistencia: Z.subs, saldo: Z.saldo });
    const vig = res[0] || { pctAlumbrado: 0, pctContribucion: 0, periodo: null };
    Z.vig = vig; Z.pAP = st.pctAP !== null && st.pctAP !== undefined ? st.pctAP : vig.pctAlumbrado; Z.pCT = st.pctCT !== null && st.pctCT !== undefined ? st.pctCT : vig.pctContribucion;
    Z.hayDisc = Z.r.entregaFactura && Z.r.noObjeto > 0; Z.disc = Z.hayDisc ? discriminarFactura(Z.r.noObjeto, A.ultimaReclamada && A.ultimaReclamada.factura, st.discEdit) : null;
    return Z;
  }

  /* ------------------------------------------------------------------ */
  /* Decisión del caso, bloques de texto y plan de edición del Word      */
  /* ------------------------------------------------------------------ */
  const TXT = {
    CONTRATO: 'ESSA actualizó el Contrato de Condiciones Uniformes para la prestación del servicio público de energía eléctrica en cumplimiento de la Resolución CREG 105 de 2024. La cláusula 40 regula el tratamiento de las desviaciones significativas y los criterios para determinar cuándo corresponde adelantar una visita de investigación.',
    B1: 'Para el periodo reclamado, el incremento fue registrado como desviación significativa. No obstante, conforme al criterio previsto en el parágrafo 7 de la cláusula 40 del Contrato de Condiciones Uniformes, no se realizó ni se programará visita, debido a que el sistema identificó desviaciones en periodos anteriores y la lectura facturada conserva la secuencia del medidor. Por esta razón, no se considera necesaria una nueva verificación presencial.',
    B2: 'En este sentido, no se realizó visita por desviación significativa, conforme a los criterios indicados en la facturación. Tampoco se programará una visita adicional, debido a que la lectura de [MES_FACTURA] fue tomada directamente del medidor y la secuencia de lecturas permite establecer el consumo ',
    A1: 'Cuando se evidenció este aumento de consumos en la toma de lectura[FRASE_DESVIACION_VISITA] ESSA realizó la revisión previa al inmueble con el fin de determinar las causas del incremento tal y como lo establece la Ley 142 de 1994 en su art. 149. Esta visita de verificación, realizada mediante acta No. [NUMERO_ACTA], fue atendida por [NOMBRE_DE_QUIEN_ATENDIO_LA_VISITA] el día [FECHA_DE_LA_VISITA] quien manifestó que la causa del incremento en el consumo fue [CAUSA_MANIFESTADA_DEL_INCREMENTO].',
    A2: 'Por otra parte, para ESSA es muy importante que nuestros usuarios tengan la tranquilidad y claridad en los cobros realizados a través de la factura; por tanto, teniendo en cuenta que ESSA pudo determinar la causa del aumento de la factura del mes de [MES_FACTURA] de [ANIO] se procede a cobrar los [CONSUMO_KWH] kWh registrados en el equipo de medida el cual en la visita [RESULTADO_DEL_MEDIDOR_EN_LA_VISITA], concluyendo que estos consumos sí fueron realizados en el inmueble.',
    C2: 'Teniendo en cuenta que el cálculo del consumo se realizó mediante lectura tomada directamente del medidor, no se consideró necesario realizar una visita técnica al predio. En este sentido, ESSA, de manera atenta, le sugiere contratar, a su costo, los servicios de un electricista particular idóneo para que revise sus acometidas y determine si existe algún daño o anomalía que esté incidiendo en los consumos registrados, lo anterior teniendo en cuenta lo manifestado en las cláusulas 72 y 73 del Contrato de Condiciones Uniformes, las cuales estipulan que las acometidas y redes internas son propiedad y responsabilidad del usuario.',
    SIN_AJUSTES: 'Teniendo en cuenta los ajustes realizados no se dejan valores en reclamación ni se realiza entrega de factura con sumas no objeto de reclamo.',
    // v68 · alto consumo: los consumos reclamados no superan el promedio de los 5 meses anteriores → no hay valores en reclamación ni sumas no objeto de reclamo
    SIN_VALORES: 'No se adjunta factura con sumas que no son objeto de reclamo ni se dejan valores en reclamación, teniendo en cuenta que los consumos reclamados son inferiores al promedio de consumo registrado por el predio.',
    CON_FACTURA: 'Se adjunta factura con las sumas que no son objeto de reclamo por [SUMAS_NO_OBJETO_DE_RECLAMO], quedando en reclamación [TOTAL_RECLAMACION] discriminados de la siguiente manera:',
    SIN_FACTURA: 'No se adjunta factura con sumas no objeto de reclamo teniendo en cuenta los pagos realizados, quedando en reclamación [TOTAL_RECLAMACION] discriminados de la siguiente manera:',
    SIN_FACTURA_B: 'No se adjunta factura con los valores que no hacen parte del reclamo teniendo en cuenta los pagos realizados a la fecha, quedando en reclamación [TOTAL_RECLAMACION], correspondientes a la diferencia entre el consumo reclamado y el promedio de consumo registrado por el predio, discriminados de la siguiente manera:',
    SIN_FACTURA_A: 'No se adjunta factura con los valores que no hacen parte del reclamo teniendo en cuenta los pagos realizados a la fecha, quedando en reclamación [TOTAL_RECLAMACION], correspondientes a la diferencia entre el consumo reclamado y el promedio de consumo registrado por el predio.',
    A_DESV: 'Para el periodo reclamado, el incremento fue registrado como desviación significativa, por lo cual, en cumplimiento del Art. 149 de la Ley 142 de 1994 ESSA a través de personal idóneo realizó visita técnica al predio el día [FECHA_VISITA] mediante acta No. [NUMERO_ACTA], encontrando [OBSERVACION_REVISION_DESVIACION].',
    MEDIDOR_OK: 'se confirmó en buen estado y en correcto funcionamiento',
    NOTIF_CORREO: 'Finalmente, se procede a notificar al señor(a) [NOMBRE_SOLICITANTE] al correo [CORREO_SOLICITANTE], de conformidad con el artículo 56 de la Ley 1437 de 2011.',
    FRASE_DESV: ', la cual se registró como desviación significativa para este periodo,',
    C3: 'En atención a lo manifestado sobre una posible desviación significativa del consumo, ESSA en cumplimiento del Art. 149 de la Ley 142 de 1994 realizó el respectivo análisis de los periodos reclamados; sin embargo, le aclaramos que, de acuerdo con lo verificado en [PERIODOS_SIN_DESVIACION] no se presentó una desviación significativa y por esta razón, no se consideró necesaria la realización de una visita técnica al predio.'
  };
  const ESCENARIOS = {
    A: 'Desviación significativa · con revisión previa', B: 'Desviación significativa · sin revisión previa',
    C: 'Sin desviación · el usuario la menciona: se aclara que no se presentó', N: 'Sin desviación · el usuario no la menciona: sin párrafo de desviación',
    P: 'Periodo facturado por promedio individual y siguiente por lectura tomada', PEND: 'Pendiente de definir'
  };
  /* v66 · periodo («aaaa-mm») de un periodo analizado y texto del párrafo «sin revisión previa» */
  function perDesv(it) { const f = it.claim && it.claim.factura; if (f && f.periodo) return f.periodo; const d = parseDMY(it.claim && it.claim.fecha); return d ? d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') : ''; }
  function textoSinRevision(pers) {
    const m = mesesTexto(pers); const uno = new Set(pers.map((x) => String(x).slice(0, 7))).size === 1;
    return (uno ? 'Para la factura de ' : 'Para las facturas de ') + m + ', el incremento fue registrado como desviación significativa. No obstante, conforme al criterio previsto en el parágrafo 7 de la cláusula 40 del Contrato de Condiciones Uniformes, no se realizó visita por desviación significativa, conforme a los criterios indicados en la facturación. Tampoco se programará una visita adicional, debido a que ' +
      (uno ? 'la lectura facturada en el mes de ' + m + ' fue tomada' : 'las lecturas facturadas en los meses de ' + m + ' fueron tomadas') + ' directamente del medidor y la secuencia de lecturas permite establecer el consumo.';
  }
  // o: {visitaSel, desvSel, motivoSel, ajusteSel, hayActa, tplPair, tplTieneAjuste, D, Z}
  function decidir(o) {
    const D = o.D || { items: [], any: false, previas: [], previasSistema: [] };
    // v66 · desviación significativa: por cada periodo con desviación se pregunta si tiene revisión previa (o.desvRev[periodo] = 'si' | 'no').
    //       Sin respuesta, si hay acta de visita cargada se propone «sí».
    const dr = o.desvRev || {};
    const desvPer = D.items.filter((i) => i.desviado).map((i) => { const per = perDesv(i); const r = dr[per] === 'si' || dr[per] === 'no' ? dr[per] : (o.hayActa ? 'si' : null); return { per, resp: r, auto: !(dr[per] === 'si' || dr[per] === 'no') }; });
    const mencion = o.mencionSel === 'si' ? true : o.mencionSel === 'no' ? false : !!o.mencionAuto;
    let esc;
    if (desvPer.length && !(D.cpi && D.cpi.length && !o.hayActa)) esc = desvPer.some((x) => x.resp === null) ? 'PEND' : desvPer.some((x) => x.resp === 'si') ? 'A' : 'B';
    else if (D.cpi && D.cpi.length) esc = 'P';
    else if (!D.items.length) esc = 'PEND';
    else esc = mencion ? 'C' : 'N';
    const visita = !!o.hayActa || desvPer.some((x) => x.resp === 'si');
    const desv = D.items.length ? desvPer.length > 0 : null; const motivo = 'lectura';
    let ajuste = o.ajusteSel; const ajusteAuto = (o.tplPair || o.tplTieneAjuste) && !o.sinMayorCobro ? 'procede' : 'no';   // v82 · sin mayor cobro por el promedio no procede ajuste
    if (!ajuste || ajuste === 'auto') ajuste = ajusteAuto;
    // si no procede ajuste: el usuario ya pagó la última factura reclamada → no se adjunta factura; si tiene mora → se adjunta
    let pagado = o.pagoSel === 'si' ? true : o.pagoSel === 'no' ? false : (o.pagoAuto === true || o.pagoAuto === false ? o.pagoAuto : null);
    const pagoDudoso = pagado === null && o.pagoSel !== 'si' && o.pagoSel !== 'no';
    if (o.Z && o.Z.r && !o.Z.r.entregaFactura) pagado = true;   // el total en reclamación supera el saldo: no hay sumas que entregar
    let cierre = ajuste === 'procede' ? 'procede' : ajuste === 'pendiente' ? 'pendiente' : (pagado ? 'sinFactura' : 'no');
    return { visita, desv, motivo, mencion, esc, desvPer, ajuste, ajusteAuto, cierre, pagado, pagoDudoso, sinRecursos: !!o.sinRecursos };
  }
  function buildPlan(dec, o) {
    o = o || {}; const p = { cregMulti: o.cregMulti || null, reconx: o.reconx || null, recCols: o.recCols || null, resumenVisita: o.resumenVisita || null, visita: null, cierre: dec.cierre, sinRecursos: !!dec.sinRecursos, sinVisita: !dec.visita, extras: (o.extras || []).filter((e) => e && String(e.text || '').trim()), formato: o.formato === 'fisico' ? 'fisico' : 'correo', fiel: !!o.fiel, insertRec: !!o.insertRec, esqueleto: !!o.esqueleto, hayRec: o.hayRec !== false, sinSumas: !!o.sinSumas, nTabla: Math.max(1, o.nTabla || 1), cregN: o.cregN || 0, factor: o.factor || null, posterior: o.posterior || null, disc: o.disc && o.disc.length ? { cols: o.disc.map((c) => ({ l: c.label, m: c.mk })) } : null, recup: o.recup || null };
    let ps = [];
    // v66 · desviación significativa (según la respuesta «¿tiene revisión previa?» de cada periodo)
    if (dec.desvPer && dec.desvPer.length && dec.esc !== 'P') {
      const si = dec.desvPer.filter((x) => x.resp === 'si'), no = dec.desvPer.filter((x) => x.resp === 'no'), pe = dec.desvPer.filter((x) => x.resp === null);
      if (si.length) ps.push(TXT.CONTRATO, TXT.A_DESV);
      if (no.length) ps.push(textoSinRevision(no.map((x) => x.per)));
      if (pe.length) ps.push('[DECISION_VISITA_PENDIENTE]');
    }
    else if (dec.esc === 'C') ps = [TXT.C3];
    else if (dec.esc === 'N') ps = [];
    else if (dec.esc === 'P') ps = ['[DESVIACION_PROMEDIO]'];
    else ps = ['[DECISION_VISITA_PENDIENTE]'];
    p.visita = { esc: dec.esc, paragraphs: ps }; p.ajusteProcede = dec.ajuste === 'procede'; p.sinValores = !!o.sinValores;
    if (o.dupRad) p.dupRad = true;
    if (o.textoRad) p.textoRad = true;   // v62 · «RAD EN CONSTRUCCION FEC EN CONSTRUCCION» en el radicado y fecha de salida   // v56 · radicados duplicados incluidos en la respuesta
    return p;
  }
  function planKey(plan) { return JSON.stringify(plan); }

  /* ---- edición del documento (DOM) ---- */
  const VISIT_PATS = [
    /^ESSA actualizó el Contrato de Condiciones Uniformes/, /^Para el periodo reclamado, el incremento fue registrado como desviaci[oó]n significativa/,
    /^En este caso no se present[oó] una desviaci[oó]n significativa/, /^En el presente caso no se evidenci[oó] una desviaci[oó]n significativa/,
    /^Cuando se evidenci[oó] este aumento de consumos en la toma de lectura/, /^Por otra parte, para ESSA es muy importante que nuestros usuarios tengan la tranquilidad/,
    /^En este sentido, no se realiz[oó] visita por desviaci[oó]n significativa/, /^Teniendo en cuenta que el c[aá]lculo (?:del )?consumo se realiz[oó] mediante lectura tomada/,
    /^Para (?:la factura|las facturas) de .{3,80}, el incremento fue registrado como desviaci[oó]n significativa/, /^En atenci[oó]n a lo manifestado (?:en su solicitud )?sobre una posible desviaci[oó]n significativa/
  ];
  const normT = (s) => String(s).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
  const isEl = (n, t) => n && n.nodeType === 1 && n.namespaceURI === WNS && n.localName === t;
  function nextEl(n) { let x = n.nextSibling; while (x && x.nodeType !== 1) x = x.nextSibling; return x; }
  function hasPageBreak(p) { return byTag(p, 'br').some((b) => b.getAttributeNS(WNS, 'type') === 'page'); }
  function isBlankP(n) { return isEl(n, 'p') && !normT(paraText(n)) && !byTag(n, 'drawing').length && !byTag(n, 'pict').length && !byTag(n, 'sectPr').length && !hasPageBreak(n); }
  function stripNumPr(pPr) { const n = pPr && childNS(pPr, 'numPr'); if (n) pPr.removeChild(n); const s = pPr && childNS(pPr, 'sectPr'); if (s) pPr.removeChild(s); }
  function makePara(model, text) {
    const doc = model.ownerDocument; const p = doc.createElementNS(WNS, 'w:p');
    const pPr = childNS(model, 'pPr'); if (pPr) { const c = pPr.cloneNode(true); stripNumPr(c); p.appendChild(c); }
    const mr = byTag(model, 'r').find((r) => byTag(r, 't').length); const r = doc.createElementNS(WNS, 'w:r');
    if (mr) { const rp = childNS(mr, 'rPr'); if (rp) { const c = rp.cloneNode(true); const h = childNS(c, 'highlight'); if (h) c.removeChild(h); const rs = childNS(c, 'rStyle'); if (rs) c.removeChild(rs); r.appendChild(c); } }
    appendText(r, text); p.appendChild(r); return p;
  }
  function makeBlank(blankModel, model) {
    if (blankModel) { const c = blankModel.cloneNode(true); return c; }
    const doc = model.ownerDocument; const p = doc.createElementNS(WNS, 'w:p'); const pPr = childNS(model, 'pPr'); if (pPr) { const c = pPr.cloneNode(true); stripNumPr(c); p.appendChild(c); } return p;
  }
  function removeWithBlank(n) { const nx = nextEl(n); const par = n.parentNode; par.removeChild(n); if (nx && isBlankP(nx)) par.removeChild(nx); }
  function textSub(p, from, to) {
    for (let g = 0; g < 5; g++) { const { text } = paraSegs(p); const i = typeof from === 'string' ? text.indexOf(from) : text.search(from); if (i < 0) return; const len = typeof from === 'string' ? from.length : text.match(from)[0].length; if (!replaceSpan(p, i, i + len, to, false)) return; }
  }
  const xmlEsc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // tabla horizontal (encabezados + una fila de valores) con el mismo estilo de las tablas de las plantillas
  function discTablaXml(cols) {
    const n = cols.length + 1; const w = Math.floor(9000 / n);
    const cell = (t, bold) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:autoSpaceDE w:val="0"/><w:autoSpaceDN w:val="0"/><w:adjustRightInd w:val="0"/><w:spacing w:before="40" w:after="40"/><w:jc w:val="center"/><w:rPr><w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr></w:pPr><w:r><w:rPr>' + (bold ? '<w:b/><w:bCs/>' : '') + '<w:sz w:val="18"/><w:szCs w:val="18"/></w:rPr><w:t xml:space="preserve">' + xmlEsc(t) + '</w:t></w:r></w:p></w:tc>';
    const bd = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((k) => '<w:' + k + ' w:val="single" w:sz="4" w:space="0" w:color="8EAADB"/>').join('');
    return '<w:tbl><w:tblPr><w:tblStyle w:val="Tablaconcuadrcula4-nfasis1"/><w:tblW w:w="5000" w:type="pct"/><w:jc w:val="center"/><w:tblBorders>' + bd + '</w:tblBorders><w:tblLook w:val="0420" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/></w:tblPr>' +
      '<w:tblGrid>' + new Array(n + 1).join('<w:gridCol w:w="' + w + '"/>') + '</w:tblGrid>' +
      '<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr>' + cols.map((c) => cell(c.l)).join('') + cell('TOTAL sumas no objeto de reclamo') + '</w:tr>' +
      '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + cols.map((c) => cell('[DISCRIMINACION_' + c.m + ']')).join('') + cell('[DISCRIMINACION_TOTAL]', true) + '</w:tr></w:tbl>';
  }
  function applyPlan(xml, plan) {
    if (!plan) return { xml, inserted: [] };
    if (plan.esqueleto) xml = ensamblarXml(xml, plan.formato);
    const doc = parseXml(xml); const body = doc.getElementsByTagNameNS(WNS, 'body')[0]; const ins = []; const notes = [];
    const kids = () => Array.prototype.slice.call(body.childNodes).filter((n) => n.nodeType === 1);
    const txt = (n) => normT(paraText(n));
    const bodyPs = () => kids().filter((n) => isEl(n, 'p'));
    const modelP = bodyPs().find((n) => /^Para ESSA es muy importante/.test(txt(n))) || bodyPs().find((n) => { const t = txt(n); const pp = childNS(n, 'pPr'); return t.length > 100 && !(pp && childNS(pp, 'numPr')); }) || bodyPs().filter((n) => { const pp = childNS(n, 'pPr'); return txt(n).length > 0 && !(pp && childNS(pp, 'numPr')); }).sort((a, b) => txt(b).length - txt(a).length)[0];
    const blankAfter = (n) => { const x = n && nextEl(n); return x && isBlankP(x) ? x : null; };
    // 1) bloque de visita / desviación
    if (plan.visita) {
      let zone = bodyPs().filter((n) => /^\[(BLOQUE_VISITA|DESVIACION_SIGNIFICATIVA)\]$/.test(txt(n)));
      // plantillas propias o editadas sin el marcador [DESVIACION_SIGNIFICATIVA]: no se toca su texto
      if (!zone.length && !plan.fiel) zone = bodyPs().filter((n) => VISIT_PATS.some((re) => re.test(txt(n))));
      if (zone.length) {
        const first = zone[0]; const tails = [];
        zone.forEach((z) => { const m = txt(z).match(/ Además, (la lectura informada.*)$/); if (m) tails.push(m[1].charAt(0).toUpperCase() + m[1].slice(1)); });
        const bm = blankAfter(first); const parent = first.parentNode;
        plan.visita.paragraphs.concat(tails).forEach((t) => { const p = makePara(first, t); parent.insertBefore(p, first); ins.push(p); parent.insertBefore(makeBlank(bm, first), first); });
        zone.forEach((z) => removeWithBlank(z));
      } else if (!plan.fiel) notes.push('sin-zona-visita');
    }
    if (plan.fiel) notes.push('fiel');
    // 1b) reconexión: las visitas de suspensión y el pago posterior salen del histórico de revisiones
    if (plan.reconx) [['HISTORIAL_SUSPENSIONES', plan.reconx.historial], ['PAGO_POSTERIOR_RECONEXION', plan.reconx.pago]].forEach(([mk, lst]) => {
      bodyPs().filter((n) => txt(n) === '[' + mk + ']').forEach((ph) => {
        const bm = blankAfter(ph); (lst || []).forEach((t) => { const p = makePara(ph, t); ph.parentNode.insertBefore(p, ph); ins.push(p); ph.parentNode.insertBefore(makeBlank(bm, ph), ph); });
        removeWithBlank(ph);
      });
    });
    // 2) frases que dependen de si hubo visita
    if (plan.sinVisita) byTag(body, 'p').forEach((p) => textSub(p, 'según la visita y el cobro realizados', 'según el cobro realizado'));
    // 2b) la plantilla no trae valores en reclamación y el analista pidió agregarlos: párrafo de cierre + cuadro, antes de los recursos
    if (plan.insertRec && modelP) {
      const top = (n) => { while (n && n.parentNode && n.parentNode !== body) n = n.parentNode; return n; };
      const rec = byTag(body, 'p').find((x) => /^(?:Sr\(a\)\.|Señor\(a\))\s.*si usted no est[aá] de acuerdo/.test(normT(paraText(x))) || (/recurso de reposici[oó]n/.test(normT(paraText(x))) && /apelaci[oó]n/.test(normT(paraText(x)))));
      let ref = rec ? top(rec) : null;
      if (!ref) ref = bodyPs().filter((n) => /^Respetado Cliente|^Finalmente, (respetado|se procede)/.test(txt(n))).shift() || bodyPs().filter((n) => /^Atentamente/.test(txt(n))).pop() || null;
      if (ref) {
        const bm = blankAfter(modelP);
        const p1 = makePara(modelP, TXT.CON_FACTURA); body.insertBefore(p1, ref); ins.push(p1); body.insertBefore(makeBlank(bm, modelP), ref);
        const tb = doc.importNode(parseXml('<w:body xmlns:w="' + WNS + '">' + REC_INS.tbl + '</w:body>').documentElement.firstChild, true); body.insertBefore(tb, ref);
        body.insertBefore(makeBlank(bm, modelP), ref); notes.push('rec-insertado');
      } else notes.push('rec-sin-lugar');
    }
    if (plan.esqueleto) {
      const ph = bodyPs().find((n) => /^\s*\[SUMAS_NO_OBJETO_DE_RECLAMO\]\s*$/.test(txt(n)));
      if (ph) {
        if (plan.hayRec && !plan.sinRecursos && modelP) {
          const p1 = makePara(modelP, TXT.CON_FACTURA); ph.parentNode.insertBefore(p1, ph); ins.push(p1);
          const tb = doc.importNode(parseXml('<w:body xmlns:w="' + WNS + '">' + REC_INS.tbl + '</w:body>').documentElement.firstChild, true); ph.parentNode.insertBefore(tb, ph);
          ph.parentNode.removeChild(ph);
        } else if (plan.cierre === 'procede' && !plan.sinRecursos && modelP) { const p1 = makePara(modelP, TXT.SIN_AJUSTES); ph.parentNode.insertBefore(p1, ph); ins.push(p1); ph.parentNode.removeChild(ph); }
        else if (plan.sinValores && !plan.sinRecursos && modelP) { const p1 = makePara(modelP, TXT.SIN_VALORES); ph.parentNode.insertBefore(p1, ph); ins.push(p1); ph.parentNode.removeChild(ph); }
        else if (!plan.exportar) removeWithBlank(ph);
      }
    }
    // 3) cierre: sumas no objeto de reclamo / ajustes
    const SUMAS_MARK = /\[(SUMAS_NO_OBJETO_DE_RECLAMO|TOTAL_RECLAMACION|VALOR_EN_RECLAMACION)\]/;
    const pSumas = bodyPs().find((n) => /^(No se adjunta|Se adjunta) factura/.test(txt(n)) && SUMAS_MARK.test(txt(n)));
    const tabs = kids().filter((n) => isEl(n, 'tbl') && /\[(VALOR_RECLAMACION_[A-Z_]+|TOTAL_RECLAMACION|VALOR_EN_RECLAMACION)\]/.test(byTag(n, 'p').map((x) => paraText(x)).join(' ')));
    const pSin = bodyPs().find((n) => /^Teniendo en cuenta los ajustes realizados no se dejan valores/.test(txt(n)));
    const esReconexion = !!pSumas && /\[VALOR_EN_RECLAMACION\]/.test(txt(pSumas));
    const dropTable = (t) => { const nx = nextEl(t); t.parentNode.removeChild(t); if (nx && isBlankP(nx)) nx.parentNode.removeChild(nx); };
    const setText = (p, t) => { const { text } = paraSegs(p); replaceSpan(p, 0, text.length, t, false); };
    const tableBefore = pSumas && tabs.length ? kids().indexOf(tabs[0]) < kids().indexOf(pSumas) : false;
    // el párrafo de cierre va siempre justo antes del cuadro de valores en reclamación
    const reubicar = (p) => {
      if (!p || !tabs.length || !p.parentNode) return; const t = tabs[0]; if (!t.parentNode) return;
      let prev = t.previousSibling; while (prev && prev.nodeType !== 1) prev = prev.previousSibling;
      if (prev === p) return; if (prev && isBlankP(prev)) { let pp = prev.previousSibling; while (pp && pp.nodeType !== 1) pp = pp.previousSibling; if (pp === p) return; }
      const bl = blankAfter(p); if (bl) bl.parentNode.removeChild(bl);
      t.parentNode.insertBefore(p, t); t.parentNode.insertBefore(makeBlank(bl, p), t);
    };
    const nuevoAntes = (ref, model, texto) => { const np = makePara(model, texto); ref.parentNode.insertBefore(np, ref); ins.push(np); ref.parentNode.insertBefore(makeBlank(blankAfter(model), model), ref); return np; };
    if (plan.sinValores && !plan.sinRecursos && plan.cierre !== 'procede') {
      // v68 · alto consumo sin valores en reclamación: se coloca la observación en lugar del párrafo/cuadro de sumas y valores en reclamación
      if (pSin) removeWithBlank(pSin);
      if (pSumas) { setText(pSumas, TXT.SIN_VALORES); tabs.forEach(dropTable); }
      else if (tabs.length && modelP) { nuevoAntes(tabs[0], modelP, TXT.SIN_VALORES); tabs.forEach(dropTable); }
    } else if (plan.cierre === 'procede') {
      // procede ajuste: este párrafo reemplaza el cuadro de valores en reclamación y el párrafo de encima
      if (pSin) setText(pSin, TXT.SIN_AJUSTES);
      else { const ref = pSumas || tabs[0]; const model = pSumas || modelP; if (ref && model) nuevoAntes(ref, model, TXT.SIN_AJUSTES); }
      if (pSumas) removeWithBlank(pSumas);
      tabs.forEach(dropTable);
      byTag(body, 'p').forEach((p) => textSub(p, /[;,]?\s*acreditando el pago de las sumas no objeto de reclamo/, ''));
    } else if (plan.cierre === 'no' || plan.cierre === 'sinFactura') {
      if (pSin) removeWithBlank(pSin);
      if (esReconexion && plan.cierre === 'sinFactura' && pSumas) setText(pSumas, 'No se adjunta factura con sumas no objeto de reclamo teniendo en cuenta los pagos realizados, quedando en reclamación [VALOR_EN_RECLAMACION] correspondiente al cobro por concepto de reconexión.');
      if (!esReconexion) {
        // no ha pagado (mora) → se adjunta factura con sumas no objeto de reclamo · ya pagó → no se adjunta
        const texto = plan.cierre === 'no' ? TXT.CON_FACTURA : TXT.SIN_FACTURA;
        let p = pSumas;
        if (p) setText(p, texto); else if (tabs.length && modelP) p = nuevoAntes(tabs[0], modelP, texto);
        reubicar(p);
      }
    } else if (plan.cierre === 'pendiente') {
      if (pSin) setText(pSin, '[TEXTO_PENDIENTE_AJUSTE]');
      else if (pSumas) { const np = makePara(pSumas, '[TEXTO_PENDIENTE_AJUSTE]'); pSumas.parentNode.insertBefore(np, pSumas); ins.push(np); pSumas.parentNode.insertBefore(makeBlank(blankAfter(pSumas), pSumas), pSumas); }
    }
    // cuadro de valores en reclamación editado: se quitan columnas no incluidas y se agregan los conceptos nuevos
    if (plan.recCols && tabs.length && tabs[0].parentNode) {
      const tb = tabs[0]; const trs = Array.prototype.slice.call(tb.childNodes).filter((n) => isEl(n, 'tr'));
      const vr = trs.find((tr) => /\[(VALOR_RECLAMACION_[A-Z_]+|TOTAL_RECLAMACION)\]/.test(byTag(tr, 'p').map((x) => paraText(x)).join(' ')));
      const hr = vr && trs[trs.indexOf(vr) - 1];
      if (vr && hr) {
        const tcs = (tr) => Array.prototype.slice.call(tr.childNodes).filter((n) => isEl(n, 'tc'));
        const clave = (tc) => { const t = byTag(tc, 'p').map((x) => paraText(x)).join(' '); return /VALOR_RECLAMACION_CONSUMO/.test(t) ? 'consumo' : /VALOR_RECLAMACION_(ALUMBRADO|IMPUESTO)/.test(t) ? 'alumbrado' : /VALOR_RECLAMACION_CONTRIBUCION/.test(t) ? 'contribucion' : /TOTAL_RECLAMACION/.test(t) ? 'total' : ''; };
        const ponTexto = (tc, txtv) => { const ps = byTag(tc, 'p'); const p0 = ps[0]; const n = paraSegs(p0).text.length; if (n) replaceSpan(p0, 0, n, txtv, false); else { const r = doc.createElementNS(WNS, 'w:r'); appendText(r, txtv); p0.appendChild(r); } ps.slice(1).forEach((x) => x.parentNode.removeChild(x)); };
        const vc = tcs(vr), hc = tcs(hr);
        if (vc.length === hc.length) {
          for (let i = vc.length - 1; i >= 0; i--) if (plan.recCols.quitar.indexOf(clave(vc[i])) >= 0 && vc.length > 1) { vr.removeChild(vc[i]); hr.removeChild(hc[i]); }
          // conceptos con valor que la plantilla no trae como columna (p. ej., Contribución): se agregan antes del total
          const REC_COL = { consumo: ['Energía', 'VALOR_RECLAMACION_CONSUMO'], alumbrado: ['Alumbrado público', 'VALOR_RECLAMACION_ALUMBRADO'], contribucion: ['Contribución', 'VALOR_RECLAMACION_CONTRIBUCION'] };
          (plan.recCols.agregar || []).forEach((k) => {
            if (!REC_COL[k]) return; const va = tcs(vr), ha = tcs(hr); if (va.some((tc) => clave(tc) === k)) return;
            const ia = va.findIndex((tc) => clave(tc) === 'total'); const ma = ia > 0 ? ia - 1 : 0; if (!va[ma] || !ha[ma]) return;
            const nv = va[ma].cloneNode(true), nh = ha[ma].cloneNode(true); ponTexto(nh, REC_COL[k][0]); ponTexto(nv, '[' + REC_COL[k][1] + ']');
            vr.insertBefore(nv, ia >= 0 ? va[ia] : null); hr.insertBefore(nh, ia >= 0 ? ha[ia] : null);
          });
          const vc2 = tcs(vr), hc2 = tcs(hr); const it = vc2.findIndex((tc) => clave(tc) === 'total'); const mi = it > 0 ? it - 1 : 0;
          plan.recCols.extras.forEach((lb, k) => { const nv = vc2[mi].cloneNode(true), nh = hc2[mi].cloneNode(true); ponTexto(nh, lb); ponTexto(nv, '[VALOR_RECLAMACION_EXTRA_' + (k + 1) + ']'); const refV = it >= 0 ? vc2[it] : null, refH = it >= 0 ? hc2[it] : null; vr.insertBefore(nv, refV); hr.insertBefore(nh, refH); });
          // columnas de igual ancho
          const n = tcs(vr).length; const grid = childNS(tb, 'tblGrid');
          if (grid) { const gc = Array.prototype.slice.call(grid.childNodes).filter((x) => isEl(x, 'gridCol')); const tot = gc.reduce((a, g) => a + (+g.getAttributeNS(WNS, 'w') || 0), 0) || 9000; gc.forEach((g) => grid.removeChild(g)); for (let i = 0; i < n; i++) { const g = doc.createElementNS(WNS, 'w:gridCol'); g.setAttributeNS(WNS, 'w:w', String(Math.floor(tot / n))); grid.appendChild(g); } }
          trs.forEach((tr) => tcs(tr).forEach((tc) => { const pr = childNS(tc, 'tcPr'); const w = pr && childNS(pr, 'tcW'); if (w) { w.setAttributeNS(WNS, 'w:type', 'pct'); w.setAttributeNS(WNS, 'w:w', String(Math.floor(5000 / n))); } }));
        }
      }
    }
    // decisión sin recursos: se quitan el párrafo de recursos y todo lo de valores en reclamación
    if (plan.sinRecursos) {
      const top = (n) => { while (n && n.parentNode && n.parentNode !== body) n = n.parentNode; return n; };
      const rec = byTag(body, 'p').find((x) => /^(?:Sr\(a\)\.|Señor\(a\))\s.*si usted no est[aá] de acuerdo/.test(normT(paraText(x))) || /recurso de reposici[oó]n/.test(normT(paraText(x))) && /apelaci[oó]n/.test(normT(paraText(x))));
      if (rec) removeWithBlank(top(rec));
      bodyPs().filter((n) => (/^(No se adjunta|Se adjunta) factura/.test(txt(n)) && SUMAS_MARK.test(txt(n))) || /^Teniendo en cuenta los ajustes realizados no se dejan valores/.test(txt(n)) || /^\[TEXTO_PENDIENTE_AJUSTE\]$/.test(txt(n))).forEach(removeWithBlank);
      tabs.forEach((t) => { if (t.parentNode) dropTable(t); });
    }
    if (plan.esqueleto) {
      const esDecir = () => bodyPs().filter((n) => /^Es decir, que,? para presentar el recurso/.test(txt(n)));
      if (plan.sinRecursos) esDecir().forEach(removeWithBlank);
      else if (plan.sinSumas) { byTag(body, 'p').forEach((p) => textSub(p, /[;,]?\s*acreditando el pago de las sumas no objeto de reclamo/, '')); esDecir().forEach(removeWithBlank); }
      if (plan.ajusteProcede) bodyPs().filter((n) => /^Entendemos su inconformidad/.test(txt(n)) && /no es procedente/.test(txt(n))).forEach(removeWithBlank);
    }
    // 3a-quater) v62 · texto de radicación: «[RADICADO_SALIDA] [FECHA_RAD_SALIDA]» pasa a «RAD EN CONSTRUCCION FEC EN CONSTRUCCION»
    //   (solo la línea del radicado de salida; la fecha de la decisión del cierre no se toca)
    if (plan.textoRad && !plan.exportar) byTag(body, 'p').forEach((p) => textSub(p, /\[RADICADO_SALIDA\]\s*\[FECHA_RAD_SALIDA\]/, 'RAD EN CONSTRUCCION FEC EN CONSTRUCCION'));
    // 3a-ter) v56 · radicados duplicados: «[RADICADO_ENTRADA] del [FECHA…]» pasa a un solo texto con todos los radicados
    //   (línea «Radicado número…», «Asunto: Respuesta al radicado No. …» y «radicada en ESSA con el número …» del correo)
    if (plan.dupRad && !plan.exportar) byTag(body, 'p').forEach((p) => textSub(p, /\[RADICADO_ENTRADA\]\s*del\s*\[(?:FECHA_RAD_ENTRADA|FECHA_SOLICITUD)\]/, '[RADICADOS_ENTRADA_TEXTO]'));
    // 3a-bis) v54 · descripción antes del cuadro de facturas reclamadas: se arma con las facturas seleccionadas
    //   1 a 4 facturas → «De acuerdo con lo manifestado, se procede a analizar la(s) factura(s) de … de la siguiente manera:»
    //   5 periodos     → «De acuerdo con lo manifestado y en cuanto a los valores liquidados, … artículo 154 …»
    if (!plan.exportar) {
      const INTRO_RE = [
        /^\s*De acuerdo con lo manifestado,?\s+se procede a analizar\b.*:\s*$/,
        /^\s*Teniendo en cuenta su reclamaci[oó]n,?\s+se procede a analizar\b.*:\s*$/,
        /^\s*(De acuerdo con lo manifestado y )?[Ee]n cuanto a los valores liquidados,?\s+ESSA se permite informar que,?\s+de (acuerdo|conformidad) con el art[ií]culo 154\b.*se analizan\b.*periodos facturados.*:\s*$/
      ];
      byTag(body, 'p').forEach((p) => { const { text } = paraSegs(p); if (text.length < 400 && INTRO_RE.some((r) => r.test(text))) replaceSpan(p, 0, text.length, '[INTRO_ANALISIS_FACTURAS]', false); });
    }
    // 3b) textos que antes listaban números de factura: ahora los meses (con años) de las facturas reclamadas
    const SUBST = [
      [/en las facturas No\.\s*\[NUMERO_FACTURA_1\](?:\s*,\s*\[NUMERO_FACTURA_\d+\])*(?:\s+y\s+\[NUMERO_FACTURA_\d+\])?/, 'en [FACTURAS_RECLAMADAS_TEXTO]'],
      [/las facturas de \[MES_1\]\s+y\s+\[MES_2\]\s+de\s+\[ANIO\]/, '[FACTURAS_RECLAMADAS_TEXTO]'],
      [/se analizan los cinco periodos facturados objeto de reclamaci[oó]n, correspondientes a \[MES_1\](?:\s*,\s*\[MES_\d+\])*(?:\s+y\s+\[MES_\d+\])?\s+de\s+\[ANIO\]/, '[FRASE_PERIODOS_ANALIZADOS]']
    ];
    byTag(body, 'p').forEach((p) => SUBST.forEach((x) => textSub(p, x[0], x[1])));
    // 3b-1) recuperación de consumos: queda solo el párrafo de la cláusula que trae la comunicación (43 o 44)
    //       y la tabla «Detalle de la recuperación» lleva una fila por mes recuperado y su fila TOTAL
    if (!plan.exportar) {
      const RCL = /con fundamento en la cl[aá]usula (43|44)\b/i;
      const alts = bodyPs().filter((n) => RCL.test(txt(n)));
      if (plan.recup && plan.recup.clausula && alts.length > 1 && alts.some((n) => txt(n).match(RCL)[1] === plan.recup.clausula)) {
        alts.forEach((p) => { if (txt(p).match(RCL)[1] !== plan.recup.clausula) removeWithBlank(p); else byTag(p, 'highlight').forEach((h) => h.parentNode.removeChild(h)); });
      } else if (alts.length > 1) notes.push('recup-clausula-pendiente');
      const FILA = /\[(MES_RECUPERADO|CONSUMO_RECUPERADO_KWH|TARIFA_RECUPERACION|VALOR_CONSUMO_RECUPERADO|SUBSIDIO_RECUPERADO)\]/;
      byTag(body, 'tbl').forEach((tbl) => {
        const rows = Array.prototype.slice.call(tbl.childNodes).filter((n) => isEl(n, 'tr'));
        const conM = rows.filter((tr) => FILA.test(byTag(tr, 'p').map((p) => paraText(p)).join(' ')));
        if (!conM.length) return;
        const esTotal = (tr) => /^\s*TOTAL\b/i.test(normT(byTag(tr, 'p').map((p) => paraText(p)).join(' ')));
        const renombra = (tr, fn) => byTag(tr, 'p').forEach((p) => { const ms = paragraphMarkers(p); for (let k = ms.length - 1; k >= 0; k--) { const nn = fn(ms[k].name); if (nn && nn !== ms[k].name) replaceSpan(p, ms[k].a, ms[k].b, '[' + nn + ']', false); } });
        conM.filter(esTotal).forEach((tr) => renombra(tr, (n) => RECUP_TOTAL[n] || null));
        const model = conM.find((tr) => !esTotal(tr)); if (!model) return;
        const nF = Math.max(1, (plan.recup && plan.recup.n) || 1);
        for (let i = 1; i <= nF; i++) { const c = model.cloneNode(true); renombra(c, (n) => (RECUP_FILA.indexOf(n) >= 0 ? n + '_' + i : null)); model.parentNode.insertBefore(c, model); }
        model.parentNode.removeChild(model);
        if (plan.recup && plan.recup.col === 'contribucion') byTag(tbl, 'p').forEach((p) => textSub(p, /Subsidio \(\$\)/, 'Contribución ($)'));
      });
    }
    // 3c-0) tablas de facturas de cualquier plantilla: se reconocen las columnas por su encabezado, se agrega la columna del valor
    //       de la factura si falta y la fila modelo queda con los campos estándar (luego se repite una fila por factura reclamada)
    {
      const sinT = (x) => normT(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      const tcsOf = (tr) => Array.prototype.slice.call(tr.childNodes).filter((n) => isEl(n, 'tc'));
      const tipoCol = (h) => { h = sinT(h); if (!h) return null; if (/calculad|tipo de (lectura|calculo)/.test(h)) return 'TIPO'; if (/valor|liquidad/.test(h)) return 'VALOR'; if (/periodo/.test(h)) return 'PERIODO'; if (/consumo|kwh/.test(h)) return 'CONSUMO'; if (/^n[o°º.]*\s*(de\s*)?factura|numero/.test(h)) return 'NUMERO'; if (/factura|mes/.test(h)) return 'MES'; return null; };
      const setCell = (tc, text) => { const ps = byTag(tc, 'p'); const p0 = ps[0]; if (!p0) return; const len = paraSegs(p0).text.length; if (len) replaceSpan(p0, 0, len, text, false); else { const r = doc.createElementNS(WNS, 'w:r'); const pr = childNS(p0, 'pPr'); const rp = pr && childNS(pr, 'rPr'); if (rp) r.appendChild(rp.cloneNode(true)); appendText(r, text); p0.appendChild(r); } ps.slice(1).forEach((x) => x.parentNode.removeChild(x)); };
      const ESTAT = /^(Promedio individual|Lectura tomada|Lectura modificada|Lectura estimada)$/i;
      kids().filter((n) => isEl(n, 'tbl')).forEach((tbl) => {
        const rows = Array.prototype.slice.call(tbl.childNodes).filter((n) => isEl(n, 'tr')); if (rows.length < 2) return;
        const hdr = tcsOf(rows[0]); const kinds = hdr.map((tc) => tipoCol(byTag(tc, 'p').map((p) => paraText(p)).join(' ')));
        const hdrTxt = sinT(hdr.map((tc) => byTag(tc, 'p').map((p) => paraText(p)).join(' ')).join(' | '));
        if (/reclamacion por|total en reclamacion|sumas no objeto|meta|limite/.test(hdrTxt)) return;
        if (kinds.indexOf('MES') < 0 || (kinds.indexOf('PERIODO') < 0 && kinds.indexOf('CONSUMO') < 0)) return;
        const model = rows[1];
        // columna del valor de la factura (solo si no existe)
        if (kinds.indexOf('VALOR') < 0) {
          const hNew = hdr[hdr.length - 1].cloneNode(true); rows[0].appendChild(hNew); setCell(hNew, 'Valor total factura');
          rows.slice(1).forEach((tr) => { const t = tcsOf(tr); const c = t[t.length - 1].cloneNode(true); tr.appendChild(c); setCell(c, tr === model ? 'Liquidada por valor de [VALOR_TOTAL_FACTURA]' : ''); });
          kinds.push('VALOR');
          const grid = childNS(tbl, 'tblGrid'); const gcs = grid ? Array.prototype.slice.call(grid.childNodes).filter((n) => isEl(n, 'gridCol')) : [];
          const tot = Math.max(gcs.reduce((a, g) => a + (+g.getAttributeNS(WNS, 'w') || 0), 0), 8800); const n = kinds.length; const w = Math.floor(tot / n);
          if (grid) { gcs.forEach((g) => grid.removeChild(g)); for (let k = 0; k < n; k++) { const g = doc.createElementNS(WNS, 'w:gridCol'); g.setAttributeNS(WNS, 'w:w', String(w)); grid.appendChild(g); } }
          rows.forEach((tr) => tcsOf(tr).forEach((tc) => { const pr = childNS(tc, 'tcPr'); const tw = pr && childNS(pr, 'tcW'); if (tw) { tw.setAttributeNS(WNS, 'w:w', String(w)); tw.setAttributeNS(WNS, 'w:type', 'dxa'); } }));
        }
        const STD = { MES: '[MES_FACTURA]', NUMERO: '[NUMERO_FACTURA]', PERIODO: '[PERIODO_FACTURADO]', CONSUMO: '[CONSUMO_KWH] kWh', VALOR: 'Liquidada por valor de [VALOR_TOTAL_FACTURA]' };
        const mt = tcsOf(model);
        kinds.forEach((k, ci) => { const tc = mt[ci]; if (!tc || !k) return; const tx = normT(byTag(tc, 'p').map((p) => paraText(p)).join(''));
          if (k === 'TIPO') { if (!ESTAT.test(tx)) setCell(tc, '[TIPO_CALCULO]'); return; }
          setCell(tc, STD[k]); });
        rows.slice(2).forEach((tr) => tr.parentNode.removeChild(tr));   // las demás filas se generan por periodo
      });
    }
    // 3c) tabla «Factura en reclamación»: una fila por factura reclamada, de la más reciente a la más antigua
    const TAB_RE = /^(MES_FACTURA|MES_\d+|NUMERO_FACTURA|NUMERO_FACTURA_\d+|PERIODO_FACTURADO|PERIODO_FACTURADO_\d+|CONSUMO_KWH|CONSUMO_KWH_\d+|VALOR_TOTAL_FACTURA|VALOR_TOTAL_FACTURA_\d+|TIPO_CALCULO|TIPO_CALCULO_\d+)$/;
    const tabBase = (nm) => nm.replace(/^MES_FACTURA$/, 'MES').replace(/_\d+$/, '');
    let tipoStatic = ''; const nTab = Math.max(1, plan.nTabla || 1);
    if (!plan.exportar) kids().filter((n) => isEl(n, 'tbl')).forEach((tbl) => {
      const rows = Array.prototype.slice.call(tbl.childNodes).filter((n) => isEl(n, 'tr'));
      const data = rows.filter((tr) => byTag(tr, 'p').some((p) => paragraphMarkers(p).some((m) => TAB_RE.test(m.name))));
      if (!data.length) return;
      const model = data[0];
      for (let i = 0; i < nTab; i++) {
        const c = model.cloneNode(true); const idx = i + 1;
        byTag(c, 'p').forEach((p) => { const ms = paragraphMarkers(p); for (let k = ms.length - 1; k >= 0; k--) { const m = ms[k]; if (TAB_RE.test(m.name)) replaceSpan(p, m.a, m.b, '[TABLA_' + tabBase(m.name) + '_' + idx + ']', false); } });
        byTag(c, 'tc').forEach((tc) => {
          const ps = byTag(tc, 'p'); const tx = ps.map((p) => paraText(p)).join('').trim();
          if (/^(Promedio individual|Lectura tomada|Lectura modificada|Lectura estimada)$/i.test(tx)) {
            if (!tipoStatic) tipoStatic = tx; const p0 = ps[0]; const len = paraSegs(p0).text.length;
            if (len) replaceSpan(p0, 0, len, '[TABLA_TIPO_CALCULO_' + idx + ']', false); ps.slice(1).forEach((x) => x.parentNode.removeChild(x));
          }
        });
        model.parentNode.insertBefore(c, model);
      }
      data.forEach((tr) => tr.parentNode.removeChild(tr));
    });
    // 3d) factor de multiplicación del medidor
    if (plan.factor && plan.factor.sub) byTag(body, 'p').forEach((p) => textSub(p, /La diferencia entre ambas lecturas es de \[CONSUMO_TOTAL\] kWh, valor que coincide con/, 'La diferencia entre ambas lecturas es de [DIFERENCIA_LECTURAS] kWh, que multiplicada por el factor de multiplicación del medidor ([FACTOR_MULTIPLICACION]) equivale a [CONSUMO_TOTAL] kWh, valor que coincide con'));
    // 3e) formato de la respuesta: correo electrónico (artículo 56) o dirección física (citación + datos del usuario)
    const formato = plan.formato === 'fisico' ? 'fisico' : 'correo';
    if (!plan.esqueleto) {
    const oldNotif = bodyPs().find((n) => /^Se notifica a \[NOMBRE_SOLICITANTE\]/.test(txt(n)) && /art[ií]culo 56/.test(txt(n)));
    if (oldNotif) removeWithBlank(oldNotif);
    if (formato === 'correo') {
      { const all0 = kids(); const start = all0.find((n) => isEl(n, 'p') && /^FPSAC\d{2,4}$/.test(txt(n)));
        const antes = start ? all0.slice(0, all0.indexOf(start)) : [];
        if (start && antes.some((n) => /Citaci[oó]n para notificaci[oó]n personal/i.test(normT(paraText(n))))) {
          antes.forEach((n) => { if (!isEl(n, 'sectPr')) body.removeChild(n); });
          const frag = parseXml('<w:body xmlns:w="' + WNS + '" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">' + CORREO_P1.portada.join('') + '</w:body>');
          Array.prototype.slice.call(frag.documentElement.childNodes).filter((n) => n.nodeType === 1).forEach((n) => body.insertBefore(doc.importNode(n, true), start));
          let pPr = childNS(start, 'pPr'); if (!pPr) { pPr = doc.createElementNS(WNS, 'w:pPr'); start.insertBefore(pPr, start.firstChild); }
          if (!childNS(pPr, 'pageBreakBefore')) { const pb = doc.createElementNS(WNS, 'w:pageBreakBefore'); const ps0 = childNS(pPr, 'pStyle'); pPr.insertBefore(pb, ps0 ? ps0.nextSibling : pPr.firstChild); }
          notes.push('portada-correo');
        } }
      const aten = bodyPs().filter((n) => /^Atentamente/.test(txt(n))).pop();
      const yaNotif = bodyPs().some((n) => /^Finalmente, se procede a notificar/.test(txt(n)));
      if (aten && !yaNotif) {
        let prev = aten.previousSibling; while (prev && prev.nodeType !== 1) prev = prev.previousSibling;
        let model = prev; while (model && (!isEl(model, 'p') || !txt(model))) { model = model.previousSibling; while (model && model.nodeType !== 1) model = model.previousSibling; }
        model = model || modelP; const bm = model ? blankAfter(model) : null;
        if (model) {
          const par = aten.parentNode;
          if (!(prev && isBlankP(prev))) par.insertBefore(makeBlank(bm, model), aten);
          const np = makePara(model, TXT.NOTIF_CORREO); par.insertBefore(np, aten); ins.push(np); par.insertBefore(makeBlank(bm, model), aten);
        }
      }
    } else {
      const all0 = kids(); const start = all0.find((n) => isEl(n, 'p') && /^FPSAC\d{2,4}$/.test(txt(n)));
      if (start) {
        const firmaC = (function () { const p = doc.createElementNS(WNS, 'w:p'); const r = doc.createElementNS(WNS, 'w:r'); appendText(r, '[FIRMA_DOCUMENTO]'); p.appendChild(r); return p; })();
        for (const n of all0) { if (n === start) break; if (!isEl(n, 'sectPr')) body.removeChild(n); }
        const frag = parseXml('<w:body xmlns:w="' + WNS + '">' + FISICO.portada.join('') + '</w:body>');
        const nuevos = Array.prototype.slice.call(frag.documentElement.childNodes).filter((n) => n.nodeType === 1).map((n) => doc.importNode(n, true));
        const iAt = nuevos.findIndex((n) => /^Atentamente/.test(normT(paraText(n))));
        nuevos.forEach((n, i) => { body.insertBefore(n, start); if (i === iAt && firmaC) body.insertBefore(firmaC, start); });
        // la respuesta comienza en una página nueva
        let pPr = childNS(start, 'pPr'); if (!pPr) { pPr = doc.createElementNS(WNS, 'w:pPr'); start.insertBefore(pPr, start.firstChild); }
        if (!childNS(pPr, 'pageBreakBefore')) { const pb = doc.createElementNS(WNS, 'w:pageBreakBefore'); const ps0 = childNS(pPr, 'pStyle'); pPr.insertBefore(pb, ps0 ? ps0.nextSibling : pPr.firstChild); }
        // datos del usuario en la segunda página: nombre, dirección, municipio y departamento, teléfono y correo
        const ps2 = byTag(body, 'p'); const si = ps2.indexOf(start);
        const nomP = ps2.slice(si).find((n) => /^\[NOMBRE_SOLICITANTE\]\s*$/.test(txt(n)));
        const corP = nomP ? ps2.slice(ps2.indexOf(nomP) + 1).find((n) => /\[CORREO_SOLICITANTE\]/.test(txt(n))) : null;
        if (nomP && corP) {
          ps2.slice(ps2.indexOf(nomP) + 1, ps2.indexOf(corP)).forEach((n) => { if (!/\[[A-Z_]+\]/.test(txt(n)) && txt(n).trim()) n.parentNode.removeChild(n); });
          const fin = ps2.slice(ps2.indexOf(nomP)).find((n) => /^(Asunto|Referencia|Cordial)/i.test(txt(n)));
          const bloque = ps2.slice(si, fin ? ps2.indexOf(fin) : ps2.length).map((n) => paraText(n)).join(' ');
          ['[DIRECCION_SOLICITANTE]', '[MUNICIPIO_SOLICITANTE]', '[DEPARTAMENTO_SOLICITANTE]', '[TELEFONO_SOLICITANTE]'].filter((t) => bloque.indexOf(t) < 0).forEach((t) => {
            const p = doc.createElementNS(WNS, 'w:p'); const cp = childNS(corP, 'pPr'); if (cp) { const c = cp.cloneNode(true); stripNumPr(c); const rp = childNS(c, 'rPr'); if (rp) c.removeChild(rp); p.appendChild(c); }
            const r = doc.createElementNS(WNS, 'w:r'); const nr0 = byTag(nomP, 'r').find((x) => byTag(x, 't').length); const nrp = nr0 && childNS(nr0, 'rPr');
            if (nrp) { const rc = nrp.cloneNode(true); ['b', 'bCs', 'rStyle'].forEach((k) => { const e = childNS(rc, k); if (e) rc.removeChild(e); }); r.appendChild(rc); }
            appendText(r, t); p.appendChild(r); corP.parentNode.insertBefore(p, corP); ins.push(p);
          });
        }
        // «ID Proceso No.», «ID Proceso» o «ID» antes del número de proceso: se unifica la forma
        byTag(body, 'p').forEach((p) => textSub(p, /\bID\s*(?:[Pp]roceso)?\s*(?:No\.?|N°|Nº)?\s*\[NUMERO_PROCESO\]/, 'ID Proceso No. [NUMERO_PROCESO]'));
      } else notes.push('sin-portada-fisica');
    }
    }
    // 3e) CREG 101: un bloque de análisis por cada factura reclamada con cobro CREG, con su título a la izquierda
    if (plan.cregMulti && plan.cregMulti.length > 1) {
      // v83 · el párrafo de introducción del concepto CREG nombra cada cobro con su factura (no solo el último)
      bodyPs().filter((n) => /respecto al (concepto|cobro adicional).{0,60}CREG/i.test(txt(n))).forEach((p) => textSub(p, /,?\s*por (?:valor de |la suma de )?\[VALOR_COBRO_CREG\]/, ' realizado en [CREG_COBROS_TEXTO]'));
      const DEF = ['DIAS_DEL_CICLO', 'FECHA_INICIO_CICLO', 'FECHA_FIN_CICLO', 'META_INDIVIDUAL_DEL_CICLO', 'LIMITE_110_POR_CIENTO', 'CONSUMO_REGISTRADO_CREG', 'CONSUMO_EXCEDENTE_KWH', 'PORCENTAJE_DE_LA_META', 'VALOR_COBRO_CREG', 'NUMERO_FACTURA_CON_COBRO_CREG'];
      const REN = DEF.concat(['MES_FACTURA', 'NUMERO_FACTURA', 'PERIODO_FACTURADO', 'CONSUMO_KWH', 'VALOR_TOTAL_FACTURA', 'ANIO', 'DIAS_FACTURADOS', 'VALOR_CREG_DECISION']);
      const tieneDef = (n) => byTag(n, 'p').concat(isEl(n, 'p') ? [n] : []).some((p) => paragraphMarkers(p).some((m) => DEF.indexOf(m.name) >= 0));
      const ks = kids(); const idx = ks.map((n, i) => (tieneDef(n) ? i : -1)).filter((i) => i >= 0);
      // grupos de elementos con marcadores CREG separados a lo sumo por un renglón vacío y un título;
      // el bloque del ciclo es el grupo con más marcadores (detalle + párrafo de análisis que lo sigue)
      const grupos = []; idx.forEach((i) => { const g = grupos[grupos.length - 1]; if (g && i - g[g.length - 1] <= 3) g.push(i); else grupos.push([i]); });
      const mejor = grupos.slice().sort((a, b2) => b2.length - a.length)[0];
      if (mejor) {
        const i0 = mejor[0]; const i1 = mejor[mejor.length - 1];
        if (i1 - i0 <= 40) {
          const blk = ks.slice(i0, i1 + 1); const after = ks[i1 + 1] || null; const par = blk[0].parentNode;
          const modelT = blk.find((n) => isEl(n, 'p') && txt(n).length > 30) || modelP || blk[0];
          plan.cregMulti.forEach((it, k) => {
            const n = '__' + (k + 1);
            const tp = makePara(modelT, it.titulo); const pPr = childNS(tp, 'pPr') || tp.insertBefore(doc.createElementNS(WNS, 'w:pPr'), tp.firstChild);
            let jc = childNS(pPr, 'jc'); if (!jc) { jc = doc.createElementNS(WNS, 'w:jc'); pPr.appendChild(jc); } jc.setAttributeNS(WNS, 'w:val', 'left');   // v83 · título a la izquierda
            byTag(tp, 'r').forEach((r) => { let rp = childNS(r, 'rPr'); if (!rp) { rp = doc.createElementNS(WNS, 'w:rPr'); r.insertBefore(rp, r.firstChild); } if (!childNS(rp, 'b')) rp.insertBefore(doc.createElementNS(WNS, 'w:b'), rp.firstChild); });
            par.insertBefore(tp, after); ins.push(tp); par.insertBefore(makeBlank(blankAfter(modelT), modelT), after);   // v83 · un renglón vacío entre el título y el análisis
            blk.forEach((el) => { const c = el.cloneNode(true); byTag(c, 'p').concat(isEl(c, 'p') ? [c] : []).forEach((p) => REN.forEach((mk) => textSub(p, '[' + mk + ']', '[' + mk + n + ']'))); par.insertBefore(c, after); });
            if (k < plan.cregMulti.length - 1) par.insertBefore(makeBlank(blankAfter(modelT), modelT), after);
          });
          blk.forEach((el) => par.removeChild(el)); notes.push('creg-multi');
        } else notes.push('creg-multi-sin-bloque');
      } else notes.push('creg-multi-sin-bloque');
    }
    // 3f) párrafos automáticos: factor de multiplicación y facturas posteriores
    const topOf = (n) => { while (n && n.parentNode && n.parentNode !== body) n = n.parentNode; return n; };
    const findDecision = () => bodyPs().find((n) => /^De acuerdo con lo expuesto/.test(txt(n)) && !/ESSA emite respuesta/.test(txt(n))) || bodyPs().find((n) => /^Entendemos su inconformidad/.test(txt(n))) || bodyPs().find((n) => /^De acuerdo con lo expuesto/.test(txt(n)));
    const findRecursos = () => { const p = byTag(body, 'p').find((x) => /^(?:Sr\(a\)\.|Señor\(a\))\s.*si usted no est[aá] de acuerdo/.test(normT(paraText(x)))); return p ? topOf(p) : null; };
    const findFin = () => { const a = bodyPs().filter((n) => /^Atentamente/.test(txt(n))).pop(); return a || null; };
    const findLecturas = () => bodyPs().find((n) => /(La diferencia entre ambas lecturas|fue liquidada con lectura anterior|Las lecturas presentan secuencia|Al revisar el hist[oó]rico de facturaci[oó]n se observa que la lectura)/.test(txt(n)));
    const bm0 = modelP ? blankAfter(modelP) : null;
    const insertAfterPara = (anchor, text) => { let ref = blankAfter(anchor) ? nextEl(blankAfter(anchor)) : nextEl(anchor); if (!ref) ref = kids().find((n) => isEl(n, 'sectPr')) || null; const p = makePara(modelP, text); body.insertBefore(p, ref); ins.push(p); body.insertBefore(makeBlank(bm0, modelP), ref); return p; };
    const insertBeforeNode = (ref, text) => { const p = makePara(modelP, text); body.insertBefore(p, ref); ins.push(p); body.insertBefore(makeBlank(bm0, modelP), ref); };
    // fin del análisis de lecturas: el párrafo de lecturas y, si sigue una lista (viñetas), su último elemento
    const finLecturas = () => {
      let a = bodyPs().find((n) => /(La diferencia entre ambas lecturas|fue liquidada con lectura anterior|Las lecturas presentan secuencia|Al revisar el hist[oó]rico de facturaci[oó]n se observa que la lectura|Diferencia entre las lecturas|se aclara que el consumo mensual var[ií]a)/.test(txt(n)));
      if (!a) return null;
      let x = nextEl(a); while (x && isEl(x, 'p') && (isBlankP(x) || (childNS(x, 'pPr') && childNS(childNS(x, 'pPr'), 'numPr')))) { if (!isBlankP(x)) a = x; x = nextEl(x); }
      return a;
    };
    let tras = null;
    if (modelP && plan.factor && plan.factor.text) { const a = finLecturas(); if (a) tras = insertAfterPara(a, plan.factor.text); else { const ref = findDecision() || findRecursos() || findFin(); if (ref) insertBeforeNode(ref, plan.factor.text); } }
    if (modelP && plan.resumenVisita) {
      bodyPs().filter((n) => /^(Igualmente|Así mismo|Posteriormente|Adicionalmente|De igual forma|De la misma manera), el d[ií]a .* (se realiz[oó]|ESSA realiz[oó]) .*visita t[eé]cnica/.test(txt(n))).forEach(removeWithBlank);
      const vts = String(plan.resumenVisita).split(/\n{2,}/).map((t) => t.trim()).filter(Boolean);
      let a = tras || finLecturas();
      if (a) vts.forEach((t) => { a = insertAfterPara(a, t); }); else { const ref = findDecision() || findRecursos() || findFin(); if (ref) vts.forEach((t) => insertBeforeNode(ref, t)); }
    }
    if (!plan.exportar) { const POST_RE = /^Es preciso (señalar|mencionar) que,? (durante|en) el trámite de la presente (reclamación|decisión)/;
      const ya = bodyPs().filter((n) => POST_RE.test(txt(n)));
      if (ya.length) { ya.slice(1).forEach(removeWithBlank); if (plan.posterior) { const { text } = paraSegs(ya[0]); replaceSpan(ya[0], 0, text.length, plan.posterior, false); } else removeWithBlank(ya[0]); }
      else if (modelP && plan.posterior) { const ref = findRecursos() || findDecision() || findFin(); if (ref) insertBeforeNode(ref, plan.posterior); } }
    // 3g) v51 · varias facturas reclamadas: todo el análisis se basa en las facturas seleccionadas,
    //     no solo en una (párrafos de lecturas por factura, textos en plural y bloque CREG con su propia factura)
    // el número de periodos analizados es el de las facturas seleccionadas (tabla), no un número fijo
    if (!plan.exportar) byTag(body, 'p').forEach((p) => textSub(p, /se analizan los [úu]ltimos \S+ periodos facturados correspondientes a\s+(\[MES_\d+\][,\s y]*)+de \[ANIO\]/, '[FRASE_PERIODOS_ANALIZADOS]'));
    if (!plan.exportar && plan.nTabla > 1) {
      const nR = plan.nTabla;
      const allP = () => byTag(body, 'p');
      // a) frases de introducción en singular o con un número fijo de periodos
      allP().forEach((p) => {
        textSub(p, /se procede a analizar la factura de \[MES_FACTURA\] de \[ANIO\]/, 'se procede a analizar [FACTURAS_RECLAMADAS_TEXTO]');
        textSub(p, 'Diferencia entre las lecturas [LECTURA_ANTERIOR] y [LECTURA_ACTUAL] tomadas directamente del medidor.', 'Diferencia entre las lecturas anterior y actual de cada periodo, tomadas directamente del medidor.');
        textSub(p, /Cantidad de d[ií]as facturados: \[DIAS_FACTURADOS\] d[ií]as en el periodo reclamado\./, 'Cantidad de días facturados en cada uno de los periodos reclamados.');
        textSub(p, 'Para el periodo reclamado, el incremento fue registrado', 'Para los periodos reclamados, el incremento fue registrado');
        textSub(p, 'debido a que la lectura de [MES_FACTURA] fue tomada directamente del medidor y la secuencia de lecturas permite establecer el consumo del periodo.', 'debido a que las lecturas de [MESES_RECLAMADOS_TEXTO] fueron tomadas directamente del medidor y la secuencia de lecturas permite establecer el consumo de cada periodo.');
        textSub(p, 'debido a que la lectura de [MES_FACTURA] fue tomada directamente del medidor', 'debido a que las lecturas de [MESES_RECLAMADOS_TEXTO] fueron tomadas directamente del medidor');
        textSub(p, /la causa del aumento de la factura del mes de \[MES_FACTURA\] de \[ANIO\] se procede a cobrar los \[CONSUMO_KWH\] kWh registrados/, 'la causa del aumento de [FACTURAS_RECLAMADAS_TEXTO] se procede a cobrar los consumos registrados');
      });
      // b) párrafo de lecturas de la factura: uno por cada factura reclamada (de la más antigua a la más reciente)
      const LEC = ['NUMERO_FACTURA', 'MES_FACTURA', 'ANIO', 'LECTURA_ANTERIOR', 'LECTURA_ACTUAL', 'CONSUMO_KWH', 'DIAS_FACTURADOS', 'LECTURA_SIGUIENTE', 'CONSUMO_SIGUIENTE_KWH', 'PERIODO_FACTURADO', 'VALOR_TOTAL_FACTURA'];
      kids().filter((n) => isEl(n, 'p') && /fue liquidada con lectura anterior \[LECTURA_ANTERIOR\]/.test(txt(n))).forEach((p0) => {
        const par = p0.parentNode; const after = nextEl(p0); const bm = blankAfter(p0);
        for (let k = 1; k <= nR; k++) {
          const c = p0.cloneNode(true); const sx = '__R' + k;
          LEC.forEach((mk) => textSub(c, '[' + mk + ']', '[' + mk + sx + ']'));
          textSub(c, '[NUMERO_FACTURA' + sx + '] fue liquidada', '[NUMERO_FACTURA' + sx + '] de [MES_FACTURA' + sx + '] de [ANIO' + sx + '] fue liquidada');
          if (k > 1) textSub(c, /^Revisada la informaci[oó]n de la cuenta, se constat[oó] que la factura/, 'Igualmente, la factura');
          par.insertBefore(c, after); ins.push(c);
          if (k < nR) par.insertBefore(makeBlank(bm, p0), after);
        }
        par.removeChild(p0); notes.push('lecturas-por-factura');
      });
    }
    // c) una sola factura reclamada con cobro CREG: el bloque CREG usa los datos de esa factura
    //    (no la última factura con CREG del histórico ni la factura de referencia)
    if (!plan.exportar && plan.cregN === 1) {
      const DEFC = ['META_INDIVIDUAL_DEL_CICLO', 'LIMITE_110_POR_CIENTO', 'CONSUMO_EXCEDENTE_KWH', 'PORCENTAJE_DE_LA_META', 'VALOR_COBRO_CREG', 'CONSUMO_REGISTRADO_CREG'];
      const RENC = DEFC.concat(['MES_FACTURA', 'NUMERO_FACTURA', 'PERIODO_FACTURADO', 'CONSUMO_KWH', 'VALOR_TOTAL_FACTURA', 'ANIO', 'DIAS_FACTURADOS', 'DIAS_DEL_CICLO', 'FECHA_INICIO_CICLO', 'FECHA_FIN_CICLO', 'NUMERO_FACTURA_CON_COBRO_CREG', 'VALOR_CREG_DECISION']);
      const ks = kids(); const tiene = (n) => byTag(n, 'p').concat(isEl(n, 'p') ? [n] : []).some((p) => paragraphMarkers(p).some((m) => DEFC.indexOf(m.name) >= 0));
      const idx = ks.map((n, i) => (tiene(n) ? i : -1)).filter((i) => i >= 0);
      const grupos = []; idx.forEach((i) => { const g = grupos[grupos.length - 1]; if (g && i - g[g.length - 1] <= 3) g.push(i); else grupos.push([i]); });
      if (grupos.length) ks.slice(grupos[0][0], grupos[grupos.length - 1].slice(-1)[0] + 1).forEach((el) => byTag(el, 'p').concat(isEl(el, 'p') ? [el] : []).forEach((p) => RENC.forEach((mk) => textSub(p, '[' + mk + ']', '[' + mk + '__C]'))));
      if (grupos.length) notes.push('creg-una-factura');
    }
    // ubicaciones disponibles para los párrafos adicionales (los párrafos de este documento, desde el saludo)
    const anchors = (() => {
      const ps = bodyPs(); const i0 = ps.findIndex((n) => /^Cordial saludo/.test(txt(n))); const out = [];
      ps.slice(i0 >= 0 ? i0 + 1 : 0).forEach((n) => { const t = txt(n); if (t.length < 25 || /^Atentamente/.test(t) || ins.indexOf(n) >= 0) return; const lbl = t.replace(/\[[A-ZÁÉÍÓÚÑ0-9_]+\]/g, '…'); out.push({ key: 'p:' + t.slice(0, 60), label: lbl.length > 96 ? lbl.slice(0, 93) + '…' : lbl }); });
      return out;
    })();
    // 4) párrafos adicionales
    if (plan.extras && plan.extras.length && modelP) {
      const anc = {
        inicio: () => { const intro = bodyPs().find((n) => /^Para ESSA es muy importante/.test(txt(n))); if (!intro) return null; let x = nextEl(intro); if (x && isBlankP(x)) x = nextEl(x); return x; },
        cargo: () => bodyPs().find((n) => /^(Ahora bien, |Por otra parte, )?respecto al concepto (COBRO ADICI\.? )?CREG/i.test(txt(n)) || /^Respecto al cobro adicional/.test(txt(n))),
        decision: findDecision, recursos: findRecursos, fin: findFin
      };
      const chain = { inicio: ['inicio', 'decision', 'recursos', 'fin'], cargo: ['cargo', 'decision', 'recursos', 'fin'], decision: ['decision', 'recursos', 'fin'], recursos: ['recursos', 'decision', 'fin'], fin: ['fin', 'recursos', 'decision'] };
      const sect = kids().find((n) => isEl(n, 'sectPr')) || null;
      plan.extras.forEach((e) => {
        let ref = null; let after = null;
        if (/^p:/.test(e.pos || '')) { const pre = e.pos.slice(2); after = bodyPs().find((n) => txt(n).slice(0, 60) === pre) || null; }
        if (!after) (chain[e.pos] || chain.decision).some((k) => { ref = anc[k](); return !!ref; });
        if (!after && !ref) ref = sect;
        if (e.paras && e.paras.length) {
          const nodes = e.paras.map((x) => doc.importNode(parseXml('<w:body xmlns:w="' + WNS + '">' + x + '</w:body>').documentElement.firstChild, true)).filter(Boolean);
          if (after) { let r2 = blankAfter(after) ? nextEl(blankAfter(after)) : nextEl(after); if (!r2) r2 = sect; nodes.forEach((n) => { body.insertBefore(n, r2); ins.push(n); }); body.insertBefore(makeBlank(bm0, modelP), r2); after = nodes[nodes.length - 1]; }
          else { nodes.forEach((n) => { body.insertBefore(n, ref); ins.push(n); }); body.insertBefore(makeBlank(bm0, modelP), ref); }
          return;
        }
        String(e.text).split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).forEach((t) => {
          if (after) after = insertAfterPara(after, t);
          else insertBeforeNode(ref, t);
        });
      });
    }
    // un solo cierre de valores en reclamación: si la plantilla y la base dejaron dos, queda el primero con el cuadro generado
    {
      const recTab = (n) => isEl(n, 'tbl') && /\[(VALOR_RECLAMACION_|TOTAL_RECLAMACION|VALOR_EN_RECLAMACION)/.test(byTag(n, 'p').map((x) => paraText(x)).join(' '));
      const tablaTras = (p) => { let x = nextEl(p); if (x && isBlankP(x)) x = nextEl(x); return x && recTab(x) ? x : null; };
      kids().filter((n) => isEl(n, 'tbl') && /\[DISCRIMINACION_/.test(byTag(n, 'p').map((x) => paraText(x)).join(' '))).forEach(dropTable);
      const cierres = kids().filter((n) => isEl(n, 'p') && /^(No se adjunta|Se adjunta) factura/.test(txt(n)));
      if (cierres.length > 1) {
        const keep = cierres[0]; const tbs = cierres.map(tablaTras); const best = tbs.slice().reverse().find(Boolean) || null;
        cierres.slice(1).forEach((p, k) => { const tb = tbs[k + 1]; if (tb && tb !== best) dropTable(tb); removeWithBlank(p); });
        if (best && tbs[0] !== best) {
          if (tbs[0]) dropTable(tbs[0]);
          const bl = nextEl(best) && isBlankP(nextEl(best)) ? nextEl(best) : null;
          let ref = nextEl(keep); if (ref && isBlankP(ref)) ref = nextEl(ref);
          if (ref !== best) { body.insertBefore(best, ref); if (bl && ref !== bl) body.insertBefore(bl, ref); }
        }
        notes.push('cierre-duplicado-unificado');
      }
    }
    const all = byTag(doc.documentElement, 'p');
    return { xml: serializeXml(doc), inserted: ins.map((n) => all.indexOf(n)).filter((i) => i >= 0), notes, anchors, tipoStatic };
  }
  // el XML del documento solo cambia cuando cambia el plan: los textos de sus párrafos se guardan y se reutilizan (evita releer el XML en cada tecla)
  const PREV_CACHE = { xml: null, ins: null, paras: null };
  function previewPlanParagraphs(xml, values, inserted) {
    const insKey = (inserted || []).join(',');
    if (PREV_CACHE.xml !== xml || PREV_CACHE.ins !== insKey) {
      const doc = parseXml(xml); const ins = new Set(inserted || []); const paras = [];
      byTag(doc.documentElement, 'p').forEach((p, idx) => {
        const t = paraText(p); if (!t.trim()) return;
        const has = /\[[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]{2,}\]/.test(t); if (!has && !ins.has(idx)) return;
        paras.push(t);
      });
      PREV_CACHE.xml = xml; PREV_CACHE.ins = insKey; PREV_CACHE.paras = paras;
    }
    const out = [];
    PREV_CACHE.paras.forEach((t) => {
      const parts = []; let last = 0; let m; MARK_RE.lastIndex = 0;
      while ((m = MARK_RE.exec(t))) { if (m.index > last) parts.push({ s: t.slice(last, m.index) }); const v = values[m[1]]; parts.push({ s: v ? v.text : m[0], y: v ? v.yellow : true }); last = m.index + m[0].length; }
      if (last < t.length) parts.push({ s: t.slice(last) }); out.push(parts);
    });
    return out;
  }
  // valores automáticos de los textos nuevos (se suman a buildAutoValues)
  function addPlanValues(V, S, A, X) {
    const set = (k, v, st) => { if (v !== null && v !== undefined && v !== '') V[k] = { text: String(v), status: st || 'auto' }; };
    const D = X.D, dec = X.dec, Z = X.Z, rv = S.rev || {};
    if (D && D.items.length) { const t = textoAnalisis(D, dec && (dec.esc === 'C' || dec.esc === 'N')); if (t) set('ANALISIS_DESVIACION', t, 'auto'); }
    if (A && A.recl && A.recl.length) { const ps = A.recl.map((c) => c.factura && c.factura.periodo).filter(Boolean); if (ps.length) set('PERIODOS_SIN_DESVIACION', (new Set(ps).size === 1 ? 'el periodo de ' : 'los periodos de ') + mesesTexto(ps)); }
    if (D && D.cpi && D.cpi.length) {
      const mesC = (c) => { if (c.factura && c.factura.periodo) { const [y, m] = c.factura.periodo.split('-'); return MESES[+m - 1] + ' de ' + y; } const d = parseDMY(c.fecha); return d ? MESES[d.getUTCMonth()] + ' de ' + d.getUTCFullYear() : ''; };
      set('DESVIACION_PROMEDIO', D.cpi.map((x) => 'Al respecto, le informamos que durante el período de ' + mesC(x.cpi) + ' se identificó una desviación significativa en el consumo de energía, razón por la cual, mientras se adelantaba la verificación correspondiente, la facturación se realizó con base en el promedio individual de la cuenta, registrando un consumo facturado de ' + fmtN(x.cpi.consumo) + ' kWh. Posteriormente, una vez confirmadas las lecturas del equipo de medida, la facturación del siguiente período se realizó con base en la lectura tomada, registrándose un consumo de ' + fmtN(x.next.consumo) + ' kWh. Por esta razón se presentó el incremento observado en la factura, ya que el consumo que no había sido incluido mientras se verificaba la desviación quedó reflejado al confirmarse las lecturas reales del medidor.').join('\n\n'), 'auto');
    }
    set('FRASE_DESVIACION_VISITA', TXT.FRASE_DESV, dec && dec.desv === true ? 'auto' : 'review');
    set('RESULTADO_DEL_MEDIDOR_EN_LA_VISITA', rv.resultado || TXT.MEDIDOR_OK, rv.resultado ? 'auto' : 'review');
    if (X.tipoStatic && A && A.recl) A.recl.forEach((c, i) => { const k = 'TABLA_TIPO_CALCULO_' + (i + 1); if (!V[k]) set(k, X.tipoStatic, 'review'); });
    { const pe = dec && dec.desvPer ? dec.desvPer.filter((x) => x.resp === null) : []; set('DECISION_VISITA_PENDIENTE', pe.length ? 'PENDIENTE: indique si ' + (pe.length === 1 ? 'el periodo de ' : 'los periodos de ') + mesesTexto(pe.map((x) => x.per)) + ' tiene revisión previa (se detectó desviación significativa).' : 'PENDIENTE: cargue el R_HISFAC para analizar la desviación significativa.', 'review'); }
    set('TEXTO_PENDIENTE_AJUSTE', TXT.SIN_AJUSTES, 'review');
    if (rv.atendio) set('NOMBRE_DE_QUIEN_ATENDIO_LA_VISITA', rv.atendio); if (rv.causa) set('CAUSA_MANIFESTADA_DEL_INCREMENTO', rv.causa);
    if (X.sumasOn && Z && Z.activo && Z.r) {
      const r = Z.r; const mon = (n) => fmtMoney(Math.round(n));
      set('TOTAL_RECLAMACION', mon(r.total), 'review'); set('VALOR_RECLAMACION_CONSUMO', mon(r.consumo - r.subsidio), 'review');
      set('VALOR_RECLAMACION_ALUMBRADO', mon(r.alumbrado), 'review'); set('VALOR_RECLAMACION_IMPUESTO', mon(r.alumbrado), 'review'); set('VALOR_RECLAMACION_CONTRIBUCION', mon(r.contribucion), 'review');
      set('SUMAS_NO_OBJETO_DE_RECLAMO', r.entregaFactura ? mon(r.noObjeto) : 'NO SE ENTREGA FACTURA', 'review'); set('SALDO_PENDIENTE', mon(Z.saldo), 'review');
      if (X.discCols && X.discCols.length && Z.disc) { X.discCols.forEach((c) => set('DISCRIMINACION_' + c.mk, mon(c.abono), 'review')); set('DISCRIMINACION_TOTAL', mon(Z.disc.total), 'review'); }
    }
  }


  /* ===== Reconexión: histórico de revisiones (Excel del sistema) ===== */
  const nHead = (x) => String(x === null || x === undefined ? '' : x).trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '');
  function revFecha(v) {
    if (v === null || v === undefined || v === '') return null;
    if (v instanceof Date) return isNaN(v) ? null : new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate(), v.getHours(), v.getMinutes())); 
    if (typeof v === 'number' && isFinite(v)) return new Date(Math.round((v - 25569) * 86400000));
    const m = String(v).match(/(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})(?:\D+(\d{1,2}):(\d{2}))?/); if (m) return new Date(Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)));
    const i = String(v).match(/(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/); if (i) return new Date(Date.UTC(+i[1], +i[2] - 1, +i[3], +(i[4] || 0), +(i[5] || 0)));
    return null;
  }
  const dmyU = (d) => (d ? String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear() : '');
  const diaU = (d) => (d ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) : 0);
  // filas del Excel (primera fila = encabezados) → revisiones
  function parseRevisiones(rows) {
    const out = []; if (!rows || !rows.length) return out;
    let hi = rows.findIndex((r) => (r || []).some((c) => nHead(c) === 'TIPO_REVISION')); if (hi < 0) return out;
    const h = rows[hi].map(nHead); const ix = (n) => h.indexOf(n);
    const I = { proceso: ix('NRO_PROCESO'), tipo: ix('TIPO_REVISION'), motivo: ix('MOTIVO_REVISION'), fSol: ix('F_SOLICITUD'), fRev: ix('F_REVISION'), obs: ix('D_OBSERVACION'), lectura: ix('LECTURA'), estado: ix('ESTADO'), dEstado: ix('D_ESTADO'), nro: ix('NRO_REVISION'), acta: ix('ACTA'), comentario: ix('COMENTARIO'), notas: ix('NOTAS'), revisor: ix('D_REVISOR') };
    const g = (r, k) => (I[k] >= 0 ? r[I[k]] : null); const t = (r, k) => { const v = g(r, k); return v === null || v === undefined ? '' : String(v).trim(); };
    for (let k = hi + 1; k < rows.length; k++) {
      const r = rows[k]; if (!r || !t(r, 'tipo')) continue;
      out.push({ proceso: t(r, 'proceso'), tipo: t(r, 'tipo'), motivo: t(r, 'motivo'), fSol: revFecha(g(r, 'fSol')), fRev: revFecha(g(r, 'fRev')), obs: t(r, 'obs'), lectura: t(r, 'lectura'), estado: t(r, 'estado'), dEstado: t(r, 'dEstado'), acta: t(r, 'acta') || t(r, 'nro'), comentario: t(r, 'comentario'), notas: t(r, 'notas'), revisor: t(r, 'revisor') });
    }
    return out;
  }
  // nota del técnico → frase para la carta (sin datos internos ni siglas); siempre se marca para revisión
  function notaVisita(t) {
    let s = String(t || '').replace(/\\n|\r?\n/g, ' ');
    s = s.replace(/Datos modificados\.?\s*Fecha anterior\s*:?\s*[\d\/.-]+\.?/ig, '').replace(/Actualizaci[oó]n PARCIAL de SIRIUS\.?/ig, '').replace(/Informaci[oó]n adicional de LECTURA MASIVA[\s\S]*$/i, '')
      .replace(/[,.;]?\s*(?:y\s+)?(?:se\s+)?(?:anex[ao]n?|toma)\s+(?:el\s+|como\s+)?(?:soporte|registro)\s+fotogr[aá]fico[^,.;]*/ig, '').replace(/[,.;]?\s*(?:soporte|registro)\s+fotogr[aá]fico[^,.;]*/ig, '').replace(/[,.;]?\s*(?:y\s+)?se\s+anexan?\s+fotos?\b[^,.;]*/ig, '')
      .replace(/[,.;]?\s*(?:firma\s+)?en calidad de testigo[^,.;]*/ig, '').replace(/\s*\b(?:SCD|NCD)\b\s*,?/g, ' ').replace(/\b(?:IC)?\{[^}]*\}/g, '').replace(/\bNOTA\s*:\s*/ig, '')
      .replace(/\blect\.?\s+(?=\d)/ig, 'lectura ').replace(/\bMD\b/g, 'medidor').replace(/\bAPY\b/g, 'apoyo No.').replace(/\bBT\b/g, 'baja tensión').replace(/\bMT\b/g, 'media tensión')
      .replace(/\s*,\s*(?=[,.;])/g, '').replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1').replace(/,(?=\S)/g, ', ').replace(/^[\s,.;]+|[\s,.;]+$/g, '');
    if (!s) return '';
    s = s.charAt(0).toLowerCase() + s.slice(1);
    s = s.replace(/([.;:]\s+)([a-záéíóúñ])/g, (m, p, c) => p + c.toUpperCase());
    return s + '.';
  }
  const cantTxt = (n) => (n === null || n === undefined ? '' : (n >= 0 && n <= 12 ? (n === 1 ? 'un' : NUM_PAL[n]) + ' (' + n + ')' : String(n)));
  const mesAnioF = (f) => { const m = f && f.periodo && f.periodo.match(/(\d{4})-(\d{2})/); return m ? MESES[+m[2] - 1] + ' de ' + m[1] : ''; };
  const pesos = (n) => (n === null || n === undefined ? '' : fmtMoney(Math.round(n)));
  /* o: { hasta: Date (fecha del radicado) } → orden de suspensión inicial, visitas, reconexión y cobro */
  function analizarReconexion(revs, hisfac, o) {
    o = o || {}; const res = { ok: false, avisos: [] };
    if (!revs || !revs.length) { res.msg = 'El histórico de revisiones no tiene registros.'; return res; }
    const fin = revs.filter((r) => /^F$|finaliz/i.test(r.estado) || /finaliz/i.test(r.dEstado));
    const asc = (k) => (a, b) => (a[k] || 0) - (b[k] || 0);
    const recs = fin.filter((r) => /reconexi/i.test(r.tipo) && r.fRev).sort(asc('fRev'));
    const lim = o.hasta ? diaU(o.hasta) + 86400000 : Infinity;
    const recon = recs.filter((r) => r.fRev.getTime() < lim).pop();
    if (!recon) { res.msg = 'No se encontró una orden de reconexión finalizada antes de la fecha del radicado.'; return res; }
    const prevRecon = recs.filter((r) => r !== recon && r.fRev < recon.fRev).pop();
    let sus = fin.filter((r) => /suspensi/i.test(r.tipo) && r.fSol && r.fRev && r.fRev <= recon.fRev && (!prevRecon || r.fSol > prevRecon.fRev)).sort(asc('fSol'));
    let iI = -1; sus.forEach((r, i) => { if (/suspensi[oó]n\s+I\s*$/i.test(r.tipo)) iI = i; });
    if (iI > 0) sus = sus.slice(iI); else if (iI < 0 && sus.length) res.avisos.push('No hay «Orden de Suspension I» en el ciclo: la narración inicia con la primera orden de suspensión encontrada.');
    if (!sus.length) { res.msg = 'No se encontraron órdenes de suspensión antes de la reconexión del ' + dmyU(recon.fRev) + '.'; return res; }
    const facs = (hisfac && hisfac.facturas ? hisfac.facturas.slice() : []).sort((a, b) => (a.periodo < b.periodo ? -1 : 1));
    const fD = (s) => { const d = parseDMY(s); return d ? d.getTime() : 0; };
    const vencidaAntes = (d) => facs.filter((f) => f.vence && fD(f.vence) < diaU(d)).pop() || null;
    const ini = sus[0]; const fm = vencidaAntes(ini.fSol);
    const obsOf = (r) => notaVisita(r.notas) || notaVisita(r.obs);
    const parrafos = [];
    sus.slice(1).forEach((r) => {
      const ej = 'la cual fue ejecutada el ' + dmyU(r.fRev) + ' mediante acta No. ' + r.acta + '; en dicha visita ' + obsOf(r);
      if (/dr[aá]stica/i.test(r.tipo) && /autoreconect|auto.?reconex/i.test(r.motivo)) parrafos.push('Posteriormente, el ' + dmyU(r.fSol) + ' se generó una orden de suspensión drástica, debido a que el sistema registró que el servicio había sido reconectado sin autorización de ESSA, ' + ej);
      else if (/dr[aá]stica/i.test(r.tipo)) parrafos.push('Posteriormente, el ' + dmyU(r.fSol) + ' se generó una orden de suspensión drástica, ' + ej);
      else {
        const f = vencidaAntes(r.fSol);
        const fx = f ? ', con la factura No. ' + f.numero + ' de ' + mesAnioF(f) + ' por un valor total de ' + pesos(f.total) + (f.atrasos ? ', con ' + cantTxt(f.atrasos) + ' periodos en mora' : '') + ' y fecha de vencimiento el ' + f.vence : '';
        parrafos.push('Teniendo en cuenta que la cuenta continuaba en mora' + fx + ', el ' + dmyU(r.fSol) + ' ESSA generó una nueva orden de suspensión, ' + ej);
      }
    });
    // cobro de la reconexión en el HISFAC
    const rx = facs.map((f) => ({ f, c: (f.conceptos || []).find((c) => esReconexionConc(c.nombre)) })).filter((x) => x.c);
    const dRec = diaU(recon.fRev); let cobro = null, valor = null, dudoso = false;
    const conValor = rx.find((x) => (+x.c.valor || 0) > 0 && fD(x.f.fechaFact) >= dRec);
    if (conValor) { cobro = conValor.f; valor = +conValor.c.valor; }
    else if (rx.length) {
      const x = rx.find((y) => (+y.c.saldoAnterior || 0) > 0 && fD(y.f.fechaFact) >= dRec) || rx[0]; valor = +x.c.saldoAnterior || +x.c.valor || null;
      const prev = facs[facs.indexOf(x.f) - 1];
      if (prev && fD(prev.fechaFact) >= dRec && prev.total === valor) cobro = prev; else { cobro = x.f; dudoso = true; }
    } else { cobro = facs.find((f) => fD(f.fechaFact) >= dRec) || null; dudoso = true; res.avisos.push('El HISFAC no muestra el concepto de reconexión: verifique el valor y la factura del cobro.'); }
    const traslados = cobro ? rx.filter((x) => x.f.periodo > cobro.periodo && (+x.c.saldoAnterior || 0) > 0).map((x) => x.f) : [];
    const ult = traslados.length ? traslados[traslados.length - 1] : cobro;
    const cl = (hisfac && hisfac.cliente) || {};
    const pagada = !!(ult && cl.valorUltPago && cl.fechaUltPago && cl.valorUltPago === ult.total && fD(cl.fechaUltPago) >= fD(ult.fechaFact));
    Object.assign(res, {
      ok: true, recon, ini, sus, facturaMora: fm, parrafos, cobro, valor, dudoso, traslados, ultima: ult, pagada,
      trasladoTxt: traslados.length ? ', y al no haber sido cancelado dentro de la fecha de pago oportuno se trasladó como saldo anterior a la ' + (traslados.length > 1 ? 'facturas ' : 'factura ') + traslados.map((f) => 'No. ' + f.numero + ' de ' + mesAnioF(f)).join(' y ') : '',
      pagoTxt: pagada ? 'El ' + cl.fechaUltPago + ' se registró un pago por valor de ' + pesos(cl.valorUltPago) + ', correspondiente al total de la factura No. ' + ult.numero + ', en la cual se encontraba incluido el valor de la reconexión.' : ''
    });
    if (!fm) res.avisos.push('No se encontró en el HISFAC una factura vencida antes de la orden de suspensión del ' + dmyU(ini.fSol) + '.');
    if (dudoso) res.avisos.push('Revise en qué factura se cobró la reconexión: el HISFAC no permite confirmarlo con certeza.');
    return res;
  }
  function valoresReconexion(R) {
    const V = {}; if (!R || !R.ok) return V;
    const a = (k, t) => { if (t) V[k] = { text: t, status: 'auto' }; }; const rv = (k, t) => { if (t) V[k] = { text: t, status: 'review' }; };
    const fm = R.facturaMora, ini = R.ini, rc = R.recon;
    if (fm) { const m = fm.periodo.match(/(\d{4})-(\d{2})/); a('MES_FACTURA_EN_MORA', MESES[+m[2] - 1]); a('ANIO_FACTURA_EN_MORA', m[1]); a('NUMERO_FACTURA_EN_MORA', fm.numero); a('VALOR_FACTURA_EN_MORA', pesos(fm.total)); a('NUMERO_PERIODOS_EN_MORA', cantTxt(fm.atrasos)); a('FECHA_VENCIMIENTO_FACTURA', fm.vence); }
    a('FECHA_ORDEN_SUSPENSION_INICIAL', dmyU(ini.fSol)); a('FECHA_EJECUCION_SUSPENSION_INICIAL', dmyU(ini.fRev)); a('ACTA_SUSPENSION_INICIAL', ini.acta);
    rv('OBSERVACION_SUSPENSION_INICIAL', notaVisita(ini.notas) || notaVisita(ini.obs));
    a('FECHA_RECONEXION', dmyU(rc.fRev)); a('NUMERO_ACTA_RECONEXION', rc.acta); rv('OBSERVACION_DE_LA_VISITA_DE_RECONEXION', notaVisita(rc.notas) || notaVisita(rc.obs));
    (R.dudoso ? rv : a)('VALOR_RECONEXION', pesos(R.valor)); if (R.cobro) { (R.dudoso ? rv : a)('NUMERO_FACTURA_COBRO_RECONEXION', R.cobro.numero); (R.dudoso ? rv : a)('FECHA_EMISION_FACTURA', R.cobro.fechaFact); }
    V.TRASLADO_SALDO_RECONEXION = { text: R.trasladoTxt || ' ', status: 'auto' };
    return V;
  }
  return {
    MESES, TIPO_TXT, CLASES, META_REF, CRO_KWH, isEmpty, fmtInt, fmtDec, fmtMoney, moneyToInt, kwhNum, templateParagraphs, editTemplate, normalizarPlantilla, uniformarTablas, arialXml, titleCase, dirCorrecta, lugarCorrecto, guessFirstName, splitName, isNit, nameBlocks, trunc2, round2,
    evalVisita, textoVisita, parseDMY, fmtDMY, normDMY, addDays, diffDays, longDate, dayMonth, mesDeFecha, anioDeFecha, mesDePeriodo,
    pageTextFromItems, parseHisfac, kwhHis, parseAnacom, parseAnacomFilas, buildCycles, claseInfo, cregCobro, tarifaDe, metaImplicita, metaMediana, metaReferencia, median, concept, lectura, tieneAjustes,
    analyze, buildAutoValues, resolve, formatManual, kindOf,
    esRecuperacion, parseRecuperacion, completarRecuperacion, cobrosRecuperacion, valoresRecuperacion, RECUP_MARCAS, SUBS_SUMAS, SUBS_DESV, SUBS_MUN, SUBS_EXTRA, subsTabla, subsMunicipio, analizarDesviacion, analizarDesviaciones, textoAnalisis, restarMes, periodoTexto, resumenFactura, esAreasComunes, netearComun, detectarPeriodos, calcularSumas, discriminarSumas, discriminarFactura, discColumnas, sumasCaso,
    TXT, ESCENARIOS, decidir, buildPlan, planKey, applyPlan, radicadosTexto, previewPlanParagraphs, setBase, ensamblarXml, addPlanValues, V_DESV, mesesTexto, facturasTexto, textoPosterior, textoFactor, FISICO,
    listMarkers, maxIndex, usesPairFamily, applyMarkers, plainReplace, previewParagraphs, analyzeTemplate, generateDocx, parseCreg, parseRevision,
    parseRevisiones, analizarReconexion, valoresReconexion, notaVisita, esReconexionConc
  };
})();

// La interfaz usa estos nombres como globales: se publican antes de cargarla.
window.des = des;
window.Core = Core;
export { des, Core };
