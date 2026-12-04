/* Reglas de cada carta: campos obligatorios, estado, observaciones (diferencias) y datos para generar. */
import { SAC, buscaEnSac, sacFilas } from './sac.js';
import { FECHA_RE, salidaLibre } from './convert.js';
import { normalizaDireccion } from '../../../services/direccion';
import { PART_NOM, fechaBonita, fechaEsISO, serialISO, sinTodo } from './textos.js';

const CAMPOS=['nombre','direccion','municipio','depto','telefono','correo','radicados','cuenta','proceso','radSal','fechaSal'];
const OBLIG=['nombre','direccion','municipio','depto','radicados','cuenta','proceso','radSal','fechaSal'];
/* «sufijo» es lo que reemplaza a «correo» en el nombre del archivo generado. */
const FORMATOS={
  rebote:{etiqueta:'Rebote de correo',sufijo:'rebote, físico'},
  fisico:{etiqueta:'Cambio a físico',sufijo:'cambio a físico'}
};

/* ---- Lógica conservada (nombre de salida, SAC, validaciones y observaciones) ---- */
function nombreSalida(f,fmt){ const suf=(FORMATOS[fmt]||FORMATOS.rebote).sufijo; let n=f.name.replace(/\.docx$/i,''); return (/correo/i.test(n)?n.replace(/correo/i,suf):n+' '+suf)+'.docx'; }
function completaSacItem(it){
  if(!SAC||!it.d) return;
  /* La carta puede traer varios radicados: se prueba cada uno y, si ninguno aparece,
     se busca por el proceso como respaldo. */
  const rads=String(it.v.radicados||'').match(/\d{10,}/g)||[];
  let s=null;
  for(const r of rads){ s=buscaEnSac({radicados:[{r}],proceso:''}); if(s) break; }
  if(!s) s=buscaEnSac({radicados:[{r:''}],proceso:it.v.proceso});
  it.sac=!!s; if(!s) return;
  it.sacAuto=it.sacAuto||{};
  /* Rellena los campos vacíos y también los que siguen teniendo el valor que puso el SAC anterior:
     si el usuario reemplaza el SAC en el Módulo 1, los datos de contacto se actualizan solos. */
  ['nombre','direccion','municipio','depto','telefono'].forEach(k=>{
    if(!s[k]) return;
    const valor=k==='direccion'?normalizaDireccion(s[k]):s[k];
    const cur=String(it.v[k]||'').trim(), auto=it.sacAuto[k];
    if(!cur||(k==='nombre'&&it.d.nombreRespetado&&it.v.nombre===it.d.nombre)||(auto!==undefined&&cur===auto)){
      it.v[k]=valor; it.sacAuto[k]=valor;
    }
  });
}
const pendSalida=(k,v)=>{ v=String(v||'').trim(); if(!v) return false;
  if(k==='radSal') return !/^\d{10,}$/.test(v.replace(/\s/g,''));
  if(k==='fechaSal') return !new RegExp('^'+FECHA_RE+'$','i').test(v); return false; };
/* ¿el campo obligatorio está vacío o mal diligenciado? (la fecha de salida no se exige
   si la carta dejó un texto libre en el radicado de salida) */
