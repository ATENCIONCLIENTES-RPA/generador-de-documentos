/* Interfaz del Cambio de formato, integrada dentro del Módulo 3.
   Conserva la lógica del convertidor original (tarjetas, validaciones, SAC, firma,
   arrastrar y soltar, generación) pero vive en un Shadow DOM y toma el SAC TRÁMITE
   y la firma del Módulo 1 – Cargue de datos y Perfil. */
import { ic } from './icons.js';
import { $, $$, esc, setRoot } from './dom.js';
import { CAMPOS, completaSacItem, computeObs, datosDe, faltaK, missingN, nombreSalida, obsUI, pendSalida, radsDe, stOf, warnList } from './cartas.js';
import JSZip from './jszip.js';
import { convierteRebote, extraeDatos } from './convert.js';
import { toast } from './toast.js';
import { plantilla } from './plantilla.js';
import { SAC, cargaSac, olvidaSac, sacDesdeFilas } from './sac.js';
import { normalizaDireccion } from '../../../services/direccion';

export function montaCambioFormato({ root, host, ad, onClose }) {
  setRoot(root);

  let ITEMS = [], NID = 0, RUN = false, PROG = null;
  let FORMATO = 'rebote';                 /* formato aplicado a los documentos nuevos */
  let FIRMA = null;                       /* firma del perfil {bytes,ext,w,h,nombre}; null = no hay */
  let FIRMA_DATA = '';
  let SAC_FILE = null, SAC_BLOB = null, SAC_ESTADO = 'empty', SAC_ERROR = '';
  let REFRESCANDO = null, REFRESCAR_OTRA = false;
  let DESTRUIDO = false;

  const recursosListos = () => SAC_ESTADO === 'ready' && !!FIRMA;
  const cardEl = it => $('lista').querySelector('.card[data-id="' + it.id + '"]');

  /* ==================================== Tarjetas ==================================== */
  const CAMPOS_UI = [['nombre', 'Nombre', 'w4'], ['correo', 'Correo', 'w4'], ['telefono', 'Teléfono', 'w4'],
    ['direccion', 'Dirección', 'w6'], ['municipio', 'Municipio', 'w3'], ['depto', 'Departamento', 'w3'],
    ['radicados', 'Radicado(s) y fecha', 'w6'], ['cuenta', 'Cuenta', 'w3'], ['proceso', 'Proceso', 'w3'],
    ['radSal', 'Radicado de salida', 'w6'], ['fechaSal', 'Fecha de salida', 'w6']];

  function cardHTML(it, i) {
    const enter = it._enter ? ' enter' : '', sty = ' style="--i:' + i + '"';
    if (it.error) return '<article class="card errBox' + enter + '" data-id="' + it.id + '" data-st="err"' + sty + '><span class="accent"></span>' +
      '<div class="head"><span class="tile">' + ic('x') + '</span><div class="idb"><span class="fname" style="font-size:14px;font-weight:700;color:var(--tx)">' + esc(it.f.name) + '</span>' +
      '<span class="errMsg">' + esc(it.error) + '</span></div><span class="stChip" data-t="err">No leído</span>' +
      '<button class="icb" type="button" data-act="del" aria-label="Quitar">' + ic('x') + '</button></div></article>';
    return '<article class="card' + enter + (it.abierto ? ' open' : '') + '" data-id="' + it.id + '" data-st="ready"' + sty + '><span class="accent"></span>' +
      '<div class="head">' +
      '<span class="tile">' + ic('file') + '</span>' +
      '<div class="idb"><div class="radRow"><span class="rad" data-r></span><span class="more" data-more hidden></span></div><span class="fname" data-n></span></div>' +
      '<div class="who" data-who></div>' +
      '<span class="warnW" data-warn></span>' +
      '<span class="stChip" data-chip></span>' +
      '<div class="mseg" data-f="rebote"><i></i><button type="button" data-act="fmt" data-v="rebote">Rebote</button><button type="button" data-act="fmt" data-v="fisico">Físico</button></div>' +
      '<button class="gen" type="button" data-act="gen"></button>' +
      '<button class="icb chev" type="button" data-act="tog" aria-label="Detalles">' + ic('chev') + '</button>' +
      '<button class="icb" type="button" data-act="del" aria-label="Quitar">' + ic('x') + '</button>' +
      '</div>' +
      '<div class="bodyW"><div class="bodyIn"><div class="grid">' +
      CAMPOS_UI.map(([k, l, w]) => '<label class="f ' + w + '"><span>' + l + '</span><input data-k="' + k + '" value="' + esc(it.v[k]) + '" autocomplete="off" spellcheck="false"></label>').join('') +
      '</div></div></div><span class="prog"></span></article>';
  }

  function updateCard(it, opt) {
    opt = opt || {}; const c = cardEl(it); if (!c || it.error) return;
    if (!opt.skipObs) it.obs = computeObs(it);
    const w = warnList(it), miss = missingN(it), st = stOf(it);
    c.dataset.st = st; c.classList.toggle('open', !!it.abierto);
    const rads = radsDe(it), r = c.querySelector('[data-r]');
    r.textContent = rads[0] || 'Sin radicado'; r.classList.toggle('warn', w.length > 0);
    const mo = c.querySelector('[data-more]'); mo.textContent = rads.length > 1 ? '+' + (rads.length - 1) : ''; mo.hidden = rads.length < 2;
    const fn = c.querySelector('[data-n]'); fn.textContent = it.f.name; fn.title = it.f.name; const wh = c.querySelector('[data-who]'); wh.textContent = it.v.nombre || ''; wh.title = it.v.nombre || '';
    const ww = c.querySelector('[data-warn]');
    if (ww.dataset.n !== String(w.length) || ww.dataset.m !== String(miss)) {
      ww.dataset.n = String(w.length); ww.dataset.m = String(miss);
      ww.innerHTML = w.length
        ? '<button class="warnBtn" type="button" data-act="warn" aria-label="Diferencias encontradas">' + ic('alert') + '<b>' + w.length + '</b></button>'
        : miss ? '<span class="warnIco" title="Faltan ' + miss + ' datos por completar" aria-label="Faltan datos">' + ic('alert') + '</span>'
        : '';
    }
    const chip = c.querySelector('[data-chip]');
    const par = st === 'err' ? ['err', 'Error'] : st === 'run' ? ['run', 'Generando…'] : st === 'ok' ? ['ok', 'Generado']
      : st === 'blue' ? ['blue', 'Proceso actualizado'] : miss ? ['need', 'Faltan ' + miss] : ['ready', 'Listo'];
    chip.dataset.t = par[0]; chip.textContent = par[1]; chip.title = st === 'err' ? (it.msg || '') : '';
    c.querySelector('.mseg').dataset.f = it.formato || FORMATO;
    const g = c.querySelector('.gen'), run = it.estado === 'run', done = it.estado === 'ok', gs = run ? 'run' : done ? 'done' : 'idle';
    if (g.dataset.s !== gs) { g.dataset.s = gs; g.innerHTML = ic(run ? 'loader' : done ? 'check' : 'download') + '<span>' + (run ? 'Generando' : done ? 'Generado' : 'Generar') + '</span>'; }
    g.classList.toggle('run', run); g.classList.toggle('done', done);
    const listos = recursosListos();
    g.disabled = run || RUN || !listos;
    g.title = listos ? '' : 'Carga el SAC TRÁMITE y la firma en el Módulo 1 – Cargue de datos y Perfil';
    c.querySelectorAll('input[data-k]').forEach(inp => {
      const k = inp.dataset.k, falta = faltaK(it.v, k);
      inp.classList.toggle('falta', falta); inp.classList.toggle('salpend', pendSalida(k, it.v[k]));
      if (k === 'radicados') inp.classList.toggle('warnf', w.length > 0); inp.placeholder = falta ? 'Pendiente' : '';
    });
    if (POP && POP.kind === 'warn' && POP.id === it.id) { if (w.length) POP.el.innerHTML = warnHTML(it); else closePop(); }
  }

  function syncInputs(it) {
    const c = cardEl(it); if (!c) return;
    const active = root.activeElement;
    c.querySelectorAll('input[data-k]').forEach(i => { const v = it.v[i.dataset.k] || ''; if (i !== active && i.value !== v) i.value = v; });
  }

  function toggleCard(it) { if (it.error) return; it.abierto = !it.abierto; it.tog = true; const c = cardEl(it); if (c) c.classList.toggle('open', it.abierto); syncAll(); }

  function quita(it, card) {
    closePopFor(it);
    const fin = () => { ITEMS = ITEMS.filter(x => x !== it); card.remove(); syncView(); refreshDock(); };
    if (!card.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) { fin(); return; }
    card.classList.add('leave'); const h = card.offsetHeight;
    const a = card.animate([{ height: h + 'px', opacity: 1, transform: 'none', marginTop: '0px' }, { height: '0px', opacity: 0, transform: 'translateX(36px) scale(.98)', marginTop: '-14px' }], { duration: 360, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    a.onfinish = fin;
  }

  /* ==================================== Pie, contadores y vistas ==================================== */
  function setChip(id, n, lab) {
    const c = $(id), prev = +c.dataset.n || 0; c.hidden = n === 0; c.querySelector('b').textContent = n; c.querySelector('.lab').textContent = lab;
    if (n !== prev) { c.dataset.n = n; if (n > 0) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }
  }

  function refreshDock() {
    const ok = ITEMS.filter(i => !i.error), err = ITEMS.length - ok.length;
    const L = ok.filter(i => missingN(i) === 0 && i.estado !== 'ok').length, A = ok.filter(i => warnList(i).length > 0).length,
      U = ok.filter(i => missingN(i) > 0).length, G = ok.filter(i => i.estado === 'ok').length;
    setChip('chL', L, L === 1 ? 'lista' : 'listas'); setChip('chA', A, A === 1 ? 'con aviso' : 'con avisos'); setChip('chU', U, 'por completar');
    setChip('chG', G, G === 1 ? 'generada' : 'generadas'); setChip('chR', err, err === 1 ? 'no leída' : 'no leídas');
    $('nCount').textContent = ITEMS.length;
    const listos = recursosListos();
    const b = $('genTodos'); b.disabled = !ok.length || RUN || !listos;
    b.title = listos ? '' : 'Carga el SAC TRÁMITE y la firma en el Módulo 1 – Cargue de datos y Perfil';
    b.classList.toggle('run', RUN);
    b.querySelector('.cTx').textContent = RUN && PROG ? ('Generando ' + Math.min(PROG.d + 1, PROG.t) + ' de ' + PROG.t) : 'Generar todos';
    const bd = b.querySelector('.cBd'); bd.hidden = RUN || !ok.length; bd.textContent = ok.length;
    b.style.setProperty('--p', RUN && PROG ? String(Math.min(1, (PROG.d + .5) / PROG.t)) : '0');
    $('limpiar').disabled = !ITEMS.length || RUN;
    root.querySelectorAll('.gen').forEach(g => { if (g.dataset.s !== 'run') g.disabled = RUN || !listos; });
  }

  function syncAll() { const ab = ITEMS.filter(i => !i.error); $('btnAll').classList.toggle('up', ab.length > 0 && ab.every(i => i.abierto)); }
  function syncView() { const has = ITEMS.length > 0; $('hero').hidden = has; $('work').hidden = !has; syncAll(); }

  $('btnAll').onclick = () => {
    const ab = ITEMS.filter(i => !i.error), abrir = ab.some(i => !i.abierto);
    ab.forEach(i => { i.abierto = abrir; i.tog = true; const c = cardEl(i); if (c) c.classList.toggle('open', abrir); }); syncAll();
  };

  /* ==================================== Ventanas flotantes ==================================== */
  let POP = null;
  function placePop(p, a) {
    const r = a.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    const l = Math.min(Math.max(12, r.right - w), innerWidth - w - 12); let t = r.bottom + 10, up = false;
    if (t + h > innerHeight - 12) { t = Math.max(12, r.top - h - 10); up = true; }
    p.style.left = l + 'px'; p.style.top = t + 'px'; p.style.transformOrigin = (up ? 'bottom' : 'top') + ' right';
  }
  function openPop(kind, id, anchor, html) { closePop(true); const p = document.createElement('div'); p.className = 'pop'; p.innerHTML = html; root.appendChild(p); placePop(p, anchor); POP = { el: p, kind, id, anchor }; }
  function closePop(now) { if (!POP) return; const e = POP.el; POP = null; if (now) { e.remove(); return; } e.classList.add('out'); setTimeout(() => e.remove(), 170); }
  function closePopFor(it) { if (POP && POP.id === it.id) closePop(); }
  function warnHTML(it) {
    const L = obsUI(it), n = warnList(it).length;
    /* Si el proceso difiere del SAC, se pregunta si el analista ya lo cambió. */
    const ask = it.procDif && !it.procAck
      ? '<div class="askProc"><span>¿Lo cambiaste?</span><div class="askBtns">' +
        '<button type="button" data-act="procs" data-v="1">Sí</button>' +
        '<button type="button" data-act="procs" data-v="0">No</button></div></div>'
      : '';
    return '<div class="popH"><span class="pi">' + ic('alert') + '</span>Diferencias encontradas<small>' + n + '</small></div><ul class="obsL">' +
      L.map((o, k) => '<li class="' + (o.t === 'w' ? '' : 'i') + '" style="--k:' + k + '">' + ic(o.t === 'w' ? 'alert' : 'info') + '<span>' + esc(o.m) + '</span></li>').join('') + '</ul>' + ask;
  }
  function abreWarn(it, anchor) { if (POP && POP.kind === 'warn' && POP.id === it.id) { closePop(); return; } openPop('warn', it.id, anchor, warnHTML(it)); }

  root.addEventListener('mousedown', e => { if (POP && !POP.el.contains(e.target) && !POP.anchor.contains(e.target)) closePop(); });
  /* Escape solo cierra la ventana emergente; la aplicación se cierra con la X. */
  root.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (POP) { closePop(); e.stopPropagation(); }
  });
  /* Respuesta a «¿Lo cambiaste?»: si confirma, la ficha queda en azul cuando no hay pendientes. */
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act="procs"]'); if (!b || !POP) return;
    const it = ITEMS.find(x => x.id === POP.id); if (!it) return;
    it.procAck = b.dataset.v === '1';
    it.obs = computeObs(it);
    updateCard(it, { skipObs: true }); refreshDock();
  });
  root.addEventListener('scroll', () => closePop(), true);
  window.addEventListener('resize', () => closePop());

  /* ==================================== Lista de cartas ==================================== */
  const listEl = $('lista');
  listEl.addEventListener('click', e => {
    const card = e.target.closest('.card'); if (!card) return;
    const it = ITEMS.find(x => x.id === +card.dataset.id); if (!it) return;
    const b = e.target.closest('[data-act]'), act = b ? b.dataset.act : '';
    if (act === 'del') { quita(it, card); return; }
    if (act === 'gen') { genera([it]); return; }
    if (act === 'warn') { abreWarn(it, b); return; }
    if (act === 'fmt') { it.formato = b.dataset.v; if (it.estado === 'ok') it.estado = ''; updateCard(it, { skipObs: true }); refreshDock(); return; }
    if (act === 'tog') { toggleCard(it); return; }
    if (e.target.closest('.head') && !e.target.closest('.mseg')) toggleCard(it);
  });
  listEl.addEventListener('input', e => {
    const inp = e.target.closest('input[data-k]'); if (!inp) return;
    const it = ITEMS.find(x => x.id === +inp.closest('.card').dataset.id); if (!it) return;
    it.v[inp.dataset.k] = inp.value; if (it.estado === 'ok') it.estado = '';
    if (inp.dataset.k === 'proceso') it.procAck = false;   /* si se edita el proceso, la confirmación deja de valer */
    updateCard(it, { skipObs: true }); refreshDock();
    clearTimeout(it._to); it._to = setTimeout(() => { updateCard(it); refreshDock(); }, 320);   /* las diferencias se recalculan al dejar de escribir */
  });
  /* La dirección se normaliza al salir del campo (Cll → Calle, etc.). */
  listEl.addEventListener('change', e => {
    const inp = e.target.closest('input[data-k]'); if (!inp || inp.dataset.k !== 'direccion') return;
    const it = ITEMS.find(x => x.id === +inp.closest('.card').dataset.id); if (!it) return;
    const norm = normalizaDireccion(inp.value);
    if (norm !== inp.value) { it.v.direccion = norm; inp.value = norm; updateCard(it); refreshDock(); }
  });

  async function agrega(files) {
    const L = [...files].filter(f => /\.docx$/i.test(f.name) && !/^~\$/.test(f.name)); let n = 0, k = 0;
    for (const f of L) {
      if (ITEMS.some(x => x.f.name === f.name && x.f.size === f.size)) continue;
      const it = { id: ++NID, f, v: {}, estado: '', formato: FORMATO, _enter: true };
      try {
        const z = await JSZip.loadAsync(await f.arrayBuffer());
        const d = extraeDatos(new DOMParser().parseFromString(await z.file('word/document.xml').async('string'), 'application/xml'));
        if (!d.ok) throw new Error('No se encontró «Cordial saludo»: no parece una respuesta por correo.');
        it.d = d; CAMPOS.forEach(k2 => it.v[k2] = d[k2] || '');
        const rads = d.radicados || [], f0 = rads.map(x => x.f).find(Boolean) || '';
        it.v.radicados = rads.map(x => x.r + ' del ' + (x.f || f0)).join('; ');
        it.v.direccion = normalizaDireccion(it.v.direccion);
        completaSacItem(it); it.obs = computeObs(it); it.abierto = !!(missingN(it) || warnList(it).length);
      } catch (e) { it.error = /central directory|zip/i.test(e.message || '') ? 'El archivo no es un Word (.docx) válido o está dañado.' : (e.message || 'No se pudo leer el archivo.'); }
      ITEMS.push(it); n++; syncView();
      listEl.insertAdjacentHTML('beforeend', cardHTML(it, k++)); it._enter = false; updateCard(it, { skipObs: true }); refreshDock();
    }
    if (n > 1) toast(n + ' cartas agregadas');
  }

  async function genera(lista) {
    lista = lista.filter(it => it && !it.error); if (!lista.length || RUN) return;
    if (!recursosListos()) { toast('Carga el SAC TRÁMITE y la firma en el Módulo 1 – Cargue de datos y Perfil', 'warn'); return; }
    if (!JSZip) { toast('No se pudo cargar el compresor de documentos. Recarga la página e inténtalo de nuevo.', 'err'); return; }
    const plant = plantilla(); RUN = true; PROG = { d: 0, t: lista.length }; refreshDock(); let okN = 0, errN = 0;
    for (const it of lista) {
      const v = datosDe(it);
      if (!v.radicados.length) { it.estado = 'err'; it.msg = 'Falta el radicado'; errN++; PROG.d++; updateCard(it, { skipObs: true }); refreshDock(); continue; }
      it.estado = 'run'; updateCard(it, { skipObs: true }); refreshDock();
      const fmt = it.formato || FORMATO;
      try {
        const blob = await convierteRebote(await it.f.arrayBuffer(), plant, v, { formato: fmt, firma: FIRMA });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombreSalida(it.f, fmt); document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 8000); it.estado = 'ok'; okN++;
      } catch (e) { it.estado = 'err'; it.msg = e.message || 'Error al generar'; errN++; }
      PROG.d++; updateCard(it, { skipObs: true }); refreshDock(); await espera(450);   /* pausa breve: el navegador acepta mejor descargas seguidas */
    }
    RUN = false; PROG = null; refreshDock();
    if (okN) toast(okN === 1 ? 'Carta generada' : okN + ' cartas generadas');
    if (errN) toast(errN === 1 ? '1 carta con error' : errN + ' cartas con error', 'err');
  }
  const espera = ms => new Promise(r => setTimeout(r, ms));
  $('genTodos').onclick = () => genera(ITEMS.slice());
  $('limpiar').onclick = () => { if (RUN) return; closePop(true); ITEMS = []; listEl.innerHTML = ''; syncView(); refreshDock(); };

  /* ==================================== Formato de la primera página ==================================== */
  function setFormato(f) {
    FORMATO = f; $('segFmt').dataset.f = f;
    root.querySelectorAll('#segFmt button').forEach(b => b.classList.toggle('on', b.dataset.f === f));
    ITEMS.forEach(it => { if (!it.error) { it.formato = f; if (it.estado === 'ok') it.estado = ''; updateCard(it, { skipObs: true }); } });
    refreshDock();
  }
  root.querySelectorAll('#segFmt button').forEach(b => b.onclick = () => setFormato(b.dataset.f));

  /* ==================================== Tema (sincronizado con el proyecto) ==================================== */
  function aplicaTema() {
    let modo = 'light';
    try { modo = ad && ad.theme ? ad.theme.get() : (document.documentElement.getAttribute('data-theme') || 'light'); } catch (_) { }
    host.setAttribute('data-theme', modo === 'dark' ? 'dark' : 'light');
  }
  $('btnTema').onclick = () => { try { if (ad && ad.theme) ad.theme.toggle(); } catch (_) { } setTimeout(aplicaTema, 0); };

  /* ==================================== Recursos del Módulo 1 ==================================== */

  const cargaImagen = url => new Promise((ok, ko) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => ko(new Error('No se pudo leer la firma')); img.src = url; });

  /* La firma del perfil se guarda como data URL; el convertidor espera {bytes,ext,w,h,nombre}. */
  async function firmaDesdePerfil(prof) {
    const url = String(prof && prof.firma || '');
    const m = /^data:image\/(png|jpe?g);base64,([A-Za-z0-9+/=\s]+)$/i.exec(url);
    if (!m) return null;
    const ext = /png/i.test(m[1]) ? 'png' : 'jpg', tipo = ext === 'png' ? 'image/png' : 'image/jpeg';
    let bytes;
    try { bytes = Uint8Array.from(atob(m[2].replace(/\s/g, '')), c => c.charCodeAt(0)); } catch (_) { return null; }
    let w = 0, h = 0;
    try { const bmp = await createImageBitmap(new Blob([bytes], { type: tipo })); w = bmp.width; h = bmp.height; bmp.close && bmp.close(); }
    catch (_) { try { const img = await cargaImagen(url); w = img.naturalWidth; h = img.naturalHeight; } catch (__) { return null; } }
    if (!w || !h) return null;
    return { bytes, ext, w, h, nombre: 'Firma del perfil' };
  }

  function actualizaRecursosUI() {
    const sacOk = SAC_ESTADO === 'ready', firmaOk = !!FIRMA;
    const sacPill = $('resSac'), firmaPill = $('resFirma');
    sacPill.dataset.ok = sacOk ? '1' : '0'; sacPill.dataset.estado = SAC_ESTADO;
    firmaPill.dataset.ok = firmaOk ? '1' : '0';
    const sacTxt = SAC_ESTADO === 'loading' ? 'Sincronizando…'
      : SAC_ESTADO === 'ready' ? 'Sincronizado'
        : SAC_ESTADO === 'error' ? 'Error al leer' : 'Pendiente';
    $('resSacTxt').textContent = sacTxt;
    sacPill.title = (SAC_ESTADO === 'error' ? (SAC_ERROR || 'No se pudo leer el SAC') : 'SAC TRÁMITE: ' + sacTxt) + ' · abrir Cargue de datos y Perfil';
    $('resFirmaTxt').textContent = firmaOk ? 'Sincronizado' : 'Pendiente';
    firmaPill.title = 'Firma: ' + (firmaOk ? 'Sincronizada' : 'Pendiente') + ' · abrir Cargue de datos y Perfil';
    refreshDock();
    ITEMS.forEach(it => updateCard(it, { skipObs: true }));
  }

  async function cargaSacDesdeModulo() {
    const file = SAC_FILE; if (!file) return;
    SAC_ESTADO = 'loading'; SAC_ERROR = ''; actualizaRecursosUI();
    try {
      const ok = await cargaSac(file, p => {
        if (SAC_ESTADO === 'loading') $('resSacTxt').textContent = 'Leyendo ' + Math.round(p * 100) + ' %';
      });
      if (!ok || file !== SAC_FILE) return;
      SAC_ESTADO = 'ready';
      let n = 0, t = 0;
      ITEMS.forEach(it => {
        if (it.error) return; t++; it.procAck = false; completaSacItem(it); if (it.sac) n++; syncInputs(it);
        it.obs = computeObs(it); if (!it.tog) it.abierto = !!(missingN(it) || warnList(it).length); if (it.estado === 'ok') it.estado = ''; updateCard(it, { skipObs: true });
      });
      refreshDock(); syncAll();
      const filas = Number(SAC && SAC.rows || 0);
      toast('SAC TRÁMITE conectado · ' + filas.toLocaleString('es-CO') + ' registros' + (t ? ' · ' + n + ' de ' + t + (t === 1 ? ' carta encontrada' : ' cartas encontradas') : ''), (t && n < t) ? 'warn' : 'ok');
    } catch (e) {
      SAC_ESTADO = 'error'; SAC_ERROR = (e && e.message) || 'No se pudo leer el SAC TRÁMITE'; toast(SAC_ERROR, 'err');
    }
    actualizaRecursosUI();
  }

  async function refrescaRecursos() {
    if (REFRESCANDO) { REFRESCAR_OTRA = true; return REFRESCANDO; }
    REFRESCANDO = (async () => {
      const store = ad && ad.store;
      if (!store) { actualizaRecursosUI(); return; }
      const snap = store.getState();
      const sacState = snap.resources && snap.resources.sac;
      const blob = store.getResourceBlob ? store.getResourceBlob('sac') : null;
      const prof = store.getProfile ? store.getProfile() : null;

      /* Firma: solo se vuelve a decodificar si cambió en el perfil. */
      const data = String(prof && prof.firma || '');
      if (data !== FIRMA_DATA) {
        FIRMA_DATA = data;
        FIRMA = await firmaDesdePerfil(prof);
        ITEMS.forEach(it => { if (it.estado === 'ok') { it.estado = ''; updateCard(it, { skipObs: true }); } });
      }

      /* SAC: se lee del Blob compartido por el DocStore y se vuelve a leer si lo reemplazan. */
      if (sacState && sacState.status === 'ready' && blob) {
        if (blob !== SAC_BLOB) {
          SAC_BLOB = blob;
          SAC_FILE = new File([blob], (sacState.file && sacState.file.name) || 'SAC TRÁMITE.xlsx', { type: blob.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
          /* v72 · si el Cuadro ya tiene las filas leídas, se usan directamente (abre sin volver a leer el Excel) */
          let rapido = false; try { rapido = sacDesdeFilas(store.getRows && store.getRows('sac'), SAC_FILE.name); } catch (e) { rapido = false; }
          if (rapido) {
            SAC_ESTADO = 'ready'; SAC_ERROR = '';
            ITEMS.forEach(it => { if (it.error) return; it.procAck = false; completaSacItem(it); syncInputs(it); it.obs = computeObs(it); updateCard(it, { skipObs: true }); });
            refreshDock(); syncAll();
          } else await cargaSacDesdeModulo();
        }
      } else if (sacState && sacState.status === 'error') {
        /* El archivo está en Cargue de datos y Perfil pero no se pudo leer: se refleja el error y se bloquea la generación. */
        SAC_BLOB = null; SAC_FILE = null; olvidaSac();
        SAC_ESTADO = 'error'; SAC_ERROR = sacState.error || 'No se pudo leer el SAC TRÁMITE';
      } else if (!blob || !sacState || sacState.status === 'empty') {
        if (SAC_BLOB || SAC_ESTADO !== 'empty') {
          SAC_BLOB = null; SAC_FILE = null; olvidaSac();
          SAC_ERROR = (sacState && sacState.error) || '';
        }
        SAC_ESTADO = 'empty';
      } else if (sacState.status === 'loading' || sacState.status === 'processing') {
        SAC_ESTADO = 'loading';
      }
      actualizaRecursosUI();
    })();
    try { await REFRESCANDO; }
    finally {
      REFRESCANDO = null;
      if (REFRESCAR_OTRA && !DESTRUIDO) { REFRESCAR_OTRA = false; programaRefresco(); }
    }
  }

  function programaRefresco() {
    if (DESTRUIDO) return;
    if (REFRESCANDO) { REFRESCAR_OTRA = true; return; }
    void refrescaRecursos();
  }

  /* ==================================== Arrastrar y soltar ==================================== */
  let dzN = 0;
  const rutea = files => {
    const docs = files.filter(f => /\.docx$/i.test(f.name)), xl = files.filter(f => /\.xlsx$/i.test(f.name));
    if (xl.length) toast('El SAC TRÁMITE se toma automáticamente del Módulo 1 – Cargue de datos y Perfil', 'warn');
    if (docs.length) agrega(docs);
    if (!docs.length && !xl.length) toast('Solo se aceptan archivos .docx', 'warn');
  };
  const hayArchivos = e => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  host.addEventListener('dragenter', e => { if (!hayArchivos(e)) return; e.preventDefault(); dzN++; $('dz').classList.add('on'); });
  host.addEventListener('dragleave', () => { dzN = Math.max(0, dzN - 1); if (!dzN) $('dz').classList.remove('on'); });
  host.addEventListener('dragover', e => { if (hayArchivos(e)) e.preventDefault(); });
  host.addEventListener('drop', e => { if (!hayArchivos(e)) return; e.preventDefault(); dzN = 0; $('dz').classList.remove('on'); rutea([...e.dataTransfer.files]); });
  $('fDoc').onchange = e => { const fs = [...e.target.files]; e.target.value = ''; rutea(fs); };

  /* ==================================== Acciones de la cabecera ==================================== */
  $('btnCerrar').onclick = () => { closePop(true); if (onClose) onClose(); };
  const irRecursos = () => { try { if (ad && ad.navigate) void ad.navigate('recursos'); } catch (_) { } };
  $('resSac').onclick = irRecursos;
  $('resFirma').onclick = irRecursos;

  /* ==================================== Inicio ==================================== */
  $$('[data-ic]').forEach(e => { e.innerHTML = ic(e.dataset.ic); });
  aplicaTema();
  setFormato('rebote'); syncView(); refreshDock();
  actualizaRecursosUI();

  let unsub = null;
  try {
    if (ad && ad.store && ad.store.subscribe) {
      unsub = ad.store.subscribe((snap, evt) => {
        if (!evt) return;
        const key = evt.key, type = evt.type;
        if (key === 'sac' || key === 'perfil' || type === 'profile' || type === 'hydrated' || type === 'init') programaRefresco();
      }, { immediate: false });
    }
  } catch (_) { }

  const mo = new MutationObserver(() => aplicaTema());
  try { mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); } catch (_) { }

  void refrescaRecursos();

  return {
    aplicaTema,
    refrescaRecursos: () => programaRefresco(),
    destruye() {
      DESTRUIDO = true;
      try { if (unsub) unsub(); } catch (_) { }
      try { mo.disconnect(); } catch (_) { }
    }
  };
}
