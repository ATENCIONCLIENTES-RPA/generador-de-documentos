/* v67 · Copia de los datos del Asistente en el DISCO del equipo (a prueba de «borrar cookies y datos del sitio»).

   Cuando la aplicación se abre con INICIAR.bat (servidor de Vite) este complemento publica un punto de acceso local:
       GET  /__ad/datos   → devuelve el paquete guardado (204 si todavía no hay)
       PUT  /__ad/datos   → guarda el paquete (perfil, firma, rutas, notas…)
   El archivo queda en la carpeta personal del usuario de Windows (fuera de la carpeta del aplicativo, así sobrevive a las nuevas versiones):
       C:\Users\<usuario>\AsistenteDocumental\datos\asistente_documental_datos.json   (más una copia .bak del guardado anterior)
   Se puede cambiar la carpeta con la variable de entorno AD_DATOS_DIR.
   Así el navegador puede limpiar sus datos todos los días y al abrir la aplicación el perfil y la firma se recuperan solos.

   Seguridad: solo atiende peticiones que vengan de este mismo equipo (localhost o la IP propia del equipo). Los demás equipos de la
   red que usen la aplicación por la URL de red NO pueden leer ni escribir este archivo (siguen usando el almacenamiento de su navegador).
   Sin dependencias: solo módulos de Node. En la versión publicada (vite build / GitHub Pages) este punto de acceso no existe y la
   aplicación sigue funcionando igual con el almacenamiento del navegador. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

const RUTA = '/__ad/datos';
const ARCHIVO = 'asistente_documental_datos.json';
const MAX_BYTES = 80 * 1024 * 1024;

function carpetaDatos(): string {
  const env = process.env.AD_DATOS_DIR;
  return env && env.trim() ? path.resolve(env.trim()) : path.join(os.homedir(), 'AsistenteDocumental', 'datos');
}

function direccionesPropias(): Set<string> {
  const s = new Set<string>(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
  const ifs = os.networkInterfaces();
  Object.keys(ifs).forEach(n => (ifs[n] || []).forEach(i => { s.add(i.address); s.add('::ffff:' + i.address); }));
  return s;
}

function esLocal(req: IncomingMessage): boolean {
  const ra = req.socket && req.socket.remoteAddress;
  return !!ra && direccionesPropias().has(ra);
}

function responde(res: ServerResponse, codigo: number, cuerpo?: string, extra: Record<string, string> = {}): void {
  res.statusCode = codigo;
  res.setHeader('x-ad-store', '1');
  res.setHeader('x-ad-path', encodeURIComponent(path.join(carpetaDatos(), ARCHIVO)));
  res.setHeader('cache-control', 'no-store');
  Object.keys(extra).forEach(k => res.setHeader(k, extra[k]));
  res.end(cuerpo);
}

function leeCuerpo(req: IncomingMessage): Promise<Buffer | null> {
  return new Promise(resolve => {
    const trozos: Buffer[] = []; let n = 0; let corto = false;
    req.on('data', (c: Buffer) => { n += c.length; if (n > MAX_BYTES) { corto = true; return; } trozos.push(c); });
    req.on('end', () => resolve(corto ? null : Buffer.concat(trozos)));
    req.on('error', () => resolve(null));
  });
}

function manejador(req: IncomingMessage, res: ServerResponse, siguiente: () => void): void {
  const url = (req.url || '').split('?')[0];
  if (url !== RUTA) { siguiente(); return; }
  if (!esLocal(req)) { responde(res, 403, 'Solo disponible desde este equipo'); return; }
  const dir = carpetaDatos(), archivo = path.join(dir, ARCHIVO);
  const metodo = (req.method || 'GET').toUpperCase();
  try {
    if (metodo === 'GET') {
      if (!fs.existsSync(archivo)) { responde(res, 204); return; }
      responde(res, 200, fs.readFileSync(archivo, 'utf8'), { 'content-type': 'application/json; charset=utf-8' });
      return;
    }
    if (metodo === 'PUT' || metodo === 'POST') {
      void leeCuerpo(req).then(buf => {
        try {
          if (!buf) { responde(res, 413, 'Paquete demasiado grande'); return; }
          const texto = buf.toString('utf8');
          const j = JSON.parse(texto) as { datos?: unknown };
          if (!j || typeof j !== 'object' || typeof j.datos !== 'object' || j.datos === null || Array.isArray(j.datos)) { responde(res, 400, 'Paquete no válido'); return; }
          fs.mkdirSync(dir, { recursive: true });
          const tmp = archivo + '.tmp';
          fs.writeFileSync(tmp, texto, 'utf8');
          if (fs.existsSync(archivo)) { try { fs.copyFileSync(archivo, archivo + '.bak'); } catch { /* copia opcional */ } }
          fs.renameSync(tmp, archivo);
          responde(res, 200, '{"ok":true}', { 'content-type': 'application/json; charset=utf-8' });
        } catch (e) {
          responde(res, 500, 'No se pudo guardar: ' + (e instanceof Error ? e.message : String(e)));
        }
      });
      return;
    }
    responde(res, 405, 'Método no permitido');
  } catch (e) {
    responde(res, 500, 'Error: ' + (e instanceof Error ? e.message : String(e)));
  }
}

export function adDiskStore(): Plugin {
  return {
    name: 'ad-disk-store',
    configureServer(server) { server.middlewares.use(manejador); },
    configurePreviewServer(server) { server.middlewares.use(manejador); },
  };
}
