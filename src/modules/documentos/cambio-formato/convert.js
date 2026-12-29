/* Lectura de la carta .docx y conversión a «rebote de correo» / «cambio a físico» (genera el Word nuevo a partir de la plantilla). */
import JSZip from './jszip.js';
import { cuentaDe, procesoDe } from './proceso.js';
import { normalizaDireccion } from '../../../services/direccion';
import { encabezadoFpsac058 } from './encabezado.js';
import { muestra } from './muestra-datos.js';

/* ===================== Conversor «correo → rebote, físico» ===================== */
const NS={w:'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  r:'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  rel:'http://schemas.openxmlformats.org/package/2006/relationships',
  ct:'http://schemas.openxmlformats.org/package/2006/content-types'};
const parseX=s=>new DOMParser().parseFromString(s,'application/xml');
const serX=d=>new XMLSerializer().serializeToString(d);
const wEls=(n,l)=>Array.from(n.getElementsByTagNameNS(NS.w,l));
const kids=(n,l)=>Array.from(n.childNodes).filter(c=>c.nodeType===1&&c.namespaceURI===NS.w&&(!l||c.localName===l));
const txtOf=n=>wEls(n,'t').map(t=>t.textContent).join('');
const FECHA_RE='\\d{1,2}\\s+de\\s+[a-záéíóúñ]+\\s+de\\s+\\d{4}';
/* Reemplaza texto aunque esté repartido en varios «runs»: conserva el formato del primero. */
function reemplaza(el,buscar,poner){
  if(!buscar) return 0;
  let n=0;
  for(let guard=0;guard<50;guard++){
    const ts=wEls(el,'t'); let full='',map=[];
    ts.forEach((t,i)=>{ map.push([full.length,i]); full+=t.textContent; });
    const k=full.indexOf(buscar); if(k<0) break;
    const fin=k+buscar.length; let puesto=false;
    ts.forEach((t,i)=>{
      const a=map[i][0], b=a+t.textContent.length; if(b<=k||a>=fin) return;
      const s=t.textContent, ini=Math.max(0,k-a), fi=Math.min(s.length,fin-a);
      t.textContent=s.slice(0,ini)+(puesto?'':poner)+s.slice(fi); puesto=true;
      t.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
    });
    n++;
  }
  return n;
}
/* Convierte los saltos de línea de un texto («\n») en saltos reales de Word
   dentro del mismo párrafo (w:br), conservando el formato del run. */
function saltosDeLinea(el){
  const ts=wEls(el,'t');
  ts.forEach(t=>{
    const s=t.textContent; if(s.indexOf('\n')<0) return;
    const run=t.parentNode, doc=t.ownerDocument, frag=doc.createDocumentFragment();
    s.split('\n').forEach((parte,i)=>{
      if(i){ const br=doc.createElementNS(NS.w,'w:br'); frag.appendChild(br); }
      const nt=t.cloneNode(false); nt.textContent=parte;
      nt.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
      frag.appendChild(nt);
    });
    run.replaceChild(frag,t);
  });
}
/* ---------- 1. Lectura de la respuesta por correo ---------- */
/* Radicado y fecha de salida. Acepta el número + fecha («20260330077939 23 de noviembre de 2026»), un texto pendiente
   («PENDIENTE RADICADO DE SALIDA 27 de noviembre de 2026») o los marcadores sin diligenciar
   («[RADICADO_SALIDA] [FECHA_RAD_SALIDA]»). Si no es un número / fecha, se conserva TAL CUAL el texto de la carta. */
const FECHA_PH='\\[?\\s*FECHA[_\\s]*(?:RAD[_\\s]*)?SALIDA\\s*\\]?';
/* Separa el texto del espacio de salida en «radicado» y «fecha». Si no hay fecha reconocible se conserva todo el texto en el
   radicado, sin inventar nada. Ej.: «RAD EN CONSTRUCCION FEC EN CONSTRUCCION» → radicado «RAD EN CONSTRUCCION» + fecha «FEC EN CONSTRUCCION». */
function partesSalida(txt){
  const t=String(txt||'').replace(/\s+/g,' ').trim(); if(!t) return {};
  let m=new RegExp('^(\\d{12,16})\\s+('+FECHA_RE+')$','i').exec(t); if(m) return {radSal:m[1],fechaSal:m[2]};
  m=new RegExp('^(.*?)\\s*('+FECHA_RE+'|'+FECHA_PH+')\\s*$','i').exec(t); if(m&&m[1]) return {radSal:m[1].trim(),fechaSal:m[2].trim()};
  m=/^(.*?)\s+(FEC(?:HA)?\b.*)$/i.exec(t); if(m&&m[1]) return {radSal:m[1].trim(),fechaSal:m[2].trim()};
  m=/^(\d{12,16})\s+(.+)$/.exec(t); if(m) return {radSal:m[1],fechaSal:m[2].trim()};
  return {radSal:t};
}
/* Renglón del espacio de salida: se busca por el contenido y, si no hay un número/fecha o una palabra clave, por su posición:
   el primer renglón con texto antes de «Favor no responder…» y, si no, el que va entre «FPSAC082 / Versión No.: 02» y la fecha de la carta. */
