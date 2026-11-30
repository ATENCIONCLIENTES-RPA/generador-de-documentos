/* Atajos del DOM. La aplicación vive dentro de un Shadow DOM: las consultas
   se hacen contra la raíz que indique `setRoot` (el ShadowRoot del overlay). */
let ROOT = null;
const raiz = () => ROOT || document;
const $ = id => raiz().getElementById(id);
const $$ = sel => raiz().querySelectorAll(sel);
const qs = sel => raiz().querySelector(sel);
const setRoot = root => { ROOT = root; };
const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export { $, $$, qs, esc, setRoot };
