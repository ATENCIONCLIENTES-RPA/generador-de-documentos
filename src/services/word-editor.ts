/* eslint-disable @typescript-eslint/ban-ts-comment */
// @ts-nocheck
/* Editor sobre la vista fiel del Word.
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
function reescribeParrafo(doc, wp, html, pStyle) {
  const tmp = document.createElement('p'); tmp.setAttribute('style', pStyle || ''); tmp.innerHTML = html;
  const segs = segmentos(tmp);
  const r0 = wp.getElementsByTagNameNS(W, 'r')[0]; const baseRPr = r0 ? Array.prototype.find.call(r0.childNodes, (x) => x.localName === 'rPr') || null : null;
  for (let c = wp.firstChild; c;) { const n = c.nextSibling; if (!(c.nodeType === 1 && c.localName === 'pPr')) wp.removeChild(c); c = n; }
  let run = null, st = null;
  segs.forEach((g) => {
    if (!run || !mismaFmt(st, g.st)) { run = runDe(doc, baseRPr, g.st); st = g.st; wp.appendChild(run); }
    if (g.tab) run.appendChild(doc.createElementNS(W, 'w:tab'));
    else if (g.br) run.appendChild(doc.createElementNS(W, 'w:br'));
    else { const t = doc.createElementNS(W, 'w:t'); t.setAttributeNS(XML, 'xml:space', 'preserve'); t.textContent = g.t; run.appendChild(t); }
  });
}

export function createWordEditor(opts) {
  const tbHost = opts.toolbarHost; const onChange = opts.onChange || (() => {});
  let host = null, scope = '', guardado = null;
  const edits = new Map(); // idx → { orig, html, style }
  const tb = document.createElement('div'); tb.className = 'wvTb'; tb.setAttribute('role', 'toolbar'); tb.setAttribute('aria-label', 'Formato del texto de la respuesta');
  tb.innerHTML = '<select class="wvTbFont" title="Fuente" aria-label="Fuente">' + FUENTES.map((f) => '<option' + (f === 'Arial' ? ' selected' : '') + ' style="font-family:\'' + f + '\'">' + f + '</option>').join('') + '</select>' +
    '<select class="wvTbSize" title="Tamaño de letra" aria-label="Tamaño de letra"><option value="" selected>Tamaño</option>' + TAMANOS.map((z) => '<option value="' + z + '">' + String(z).replace('.', ',') + '</option>').join('') + '</select>' +
    '<button type="button" data-cmd="bold" title="Negrilla (Ctrl+N)" aria-label="Negrilla"><b>N</b></button>' +
    '<button type="button" data-cmd="italic" title="Cursiva (Ctrl+K)" aria-label="Cursiva"><i>K</i></button>' +
    '<button type="button" data-cmd="underline" title="Subrayado (Ctrl+S)" aria-label="Subrayado"><u>S</u></button>' +
    '<button type="button" data-cmd="hl" class="wvTbHl" title="Resaltar en amarillo / quitar" aria-label="Resaltar en amarillo"><span>ab</span></button>' +
    '<span class="wvTbCol"><button type="button" data-cmd="color" title="Color del texto" aria-label="Color del texto"><span class="a">A</span><span class="bar"></span></button><button type="button" data-cmd="colmenu" class="car" title="Más colores" aria-label="Elegir color" aria-haspopup="true">▾</button>' +
    '<span class="wvTbPal" hidden>' + COLORES.map((c) => '<button type="button" data-col="' + c + '" style="background:' + c + '" title="' + c + '" aria-label="Color ' + c + '"></button>').join('') + '</span></span>';
  tbHost.appendChild(tb);
  const pal = tb.querySelector('.wvTbPal'), barra = tb.querySelector('.wvTbCol .bar'); let colorActual = '#C00000'; barra.style.background = colorActual;
  const editable = (n) => { const e = n && (n.nodeType === 1 ? n : n.parentElement); return e && host && host.contains(e) ? e.closest('p[data-wp][contenteditable="true"]') : null; };
  document.addEventListener('selectionchange', () => { const s = getSelection(); if (s && s.rangeCount && editable(s.anchorNode)) guardado = s.getRangeAt(0).cloneRange(); });
  function restaura() { if (!guardado) return null; const p = editable(guardado.startContainer); if (!p) return null; p.focus({ preventScroll: true }); const s = getSelection(); s.removeAllRanges(); s.addRange(guardado); return p; }
  function marca(p) {
    if (!p) return; const idx = +p.dataset.wp; const prev = edits.get(idx);
    edits.set(idx, { orig: prev ? prev.orig : p.dataset.orig || '', html: p.innerHTML, style: p.getAttribute('style') || '' }); onChange(edits.size);
  }
  function exec(cmd, val) {
    const p = restaura(); if (!p) return; document.execCommand('styleWithCSS', false, true); document.execCommand(cmd, false, val); marca(p);
  }
  tb.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
  tb.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.col) { colorActual = b.dataset.col; barra.style.background = colorActual; pal.hidden = true; exec('foreColor', colorActual); return; }
    const c = b.dataset.cmd; if (c === 'colmenu') { pal.hidden = !pal.hidden; return; }
    if (c === 'color') return exec('foreColor', colorActual);
    if (c === 'hl') { const p = restaura(); if (!p) return; const v = hex(document.queryCommandValue('backColor')); document.execCommand('styleWithCSS', false, true); document.execCommand('hiliteColor', false, v === 'FFFF00' ? 'transparent' : '#FFFF00'); marca(p); return; }
    exec(c);
  });
  document.addEventListener('click', (e) => { if (!pal.hidden && !e.target.closest('.wvTbCol')) pal.hidden = true; });
  tb.querySelector('.wvTbFont').addEventListener('change', (e) => exec('fontName', e.target.value));
  tb.querySelector('.wvTbSize').addEventListener('change', (e) => {
    const z = e.target.value; e.target.value = ''; if (!z) return; const p = restaura(); if (!p) return;
    document.execCommand('styleWithCSS', false, true); document.execCommand('fontSize', false, '7');
    p.querySelectorAll('[style*="xxx-large"]').forEach((el) => { el.style.fontSize = z + 'pt'; });
    p.querySelectorAll('font[size="7"]').forEach((el) => { const s = document.createElement('span'); s.style.fontSize = z + 'pt'; while (el.firstChild) s.appendChild(el.firstChild); el.replaceWith(s); });
    marca(p);
  });
  function engancha(h) {
    if (host === h) return; host = h; h.classList.add('wvEd');
    h.addEventListener('input', (e) => { const p = editable(e.target); if (p) marca(p); });
    h.addEventListener('keydown', (e) => {
      if (!editable(e.target)) return;
      if (e.key === 'Enter') { e.preventDefault(); document.execCommand('insertLineBreak'); return; }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) { const k = e.key.toLowerCase(); const m = { n: 'bold', b: 'bold', k: 'italic', i: 'italic', s: 'underline', u: 'underline' }[k]; if (m) { e.preventDefault(); document.execCommand('styleWithCSS', false, true); document.execCommand(m); marca(editable(e.target)); } }
    });
    h.addEventListener('paste', (e) => { if (!editable(e.target)) return; e.preventDefault(); e.stopPropagation(); const t = (e.clipboardData && e.clipboardData.getData('text/plain')) || ''; document.execCommand('insertText', false, t.replace(/\r?\n/g, ' ')); });
    h.addEventListener('drop', (e) => { if (editable(e.target)) e.preventDefault(); });
  }
  return {
    toolbar: tb,
    /* Se llama después de dibujar: prepara los párrafos y reaplica lo editado. key = caso + plantilla. */
    afterRender(h, key) {
      engancha(h);
      if (key !== undefined && key !== scope) { scope = key; edits.clear(); onChange(0); }
      const grupos = {}; h.querySelectorAll('p[data-wp]').forEach((p) => { (grupos[p.dataset.wp] = grupos[p.dataset.wp] || []).push(p); });
      let perdidas = 0;
      Object.keys(grupos).forEach((k) => {
        const ps = grupos[k]; const p = ps[0];
        if (ps.length > 1 || p.hasAttribute('data-wp-lock')) { ps.forEach((x) => x.setAttribute('contenteditable', 'false')); if (edits.has(+k)) { edits.delete(+k); perdidas++; } return; }
        const orig = textoVisible(p); p.dataset.orig = orig; p.setAttribute('contenteditable', 'true'); p.spellcheck = true;
        p.querySelectorAll('.wvNum').forEach((n) => n.setAttribute('contenteditable', 'false'));
        const e = edits.get(+k); if (e) { if (e.orig === orig) p.innerHTML = e.html; else { edits.delete(+k); perdidas++; } }
      });
      edits.forEach((e, k) => { if (!grupos[k]) { edits.delete(k); perdidas++; } });
      onChange(edits.size); return perdidas;
    },
    /* Solo cuenta como «escribiendo» si esta ventana tiene el foco: dentro de un marco, activeElement
       sigue apuntando al último párrafo aunque el usuario ya esté trabajando en la ventana principal. */
    isFocused() { return !!(host && document.hasFocus() && document.activeElement && host.contains(document.activeElement) && document.activeElement.isContentEditable); },
    hasEdits() { return edits.size > 0; },
    count() { return edits.size; },
    clear() { edits.clear(); onChange(0); },
    /* Escribe las ediciones en el Word generado. Devuelve el mismo tipo que recibe (Blob o Uint8Array). */
    async apply(input) {
      if (!edits.size) return input;
      const Z = window.JSZip; if (!Z) throw new Error('JSZip no está disponible');
      const zip = await Z.loadAsync(input); const f = zip.file('word/document.xml'); if (!f) return input;
      const doc = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
      const body = doc.getElementsByTagNameNS(W, 'body')[0]; const ps = body.getElementsByTagNameNS(W, 'p');
      let n = 0; edits.forEach((e, idx) => { const wp = ps[idx]; if (!wp || textoDocx(wp) !== e.orig) return; reescribeParrafo(doc, wp, e.html, e.style); n++; });
      if (!n) return input;
      zip.file('word/document.xml', new XMLSerializer().serializeToString(doc));
      const tipo = input instanceof Blob ? 'blob' : 'uint8array';
      return zip.generateAsync({ type: tipo, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
    }
  };
}