function extraeSalida(T,iniCuerpo){
  const lim=Math.min(T.length,iniCuerpo>0?iniCuerpo:T.length,90);
  const reNumFecha=new RegExp('(\\d{12,16})\\s+('+FECHA_RE+')','i');
  const reFin=new RegExp('^\\s*(.*?)\\s*('+FECHA_RE+'|'+FECHA_PH+')\\s*$','i');
  const esSalida=s=>/salida|pendiente|^\[[^\]]+\]$/i.test(s)&&!/respuesta|asunto|referencia|citaci[oó]n|cuenta|proceso/i.test(s);
  for(let i=0;i<lim;i++){
    const t=T[i].replace(/\s+/g,' ').trim(); if(!t||t.length>140) continue;
    let m=reNumFecha.exec(t);
    if(m) return {radSal:m[1],fechaSal:m[2]};
    m=reFin.exec(t);
    if(m&&m[1]&&esSalida(m[1])&&!/^\d+$/.test(m[1])) return {radSal:m[1].trim(),fechaSal:m[2].trim()};
  }
  const limpio=t=>{ t=String(t).replace(/\s+/g,' ').trim(); return t&&t.length<=130&&!/@|^FPSAC|^Versi[oó]n No|^\d{4}\s+\d{4}$|^Bucaramanga|^Se[ñn]or|^Respetado|^Favor no|^Para enviar/i.test(t)?t:''; };
  const iFav=T.findIndex(t=>/^\s*Favor no responder/i.test(t));
  for(let i=0;i<(iFav>0?iFav:Math.min(lim,6));i++){ const t=limpio(T[i]); if(t) return partesSalida(t); }   /* 1.er renglón con texto de la primera página */
  const iFp=T.findIndex(t=>/FPSAC082/.test(t));
  if(iFp>=0) for(let i=iFp+1;i<lim;i++){ const t=limpio(T[i]); if(t) return partesSalida(t); }              /* renglón de la segunda página */
  for(let i=0;i<Math.min(lim,8);i++){
    const t=T[i].replace(/\s+/g,' ').trim(); if(!t||t.length>90) continue;
    if(/^\d{12,16}$/.test(t)) return {radSal:t};
    if(/salida/i.test(t)&&!/respuesta|asunto|referencia|citaci[oó]n/i.test(t)) return {radSal:t};
  }
  return {};
}
/* Radicados de entrada: conserva TODOS los que traiga la carta, vengan en un mismo renglón
   («20260320059355 y 20260320056887 del 5 de noviembre de 2026»), separados por comas o
   uno por línea. La fecha se toma del renglón o del más cercano que la traiga. */
const FECHA_PROPIA=/^[^\d]{0,40}?(\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de(?:l)?\s+\d{4})?)/i;
function extraeRadicados(T,desde,hasta){
  const out=[];
  const add=(r,f)=>{ r=String(r||'').replace(/\D/g,''); if(!/^\d{10,16}$/.test(r)) return;
    const ya=out.find(x=>x.r===r); if(ya){ if(!ya.f&&f) ya.f=f; return; } out.push({r,f:f||''}); };
  const zona=T.slice(Math.max(0,desde),Math.max(0,hasta));
  const reF=new RegExp(FECHA_RE,'i');
  const fechaEn=t=>{ const m=reF.exec(String(t||'')); return m?m[0]:''; };
  for(let i=0;i<zona.length;i++){
    const t=String(zona[i]||'');
    if(!/radicad/i.test(t)) continue;
    let f=fechaEn(t);
    if(!f) for(let j=i+1;j<Math.min(zona.length,i+4);j++){ f=fechaEn(zona[j]); if(f) break; }
    /* v81 · cada radicado conserva la fecha que el documento le pone a continuación (aunque no traiga el año);
       solo si no tiene una propia se usa la fecha general del renglón */
    { const ns=[...t.matchAll(/\b\d{12,16}\b/g)];
      ns.forEach((mm,k)=>{ const fin=k+1<ns.length?ns[k+1].index:t.length; const tramo=t.slice(mm.index+mm[0].length,fin);
        const mf=FECHA_PROPIA.exec(tramo); add(mm[0], mf?mf[1].replace(/\s+/g,' ').trim():f); }); }
    /* Renglones siguientes con uno o varios radicados (y opcionalmente su fecha). */
    for(let j=i+1;j<Math.min(zona.length,i+7);j++){
      const u=String(zona[j]||'').trim(); if(!u) continue;
      const nums=u.match(/\b\d{12,16}\b/g)||[]; if(!nums.length) break;
      const resto=u.replace(reF,'').replace(/\b\d{12,16}\b/g,'')
        .replace(/radicad[oa]s?|no\.?|n[uú]mero|del|de|y|e|,|;|\.|-|–/gi,'').replace(/\s+/g,'');
      if(resto) break;
      if(!f) f=fechaEn(u);
      nums.forEach(n=>add(n,f));
    }
  }
  return out;
}
function extraeDatos(doc){
  const body=wEls(doc,'body')[0], E=kids(body), T=E.map(txtOf), d={};
  const iniCuerpo=T.findIndex(t=>/^\s*Cordial saludo/i.test(t));
  Object.assign(d,extraeSalida(T,iniCuerpo));
  for(const t of T){ const m=/^\s*(\d{4})\s+(\d{4})\s*$/.exec(t); if(m){ d.cod1=m[1]; d.cod2=m[2]; break; } }
  const iFp=T.findIndex(t=>/FPSAC082/.test(t)), desde=iFp>=0?iFp:0, hasta=iniCuerpo>0?iniCuerpo:T.length;
  const iSr=T.findIndex((t,i)=>i>=desde&&i<hasta&&/^\s*Señor\(a\):?\s*$/i.test(t));
  const nomOk=t=>{ t=String(t).trim(); return /\p{L}{2,}/u.test(t)&&!/@/.test(t)&&!/\d/.test(t)&&!/haga clic|pulse aqu|escriba|^\[.*\]$/i.test(t); };
  /* «Señor(a):<tab>Nombre» en el mismo renglón (así vienen las cartas generadas por el Asistente) */
  const reMismo=/^\s*Señor\(a\)\s*:?\s*([^\s:;.,].*)$/i;
  const iSr1=T.findIndex((t,i)=>i>=desde&&i<hasta&&reMismo.test(t)&&nomOk(reMismo.exec(t)[1]));
  if(iSr1>=0) d.nombre=reMismo.exec(T[iSr1])[1].trim();
  /* «Señor(a):» solo en su renglón y el nombre en el siguiente */
  if(!d.nombre&&iSr>=0){ for(let i=iSr+1;i<hasta;i++) if(T[i].trim()){ if(nomOk(T[i])) d.nombre=T[i].trim(); break; } }
  if(!d.nombre){ for(const t of T.slice(0,hasta)){ const m=/Respetado\(a\)\s*se[ñn]or\(a\)\s*:?\s*(.+)$/i.exec(t); if(m&&nomOk(m[1])){ d.nombre=m[1].trim(); d.nombreRespetado=true; break; } } }
  const mail=T.slice(desde,hasta).join(' ').match(/[\w.+-]+@[\w-]+\.[\w.-]+/)||T.join(' ').match(/Correo electr[oó]nico:\s*([\w.+-]+@[\w-]+\.[\w.-]+)/i);
  if(mail) d.correo=(mail[1]||mail[0]).trim();
  d.radicados=extraeRadicados(T,0,hasta);
  const cp=T.slice(desde,hasta).join(' ');
  /* Proceso y cuenta: «Proceso No.», «Proceso», «ID», «ID No.», «ID Proceso»… */
  const c=cuentaDe(cp), p=procesoDe(cp);
  if(c) d.cuenta=c; if(p) d.proceso=p;
  d.ok=iniCuerpo>=0;
  { const mS=iniCuerpo>=0?/Cordial saludo\s+Sr\(a\)\.?\s*([^,]*)/i.exec(T[iniCuerpo]):null; if(mS&&mS[1].trim()) d.saludo=mS[1].trim(); }
  return d;
}
/* Interlineado sencillo (1,0). La plantilla base trae 1,15 (line=276) y el texto
   importado copiaba ese valor; se normaliza todo el contenido a 240. */
