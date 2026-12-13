// Creador de plantillas: el contenido protegido se descarga solo al abrir el creador.
let fuente = null;
export async function cvSrc() {
  if (fuente === null) {
    const mod = await import('./assets/creador.b64.txt?raw');
    fuente = mod.default;
  }
  return fuente;
}
