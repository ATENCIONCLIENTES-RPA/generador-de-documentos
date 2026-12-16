/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/* Editor libre sobre la vista fiel del Word (como en Word: seleccionar varios párrafos, borrar, unir, partir, quitar espacios).
   Las tablas, imágenes, saltos de página y encabezados quedan protegidos.
   (Descripción anterior)
   - Cada párrafo del cuerpo que dibuja el visor lleva data-wp (su posición entre los w:p del documento).
   - Solo se editan párrafos de texto (los que tienen imágenes, campos, vínculos o saltos de página quedan bloqueados).
   - Las ediciones se guardan por párrafo junto con su texto original; al volver a dibujar el documento se
     reaplican solo si el párrafo sigue siendo el mismo, y al generar el Word se escriben en document.xml.
   - Escribir no vuelve a dibujar el documento: el costo por tecla es el del navegador. */
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const XML = 'http://www.w3.org/XML/1998/namespace';
const FUENTES = ['Arial', 'Calibri', 'Cambria', 'Georgia', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Verdana'];
const TAMANOS = [8, 9, 10, 10.5, 11, 12, 13, 14, 16, 18, 20, 22, 24];
const COLORES = ['#000000', '#404040', '#7F7F7F', '#C00000', '#FF0000', '#E36C09', '#00B050', '#0070C0', '#1F3864', '#7030A0'];
const RPR_ORDEN = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];
const norm = (s) => String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
const textoVisible = (p) => { let t = ''; const w = (n) => { for (let c = n.firstChild; c; c = c.nextSibling) { if (c.nodeType === 3) t += c.nodeValue; else if (c.nodeType === 1 && !(c.classList && c.classList.contains('wvNum'))) w(c); } }; w(p); return norm(t); };

