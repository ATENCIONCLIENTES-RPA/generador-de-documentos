// @ts-nocheck
/* Las imágenes (logo, firma, encabezados) se repiten en cada vista previa: se reutiliza su conversión. */
const IMG_CACHE = new Map();
export async function renderWordPages(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const Z = (window as unknown as { JSZip?: any }).JSZip;
  if (!Z) throw new Error('JSZip no está disponible para dibujar el documento.');
  const zip = await Z.loadAsync(bytes);
    const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const P = (x) => new DOMParser().parseFromString(x, 'application/xml');
    const rd = async (n) => { const f = zip.file(n); return f ? await f.async('string') : null; };
    const doc = P(await rd('word/document.xml')); const stX = await rd('word/styles.xml'); const st = stX ? P(stX) : null;
    const numX = await rd('word/numbering.xml'); const nb = numX ? P(numX) : null;
    const ch = (n, name) => { if (!n) return null; for (let c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.localName === name) return c; return null; };
    const chs = (n, name) => { const o = []; if (!n) return o; for (let c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && (!name || c.localName === name)) o.push(c); return o; };
    const at = (n, a) => (n ? n.getAttributeNS(W, a) || n.getAttribute('w:' + a) : null);
    const on = (n) => !!n && !/^(0|false|off|none)$/.test(at(n, 'val') || '');
    const esc2 = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    // imágenes
    const media = {}; const relsOf = async (part) => { const x = await rd(part.replace(/([^/]+)$/, '_rels/$1.rels')); const m = {}; if (!x) return m; P(x).querySelectorAll('Relationship').forEach((r) => { m[r.getAttribute('Id')] = r.getAttribute('Target'); }); return m; };
    const imgUrl = async (part, rid, rels) => { const tg = rels[rid]; if (!tg) return null; const path = tg.startsWith('/') ? tg.slice(1) : 'word/' + tg.replace(/^\.\//, ''); if (media[path]) return media[path]; const f = zip.file(path); if (!f) return null; const ext = (path.split('.').pop() || 'png').toLowerCase(); const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : ext === 'gif' ? 'image/gif' : ext === 'emf' || ext === 'wmf' ? null : 'image/' + ext; if (!mime) return null; const ck = f._data && f._data.crc32 != null ? path + ':' + f._data.crc32 + ':' + f._data.uncompressedSize : null; if (ck && IMG_CACHE.has(ck)) { media[path] = IMG_CACHE.get(ck); return media[path]; } media[path] = 'data:' + mime + ';base64,' + await f.async('base64'); if (ck) { IMG_CACHE.set(ck, media[path]); if (IMG_CACHE.size > 24) IMG_CACHE.delete(IMG_CACHE.keys().next().value); } return media[path]; };
    // estilos
    const stl = {}; let defR = null, defP = null;
    if (st) { Array.prototype.forEach.call(st.getElementsByTagNameNS(W, 'style'), (s) => { stl[at(s, 'styleId')] = s; }); const dd = st.getElementsByTagNameNS(W, 'docDefaults')[0]; if (dd) { defR = ch(ch(dd, 'rPrDefault'), 'rPr'); defP = ch(ch(dd, 'pPrDefault'), 'pPr'); } }
    const cadena = (id) => { const out = []; let g = 0; while (id && stl[id] && g++ < 12) { out.unshift(stl[id]); id = at(ch(stl[id], 'basedOn'), 'val'); } return out; };
    const tw = (v) => (v ? (+v / 20) : 0); // twips → pt
    function rProps(lista) { // lista de rPr en orden de menor a mayor prioridad
      const o = {}; lista.forEach((rp) => { if (!rp) return; chs(rp).forEach((e) => { const n = e.localName, v = at(e, 'val');
        if (n === 'b') o.b = on(e); else if (n === 'i') o.i = on(e); else if (n === 'u') o.u = v && v !== 'none'; else if (n === 'strike') o.s = on(e);
        else if (n === 'sz') o.sz = +v / 2; else if (n === 'color') o.c = v && v !== 'auto' ? '#' + v : null; else if (n === 'highlight') o.h = v && v !== 'none' ? v : null;
        else if (n === 'shd') { const f = at(e, 'fill'); if (f && f !== 'auto' && !o.h) o.bg = '#' + f; } else if (n === 'vertAlign') o.va = v; else if (n === 'caps') o.caps = on(e); else if (n === 'vanish') o.hid = on(e); }); });
      return o;
    }
    const HL = { yellow: '#FFFF00', green: '#00FF00', cyan: '#00FFFF', magenta: '#FF00FF', lightGray: '#D3D3D3', darkGray: '#A9A9A9', red: '#FF0000', blue: '#0000FF' };
    const rCss = (o) => { let c = ''; if (o.b) c += 'font-weight:700;'; if (o.i) c += 'font-style:italic;'; if (o.u || o.s) c += 'text-decoration:' + (o.u ? 'underline ' : '') + (o.s ? 'line-through' : '') + ';'; if (o.sz) c += 'font-size:' + o.sz + 'pt;'; if (o.c) c += 'color:' + o.c + ';'; if (o.h) c += 'background:' + (HL[o.h] || '#FFFF00') + ';'; else if (o.bg) c += 'background:' + o.bg + ';'; if (o.va === 'superscript') c += 'vertical-align:super;font-size:smaller;'; if (o.va === 'subscript') c += 'vertical-align:sub;font-size:smaller;'; if (o.caps) c += 'text-transform:uppercase;'; return c; };
    function pProps(pPr) {
      const sid = at(ch(pPr, 'pStyle'), 'val'); const ch2 = cadena(sid || 'Normal'); const o = { jc: null, sb: null, sa: null, line: null, rule: null, l: 0, r: 0, fi: 0, hg: 0, rPrs: ch2.map((s) => ch(s, 'rPr')) };
      [defP].concat(ch2.map((s) => ch(s, 'pPr'))).concat([pPr]).forEach((pp) => { if (!pp) return;
        const j = ch(pp, 'jc'); if (j) o.jc = at(j, 'val');
        const sp = ch(pp, 'spacing'); if (sp) { if (at(sp, 'before') !== null && at(sp, 'before') !== '') o.sb = tw(at(sp, 'before')); if (at(sp, 'after') !== null && at(sp, 'after') !== '') o.sa = tw(at(sp, 'after')); if (at(sp, 'line')) { o.line = +at(sp, 'line'); o.rule = at(sp, 'lineRule') || 'auto'; } if (at(sp, 'beforeAutospacing') === '1') o.sb = 14; if (at(sp, 'afterAutospacing') === '1') o.sa = 14; }
        const ind = ch(pp, 'ind'); if (ind) { const L = at(ind, 'left') || at(ind, 'start'), Rr = at(ind, 'right') || at(ind, 'end'); if (L) o.l = tw(L); if (Rr) o.r = tw(Rr); if (at(ind, 'firstLine')) { o.fi = tw(at(ind, 'firstLine')); o.hg = 0; } if (at(ind, 'hanging')) { o.hg = tw(at(ind, 'hanging')); o.fi = 0; } }
        const np = ch(pp, 'numPr'); if (np) o.num = { id: at(ch(np, 'numId'), 'val'), lvl: +(at(ch(np, 'ilvl'), 'val') || 0) };
      });
      return o;
    }
    // numeración (viñetas y listas)
    const cont = {};
    function numInfo(n) {
      if (!nb || !n || !n.id || n.id === '0') return null;
      const num = Array.prototype.find.call(nb.getElementsByTagNameNS(W, 'num'), (x) => at(x, 'numId') === n.id); if (!num) return null;
      const aid = at(ch(num, 'abstractNumId'), 'val'); const abs = Array.prototype.find.call(nb.getElementsByTagNameNS(W, 'abstractNum'), (x) => at(x, 'abstractNumId') === aid); if (!abs) return null;
      const lvl = chs(abs, 'lvl').find((x) => +at(x, 'ilvl') === n.lvl); if (!lvl) return null;
      const fmt = at(ch(lvl, 'numFmt'), 'val'); const txt = at(ch(lvl, 'lvlText'), 'val') || ''; const ind = ch(ch(lvl, 'pPr'), 'ind');
      const k = n.id + ':' + n.lvl; cont[k] = (cont[k] || 0) + 1; Object.keys(cont).forEach((q) => { const [i2, l2] = q.split(':'); if (i2 === n.id && +l2 > n.lvl) delete cont[q]; });
      let lab; if (fmt === 'bullet') lab = /[\uF0B7\u2022·]/.test(txt) || !txt.trim() ? '•' : /[\uF0A7\uF0FC]/.test(txt) ? '▪' : /o/.test(txt) ? '◦' : '•';
      else { const c = cont[k]; const v = fmt === 'lowerLetter' ? String.fromCharCode(96 + c) : fmt === 'upperLetter' ? String.fromCharCode(64 + c) : fmt === 'lowerRoman' ? ['i','ii','iii','iv','v','vi','vii','viii','ix','x'][c - 1] || c : fmt === 'upperRoman' ? ['I','II','III','IV','V','VI','VII','VIII','IX','X'][c - 1] || c : c; lab = txt.replace(/%\d/, v); }
      return { lab, l: ind ? tw(at(ind, 'left') || at(ind, 'start')) : 36, hg: ind ? tw(at(ind, 'hanging')) : 18 };
    }
    async function runsHtml(pEl, po, part, rels) {
      let h = ''; const base = [defR].concat(po.rPrs);
      const walk = async (n) => {
        for (let c = n.firstChild; c; c = c.nextSibling) {
          if (c.nodeType !== 1) continue; const ln = c.localName;
          if (ln === 'r') {
            const rp = ch(c, 'rPr'); const rs = at(ch(rp, 'rStyle'), 'val'); const o = rProps(base.concat(cadena(rs).map((s) => ch(s, 'rPr'))).concat([rp])); if (o.hid) continue;
            let inner = '';
            for (let e = c.firstChild; e; e = e.nextSibling) { if (e.nodeType !== 1) continue; const k = e.localName;
              if (k === 't') inner += esc2(e.textContent).replace(/ {2}/g, ' &nbsp;');
              else if (k === 'tab') inner += '<span class="wvTab"></span>';
              else if (k === 'br') inner += at(e, 'type') === 'page' ? '\u0000PB\u0000' : '<br>';
              else if (k === 'drawing' || k === 'pict') { const bl = e.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main', 'blip')[0]; const im = e.getElementsByTagNameNS('urn:schemas-microsoft-com:vml', 'imagedata')[0]; const rid = bl ? bl.getAttributeNS(R, 'embed') : im ? im.getAttributeNS(R, 'id') : null; const ex = e.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', 'extent')[0]; const u = rid ? await imgUrl(part, rid, rels) : null; if (u) { const wpx = ex ? Math.round(+ex.getAttribute('cx') / 9525) : null; const hpx = ex ? Math.round(+ex.getAttribute('cy') / 9525) : null; inner += '<img src="' + u + '" alt=""' + (wpx ? ' style="width:' + wpx + 'px;height:' + hpx + 'px"' : '') + '>'; } }
              else if (k === 'sym') inner += '•';
            }
            if (inner) { const css = rCss(o); const y = o.h === 'yellow'; h += y ? '<mark style="' + css + '">' + inner + '</mark>' : css ? '<span style="' + css + '">' + inner + '</span>' : inner; }
          } else if (ln === 'hyperlink' || ln === 'ins' || ln === 'smartTag' || ln === 'fldSimple' || ln === 'sdt' || ln === 'sdtContent' || ln === 'customXml') await walk(c);
        }
      };
      await walk(pEl); return h;
    }
    let pIdx = null; // w:p del cuerpo → posición (para el editor)
    const BLOQ = ['drawing', 'pict', 'object', 'fldChar', 'fldSimple', 'instrText', 'hyperlink', 'sdt', 'footnoteReference', 'endnoteReference', 'commentReference'];
    async function paraHtml(p, part, rels) {
      const po = pProps(ch(p, 'pPr')); const ni = po.num ? numInfo(po.num) : null;
      let l = po.l, fi = po.fi - po.hg; if (ni) { if (!po.l) l = ni.l; if (!po.hg && !po.fi) fi = -ni.hg; }
      let css = 'margin:' + (po.sb || 0) + 'pt ' + po.r + 'pt ' + (po.sa === null ? 8 : po.sa) + 'pt ' + l + 'pt;';
      if (fi) css += 'text-indent:' + fi + 'pt;';
      const jc = po.jc === 'both' || po.jc === 'distribute' ? 'justify' : po.jc === 'center' ? 'center' : po.jc === 'right' || po.jc === 'end' ? 'right' : 'left'; css += 'text-align:' + jc + ';';
      if (po.line) css += po.rule === 'auto' ? 'line-height:' + (po.line / 240 * 1.15).toFixed(2) + ';' : 'line-height:' + tw(po.line) + 'pt;';
      const base = rProps([defR].concat(po.rPrs)); if (base.sz) css += 'font-size:' + base.sz + 'pt;';
      let inner = await runsHtml(p, po, part, rels);
      if (ni) inner = '<span class="wvNum" style="' + (fi < 0 ? 'display:inline-block;min-width:' + (-fi) + 'pt;text-indent:0' : '') + '">' + esc2(ni.lab) + '</span>' + inner;
      const parts = inner.split('\u0000PB\u0000');
      const ppr = ch(p, 'pPr'); const antes = on(ch(ppr, 'pageBreakBefore')) ? '\u0001PAGE\u0001' : ''; const despues = ch(ppr, 'sectPr') ? '\u0001PAGE\u0001' : '';
      let wa = ''; const ix = pIdx ? pIdx.get(p) : undefined;
      if (ix !== undefined) { wa = ' data-wp="' + ix + '"'; if (parts.length > 1 || BLOQ.some((t) => p.getElementsByTagNameNS(W, t).length)) wa += ' data-wp-lock'; }
      return antes + parts.map((x, i) => (i ? '\u0001PAGE\u0001' : '') + '<p' + wa + ' style="' + css + '">' + (x || '&nbsp;') + '</p>').join('') + despues;
    }
    const TBL_AZUL = /cuadr[ií]cula4|GridTable4|Grid Table 4|nfasis1/i;
    async function tblHtml(t, part, rels) {
      const tp = ch(t, 'tblPr'); const sid = at(ch(tp, 'tblStyle'), 'val') || ''; const azul = TBL_AZUL.test(sid) || TBL_AZUL.test(at(ch(stl[sid], 'name'), 'val') || '');
      const jc = at(ch(tp, 'jc'), 'val'); const look = ch(tp, 'tblLook'); const firstRow = !look || at(look, 'firstRow') !== '0' && !/^0...$/.test(at(look, 'val') || '');
      const rows = chs(t, 'tr'); const grid = []; // vMerge → rowspan
      rows.forEach((tr, ri) => { let col = 0; grid[ri] = []; chs(tr, 'tc').forEach((tc) => { const pr = ch(tc, 'tcPr'); const sp = +(at(ch(pr, 'gridSpan'), 'val') || 1); const vm = ch(pr, 'vMerge'); grid[ri].push({ tc, col, sp, vm: vm ? (at(vm, 'val') === 'restart' ? 'r' : 'c') : null }); col += sp; }); });
      let h = '<table class="wvT' + (azul ? ' az' : '') + '" style="' + (jc === 'center' ? 'margin-left:auto;margin-right:auto;' : '') + '">';
      for (let ri = 0; ri < rows.length; ri++) {
        const hdr = azul && firstRow && ri === 0; h += '<tr>';
        for (const c of grid[ri]) {
          if (c.vm === 'c') continue; let rs = 1; if (c.vm === 'r') { for (let k = ri + 1; k < rows.length; k++) { const n = grid[k].find((x) => x.col === c.col); if (n && n.vm === 'c') rs++; else break; } }
          const pr = ch(c.tc, 'tcPr'); const shd = ch(pr, 'shd'); const fill = shd ? at(shd, 'fill') : null; const wd = ch(pr, 'tcW');
          let css = ''; if (fill && fill !== 'auto') css += 'background:#' + fill + ';'; if (wd && at(wd, 'type') === 'dxa') css += 'width:' + tw(at(wd, 'w')) + 'pt;';
          const va = at(ch(pr, 'vAlign'), 'val'); if (va) css += 'vertical-align:' + (va === 'center' ? 'middle' : va) + ';';
          let inner = ''; for (const k of chs(c.tc)) { if (k.localName === 'p') inner += await paraHtml(k, part, rels); else if (k.localName === 'tbl') inner += await tblHtml(k, part, rels); }
          h += '<' + (hdr ? 'th' : 'td') + (c.sp > 1 ? ' colspan="' + c.sp + '"' : '') + (rs > 1 ? ' rowspan="' + rs + '"' : '') + (azul && !hdr && ri % 2 === 1 && !fill ? ' class="bd"' : '') + (css ? ' style="' + css + '"' : '') + '>' + inner.replace(/\u0001PAGE\u0001/g, '') + '</' + (hdr ? 'th' : 'td') + '>';
        }
        h += '</tr>';
      }
      return h + '</table>';
    }
    async function bloques(parent, part, rels) { let h = ''; for (const n of chs(parent)) { if (n.localName === 'p') h += await paraHtml(n, part, rels); else if (n.localName === 'tbl') h += await tblHtml(n, part, rels); else if (n.localName === 'sdt') h += await bloques(ch(n, 'sdtContent'), part, rels); } return h; }
    const body = doc.getElementsByTagNameNS(W, 'body')[0]; const sect = ch(body, 'sectPr');
    pIdx = new Map(); { const todos = body.getElementsByTagNameNS(W, 'p'); for (let i = 0; i < todos.length; i++) pIdx.set(todos[i], i); }
    const pgSz = ch(sect, 'pgSz'), pgMar = ch(sect, 'pgMar'); const px = (v, d) => Math.round((v ? +v : d) / 1440 * 96);
    const pw = px(at(pgSz, 'w'), 12240), ph = px(at(pgSz, 'h'), 15840); const mt = px(at(pgMar, 'top'), 1440), mb = px(at(pgMar, 'bottom'), 1440), ml = px(at(pgMar, 'left'), 1440), mr = px(at(pgMar, 'right'), 1440), mh = px(at(pgMar, 'header'), 708);
    const drels = await relsOf('word/document.xml');
    // encabezados: primera página (si titlePg) y las demás
    const hdrDe = async (tipo) => { const ref = chs(sect, 'headerReference').find((x) => at(x, 'type') === tipo); if (!ref) return ''; const tg = drels[ref.getAttributeNS(R, 'id')]; if (!tg) return ''; const part = 'word/' + tg.replace(/^\/?word\//, ''); const x = await rd(part); if (!x) return ''; const hd = P(x); return await bloques(hd.documentElement, part, await relsOf(part)); };
    const titlePg = !!ch(sect, 'titlePg'); const hFirst = titlePg ? await hdrDe('first') : await hdrDe('default'); const hDef = await hdrDe('default');
    const cuerpo = await bloques(body, 'word/document.xml', drels);
    const pags = cuerpo.split('\u0001PAGE\u0001');
    const defSz = rProps([defR].concat(cadena('Normal').map((s) => ch(s, 'rPr')))).sz || 11;
    return pags.map((c, i) => '<div class="wvPg" data-w="' + pw + '" style="width:' + pw + 'px;min-height:' + ph + 'px;padding:' + mh + 'px ' + mr + 'px ' + mb + 'px ' + ml + 'px;font-size:' + defSz + 'pt">' +
      '<div class="wvHd" style="min-height:' + Math.max(0, mt - mh) + 'px">' + (i === 0 ? hFirst : hDef) + '</div><div class="wvBd">' + c + '</div></div>').join('');
}

export function fitWordPages(host: HTMLElement): void {
  const width = host.clientWidth || 1;
  host.querySelectorAll<HTMLElement>('.wvPg').forEach((page) => {
    const pageWidth = Number(page.dataset.w) || 816;
    page.style.zoom = String(Math.min(1, (width - 4) / pageWidth));
  });
}