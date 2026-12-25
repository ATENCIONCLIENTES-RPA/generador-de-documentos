/* v72 · Utilidades livianas para los editores de texto (vista de la respuesta y biblioteca de párrafos).
   - quitarResaltado: quita el amarillo solo en lo seleccionado (parte un <mark> o un <span> con fondo si hace falta).
   - cambiarMayusculas: MAYÚSCULAS → minúsculas → Tipo oración, sobre el texto seleccionado.
   - limpiarFormato: quita negrilla, cursiva, subrayado, color y resaltado de lo seleccionado. */
const tieneFondo = (el: Element): boolean => {
  if (el.tagName === 'MARK') return true;
  const st = (el as HTMLElement).style; if (!st) return false;
  const v = (st.backgroundColor || st.background || '').trim().toLowerCase();
  return !!v && v !== 'transparent' && v !== 'initial' && v !== 'inherit' && !/rgba\([^)]*,\s*0\)/.test(v);
};
function desenvuelve(el: HTMLElement): void {
  if (el.tagName === 'MARK') { const p = el.parentNode!; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el); return; }
  el.style.backgroundColor = ''; el.style.background = '';
  if (!el.getAttribute('style')) { el.removeAttribute('style'); if (el.tagName === 'SPAN' && !el.attributes.length) { const p = el.parentNode!; while (el.firstChild) p.insertBefore(el.firstChild, el); p.removeChild(el); } }
}
/* deja dentro de «el» solo la parte comprendida en el rango; lo de antes y después queda en copias con el mismo formato */
function parte(el: HTMLElement, ini: Node, fin: Node): void {
  const doc = el.ownerDocument;
  if (el.contains(ini)) {
    const a = doc.createRange(); a.setStart(el, 0); a.setEndBefore(ini);
    if (!a.collapsed) { const fr = a.extractContents(); if (fr.textContent) { const c = el.cloneNode(false) as HTMLElement; c.appendChild(fr); el.parentNode!.insertBefore(c, el); } }
  }
  if (el.contains(fin)) {
    const b = doc.createRange(); b.setStartAfter(fin); b.setEnd(el, el.childNodes.length);
    if (!b.collapsed) { const fr = b.extractContents(); if (fr.textContent) { const c = el.cloneNode(false) as HTMLElement; c.appendChild(fr); el.parentNode!.insertBefore(c, el.nextSibling); } }
  }
}
export function quitarResaltado(root?: HTMLElement | null): boolean {
  const s = window.getSelection(); if (!s || !s.rangeCount) return false;
  const r = s.getRangeAt(0);
  const base = (n: Node | null): HTMLElement | null => n ? (n.nodeType === 1 ? n as HTMLElement : n.parentElement) : null;
  if (r.collapsed) {   // con el cursor dentro de un resaltado: quita ese resaltado completo
    let e = base(r.startContainer); while (e && e !== root && !tieneFondo(e)) e = e.parentElement;
    if (e && e !== root) { desenvuelve(e); return true; } return false;
  }
  const amb = base(r.commonAncestorContainer); if (!amb) return false;
  const cands: HTMLElement[] = [];
  for (let e: HTMLElement | null = amb; e && e !== root; e = e.parentElement) if (tieneFondo(e)) cands.push(e);
  amb.querySelectorAll('mark,[style*="background"]').forEach(e => { if (r.intersectsNode(e) && tieneFondo(e)) cands.push(e as HTMLElement); });
  if (!cands.length) return false;
  /* marcas de inicio y fin para no perder la selección al partir los elementos */
  const doc = amb.ownerDocument, ini = doc.createElement('i'), fin = doc.createElement('i');
  const rf = r.cloneRange(); rf.collapse(false); rf.insertNode(fin); const ri = r.cloneRange(); ri.collapse(true); ri.insertNode(ini);
  const rango = (): Range => { const x = doc.createRange(); x.setStartAfter(ini); x.setEndBefore(fin); return x; };
  cands.forEach(el => { if (!el.isConnected) return; parte(el, ini, fin); });
  // tras partir, todo lo resaltado que queda dentro de la selección se limpia
  const r2 = rango(); const amb2 = base(r2.commonAncestorContainer) || amb;
  const sel: HTMLElement[] = [];
  for (let e: HTMLElement | null = amb2; e && e !== root; e = e.parentElement) if (tieneFondo(e)) sel.push(e);
  amb2.querySelectorAll('mark,[style*="background"]').forEach(e => { if (r2.intersectsNode(e) && tieneFondo(e)) sel.push(e as HTMLElement); });
  sel.forEach(desenvuelve);
  const fx = rango(); ini.remove(); fin.remove();
  s.removeAllRanges(); s.addRange(fx); return true;
}
export function cambiarMayusculas(): boolean {
  const s = window.getSelection(); if (!s || !s.rangeCount || s.isCollapsed) return false;
  const txt = s.toString(); if (!txt.trim()) return false;
  const may = txt.toLocaleUpperCase('es'), min = txt.toLocaleLowerCase('es');
  const ora = min.replace(/(^\s*|[.!?:]\s+)(\p{L})/gu, (_m, a, b) => a + b.toLocaleUpperCase('es'));
  const nuevo = txt === may ? min : txt === min ? ora : may;
  /* se reemplaza nodo por nodo para conservar negrillas, colores y resaltados */
  const r = s.getRangeAt(0), doc = r.startContainer.ownerDocument!;
  const amb = r.commonAncestorContainer;
  const nodos: Text[] = [];
  if (amb.nodeType === 3) nodos.push(amb as Text);
  else { const w = doc.createTreeWalker(amb, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (r.intersectsNode(n)) nodos.push(n as Text); }
  let i = 0; const conv = nuevo === may ? (t: string) => t.toLocaleUpperCase('es') : (t: string) => t.toLocaleLowerCase('es');
  const sc = r.startContainer, so = r.startOffset, ec = r.endContainer, eo = r.endOffset;
  nodos.forEach(n => {
    const a = n === sc ? so : 0, b = n === ec ? eo : n.data.length; const tr = n.data.slice(a, b);
    let out = conv(tr);
    if (nuevo === ora) { out = ''; for (const ch of tr) { const prev = ora[i]; out += prev !== undefined && prev.toLocaleLowerCase('es') === ch.toLocaleLowerCase('es') ? prev : ch.toLocaleLowerCase('es'); i++; } }
    n.data = n.data.slice(0, a) + out + n.data.slice(b);
  });
  try { const nr = doc.createRange(); nr.setStart(sc, so); nr.setEnd(ec, eo); s.removeAllRanges(); s.addRange(nr); } catch { }
  return true;
}
export function limpiarFormato(root?: HTMLElement | null): boolean {
  const s = window.getSelection(); if (!s || !s.rangeCount || s.isCollapsed) return false;
  try { document.execCommand('removeFormat'); } catch { }
  quitarResaltado(root); return true;
}