function fijaInterlineado(tDoc,tSt){
  const uno=raiz=>wEls(raiz,'spacing').forEach(sp=>{ if(sp.getAttributeNS(NS.w,'line')){
    sp.setAttributeNS(NS.w,'w:line','240'); sp.setAttributeNS(NS.w,'w:lineRule','auto'); } });
  uno(tDoc.documentElement); uno(tSt.documentElement);
}
/* ---------- 2. Estilos: «conservar formato de origen» ---------- */
function mergeProps(base,extra){ /* base, extra: elementos rPr/pPr; los hijos de extra reemplazan a los de base */
  if(!base) return extra?extra.cloneNode(true):null; const out=base.cloneNode(true); if(!extra) return out;
  kids(extra).forEach(ch=>{ const ya=kids(out,ch.localName)[0];
    if(ya&&ch.localName==='spacing'){ Array.from(ch.attributes).forEach(a=>ya.setAttributeNS(a.namespaceURI,a.name,a.value)); }
    else{ if(ya) out.removeChild(ya); out.appendChild(ch.cloneNode(true)); } });
  return out;
}
function importaEstilos(srcSt,tgtSt,usados){
  const sRoot=srcSt.documentElement, tRoot=tgtSt.documentElement;
  const porId=new Map(kids(sRoot,'style').map(s=>[s.getAttributeNS(NS.w,'styleId'),s]));
  const nuevoId=new Map(), sfx='Rta';
  const tIds=new Set(kids(tRoot,'style').map(s=>s.getAttributeNS(NS.w,'styleId')));
  /* Normal de la respuesta = docDefaults + Normal del documento de origen */
  const srcDef=kids(sRoot,'docDefaults')[0];
  const dR=srcDef&&kids(kids(srcDef,'rPrDefault')[0]||srcDef,'rPr')[0], dP=srcDef&&kids(kids(srcDef,'pPrDefault')[0]||srcDef,'pPr')[0];
  const sNormal=kids(sRoot,'style').find(s=>s.getAttributeNS(NS.w,'type')==='paragraph'&&s.getAttributeNS(NS.w,'default')==='1');
  const NID='NormalRespuesta';
  if(!tIds.has(NID)){
    const n=tgtSt.createElementNS(NS.w,'w:style'); n.setAttributeNS(NS.w,'w:type','paragraph'); n.setAttributeNS(NS.w,'w:styleId',NID);
    const nm=tgtSt.createElementNS(NS.w,'w:name'); nm.setAttributeNS(NS.w,'w:val','Normal (respuesta)'); n.appendChild(nm);
    const pp=mergeProps(dP,sNormal&&kids(sNormal,'pPr')[0]); const rp=mergeProps(dR,sNormal&&kids(sNormal,'rPr')[0]);
    if(pp) n.appendChild(tgtSt.importNode(pp,true)); if(rp) n.appendChild(tgtSt.importNode(rp,true));
    tRoot.appendChild(n); tIds.add(NID);
  }
  if(sNormal) nuevoId.set(sNormal.getAttributeNS(NS.w,'styleId'),NID);
  const importa=id=>{
    if(nuevoId.has(id)) return nuevoId.get(id);
    const s=porId.get(id); if(!s) return id;
    const tipo=s.getAttributeNS(NS.w,'type');
    if(tipo==='character'){ /* los estilos de carácter se reutilizan si existen */
      if(tIds.has(id)){ nuevoId.set(id,id); return id; } }
    const nid=tipo==='character'?id:id+sfx; nuevoId.set(id,nid);
    if(tIds.has(nid)) return nid;
    const c=tgtSt.importNode(s,true); c.setAttributeNS(NS.w,'w:styleId',nid); c.removeAttributeNS(NS.w,'default');
    const nm=kids(c,'name')[0]; if(nm&&tipo!=='character') nm.setAttributeNS(NS.w,'w:val',nm.getAttributeNS(NS.w,'val')+' (respuesta)');
    kids(c,'link').concat(kids(c,'aliases')).forEach(x=>c.removeChild(x));
    kids(c,'next').forEach(x=>x.setAttributeNS(NS.w,'w:val',tipo==='paragraph'?nid:x.getAttributeNS(NS.w,'val')));
    const b=kids(c,'basedOn')[0];
    if(b) b.setAttributeNS(NS.w,'w:val',importa(b.getAttributeNS(NS.w,'val')));
    else if(tipo==='paragraph'){ const bb=tgtSt.createElementNS(NS.w,'w:basedOn'); bb.setAttributeNS(NS.w,'w:val',NID); c.insertBefore(bb,kids(c,'name')[0].nextSibling); }
    tRoot.appendChild(c); tIds.add(nid); return nid;
  };
  usados.forEach(importa);
  const nst=kids(tRoot,'style').find(x=>x.getAttributeNS(NS.w,'styleId')===NID), nsp=nst&&wEls(nst,'spacing')[0];
  return {mapa:nuevoId,NID,NORMAL_AFTER:(nsp&&nsp.getAttributeNS(NS.w,'after'))||'0'};
}
/* ---------- 3. Numeración (viñetas y listas) ---------- */
function importaNumeracion(srcNum,tgtNum,numIds){
  const map=new Map(); if(!srcNum||!tgtNum||!numIds.size) return map;
  const sR=srcNum.documentElement, tR=tgtNum.documentElement;
  const maxA=Math.max(0,...kids(tR,'abstractNum').map(a=>+a.getAttributeNS(NS.w,'abstractNumId')));
  const maxN=Math.max(0,...kids(tR,'num').map(a=>+a.getAttributeNS(NS.w,'numId')));
  const primerNum=kids(tR,'num')[0]||null; let ka=0,kn=0; const absMap=new Map();
  numIds.forEach(id=>{
    const n=kids(sR,'num').find(x=>x.getAttributeNS(NS.w,'numId')===id); if(!n) return;
    const aid=kids(n,'abstractNumId')[0].getAttributeNS(NS.w,'val');
    if(!absMap.has(aid)){
      const a=kids(sR,'abstractNum').find(x=>x.getAttributeNS(NS.w,'abstractNumId')===aid); if(!a) return;
      const c=tgtNum.importNode(a,true), na=String(maxA+1+ka++); c.setAttributeNS(NS.w,'w:abstractNumId',na);
      kids(c,'nsid').forEach(x=>x.setAttributeNS(NS.w,'w:val',Math.floor(Math.random()*0xFFFFFFFF).toString(16).toUpperCase().padStart(8,'0')));
      tR.insertBefore(c,primerNum); absMap.set(aid,na);
    }
    const c=tgtNum.importNode(n,true), nn=String(maxN+1+kn++); c.setAttributeNS(NS.w,'w:numId',nn);
    kids(c,'abstractNumId')[0].setAttributeNS(NS.w,'w:val',absMap.get(aid)); tR.appendChild(c); map.set(id,nn);
  });
  return map;
}
/* ---------- 3b. Formato «cambio a físico», firma y radicado de salida ---------- */
const XMLNS='http://www.w3.org/XML/1998/namespace';
const NS_A='http://schemas.openxmlformats.org/drawingml/2006/main', NS_WP='http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
/* Primer párrafo de la citación en «cambio a físico» (el subrayado conserva el que ya trae la plantilla). */
const TXT_FISICO=[
  'Electrificadora de Santander S.A. E.S.P., en cumplimiento de lo establecido en el artículo 67 de la Ley 1437 de 2011, le informa que ',
  'si lo desea usted tiene la opción de presentarse',
  ' a cualquiera de nuestras oficinas de atención al cliente, dentro de los cinco (5) días hábiles siguientes a la fecha de envío de esta citación, a fin de notificarlo personalmente de la respuesta a su requerimiento identificado con el número de la referencia.'];
