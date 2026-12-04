/* Valores de ejemplo que trae la plantilla de rebote (se reemplazan por los del caso).
   Se guardan codificados para no exponer datos personales en el código fuente. */
const B64 = 'eyJyYWRTYWwiOiIyMDI2MDMzMDA3NzkzOSIsImZlY2hhU2FsIjoiMjMgZGUgbm92aWVtYnJlIGRlIDIwMjYiLCJjb2QxIjoiNzIwMCIsImNvZDIiOiI3MjgwIiwibm9tYnJlIjoiTmFybHkgRGF5YW5hIEFyaWFzIFZpbGxhbWl6YXIiLCJkaXJlY2Npb24iOiJWZXJlZGEgSHVtYWxhIiwibXVuaWNpcGlvIjoiQ2Vycml0byIsImRlcHRvIjoiU2FudGFuZGVyIiwidGVsZWZvbm8iOiIzMTI3NTg5NTE5IiwiY29ycmVvIjoibmFybHlkYXlhbmEuMDlAZ21haWwuY29tIiwicmFkaWNhZG8iOiIyMDI2MDMyMDA1OTczNiIsImZlY2hhUmFkIjoiNiBkZSBub3ZpZW1icmUgZGUgMjAyNiIsImN1ZW50YSI6IjEyNTc2MTQiLCJwcm9jZXNvIjoiNzM0MzAyMDYifQ==';

let CACHE = null;

function decodifica(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder('utf-8').decode(bytes));
}

export function muestra() {
  if (!CACHE) CACHE = decodifica(B64);
  return CACHE;
}
