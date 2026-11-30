/* Reutiliza el JSZip que ya distribuye el proyecto (public/vendor/jszip.min.js).
   El script se carga en modules/documentos.html antes de este módulo. */
const g = typeof window !== 'undefined' ? window : globalThis;
export default g.JSZip;