function aplicaTextoFisico(p){
  const runs=kids(p,'r'); if(!runs.length) throw new Error('El párrafo de la citación no tiene el formato esperado.');
  const base=runs[0], subr=runs.find(r=>wEls(r,'u').length)||base, fin=runs[runs.length-1];
  const mk=(src,txt)=>{ const c=src.cloneNode(true); wEls(c,'t').forEach((t,i)=>{ if(i) t.parentNode.removeChild(t); });
    const t=wEls(c,'t')[0]; t.textContent=txt; t.setAttributeNS(XMLNS,'xml:space','preserve'); return c; };
  const nuevos=[mk(base,TXT_FISICO[0]),mk(subr,TXT_FISICO[1]),mk(fin,TXT_FISICO[2])];
  kids(p).filter(x=>x.localName!=='pPr').forEach(x=>p.removeChild(x));
  nuevos.forEach(r=>p.appendChild(r));
}
/* Cambia la imagen de la firma (la plantilla la usa en la primera página y al final de la respuesta)
   y ajusta su tamaño para que quepa en el mismo recuadro que la original, sin deformarla. */
function cambiaFirma(Tz,tDoc,tRels,ctDoc,f){
  const rel=Array.from(tRels.getElementsByTagNameNS(NS.rel,'Relationship')).find(r=>/(^|\/)media\/image1\.jpg$/i.test(r.getAttribute('Target')||''));
  if(!rel) throw new Error('La plantilla no tiene la imagen de la firma.');
  const id=rel.getAttribute('Id'), viejo='word/'+rel.getAttribute('Target'), nuevo='media/firma_usuario.'+f.ext;
  Tz.file('word/'+nuevo,f.bytes,{createFolders:false}); rel.setAttribute('Target',nuevo);
  if(Tz.file(viejo)) Tz.remove(viejo);                       /* la firma anterior no queda dentro del archivo */
  const ty=ctDoc.documentElement;
  if(!Array.from(ty.getElementsByTagNameNS(NS.ct,'Default')).some(d=>d.getAttribute('Extension').toLowerCase()===f.ext)){
    const d=ctDoc.createElementNS(NS.ct,'Default'); d.setAttribute('Extension',f.ext); d.setAttribute('ContentType',f.ext==='png'?'image/png':'image/jpeg'); ty.insertBefore(d,ty.firstChild); }
  Array.from(tDoc.getElementsByTagNameNS(NS_A,'blip')).filter(b=>b.getAttributeNS(NS.r,'embed')===id).forEach(b=>{
    let dr=b; while(dr&&!(dr.namespaceURI===NS.w&&dr.localName==='drawing')) dr=dr.parentNode;
    const ex=dr&&dr.getElementsByTagNameNS(NS_WP,'extent')[0]; if(!ex) return;
    const W=+ex.getAttribute('cx'), H=+ex.getAttribute('cy'), k=f.w/f.h;
    let cx=W, cy=Math.round(W/k); if(cy>H){ cy=H; cx=Math.round(H*k); }
    ex.setAttribute('cx',cx); ex.setAttribute('cy',cy);
    Array.from(dr.getElementsByTagNameNS(NS_A,'ext')).forEach(e=>{ if(e.parentNode.localName==='xfrm'){ e.setAttribute('cx',cx); e.setAttribute('cy',cy); } });
  });
}
/* Página 2: siempre empieza en «FPSAC082 / Versión No.: 02». Se fuerza un salto de página justo antes de
   ese párrafo y se quitan los párrafos vacíos que lo preceden (si quedaran en la página 2, el salto dejaría
   una hoja en blanco). */