function hex(v) {
  if (!v) return null; v = String(v).trim().toLowerCase();
  if (v === 'transparent' || v === 'inherit' || v === 'initial' || v === 'none') return 'none';
  let m = v.match(/^#([0-9a-f]{3})$/); if (m) return m[1].split('').map((c) => c + c).join('').toUpperCase();
  m = v.match(/^#([0-9a-f]{6})$/); if (m) return m[1].toUpperCase();
  m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) { if (m[4] !== undefined && parseFloat(m[4]) === 0) return 'none'; return [m[1], m[2], m[3]].map((x) => (+x).toString(16).padStart(2, '0')).join('').toUpperCase(); }
  const nom = { yellow: 'FFFF00', black: '000000', red: 'FF0000', white: 'FFFFFF', blue: '0000FF', green: '008000' }; return nom[v] || null;
}
function pt(v) {
  if (!v) return null; v = String(v).trim();
  let m = v.match(/^([\d.]+)pt$/); if (m) return +m[1];
  m = v.match(/^([\d.]+)px$/); if (m) return Math.round(+m[1] * 0.75 * 2) / 2;
  const k = { 'x-small': 7.5, small: 10, medium: 12, large: 13.5, 'x-large': 18, 'xx-large': 24, 'xxx-large': 36 }; return k[v] || null;
}
/* HTML de un párrafo → segmentos con su formato */
function segmentos(p) {
  const out = []; const base = { b: false, i: false, u: false, s: false, hl: null, bg: null, c: null, sz: pt(p.style.fontSize), f: null, va: null, caps: false };
  const walk = (n, st) => {
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) { if (c.nodeValue) out.push({ t: c.nodeValue.replace(/\u00a0/g, ' '), st }); continue; }
      if (c.nodeType !== 1) continue;
      if (c.classList.contains('wvNum')) continue;
      if (c.classList.contains('wvTab')) { out.push({ tab: true, st }); continue; }
      if (c.tagName === 'BR') { out.push({ br: true, st }); continue; }
      const s = Object.assign({}, st), tg = c.tagName, cs = c.style;
      if (tg === 'B' || tg === 'STRONG') s.b = true; if (tg === 'I' || tg === 'EM') s.i = true; if (tg === 'U') s.u = true; if (tg === 'S' || tg === 'STRIKE') s.s = true;
      if (tg === 'MARK') { s.hl = 'yellow'; s.bg = null; }
      if (tg === 'FONT') { if (c.getAttribute('color')) s.c = hex(c.getAttribute('color')); if (c.getAttribute('face')) s.f = c.getAttribute('face'); }
      if (cs) {
        if (cs.fontWeight) s.b = cs.fontWeight === 'bold' || +cs.fontWeight >= 600;
        if (cs.fontStyle) s.i = cs.fontStyle === 'italic' || cs.fontStyle === 'oblique';
        const td = cs.textDecorationLine || cs.textDecoration; if (td) { s.u = /underline/.test(td); s.s = /line-through/.test(td); }
        if (cs.fontSize) { const z = pt(cs.fontSize); if (z) s.sz = z; }
        if (cs.fontFamily) s.f = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
        if (cs.color) { const h = hex(cs.color); s.c = h === 'none' ? null : h; }
        const bgv = cs.backgroundColor || (cs.background && cs.background.match(/(#[0-9a-f]{3,6}|rgba?\([^)]*\)|transparent|yellow)/i) || [])[0];
        if (bgv) { const h = hex(bgv); if (h === 'none') { s.hl = null; s.bg = null; } else if (h === 'FFFF00') { s.hl = 'yellow'; s.bg = null; } else if (h) { s.hl = null; s.bg = h; } }
        if (cs.verticalAlign === 'super') s.va = 'superscript'; else if (cs.verticalAlign === 'sub') s.va = 'subscript';
        if (cs.textTransform === 'uppercase') s.caps = true;
      }
      walk(c, s);
    }
  };
  walk(p, base); return out;
}
function setProp(doc, rPr, name, attrs) {
  let el = null; for (let c = rPr.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.localName === name) { el = c; break; }
  if (attrs === null) { if (el) rPr.removeChild(el); return; }
  if (!el) {
    el = doc.createElementNS(W, 'w:' + name); const pos = RPR_ORDEN.indexOf(name); let ref = null;
    for (let c = rPr.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && RPR_ORDEN.indexOf(c.localName) > pos) { ref = c; break; }
    rPr.insertBefore(el, ref);
  }
  Object.keys(attrs).forEach((k) => el.setAttributeNS(W, 'w:' + k, attrs[k]));
}
function runDe(doc, baseRPr, st) {
  const r = doc.createElementNS(W, 'w:r'); const rPr = baseRPr ? baseRPr.cloneNode(true) : doc.createElementNS(W, 'w:rPr'); r.appendChild(rPr);
  setProp(doc, rPr, 'vanish', null); setProp(doc, rPr, 'specVanish', null);
  if (st.f) setProp(doc, rPr, 'rFonts', { ascii: st.f, hAnsi: st.f, cs: st.f, eastAsia: st.f });
  setProp(doc, rPr, 'b', { val: st.b ? '1' : '0' }); setProp(doc, rPr, 'bCs', { val: st.b ? '1' : '0' });
  setProp(doc, rPr, 'i', { val: st.i ? '1' : '0' }); setProp(doc, rPr, 'iCs', { val: st.i ? '1' : '0' });
  setProp(doc, rPr, 'caps', st.caps ? { val: '1' } : null);
  setProp(doc, rPr, 'strike', st.s ? { val: '1' } : null);
  setProp(doc, rPr, 'color', st.c ? { val: st.c } : null);
  if (st.sz) { const h = String(Math.round(st.sz * 2)); setProp(doc, rPr, 'sz', { val: h }); setProp(doc, rPr, 'szCs', { val: h }); }
  setProp(doc, rPr, 'highlight', st.hl ? { val: st.hl } : null);
  setProp(doc, rPr, 'u', { val: st.u ? 'single' : 'none' });
  setProp(doc, rPr, 'shd', st.bg ? { val: 'clear', color: 'auto', fill: st.bg } : null);
  setProp(doc, rPr, 'vertAlign', st.va ? { val: st.va } : null);
  if (!rPr.firstChild) r.removeChild(rPr);
  return r;
}
const mismaFmt = (a, b) => ['b', 'i', 'u', 's', 'hl', 'bg', 'c', 'sz', 'f', 'va', 'caps'].every((k) => a[k] === b[k]);
function textoDocx(p) {
  let t = ''; const ts = p.getElementsByTagNameNS(W, 't');
  for (let i = 0; i < ts.length; i++) { let r = ts[i].parentNode; while (r && r.localName !== 'r') r = r.parentNode; const rp = r && Array.prototype.find.call(r.childNodes, (x) => x.localName === 'rPr'); const v = rp && Array.prototype.find.call(rp.childNodes, (x) => x.localName === 'vanish'); if (v && !/^(0|false|off)$/.test(v.getAttributeNS(W, 'val') || v.getAttribute('w:val') || '')) continue; t += ts[i].textContent; }
  return norm(t);
}
function rPrDe(wp) { const r0 = wp && wp.getElementsByTagNameNS(W, 'r')[0]; return r0 ? Array.prototype.find.call(r0.childNodes, (x) => x.localName === 'rPr') || null : null; }
function reescribeParrafo(doc, wp, html, pStyle, rPrBase) {
  const tmp = document.createElement('p'); tmp.setAttribute('style', pStyle || ''); tmp.innerHTML = html;
  let segs = segmentos(tmp);
  if (!segs.some((g) => g.tab || g.br || (g.t && g.t.trim()))) segs = [];   // párrafo vacío (&nbsp; de la vista)
  const baseRPr = rPrBase !== undefined ? rPrBase : rPrDe(wp);
  for (let c = wp.firstChild; c;) { const n = c.nextSibling; if (!(c.nodeType === 1 && c.localName === 'pPr')) wp.removeChild(c); c = n; }
  let run = null, st = null;
  segs.forEach((g) => {
    if (!run || !mismaFmt(st, g.st)) { run = runDe(doc, baseRPr, g.st); st = g.st; wp.appendChild(run); }
    if (g.tab) run.appendChild(doc.createElementNS(W, 'w:tab'));
    else if (g.br) run.appendChild(doc.createElementNS(W, 'w:br'));
    else { const t = doc.createElementNS(W, 'w:t'); t.setAttributeNS(XML, 'xml:space', 'preserve'); t.textContent = g.t; run.appendChild(t); }
  });
}

/* v48 · Alineación de párrafos (izquierda, centro, derecha, justificado). */
const ALINS = [['left', 'Alinear a la izquierda'], ['center', 'Centrar'], ['right', 'Alinear a la derecha'], ['justify', 'Justificar']];
function icoAl(a) { const L = { left: [[2, 14], [2, 10], [2, 14], [2, 8]], center: [[3, 13], [5, 11], [3, 13], [6, 10]], right: [[2, 14], [6, 14], [2, 14], [8, 14]], justify: [[2, 14], [2, 14], [2, 14], [2, 14]] }[a];
  return '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">' + L.map((x, i) => '<line x1="' + x[0] + '" x2="' + x[1] + '" y1="' + (3 + i * 3.4) + '" y2="' + (3 + i * 3.4) + '" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>').join('') + '</svg>'; }
const JC_DE = { left: 'left', start: 'left', center: 'center', right: 'right', end: 'right', justify: 'both' };
function fijaJc(doc, wp, al) {
  const v = JC_DE[al]; if (!wp || !v) return;
  let pp = Array.prototype.find.call(wp.childNodes, (x) => x.localName === 'pPr');
  if (!pp) { pp = doc.createElementNS(W, 'w:pPr'); wp.insertBefore(pp, wp.firstChild); }
  Array.prototype.slice.call(pp.childNodes).forEach((x) => { if (x.localName === 'jc') pp.removeChild(x); });
  const jc = doc.createElementNS(W, 'w:jc'); jc.setAttributeNS(W, 'w:val', v);
  const desp = ['textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange'];
  const ref = Array.prototype.find.call(pp.childNodes, (x) => desp.includes(x.localName)) || null; pp.insertBefore(jc, ref);
}
export function createWordEditor(opts) {
  const tbHost = opts.toolbarHost; const onChange = opts.onChange || (() => {});
  let host = null, scope = '', guardado = null;
  let sucio = false, snap = null, origHtml = new Map(), origTxt = new Map(), firma = '', nCambios = 0, tSnap = 0;
  const tb = document.createElement('div'); tb.className = 'wvTb'; tb.setAttribute('role', 'toolbar'); tb.setAttribute('aria-label', 'Formato del texto de la respuesta');
  tb.innerHTML = '<select class="wvTbFont" title="Fuente" aria-label="Fuente">' + FUENTES.map((f) => '<option' + (f === 'Arial' ? ' selected' : '') + ' style="font-family:\'' + f + '\'">' + f + '</option>').join('') + '</select>' +
    '<select class="wvTbSize" title="Tamaño de letra" aria-label="Tamaño de letra"><option value="" selected>Tamaño</option>' + TAMANOS.map((z) => '<option value="' + z + '">' + String(z).replace('.', ',') + '</option>').join('') + '</select>' +
    '<button type="button" data-cmd="bold" title="Negrilla (Ctrl+N)" aria-label="Negrilla"><b>N</b></button>' +
    '<button type="button" data-cmd="italic" title="Cursiva (Ctrl+K)" aria-label="Cursiva"><i>K</i></button>' +
    '<button type="button" data-cmd="underline" title="Subrayado (Ctrl+S)" aria-label="Subrayado"><u>S</u></button>' +
    '<span class="wvTbAl" role="group" aria-label="Alineación">' + ALINS.map((a) => '<button type="button" data-al="' + a[0] + '" title="' + a[1] + '" aria-label="' + a[1] + '">' + icoAl(a[0]) + '</button>').join('') + '</span>' +
    '<button type="button" data-cmd="hl" class="wvTbHl" title="Resaltar en amarillo / quitar" aria-label="Resaltar en amarillo"><span>ab</span></button>' +
    '<span class="wvTbCol"><button type="button" data-cmd="color" title="Color del texto" aria-label="Color del texto"><span class="a">A</span><span class="bar"></span></button><button type="button" data-cmd="colmenu" class="car" title="Más colores" aria-label="Elegir color" aria-haspopup="true">▾</button>' +
    '<span class="wvTbPal" hidden>' + COLORES.map((c) => '<button type="button" data-col="' + c + '" style="background:' + c + '" title="' + c + '" aria-label="Color ' + c + '"></button>').join('') + '</span></span>';
  tbHost.appendChild(tb);
  const pal = tb.querySelector('.wvTbPal'), barra = tb.querySelector('.wvTbCol .bar'); let colorActual = '#C00000'; barra.style.background = colorActual;
  // raíz editable: el cuerpo de cada página (.wvBd) o un párrafo de tabla
  const editable = (n) => { const e = n && (n.nodeType === 1 ? n : n.parentElement); if (!e || !host || !host.contains(e)) return null; const r = e.closest('[contenteditable="true"]'); return r && host.contains(r) ? r : null; };
  document.addEventListener('selectionchange', () => { const s = getSelection(); if (s && s.rangeCount && editable(s.anchorNode)) guardado = s.getRangeAt(0).cloneRange(); });
  function restaura() { if (!guardado) return null; const p = editable(guardado.startContainer); if (!p) return null; p.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(guardado); return p; }
  const bloquesDe = (h) => { const out = []; h.querySelectorAll('.wvBd').forEach((bd) => { for (let c = bd.firstElementChild; c; c = c.nextElementSibling) out.push(c); }); return out; };
  function cuenta() {
    if (!host) return 0; let n = 0; const vistos = new Set();
    bloquesDe(host).forEach((el) => {
      if (el.tagName === 'TABLE') { el.querySelectorAll('p[data-wp]').forEach((p) => { if (origHtml.has(p.dataset.wp) && p.innerHTML !== origHtml.get(p.dataset.wp)) n++; }); return; }
      const k = el.dataset ? el.dataset.wp : undefined;
      if (k === undefined || vistos.has(k)) { n++; return; } vistos.add(k);
      if (!el.hasAttribute('data-wp-lock') && el.innerHTML !== origHtml.get(k)) n++;
    });
    origHtml.forEach((h, k) => { if (!vistos.has(k) && !host.querySelector('table [data-wp="' + k + '"]')) n++; });
    return n;
  }
  const cuentaAl = () => (host ? host.querySelectorAll('[data-al]').length : 0);
  function guarda() { if (!host) return; snap = { firma, pags: Array.prototype.map.call(host.querySelectorAll('.wvBd'), (bd) => bd.innerHTML) }; nCambios = cuenta() + cuentaAl(); sucio = nCambios > 0; onChange(nCambios); }
  function marca() { sucio = true; clearTimeout(tSnap); tSnap = setTimeout(guarda, 250); if (!nCambios) { nCambios = 1; onChange(1); } }
  function exec(cmd, val) { const p = restaura(); if (!p) return; document.execCommand('styleWithCSS', false, true); document.execCommand(cmd, false, val); marca(); }
  function bloquesSel(p) {
    const s = getSelection(); if (!s || !s.rangeCount) return [];
    const r = s.getRangeAt(0); const out = [];
    const bloque = (n) => { let e = n && (n.nodeType === 1 ? n : n.parentElement); while (e && e !== p && !(e.parentElement && (e.parentElement.classList.contains('wvBd') || e.parentElement === p) && /^(P|DIV|H[1-6]|LI)$/.test(e.tagName)) && !(e.tagName === 'P' && e.hasAttribute('data-wp'))) e = e.parentElement; return e && e !== p ? e : (p.tagName === 'P' ? p : null); };
    const ini = bloque(r.startContainer), fin = bloque(r.endContainer); if (!ini) return [];
    if (ini === fin || !fin) return [ini];
    const todos = p.tagName === 'P' ? [p] : Array.prototype.filter.call(p.children, (x) => /^(P|DIV|H[1-6]|LI)$/.test(x.tagName));
    let dentro = false; todos.forEach((x) => { if (x === ini) dentro = true; if (dentro) out.push(x); if (x === fin) dentro = false; });
    return out.length ? out : [ini];
  }
  function alinea(al) {
    const p = restaura(); if (!p) return;
    const bs = bloquesSel(p); if (!bs.length) return;
    bs.forEach((b) => { b.style.textAlign = al; b.dataset.al = al; });
    tb.querySelectorAll('[data-al]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.al === al)));
    marca();
  }
  tb.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tb.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.col) { colorActual = b.dataset.col; barra.style.background = colorActual; pal.hidden = true; exec('foreColor', colorActual); return; }
    if (b.dataset.al) { alinea(b.dataset.al); return; }
    const c = b.dataset.cmd; if (c === 'colmenu') { pal.hidden = !pal.hidden; return; }
    if (c === 'color') return exec('foreColor', colorActual);
    if (c === 'hl') { const p = restaura(); if (!p) return; const v = hex(document.queryCommandValue('backColor')); document.execCommand('styleWithCSS', false, true); document.execCommand('hiliteColor', false, v === 'FFFF00' ? 'transparent' : '#FFFF00'); marca(); return; }
    exec(c);
  });
  document.addEventListener('click', (e) => { if (!pal.hidden && !e.target.closest('.wvTbCol')) pal.hidden = true; });
  tb.querySelector('.wvTbFont').addEventListener('change', (e) => exec('fontName', e.target.value));
  tb.querySelector('.wvTbSize').addEventListener('change', (e) => {
    const z = e.target.value; e.target.value = ''; if (!z) return; const p = restaura(); if (!p) return;
    document.execCommand('styleWithCSS', false, true); document.execCommand('fontSize', false, '7');
    p.querySelectorAll('[style*="xxx-large"]').forEach((el) => { el.style.fontSize = z + 'pt'; });
    p.querySelectorAll('font[size="7"]').forEach((el) => { const s = document.createElement('span'); s.style.fontSize = z + 'pt'; while (el.firstChild) s.appendChild(el.firstChild); el.replaceWith(s); });
    marca();
  });
  function engancha(h) {
    if (host === h) return; host = h; h.classList.add('wvEd');
    h.addEventListener('input', (e) => { if (editable(e.target)) marca(); });
    h.addEventListener('keydown', (e) => {
      const r = editable(e.target); if (!r) return;
      // dentro de una celda de tabla Enter es salto de línea; en el cuerpo, Enter crea párrafo y Mayús+Enter salto de línea
      if (e.key === 'Enter' && (e.shiftKey || r.tagName === 'P')) { e.preventDefault(); document.execCommand('insertLineBreak'); marca(); return; }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) { const k = e.key.toLowerCase(); const m = { n: 'bold', b: 'bold', k: 'italic', i: 'italic', s: 'underline', u: 'underline' }[k]; if (m) { e.preventDefault(); document.execCommand('styleWithCSS', false, true); document.execCommand(m); marca(); } }
    });
    h.addEventListener('paste', (e) => {
      const r = editable(e.target); if (!r) return; e.preventDefault(); e.stopPropagation(); const t = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
      const ls = t.replace(/\r\n?/g, '\n').split('\n');
      ls.forEach((l, i) => { if (i) document.execCommand(r.tagName === 'P' ? 'insertLineBreak' : 'insertParagraph'); if (l) document.execCommand('insertText', false, l); }); marca();
    });
    h.addEventListener('drop', (e) => { if (editable(e.target)) e.preventDefault(); });
  }
  const firmaDe = (h) => Array.prototype.map.call(h.querySelectorAll('[data-wp]'), (p) => p.dataset.wp + ':' + (p.hasAttribute('data-wp-lock') ? '#' : textoVisible(p))).join('\u0001');
  function prepara(h) {
    h.querySelectorAll('.wvBd').forEach((bd) => { bd.setAttribute('contenteditable', 'true'); bd.spellcheck = true; });
    // protegido: tablas (sus párrafos de texto sí se editan uno a uno), imágenes, saltos de página, numeración
    h.querySelectorAll('.wvBd table').forEach((t) => t.setAttribute('contenteditable', 'false'));
    h.querySelectorAll('.wvBd table p[data-wp]').forEach((p) => { if (!p.hasAttribute('data-wp-lock')) p.setAttribute('contenteditable', 'true'); });
    h.querySelectorAll('.wvBd p[data-wp-lock], .wvBd img, .wvNum').forEach((p) => p.setAttribute('contenteditable', 'false'));
  }
  return {
    toolbar: tb,
    /* Se llama después de dibujar. Si el documento es el mismo (mismos párrafos y textos), se restauran las ediciones. */
    afterRender(h, key) {
      engancha(h);
      if (key !== undefined && key !== scope) { scope = key; sucio = false; snap = null; nCambios = 0; onChange(0); }
      origHtml = new Map(); origTxt = new Map(); const rep = {};
      h.querySelectorAll('[data-wp]').forEach((p) => { const k = p.dataset.wp; rep[k] = (rep[k] || 0) + 1; if (!origHtml.has(k)) { origHtml.set(k, p.innerHTML); origTxt.set(k, textoVisible(p)); } });
      Object.keys(rep).forEach((k) => { if (rep[k] > 1) h.querySelectorAll('[data-wp="' + k + '"]').forEach((p) => p.setAttribute('data-wp-lock', '')); });
      firma = firmaDe(h); let perdidas = 0;
      if (sucio && snap) {
        const bds = h.querySelectorAll('.wvBd');
        if (snap.firma === firma && bds.length === snap.pags.length) bds.forEach((bd, i) => { bd.innerHTML = snap.pags[i]; });
        else { perdidas = nCambios || 1; sucio = false; snap = null; nCambios = 0; }
      }
      prepara(h); onChange(nCambios); return perdidas;
    },
    /* Solo cuenta como «escribiendo» si esta ventana tiene el foco. */
    isFocused() { return !!(host && document.hasFocus() && document.activeElement && host.contains(document.activeElement) && document.activeElement.isContentEditable); },
    hasEdits() { if (sucio) { clearTimeout(tSnap); guarda(); } return sucio; },
    count() { return nCambios; },
    clear() { sucio = false; snap = null; nCambios = 0; onChange(0); },
    /* Escribe el documento editado en el Word generado. Devuelve el mismo tipo que recibe (Blob o Uint8Array). */
    async apply(input) {
      if (!sucio || !host) return input;
      const Z = window.JSZip; if (!Z) throw new Error('JSZip no está disponible');
      const zip = await Z.loadAsync(input); const f = zip.file('word/document.xml'); if (!f) return input;
      const doc = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
      const body = doc.getElementsByTagNameNS(W, 'body')[0]; const ps = Array.prototype.slice.call(body.getElementsByTagNameNS(W, 'p'));
      // el Word que se genera debe ser el mismo que se editó
      let igual = true; origTxt.forEach((t, k) => { if (igual && (!ps[+k] || textoDocx(ps[+k]) !== t)) igual = false; });
      if (!igual) { console.warn('[editor] el documento cambió; no se aplican las ediciones'); return input; }
      const top = (n) => { while (n && n.parentNode && n.parentNode !== body) n = n.parentNode; return n; };
      const orig = Array.prototype.filter.call(body.childNodes, (n) => n.nodeType === 1 && n.localName !== 'sectPr');
      const sect = Array.prototype.find.call(body.childNodes, (n) => n.nodeType === 1 && n.localName === 'sectPr') || null;
      const pPrDe = (wp) => { const pp = wp && Array.prototype.find.call(wp.childNodes, (x) => x.localName === 'pPr'); if (!pp) return null; const c = pp.cloneNode(true); Array.prototype.slice.call(c.childNodes).forEach((x) => { if (x.localName === 'sectPr' || x.localName === 'pageBreakBefore') c.removeChild(x); }); return c; };
      const nuevo = (modelo, el) => { const p = doc.createElementNS(W, 'w:p'); const pp = pPrDe(modelo); if (pp) p.appendChild(pp); reescribeParrafo(doc, p, el.innerHTML, el.getAttribute('style') || '', rPrDe(modelo)); return p; };
      const out = []; const usados = new Set(); let previo = null;
      bloquesDe(host).forEach((el) => {
        if (el.tagName !== 'P' && el.tagName !== 'DIV') {   // tabla u otro bloque protegido: se conserva el original; se escriben sus párrafos editados
          const q = el.querySelector('[data-wp]'); const t = q ? top(ps[+q.dataset.wp]) : null;
          el.querySelectorAll('p[data-wp]:not([data-wp-lock])').forEach((p) => { const wp = ps[+p.dataset.wp]; if (wp && p.innerHTML !== origHtml.get(p.dataset.wp)) reescribeParrafo(doc, wp, p.innerHTML, p.getAttribute('style') || ''); });
          el.querySelectorAll('p[data-wp][data-al]').forEach((p) => fijaJc(doc, ps[+p.dataset.wp], p.dataset.al));
          if (t && !usados.has(t)) { usados.add(t); out.push(t); }
          return;
        }
        const k = el.dataset.wp; const wp = k !== undefined ? ps[+k] : null;
        if (wp && el.dataset.al) fijaJc(doc, wp, el.dataset.al);
        if (wp && el.hasAttribute('data-wp-lock')) { const t = top(wp); if (!usados.has(t)) { usados.add(t); out.push(t); } previo = wp; return; }
        if (wp && !usados.has(wp)) { usados.add(wp); if (el.innerHTML !== origHtml.get(k)) reescribeParrafo(doc, wp, el.innerHTML, el.getAttribute('style') || ''); out.push(wp); previo = wp; return; }
        const p = nuevo(wp || previo || ps[0], el); if (el.dataset.al) fijaJc(doc, p, el.dataset.al); out.push(p); previo = wp || previo;
      });
      // lo que no se puede borrar desde la vista (tablas, imágenes, saltos de sección/página) se repone en su lugar
      const protegido = (n) => n.localName !== 'p' || n.getElementsByTagNameNS(W, 'sectPr').length || n.getElementsByTagNameNS(W, 'drawing').length || n.getElementsByTagNameNS(W, 'pict').length || Array.prototype.some.call(n.getElementsByTagNameNS(W, 'br'), (b) => (b.getAttributeNS(W, 'type') || b.getAttribute('w:type')) === 'page');
      orig.forEach((n, i) => {
        if (usados.has(n) || !protegido(n)) return;
        let pos = 0; for (let j = i - 1; j >= 0; j--) { const x = out.indexOf(orig[j]); if (x >= 0) { pos = x + 1; break; } }
        out.splice(pos, 0, n); usados.add(n);
      });
      orig.forEach((n) => body.removeChild(n));
      out.forEach((n) => body.insertBefore(n, sect));
      zip.file('word/document.xml', new XMLSerializer().serializeToString(doc));
      const tipo = input instanceof Blob ? 'blob' : 'uint8array';
      return zip.generateAsync({ type: tipo, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
    }
  };
}