const faltaK=(vals,k)=>{
  if(!OBLIG.includes(k)) return false;
  if(k==='fechaSal'&&salidaLibre(vals.radSal)) return false;
  if(!String(vals[k]||'').trim()) return true;
  /* Una fecha de salida con texto que no es fecha deja toda la ficha en naranja. */
  return k==='fechaSal'&&pendSalida(k,vals[k]);
};
const clsCampo=(k,v,vals)=>(faltaK(vals,k)?'falta':pendSalida(k,v)?'salpend':'');
/* ---------- Observaciones de la carta (inconsistencias): solo se informan, no se corrige nada solo ---------- */
const toksNom=t=>sinTodo(t).replace(/[^a-z ]/g,' ').split(/\s+/).filter(w=>w&&!PART_NOM.has(w));
const parecidos=(a,b)=>{ if(!a.length||!b.length) return false; const n=a.filter(x=>b.includes(x)).length; return n>=1&&n/Math.min(a.length,b.length)>=0.6; };
const unicos=a=>[...new Set(a.filter(Boolean))];
function computeObs(it){
  const o=[]; if(it.error||!it.d) return o;
  it.procDif=false; it.procSac='';
  const v=it.v, W=m=>o.push({t:'w',m}), I=m=>o.push({t:'i',m});
  const lineas=String(v.radicados||'').split(/[;\n]+/).map(x=>x.trim()).filter(Boolean);
  const rad=(String(v.radicados||'').match(/\d{10,}/)||[''])[0], fRad=((/\d{10,}\s*(?:del\s+)?(.*)$/i.exec(lineas[0]||'')||[])[1]||'').trim();
  const proc=String(v.proceso||'').trim(), cta=String(v.cuenta||'').replace(/\D/g,'').replace(/^0+/,''), mail=String(v.correo||'').trim(), nom=toksNom(v.nombre);
  /* 1. Coherencia de la propia carta */
  if(!rad) W('No se leyó el número de radicado de la carta.');
  else if(!/^\d{14}$/.test(rad)) W('El radicado «'+rad+'» no tiene 14 dígitos.');
  if(mail&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) W('El correo «'+mail+'» no tiene un formato válido.');
  if(it.d.nombreRespetado&&String(v.nombre||'').trim()===it.d.nombre) W('El nombre se tomó de «Respetado(a) señor(a)» de la primera página, que suele traer los apellidos primero («'+v.nombre+'»). Revisa el orden.');
  if(it.d.saludo&&nom.length){
    const sal=toksNom(it.d.saludo);
    if(!sal.some(t=>nom.includes(t))) W('El saludo de la carta dice «'+it.d.saludo+'» y el nombre es «'+v.nombre+'».');
    else if(sal.some((t,i)=>t!==nom[i])) W('El saludo de la carta («Sr(a). '+it.d.saludo+'») no corresponde a los nombres de pila de «'+v.nombre+'».');
  }
  if(salidaLibre(v.radSal)) I('Radicado de salida pendiente («'+String(v.radSal).trim()+(String(v.fechaSal||'').trim()?' '+String(v.fechaSal).trim():'')+'»): se deja igual, resaltado en amarillo.');
  /* 2. Contra el SAC TRÁMITE cargado */
  if(!SAC){ I('Sin SAC cargado: la carta no se validó contra el SAC.'); return o; }
  if(!rad) return o;
  const filas=sacFilas('RADICADO_ENTRADA',rad);
  if(!filas.length){
    const porP=proc?sacFilas('NUMERO_PROCESO',proc):[];
    if(porP.length) W('El radicado '+rad+' no está en el SAC; el proceso '+proc+' pertenece al radicado '+unicos(porP.map(f=>f.RADICADO_ENTRADA)).join(', ')+'.');
    else W('El radicado y el proceso de la carta no aparecen en el SAC cargado: los datos de contacto hay que escribirlos a mano.');
    return o;
  }
  const procs=unicos(filas.map(f=>String(f.NUMERO_PROCESO||'').trim())), ctas=unicos(filas.map(f=>String(f.NUMERO_CUENTA||'').replace(/\D/g,'').replace(/^0+/,'')));
  if(proc&&!procs.includes(proc)){
    it.procDif=true; it.procSac=procs.join(', ');
    o.push({t:'w',code:'proc',m:'El proceso de la carta ('+proc+') no coincide con el SAC para este radicado ('+procs.join(', ')+').'});
  }
  if(cta&&!ctas.includes(cta)) W('La cuenta de la carta ('+v.cuenta+') no coincide con el SAC ('+ctas.join(', ')+').');
  if(nom.length&&!filas.some(f=>[f.NOMBRE_SOLICITANTE,f.NOMBRE_SUSCRIPTOR].some(n=>parecidos(nom,toksNom(n))))) W('El nombre de la carta («'+v.nombre+'») no coincide con el solicitante del SAC («'+String(filas[0].NOMBRE_SOLICITANTE||'').trim()+'»).');
  const correos=unicos(filas.map(f=>String(f.CORREO_SOLICITANTE||'').trim().toLowerCase())).filter(m=>!/notiene/.test(m));
  if(mail&&correos.length&&!correos.includes(mail.toLowerCase())) W('El correo de la carta ('+mail+') es distinto al del SAC ('+correos[0]+').');
  const isoC=fechaEsISO(fRad), isos=unicos(filas.map(f=>serialISO(f.FECHA_SOLICITUD)));
  if(isoC&&isos.length&&!isos.includes(isoC)) W('La fecha del radicado en la carta ('+fRad+') no coincide con la fecha de solicitud del SAC ('+fechaBonita(isos[0])+').');
  return o;
}

function datosDe(it){
  const v={}; ['radSal','fechaSal','nombre','correo','direccion','municipio','depto','telefono','cuenta','proceso'].forEach(k=>v[k]=String(it.v[k]||'').trim());
  v.direccion=normalizaDireccion(v.direccion);
  v.cod1=it.d.cod1||''; v.cod2=it.d.cod2||''; v.saludo=it.d.saludo||'';
  const lista=String(it.v.radicados||'').split(/[;\n]+/).map(s=>s.trim()).filter(Boolean)
    .map(s=>{ const m=/(\d{10,})\s*(?:del\s+)?(.*)$/i.exec(s); return m?{r:m[1],f:m[2].trim()}:null; }).filter(Boolean);
  /* Si un radicado no trae fecha propia, se usa la del primero que sí la tenga. */
  const f0=(lista.map(x=>x.f).find(Boolean))||'';
  lista.forEach(x=>{ if(!x.f) x.f=f0; });
  v.radicados=lista;
  return v;
}

/* ==================================== Estado de cada carta ==================================== */
const missingN=it=>OBLIG.filter(k=>faltaK(it.v,k)).length;
/* El aviso de «proceso distinto al SAC» se resuelve cuando el analista confirma que lo cambió. */
const warnList=it=>(it.obs||[]).filter(o=>o.t==='w'&&!(o.code==='proc'&&it.procAck));
const obsUI=it=>warnList(it);   /* solo diferencias: sin notas informativas */
const radsDe=it=>String(it.v.radicados||'').match(/\d{10,}/g)||[];
function stOf(it){
  if(it.error||it.estado==='err') return 'err';
  if(it.estado==='run') return 'run';
  if(it.estado==='ok') return 'ok';
  if(warnList(it).length) return 'warn';
  if(missingN(it)) return 'need';
  if(it.procAck) return 'blue';      /* proceso del SAC confirmado y ficha sin pendientes */
  return 'ready';
}

export { CAMPOS, completaSacItem, computeObs, datosDe, faltaK, missingN, nombreSalida, obsUI, pendSalida, radsDe, stOf, warnList };