function forzaPagina2(tDoc,cab){
  const p=cab.find(e=>e.localName==='p'&&txtOf(e).trim()==='FPSAC082'); if(!p) return false;
  let ppr=kids(p,'pPr')[0]; if(!ppr){ ppr=tDoc.createElementNS(NS.w,'w:pPr'); p.insertBefore(ppr,p.firstChild); }
  if(!kids(ppr,'pageBreakBefore').length){
    const pb=tDoc.createElementNS(NS.w,'w:pageBreakBefore'); let ref=ppr.firstChild;
    while(ref&&['pStyle','keepNext','keepLines'].includes(ref.localName)) ref=ref.nextSibling;
    ppr.insertBefore(pb,ref);
  }
  let prev=p.previousElementSibling;
  while(prev&&prev.localName==='p'&&!txtOf(prev).trim()&&!wEls(prev,'drawing').length&&!wEls(prev,'pict').length&&!wEls(prev,'br').length&&!wEls(prev,'sectPr').length){
    const x=prev; prev=prev.previousElementSibling; x.parentNode.removeChild(x); }
  return true;
}
/* Radicado y fecha de salida: Arial 10 siempre; resaltado amarillo cuando el dato NO se encontró y se dejó el
   texto que traía la carta («PENDIENTE RADICADO DE SALIDA», «[RADICADO_SALIDA]», «[FECHA_RAD_SALIDA]»…). */
const RPR_TARDIOS=new Set(['u','effect','bdr','shd','fitText','vertAlign','rtl','cs','em','lang','eastAsianLayout','specVanish','oMath']);
function fmtRunSalida(r,pendiente){
  const doc=r.ownerDocument, mk=n=>doc.createElementNS(NS.w,'w:'+n);
  let rp=kids(r,'rPr')[0]; if(!rp){ rp=mk('rPr'); r.insertBefore(rp,r.firstChild); }
  ['sz','szCs','highlight'].forEach(n=>kids(rp,n).forEach(x=>rp.removeChild(x)));
  let rf=kids(rp,'rFonts')[0];
  if(!rf){ rf=mk('rFonts'); const rs=kids(rp,'rStyle')[0]; rp.insertBefore(rf,rs?rs.nextSibling:rp.firstChild); }
  ['asciiTheme','hAnsiTheme','cstheme'].forEach(a=>rf.removeAttributeNS(NS.w,a));
  ['ascii','hAnsi','cs'].forEach(a=>rf.setAttributeNS(NS.w,'w:'+a,'Arial'));
  const ref=kids(rp).find(x=>RPR_TARDIOS.has(x.localName))||null;
  const sz=mk('sz'), szc=mk('szCs'); sz.setAttributeNS(NS.w,'w:val','20'); szc.setAttributeNS(NS.w,'w:val','20');
  rp.insertBefore(sz,ref); rp.insertBefore(szc,ref);
  if(pendiente){ const h=mk('highlight'); h.setAttributeNS(NS.w,'w:val','yellow'); rp.insertBefore(h,ref); }
}
/* ¿El radicado de salida es un texto libre de la carta (no un número ni un marcador vacío)? */
function salidaLibre(t){ t=String(t||'').trim(); return !!t&&!/^\d{10,}$/.test(t.replace(/\s/g,''))&&!/^\[[^\]]*\]$/.test(t); }
function formateaSalida(raiz,radOk,fecOk,hayFec){
  /* el espacio que separa el radicado de la fecha también queda con el mismo formato (y amarillo si ambos están pendientes) */
  if(!radOk&&!fecOk&&hayFec) (raiz.localName==='p'?[raiz]:[]).concat(wEls(raiz,'p')).forEach(p=>{
    const al=wEls(p,'alias').map(a=>a.getAttributeNS(NS.w,'val'));
    if(al.includes('RADICADO_SALIDA')&&al.includes('FECHA_RAD_SALIDA')) kids(p,'r').forEach(r=>{ if(wEls(r,'t').length&&!txtOf(r).trim()) fmtRunSalida(r,true); }); });
  wEls(raiz,'sdt').forEach(sdt=>{
    const al=kids(kids(sdt,'sdtPr')[0]||sdt,'alias')[0], nom=al?al.getAttributeNS(NS.w,'val'):'';
    const pend=nom==='RADICADO_SALIDA'?!radOk:nom==='FECHA_RAD_SALIDA'?!fecOk:null; if(pend===null) return;
    wEls(sdt,'r').forEach(r=>fmtRunSalida(r,pend));
  });
}
/* Texto que la carta trae debajo de la firma (p. ej. «Área Gestión Comercial»).
   La firma puede ser una imagen en un párrafo o dentro de una tabla: se toma el texto que
   aparece después de la última imagen, ya sea en su mismo párrafo, en su misma celda, en las
   filas de abajo o en los elementos siguientes. Si no hay texto debajo, la lista queda vacía. */
function textoBajoFirma(SE){
  const marcas=e=>[...wEls(e,'drawing'),...wEls(e,'pict'),...wEls(e,'object')];
  let img=null, dueno=null;
  SE.forEach(e=>{ const m=marcas(e); if(m.length){ img=m[m.length-1]; dueno=e; } });
  if(!img||!dueno) return [];
  const salida=[];
  let pImg=img;
  while(pImg&&!(pImg.nodeType===1&&pImg.namespaceURI===NS.w&&pImg.localName==='p')) pImg=pImg.parentNode;
  /* 1. Texto que sigue a la imagen en su mismo párrafo. */
  if(pImg){
    const cp=pImg.cloneNode(true), cl=marcas(cp), lista=marcas(pImg), k=lista.indexOf(img);
    for(let j=0;j<=k&&j<cl.length;j++){
      let n=cl[j]; while(n.parentNode&&n.parentNode!==cp) n=n.parentNode;
      if(n.parentNode===cp) cp.removeChild(n);
    }
    if(txtOf(cp).trim()) salida.push(cp);
    /* 2. Si la firma va dentro de una tabla: texto de su misma celda y de las filas de abajo. */
    let tc=pImg;
    while(tc&&!(tc.nodeType===1&&tc.namespaceURI===NS.w&&tc.localName==='tc')) tc=tc.parentNode;
    if(tc){
      const ps=wEls(tc,'p'), i=ps.indexOf(pImg);
      ps.slice(i+1).forEach(p=>{ if(txtOf(p).trim()) salida.push(p.cloneNode(true)); });
      let tr=tc.parentNode;
      while(tr&&!(tr.nodeType===1&&tr.namespaceURI===NS.w&&tr.localName==='tr')) tr=tr.parentNode;
      const tbl=tr&&tr.parentNode;
      if(tbl&&tbl.localName==='tbl'){
        const filas=kids(tbl,'tr'), j=filas.indexOf(tr);
        filas.slice(j+1).forEach(r=>wEls(r,'p').forEach(p=>{ if(txtOf(p).trim()) salida.push(p.cloneNode(true)); }));
      }
    }
  }
  /* 3. Elementos del cuerpo que van después del contenedor de la firma. */
  const i=SE.indexOf(dueno);
  if(i>=0) SE.slice(i+1).filter(e=>e.localName!=='sectPr'&&txtOf(e).trim()).forEach(e=>salida.push(e.cloneNode(true)));
  return salida;
}
/* Encabezado FPSAC058 en la primera página de todas las conversiones.
   Se escribe como header2 (tipo «first») y se enlaza desde el sectPr. */
