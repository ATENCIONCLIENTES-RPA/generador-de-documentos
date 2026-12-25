/* SAC TRÁMITE: carga (en segundo plano), índices de búsqueda y consulta por radicado / proceso. */
import JSZip from './jszip.js';
import { ordenaNombre, titulo } from './textos.js';
import * as core from './sac-core.js';

/* ===================== SAC TRÁMITE (opcional): dirección, municipio, teléfono ===================== */
/* SAC = {rows, tab, cols:{COLUMNA:Int32Array}, idx:{COLUMNA:Map(valor→fila | [filas])}}  (tablas compactas, no el XML) */
let SAC=null, SAC_C=new Map(), SAC_SEQ=0, SAC_W=null;
const SAC_INDEXADAS=['RADICADO_ENTRADA','NUMERO_PROCESO'];
function sacWorker(){
  if(SAC_W) return SAC_W;
  SAC_W=new Worker(new URL('./sac.worker.js',import.meta.url),{type:'module'});   /* Vite lo empaqueta como archivo aparte */
  return SAC_W;
}
/* Lee en un Worker; si el navegador no lo permite, lo hace en el hilo principal (también por trozos) y, como último recurso, con JSZip. */
function sacLee(file,progreso){
  return new Promise((ok,ko)=>{
    const id=++SAC_SEQ; let w;
    const respaldo=async()=>{
      try{ let ab=null;
        try{ ab=await core.abridorNativo(file); }catch(e){ if(e.message!=='nostream') throw e; ab=await abridorJSZip(file); }
        ok(await core.parse(file,progreso,ab)); }catch(e){ ko(e); }
    };
    try{ w=sacWorker(); }catch(_){ respaldo(); return; }
    const fin=()=>{ w.removeEventListener('message',onm); w.removeEventListener('error',one); };
    const onm=e=>{ const d=e.data; if(!d||d.id!==id) return;
      if(d.p!=null) progreso(d.p); else if(d.err){ fin(); d.err==='nostream'?respaldo():ko(new Error(d.err)); } else{ fin(); ok(d.r); } };
    const one=()=>{ fin(); SAC_W=null; respaldo(); };
    w.addEventListener('message',onm); w.addEventListener('error',one); w.postMessage({id,file});
  });
}
/* Respaldo para navegadores sin DecompressionStream: lee con JSZip y entrega cada entrada como flujo. */
async function abridorJSZip(file){
  const z=await JSZip.loadAsync(file), nombres=Object.keys(z.files).filter(n=>!z.files[n].dir);
  return {nombres:()=>nombres,
    abre:async n=>{ const f=z.file(n); if(!f) return null;
      return {usize:0,stream:new ReadableStream({start(c){ f.internalStream('uint8array').on('data',d=>c.enqueue(d)).on('end',()=>c.close()).on('error',e=>c.error(e)).resume(); }})}; }};
}
let SAC_ULT=0;
async function cargaSac(file,progreso){
  const mi=++SAC_ULT, r=await sacLee(file,progreso||(()=>{})), cols={}, idx={};
  if(mi!==SAC_ULT) return false;   /* se cargó otro SAC mientras este se leía: se descarta */
  r.cols.forEach(([n,a])=>cols[n]=a);
  SAC_INDEXADAS.forEach(c=>{
    const m=new Map(), a=cols[c]; if(!a) return;
    for(let i=0;i<r.rows;i++){ const id=a[i]; if(id<0) continue; const k=r.tab[id].trim(); if(!k) continue;
      const p=m.get(k); if(p===undefined) m.set(k,i); else if(typeof p==='number') m.set(k,[p,i]); else if(p.length<30) p.push(i); }
    idx[c]=m;
  });
  SAC={rows:r.rows,tab:r.tab,cols,idx,nombre:file.name}; SAC_C=new Map(); return true;
}
function objFilaSac(i){ if(SAC.filas) return SAC.filas[i]||{}; const o={}; for(const k in SAC.cols){ const id=SAC.cols[k][i]; if(id>=0) o[k]=SAC.tab[id]; } return o; }
/* Todas las filas del SAC cuyo valor en la columna «col» sea «valor» (un radicado puede tener varios procesos). */
function sacFilas(col,valor){
  valor=String(valor||'').trim(); if(!SAC||!valor||!/^\w+$/.test(valor)) return [];
  const key=col+'|'+valor; if(SAC_C.has(key)) return SAC_C.get(key);
  const m=SAC.idx[col], p=m&&m.get(valor), r=p===undefined?[]:(typeof p==='number'?[p]:p).map(objFilaSac);
  SAC_C.set(key,r); return r;
}
const filaSac=(col,valor)=>sacFilas(col,valor)[0]||null;
function buscaEnSac(d){
  const f=filaSac('RADICADO_ENTRADA',d.radicados[0]&&d.radicados[0].r)||filaSac('NUMERO_PROCESO',d.proceso);
  if(!f) return null;
  const g=(a,b)=>String(f[a]||f[b]||'').trim(), tel=g('CELULAR_SOLICITANTE','TELEFONO_SOLICITANTE')||g('CELULAR_SUSCRIPTOR','TELEFONO_SUSCRIPTOR');
  return {direccion:titulo(g('DIRECCION_SOLICITANTE','DIRECCION_SUSCRIPTOR')),municipio:titulo(g('MUNICIPIO_SOLICITANTE','MUNICIPIO_SUSCRIPTOR')),
    depto:titulo(g('DEPTO_SOLICITANTE','DEPTO_SUSCRIPTOR')),nombre:(g('NOMBRE_SOLICITANTE')?ordenaNombre(g('NOMBRE_SOLICITANTE'),g('CEDULA_SOLICITANTE')):ordenaNombre(g('NOMBRE_SUSCRIPTOR'),g('CEDULA_SUSCRIPTOR'))),telefono:/^[0-9 +()-]{7,}$/.test(tel)&&!/^(\d)\1+$/.test(tel.replace(/\D/g,''))?tel:''};
}

/* v72 · ruta rápida: reutiliza las filas que «Cargue de datos y Perfil» ya leyó (sin volver a descomprimir ni leer el Excel). */
const COLS_EXTRA=['DEPTO_SUSCRIPTOR','CELULAR_SUSCRIPTOR','TELEFONO_SUSCRIPTOR'];
function sacDesdeFilas(filas,nombre){
  if(!Array.isArray(filas)||!filas.length) return false;
  const muestra=filas.slice(0,300); if(!muestra.some(f=>f&&COLS_EXTRA.some(c=>Object.prototype.hasOwnProperty.call(f,c)))) return false;
  const idx={};
  SAC_INDEXADAS.forEach(c=>{
    const m=new Map();
    for(let i=0;i<filas.length;i++){ const v=filas[i]&&filas[i][c]; if(v==null) continue; const k=String(v).trim(); if(!k) continue;
      const p=m.get(k); if(p===undefined) m.set(k,i); else if(typeof p==='number') m.set(k,[p,i]); else if(p.length<30) p.push(i); }
    idx[c]=m;
  });
  SAC_ULT++; SAC={rows:filas.length,filas,idx,nombre:nombre||'SAC TRÁMITE.xlsx'}; SAC_C=new Map(); return true;
}
/* Olvida el SAC cargado (cuando se quita o se reemplaza desde el Módulo 1). */
function olvidaSac(){ SAC=null; SAC_C.clear(); SAC_ULT++; }
export { SAC, SAC_ULT, buscaEnSac, cargaSac, olvidaSac, sacFilas, sacDesdeFilas };