function aplicaEncabezadoFpsac058(Tz,tDoc,tRels,ctDoc){
  const {xml,logo}=encabezadoFpsac058();
  Tz.file('word/header2.xml',xml);
  Tz.file('word/_rels/header2.xml.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'+
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/fpsac058.jpg"/>'+
    '</Relationships>');
  Tz.file('word/media/fpsac058.jpg',logo);
  if(Tz.file('word/media/image2.jpeg')) Tz.remove('word/media/image2.jpeg');
  const ty=ctDoc.documentElement;
  if(!Array.from(ty.getElementsByTagNameNS(NS.ct,'Default')).some(d=>String(d.getAttribute('Extension')).toLowerCase()==='jpg')){
    const d=ctDoc.createElementNS(NS.ct,'Default'); d.setAttribute('Extension','jpg'); d.setAttribute('ContentType','image/jpeg'); ty.insertBefore(d,ty.firstChild);
  }
  let rel=Array.from(tRels.getElementsByTagNameNS(NS.rel,'Relationship')).find(r=>/header2\.xml$/i.test(r.getAttribute('Target')||''));
  if(!rel){
    rel=tRels.createElementNS(NS.rel,'Relationship'); rel.setAttribute('Id','rIdHdrFpsac058');
    rel.setAttribute('Type','http://schemas.openxmlformats.org/officeDocument/2006/relationships/header');
    rel.setAttribute('Target','header2.xml'); tRels.documentElement.appendChild(rel);
  }
  const sect=wEls(tDoc,'sectPr').pop(); if(!sect) return;
  /* Misma distancia de encabezado que el formato FPSAC058 original (851 twips):
     así la tabla queda exactamente en la misma posición vertical. */
  const mar=kids(sect,'pgMar')[0]; if(mar) mar.setAttributeNS(NS.w,'w:header','851');
  const rid=rel.getAttribute('Id');
  const ref=kids(sect,'headerReference').find(r=>r.getAttributeNS(NS.w,'type')==='first');
  if(ref) ref.setAttributeNS(NS.r,'r:id',rid);
  else{ const n=tDoc.createElementNS(NS.w,'w:headerReference'); n.setAttributeNS(NS.w,'w:type','first'); n.setAttributeNS(NS.r,'r:id',rid); sect.insertBefore(n,sect.firstChild); }
  if(!kids(sect,'titlePg').length){
    const t=tDoc.createElementNS(NS.w,'w:titlePg'); const refNode=kids(sect,'pgSz')[0]||null; sect.insertBefore(t,refNode);
  }
}
/* ---------- 4. Conversión ---------- */
async function convierteRebote(bufCorreo,bufPlantilla,datos,opts){
  opts=opts||{};
  const S=await JSZip.loadAsync(bufCorreo), Tz=await JSZip.loadAsync(bufPlantilla);
  const sDoc=parseX(await S.file('word/document.xml').async('string')), tDoc=parseX(await Tz.file('word/document.xml').async('string'));
  const sRels=parseX(await S.file('word/_rels/document.xml.rels').async('string')), tRels=parseX(await Tz.file('word/_rels/document.xml.rels').async('string'));
  const sSt=parseX(await S.file('word/styles.xml').async('string')), tSt=parseX(await Tz.file('word/styles.xml').async('string'));
  const sNum=S.file('word/numbering.xml')?parseX(await S.file('word/numbering.xml').async('string')):null;
  const tNum=Tz.file('word/numbering.xml')?parseX(await Tz.file('word/numbering.xml').async('string')):null;
  const ctDoc=parseX(await Tz.file('[Content_Types].xml').async('string'));
  /* Interlineado 1,0 en la plantilla y en los estilos antes de contar el más usado. */
  fijaInterlineado(tDoc,tSt);
  const sBody=wEls(sDoc,'body')[0], tBody=wEls(tDoc,'body')[0];
  const SE=kids(sBody), TE=kids(tBody);
  const iniSal=(E)=>E.findIndex(e=>/^\s*Cordial saludo/i.test(txtOf(e)));
  const iniPara=(E)=>E.findIndex(e=>/^\s*Para ESSA es muy importante/i.test(txtOf(e)));
  const fin=(E,i)=>{ for(let k=i+1;k<E.length;k++) if(/Atentamente/i.test(txtOf(E[k]))) return k; return -1; };
  /* Se reemplaza únicamente desde «Para ESSA es muy importante» hasta antes de «Atentamente». La línea «Cordial saludo Sr(a). …» se deja
     como está en la plantilla de rebote (solo se actualiza el nombre). Si la carta no tiene esa estructura (otro texto entre el saludo y
     el cuerpo), se usa como respaldo el cuerpo completo desde «Cordial saludo». */
  const sS=iniSal(SE), tS=iniSal(TE), sP=iniPara(SE), tP=iniPara(TE);
  const soloBlancos=(E,a,b)=>E.slice(a+1,b).every(e=>e.localName==='p'&&!txtOf(e).trim()&&!wEls(e,'drawing').length&&!wEls(e,'pict').length);
  const conservaSaludo=sS>=0&&tS>=0&&sP>sS&&tP>tS&&soloBlancos(SE,sS,sP)&&soloBlancos(TE,tS,tP);
  const sI=conservaSaludo?sP:sS, tI=conservaSaludo?tP:tS, sF=fin(SE,sI), tF=fin(TE,tI);
  if(sI<0||sF<0) throw new Error('No se encontró el cuerpo de la respuesta (desde «Para ESSA es muy importante» o «Cordial saludo» hasta «Atentamente»).');
  if(tI<0||tF<0) throw new Error('La plantilla de rebote no tiene la estructura esperada.');
  const bloque=SE.slice(sI,sF);
  const bajoFirma=textoBajoFirma(SE);
  /* Interlineado que usa la plantilla de rebote en el cuerpo (el más frecuente). */
  const cuenta=new Map();
  TE.slice(tI,tF).forEach(e=>(e.localName==='p'?[e]:[]).concat(wEls(e,'p')).forEach(p=>{ const sp=wEls(p,'spacing')[0];
    const l=sp&&sp.getAttributeNS(NS.w,'line'); if(l) cuenta.set(l,(cuenta.get(l)||0)+1); }));
  const LINEA=[...cuenta].sort((x,y)=>y[1]-x[1])[0]?.[0]||null;
  /* Estilos y numeración usados en el cuerpo y en el texto bajo la firma */
  const usados=new Set(), numIds=new Set();
  bloque.concat(bajoFirma).forEach(e=>{ ['pStyle','rStyle','tblStyle'].forEach(k=>wEls(e,k).forEach(x=>usados.add(x.getAttributeNS(NS.w,'val'))));
    wEls(e,'numId').forEach(x=>numIds.add(x.getAttributeNS(NS.w,'val'))); });
  const {mapa,NID,NORMAL_AFTER}=importaEstilos(sSt,tSt,usados);
  const numMap=importaNumeracion(sNum,tNum,numIds);
  /* Relaciones (hipervínculos, imágenes) */
  const sRelBy=new Map(Array.from(sRels.getElementsByTagNameNS(NS.rel,'Relationship')).map(r=>[r.getAttribute('Id'),r]));
  const relMap=new Map(); let kRel=0;
  const nuevaRel=async id=>{
    if(relMap.has(id)) return relMap.get(id); const r=sRelBy.get(id); if(!r) return id;
    const nid='rIdRta'+(++kRel), c=tRels.createElementNS(NS.rel,'Relationship');
    c.setAttribute('Id',nid); c.setAttribute('Type',r.getAttribute('Type'));
    let tg=r.getAttribute('Target');
    if(r.getAttribute('TargetMode')) c.setAttribute('TargetMode',r.getAttribute('TargetMode'));
    else if(/\/image$/.test(r.getAttribute('Type'))){
      const ext=tg.split('.').pop(), nuevo='media/rta_'+kRel+'.'+ext, f=S.file('word/'+tg.replace(/^\.\//,''));
      if(f){ Tz.file('word/'+nuevo,await f.async('uint8array')); tg=nuevo;
        const ty=ctDoc.documentElement; if(!Array.from(ty.getElementsByTagNameNS(NS.ct,'Default')).some(d=>d.getAttribute('Extension').toLowerCase()===ext.toLowerCase())){
          const d=ctDoc.createElementNS(NS.ct,'Default'); d.setAttribute('Extension',ext); d.setAttribute('ContentType',ext.toLowerCase()==='png'?'image/png':ext.toLowerCase()==='gif'?'image/gif':'image/jpeg'); ty.insertBefore(d,ty.firstChild); } }
    }
    c.setAttribute('Target',tg); tRels.documentElement.appendChild(c); relMap.set(id,nid); return nid;
  };
  /* Importa un bloque de elementos con estilos, numeración, marcadores y relaciones. */
  const importaElementos=async lista=>{
    const salida=[];
    for(const e of lista){
      const c=tDoc.importNode(e,true);
      /* estilos */
      ['pStyle','rStyle','tblStyle'].forEach(k=>wEls(c,k).forEach(x=>{ const v=x.getAttributeNS(NS.w,'val'); if(mapa.has(v)) x.setAttributeNS(NS.w,'w:val',mapa.get(v)); }));
      const ps=c.localName==='p'?[c].concat(wEls(c,'p')):wEls(c,'p');
      ps.forEach(p=>{ let pPr=kids(p,'pPr')[0];
        if(!pPr){ pPr=tDoc.createElementNS(NS.w,'w:pPr'); p.insertBefore(pPr,p.firstChild); }
        if(!kids(pPr,'pStyle').length){ const st=tDoc.createElementNS(NS.w,'w:pStyle'); st.setAttributeNS(NS.w,'w:val',NID); pPr.insertBefore(st,pPr.firstChild); }
        /* interlineado de la plantilla de rebote (conserva espacio antes/después del original) */
        if(LINEA){ let sp=kids(pPr,'spacing')[0];
          if(!sp){ sp=tDoc.createElementNS(NS.w,'w:spacing'); const orden=['pStyle','keepNext','keepLines','pageBreakBefore','framePr','widowControl','numPr','suppressLineNumbers','pBdr','shd','tabs','suppressAutoHyphens','kinsoku','wordWrap','overflowPunct','topLinePunct','autoSpaceDE','autoSpaceDN','bidi','adjustRightInd','snapToGrid'];
            let ref=null; for(const ch of kids(pPr)){ if(!orden.includes(ch.localName)){ ref=ch; break; } } pPr.insertBefore(sp,ref);
            const pst=kids(pPr,'pStyle')[0]; if(pst&&pst.getAttributeNS(NS.w,'val')===NID) sp.setAttributeNS(NS.w,'w:after',NORMAL_AFTER); }
          sp.setAttributeNS(NS.w,'w:line',LINEA); sp.setAttributeNS(NS.w,'w:lineRule','auto'); } });
      /* numeración */
      wEls(c,'numId').forEach(x=>{ const v=x.getAttributeNS(NS.w,'val'); if(numMap.has(v)) x.setAttributeNS(NS.w,'w:val',numMap.get(v)); });
      /* marcadores: ids únicos */
      const bm=['bookmarkStart','bookmarkEnd'].flatMap(k=>wEls(c,k)); if(c.localName.startsWith('bookmark')) bm.push(c);
      bm.forEach(b=>b.setAttributeNS(NS.w,'w:id',String(5000+ +b.getAttributeNS(NS.w,'id'))));
      /* relaciones */
      const conRel=[c,...c.getElementsByTagName('*')];
      for(const n of conRel){ for(const a of Array.from(n.attributes||[])){
        if(a.namespaceURI===NS.r&&/^(id|embed|link)$/.test(a.localName)) n.setAttributeNS(NS.r,'r:'+a.localName,await nuevaRel(a.value)); } }
      salida.push(c);
    }
    return salida;
  };
  /* Controles de contenido: se dejan como texto fijo (sin enlace a datos), para que Word no
     los reemplace con los valores guardados en la plantilla o en el documento de origen. */
  const fijaSdt=raiz=>wEls(raiz,'sdtPr').forEach(sp=>['dataBinding','showingPlcHdr','date','placeholder'].forEach(k=>kids(sp,k).forEach(x=>sp.removeChild(x))));
  const importados=await importaElementos(bloque);
  const importadosFirma=await importaElementos(bajoFirma);
  importados.concat(importadosFirma).forEach(fijaSdt);
  TE.slice(tI,tF).forEach(e=>tBody.removeChild(e));
  importados.forEach(c=>tBody.insertBefore(c,TE[tF]));
  /* Texto que la carta traía debajo de la firma: se agrega al final, después de la firma. */
  const cierre=tBody.lastElementChild&&tBody.lastElementChild.localName==='sectPr'?tBody.lastElementChild:null;
  importadosFirma.forEach(c=>tBody.insertBefore(c,cierre));
  /* Datos del caso en citación y encabezado de la respuesta */
  const M=muestra(), v=datos, cab=kids(tBody).slice(0,kids(tBody).indexOf(importados[0]));
  /* Nombre de pila que trae el saludo de la plantilla (se reemplaza sin codificarlo en el código). */
  const saludoMuestra=(()=>{ for(const e of cab){ const m=/Cordial saludo\s+Sr\(a\)\.?\s*([^\s,]+)/i.exec(txtOf(e)); if(m) return m[1]; } return ''; })();
  /* Formato «cambio a físico»: cambia el texto del primer párrafo de la citación */
  if(opts.formato==='fisico'){
    const p=cab.find(e=>e.localName==='p'&&/^\s*Electrificadora de Santander/i.test(txtOf(e)));
    if(!p) throw new Error('No se encontró el párrafo de la citación en la plantilla.');
    aplicaTextoFisico(p);
  }
  /* La página 2 siempre comienza en «FPSAC082 · Versión No.: 02» */
  forzaPagina2(tDoc,cab);
  /* Radicado / fecha de salida: si no hay dato real, se deja el texto que traía la carta (o el marcador) */
  const radRaw=String(v.radSal||'').trim(), fecRaw=String(v.fechaSal||'').trim();
  const saludoNombre=String(v.saludo||'').trim()||String(v.nombre||'').trim().split(/\s+/)[0]||'';   /* «Cordial saludo Sr(a). …» */
  const radLibre=salidaLibre(radRaw);                        /* texto de la carta que NO es un número (p. ej. «RAD EN CONSTRUCCION») */
  const radSalV=radRaw||'[RADICADO_SALIDA]', fecSalV=fecRaw||(radLibre?'':'[FECHA_RAD_SALIDA]');
  const radOk=/^\d{10,}$/.test(radSalV.replace(/\s/g,'')), fecOk=new RegExp('^'+FECHA_RE+'$','i').test(fecSalV);
  const pares=[['Cerrito, Santander',[v.municipio,v.depto].filter(Boolean).join('\n')],['del municipio de Cerrito','del municipio de '+(v.municipio||'')],
    [M.radSal,radSalV],[M.fechaSal,fecSalV],[M.radicado,v.radicados[0].r],[M.fechaRad,v.radicados[0].f],[M.nombre,v.nombre],
    [M.correo,v.correo],[M.direccion,normalizaDireccion(v.direccion)],[M.telefono,v.telefono],[M.cuenta,v.cuenta],[M.proceso,v.proceso],[M.cod1,v.cod1],[M.cod2,v.cod2]];
  if(saludoMuestra) pares.push([saludoMuestra,saludoNombre]);
  /* Radicados adicionales (duplicados): una línea por radicado */
  const extra=v.radicados.slice(1);
  if(extra.length){
    cab.filter(e=>{ const t=txtOf(e); return t.includes(M.radicado)&&/radicado/i.test(t); }).forEach(e=>{
      let ancla=e;
      extra.forEach(x=>{ const c=e.cloneNode(true); reemplaza(c,M.radicado,x.r); reemplaza(c,M.fechaRad,x.f);
        if(reemplaza(c,'Asunto: ','')||reemplaza(c,'Asunto:','')){ const tb=wEls(c,'tab')[0]; if(tb){ const r=tb.parentNode; r.parentNode.insertBefore(r.cloneNode(true),r); } }
        tBody.insertBefore(c,ancla.nextSibling); ancla=c; cab.push(c); });
    });
  }
  /* líneas vacías opcionales (teléfono, correo, dirección) se eliminan */
  [['telefono',M.telefono],['correo',M.correo],['direccion',M.direccion]].forEach(([k,mu])=>{ if(!String(v[k]||'').trim())
    cab.filter(e=>txtOf(e).trim()===mu).forEach(e=>e.parentNode&&e.parentNode.removeChild(e)); });
  /* En dos pasos (marcas temporales) para que un valor nuevo nunca se confunda con otro dato de muestra. */
  const vivos=cab.filter(e=>e.parentNode);
  vivos.forEach(e=>pares.forEach(([a],i)=>reemplaza(e,a,'\u2063'+i+'\u2064')));
  vivos.forEach(e=>pares.forEach(([,b],i)=>reemplaza(e,'\u2063'+i+'\u2064',b==null?'':String(b))));
  vivos.forEach(e=>saltosDeLinea(e));      /* municipio y departamento en dos renglones */
  vivos.forEach(e=>formateaSalida(e,radOk,fecOk,!!fecSalV));   /* Arial 10 + amarillo si quedó pendiente */
  fijaSdt(tBody);
  /* Hipervínculos mailto de la plantilla */
  Array.from(tRels.getElementsByTagNameNS(NS.rel,'Relationship')).forEach(r=>{ if(r.getAttribute('Target')==='mailto:'+M.correo) r.setAttribute('Target','mailto:'+(v.correo||'')); });
  if(opts.firma) cambiaFirma(Tz,tDoc,tRels,ctDoc,opts.firma);
  /* Encabezado FPSAC058 (con logo) en la primera página de todas las conversiones. */
  aplicaEncabezadoFpsac058(Tz,tDoc,tRels,ctDoc);
  Tz.file('word/document.xml',serX(tDoc)); Tz.file('word/_rels/document.xml.rels',serX(tRels));
  Tz.file('word/styles.xml',serX(tSt)); if(tNum) Tz.file('word/numbering.xml',serX(tNum)); Tz.file('[Content_Types].xml',serX(ctDoc));
  return Tz.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'});
}

export { FECHA_RE, convierteRebote, extraeDatos, salidaLibre };
