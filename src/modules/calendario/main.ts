// @ts-nocheck — v71 · Calendario especializado en la gestión de PQRS: hoja continua por meses, conteo de días hábiles, seguimiento de radicados y notas (clic derecho).
import './calendario.css';
import { plazosDe } from '../../services/dias-habiles';
import * as SG from '../../services/seguimiento';

/* ==========================================================================
   Puente con el Asistente Documental
   - Integrado: se abre dentro de una ventana flotante del Cuadro de Mando
     (iframe). Toma el repositorio local (AD.data / AD.backup), el usuario
     (?u=Nombre) y el tema del Cuadro.
   - Suelto (npm run dev → /modules/calendario.html): funciona con localStorage.
   ========================================================================== */
const INTEGRADO = window.parent !== window;
function buscaRepo(){
  for(const w of [window,window.parent,window.top]){
    try{
      const ad=w&&(w.AD||w.AsistenteDocumental);
      if(ad&&(ad.data||ad.backup))return ad.data||ad.backup;
    }catch(e){/* otro origen */}
  }
  return null;
}
const REPO=buscaRepo();
const repoGet=k=>REPO?REPO.getItem(k):localStorage.getItem(k);
const repoSet=(k,v)=>{if(REPO){if(REPO.setItem(k,v)===false)throw new Error('repositorio');return}localStorage.setItem(k,v)};
/* Mismo criterio de nombre que el Cuadro de Mando (canonNombre). */
const canonNombre=s=>String(s==null?'':s).replace(/\(.*?\)/g,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const USUARIO=(()=>{const n=new URLSearchParams(location.search).get('u')||'';return {nombre:n,clave:canonNombre(n)}})();

/* Tema: sigue al Cuadro de Mando y cambia en vivo si allá se cambia. */
function copiaTema(){try{const t=window.parent.document.documentElement.getAttribute('data-theme');
  if(t)document.documentElement.setAttribute('data-theme',t)}catch(e){}}
if(INTEGRADO){
  document.documentElement.classList.add('ad-embedded');
  copiaTema();
  try{new MutationObserver(copiaTema).observe(window.parent.document.documentElement,{attributes:true,attributeFilter:['data-theme']})}catch(e){}
}

(function(){
'use strict';
/* ===================== Íconos ===================== */
const P={
  chevL:'<path d="M15 18l-6-6 6-6"/>',chevR:'<path d="M9 18l6-6-6-6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="M18 6L6 18M6 6l12 12"/>',check:'<path d="M20 6L9 17l-5-5"/>',
  cal:'<rect x="3" y="4.5" width="18" height="16" rx="3"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  note:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  alert:'<path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.01"/>',
  lock:'<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
  flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  tag:'<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8" r="1.3"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  pin:'<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
  eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
};
const ic=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(P[n]||'')+'</svg>';
document.querySelectorAll('#mCal [data-i]').forEach(e=>{e.insertAdjacentHTML('afterbegin',ic(e.dataset.i))});

/* ===================== Persistencia (repositorio local, por firmante) ===================== */
const REPO2={getItem:k=>repoGet(k),setItem:(k,v)=>{repoSet(k,v);return true}};
const DUENO=USUARIO.nombre||'';
const cargaNotas=()=>SG.cargar(REPO2,SG.NOTAS_KEY,DUENO).map(e=>Object.assign({},e,{tipo:'nota'}));
const cargaSegs=()=>SG.cargar(REPO2,SG.SEG_KEY,DUENO);
const persist=()=>{try{SG.guardar(REPO2,SG.NOTAS_KEY,DUENO,S.notas);SG.avisaCambio()}catch(e){toast('No fue posible guardar en este equipo')}};

/* ===================== Fechas ===================== */
const {K,D,addK,hoyK,okK,fCorta,fLarga,diaEn,enesimo,fase}=SG;
const pad=n=>String(n).padStart(2,'0');
const add=(d,n)=>{const r=new Date(d);r.setDate(r.getDate()+n);return r};
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const DIA=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const MI=d=>d.getFullYear()*12+d.getMonth();
const MIk=k=>MI(D(k));
const mesDe=i=>new Date(Math.floor(i/12),i%12,1);
const fesCache={};
function festivos(y){
  if(fesCache[y])return fesCache[y];
  const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),
    h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),
    mes=Math.floor((h+l-7*m+114)/31),dia=((h+l-7*m+114)%31)+1,pas=new Date(y,mes-1,dia);
  const lun=dt=>{const w=dt.getDay();return w===1?dt:add(dt,(8-w)%7)};
  const r={},s=(dt,n)=>{r[K(dt)]=n};
  s(new Date(y,0,1),'Año Nuevo');s(new Date(y,4,1),'Día del Trabajo');s(new Date(y,6,20),'Día de la Independencia');
  s(new Date(y,7,7),'Batalla de Boyacá');s(new Date(y,11,8),'Inmaculada Concepción');s(new Date(y,11,25),'Navidad');
  s(lun(new Date(y,0,6)),'Reyes Magos');s(lun(new Date(y,2,19)),'San José');s(lun(new Date(y,5,29)),'San Pedro y San Pablo');
  s(lun(new Date(y,7,15)),'Asunción de la Virgen');s(lun(new Date(y,9,12)),'Día de la Raza');
  s(lun(new Date(y,10,1)),'Todos los Santos');s(lun(new Date(y,10,11)),'Independencia de Cartagena');
  s(add(pas,-3),'Jueves Santo');s(add(pas,-2),'Viernes Santo');
  s(add(pas,43),'Ascensión del Señor');s(add(pas,64),'Corpus Christi');s(add(pas,71),'Sagrado Corazón');
  return fesCache[y]=r;
}
const fes=k=>festivos(+k.slice(0,4))[k]||null;
const habil=k=>diaEn(k,k)===1;
const relTxt=k=>{const n=Math.round((D(k)-D(hoyK()))/864e5);if(n===0)return'hoy';if(n===1)return'mañana';if(n===-1)return'ayer';return n>0?'en '+n+' días':'hace '+(-n)+' días'};
function textoRad(rad,desde,al){
  const r=SG.infoRad(desde,al),quien=rad?'El radicado '+rad:'La PQR';
  if(r.n<=0)return quien+' recibido el '+fLarga(desde)+' aún no inicia su conteo al '+fLarga(al)+'; su respuesta vencería el '+fLarga(r.d15)+'.';
  let t=quien+' recibido el '+fLarga(desde)+' se encuentra al '+fLarga(al)+' en el día hábil '+r.n+' de 15';
  if(r.n<15)t+='; le quedan '+r.restan+(r.restan===1?' día hábil':' días hábiles')+' y su respuesta vence el '+fLarga(r.d15)+'.';
  else if(r.n===15)t+='; su respuesta vence ese mismo día.';
  else if(r.n<=20)t+='; la respuesta venció el '+fLarga(r.d15)+' y está en el día '+(r.n-15)+' de 5 de correspondencia (hasta el '+fLarga(r.d20)+').';
  else t+='; la respuesta venció el '+fLarga(r.d15)+' y el término de correspondencia terminó el '+fLarga(r.d20)+'.';
  return t;
}

/* ===================== Estado ===================== */
const $=id=>document.getElementById(id);
const hoy0=MI(new Date());
const S={sel:hoyK(),notas:cargaNotas(),segs:cargaSegs(),cnt:null,r0:hoy0-12,r1:hoy0+6,edit:null,popCnt:false,visto:new Set(),segEdit:null};
const uid=SG.uid;
const notasDe=k=>S.notas.filter(e=>e.fecha===k).sort((a,b)=>String(a.titulo).localeCompare(String(b.titulo)));
function mapaConteo(){
  if(!S.cnt)return null;
  const m={},tope=Math.max(20,Math.min(60,diaEn(S.cnt.desde,hoyK())));let n=0;
  for(let k=S.cnt.desde,g=0;g<500;g++,k=addK(k,1)){if(habil(k)){n++;m[k]=n}else m[k]=0;if(n>=tope)break}
  return m;
}
function segEn(k){const o={d15:[],d20:[]};S.segs.forEach(s=>{const r=SG.infoRad(s.desde);if(r.d15===k)o.d15.push(s);if(r.d20===k)o.d20.push(s)});return o}
function migrarCalendarioAnterior(){
  const marca='essa_calendario_v2_mig:'+(USUARIO.clave||'__sin_perfil');
  try{if(repoGet(marca))return}catch(e){return}
  let viejo=null;try{viejo=JSON.parse(repoGet('essa_calendario')||'null')}catch(e){}
  const b=viejo&&viejo.u&&viejo.u[USUARIO.clave||'__sin_perfil'];let n=0;
  if(b){Object.entries(b.notas||{}).forEach(([k,L])=>(L||[]).forEach(t=>{if(!okK(k)||!t)return;
      S.notas.push({id:uid(),creado:Date.now(),titulo:String(t),fecha:k,tipo:'nota',desc:'',mig:1});n++}));
    if(n){persist();render()}}
  try{repoSet(marca,'1')}catch(e){}
}

/* ===================== Render ===================== */
function render(){renderGrid();renderBar();renderPanel();renderCalc();renderSeg();renderLeyenda();renderStats();renderAlerta();S.popCnt=false}
function celda(k,cm,hk){
  const d=D(k),w=d.getDay(),fe=fes(k),nt=notasDe(k),c=['calD'];
  if(w===6)c.push('sab');if(w===0)c.push('dom');if(fe)c.push('fes');if(k===hk)c.push('hoy');if(k===S.sel)c.push('sel');
  let badge='';
  if(cm&&k in cm){const n=cm[k];
    if(n>0){const f=fase(n);c.push('cz','cz-'+f.c);badge='<span class="cdN'+(S.popCnt?' pop':'')+'" style="--d:'+Math.min(n,30)*22+'ms" title="Día hábil '+n+'">'+n+'</span>'}
    else c.push('cz','cz-nh');
    if(k===S.cnt.desde)c.push('cz-ini');}
  const sg=segEn(k);
  const segTxt=(sg.d15.length?'<span class="sgV" title="Vence: '+esc(sg.d15.map(s=>s.rad||fLarga(s.desde)).join(', '))+'">'+ic('alert')+'<span>'+sg.d15.length+' vence'+(sg.d15.length>1?'n':'')+'</span></span>':'');
  return '<div class="'+c.join(' ')+'" role="button" tabindex="'+(k===S.sel?0:-1)+'" data-k="'+k+'" aria-label="'+DIA[w]+' '+d.getDate()+' de '+MES[d.getMonth()]+(fe?', festivo '+fe:'')+(cm&&cm[k]>0?', día hábil '+cm[k]:'')+(nt.length?', '+nt.length+' nota(s)':'')+'">'
    +'<div class="top"><span class="n">'+d.getDate()+'</span>'+(nt.length>1?'<span class="cnt">'+nt.length+'</span>':'')+badge+'</div>'
    +(k===(S.cnt&&S.cnt.desde)?'<span class="llego">'+ic('pin')+'Llegó'+(S.cnt.rad?' · '+esc(S.cnt.rad):'')+'</span>':'')
    +(fe?'<span class="fesN" title="'+esc(fe)+'">'+ic('flag')+'<span>'+esc(fe)+'</span></span>':'')
    +segTxt
    +nt.slice(0,1).map(e=>'<span class="it t-nota'+(e.segId?' seg':'')+'" data-id="'+e.id+'" title="'+esc(e.titulo)+'"><span>'+esc(e.titulo)+'</span></span>').join('')
    +(nt.length>1?'<span class="more">+'+(nt.length-1)+' nota'+(nt.length>2?'s':'')+'</span>':'')
    +'</div>';
}
function renderGrid(){
  const g=$('calGrid'),hk=hoyK(),cm=mapaConteo();let h='';
  for(let i=S.r0;i<=S.r1;i++){
    const f=mesDe(i),y=f.getFullYear(),m=f.getMonth(),dim=new Date(y,m+1,0).getDate(),lead=(f.getDay()+6)%7,id=y+'-'+pad(m+1);
    let nh=0,nf=0,nn=0;for(let dd=1;dd<=dim;dd++){const k=id+'-'+pad(dd);if(habil(k))nh++;if(fes(k))nf++;nn+=notasDe(k).length}
    const cls=['mBox'];if(i===hoy0)cls.push('mHoy');if(S.visto.has(id))cls.push('vis');if(S.sel.slice(0,7)===id)cls.push('mSel');
    h+='<section class="'+cls.join(' ')+'" data-m="'+id+'" aria-label="'+MES[m]+' de '+y+'"><header class="mBoxH"><b>'+cap(MES[m])+'</b><span class="yy">'+y+'</span>'
      +'<span class="mMeta"><span>'+nh+' hábiles</span>'+(nf?'<span class="mf">'+nf+' festivo'+(nf>1?'s':'')+'</span>':'')+(nn?'<span class="mn">'+nn+' nota'+(nn>1?'s':'')+'</span>':'')+'</span></header><div class="mBoxG">';
    for(let x=0;x<lead;x++)h+='<div class="calE" aria-hidden="true"></div>';
    for(let dd=1;dd<=dim;dd++)h+=celda(id+'-'+pad(dd),cm,hk);
    h+='</div></section>';
  }
  g.innerHTML=h;observa();
}
let IO=null;
function observa(){
  if(!('IntersectionObserver' in window)){document.querySelectorAll('#calGrid .mBox').forEach(b=>b.classList.add('vis'));return}
  if(!IO)IO=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('vis');S.visto.add(e.target.dataset.m);IO.unobserve(e.target)}}),{root:$('calBody'),rootMargin:'80px'});
  document.querySelectorAll('#calGrid .mBox:not(.vis)').forEach(b=>IO.observe(b));
}
function mesVisible(){
  const b=$('calBody'),v0=b.scrollTop+28,v1=b.scrollTop+b.clientHeight;let best=null,bh=-1;
  for(const x of document.querySelectorAll('#calGrid .mBox')){const t=x.offsetTop,h=Math.min(v1,t+x.offsetHeight)-Math.max(v0,t);if(h>bh){bh=h;best=x}if(t>v1)break}
  return (best||document.querySelector('#calGrid .mBox')).dataset.m;
}
function renderBar(){
  const id=mesVisible(),[y,m]=id.split('-').map(Number);
  $('calMes').innerHTML=cap(MES[m-1])+' <span>'+y+'</span>';$('calIr').value=id;
  const cb=$('cntBar');
  if(S.cnt){const r=SG.infoRad(S.cnt.desde);cb.hidden=false;
    cb.innerHTML='<span class="cbI cz-'+r.fase+'">'+(r.n||'—')+'</span><span class="cbT"><b>'+(S.cnt.rad?esc(S.cnt.rad):'Conteo desde '+fCorta(S.cnt.desde))+'</b><small>'+(r.n?'Hoy: día '+r.n+' · '+esc(r.texto):esc(r.texto))+'</small></span>'
      +'<button type="button" class="icoBtn" id="cbIr" title="Ir a la fecha de llegada" aria-label="Ir a la fecha de llegada">'+ic('eye')+'</button>'
      +'<button type="button" class="icoBtn del" id="cbX" title="Quitar el conteo del calendario" aria-label="Quitar el conteo">'+ic('x')+'</button>';}
  else{cb.hidden=true;cb.innerHTML=''}
}

/* ===================== Panel del día ===================== */
function renderPanel(){
  const d=D(S.sel),k=S.sel,w=d.getDay(),fe=fes(k),hk=hoyK();
  const tag=fe?'<span class="tag tagFes">'+ic('flag')+'Festivo · '+esc(fe)+'</span>':w===0?'<span class="tag tagDom">Domingo · no hábil</span>':w===6?'<span class="tag tagSab">Sábado · no hábil</span>':'<span class="tag tagHab">Día hábil</span>';
  const rel=relTxt(k);
  let h='<div class="pHead"><div class="calDueno">'+ic('lock')+'<span>'+(USUARIO.nombre?'Agenda de <b>'+esc(USUARIO.nombre)+'</b>':'Agenda personal · solo en este equipo')+'</span></div>'
    +'<div class="pDate"><span class="pNum grad">'+d.getDate()+'</span><div><h5>'+DIA[w]+'</h5><p>'+cap(MES[d.getMonth()])+' de '+d.getFullYear()+(rel?' · '+rel:'')+'</p></div></div>'+tag+'</div>';
  const r=SG.infoRad(k,hk);
  h+='<div class="pLlego cz-'+r.fase+'"><div class="plN"><b>'+(r.n||'—')+'</b><small>'+(r.n?'día hábil':'sin iniciar')+'</small></div><div class="plT"><small>Lo que llegó este día, hoy</small>'
    +'<p>'+(r.n?'Va en el <b>día '+r.n+'</b> · '+esc(r.texto):'Su conteo aún no inicia')+'</p>'
    +'<p class="plV">'+(r.n<=15?'Vence el <b>'+fCorta(r.d15)+'</b>'+(r.restan?' · faltan '+r.restan+' hábiles':''):'Venció el <b>'+fCorta(r.d15)+'</b> · correspondencia hasta el '+fCorta(r.d20))+'</p>'
    +'<div class="plA"><button type="button" class="btnS sm" data-act="pintar">'+ic('eye')+'Ver conteo</button><button type="button" class="btnS sm" data-act="calc">'+ic('search')+'Calcular</button><button type="button" class="btnS sm" data-act="seguir">'+ic('pin')+'Seguir</button></div></div></div>';
  const sg=segEn(k),filas=[].concat(sg.d15.map(s=>[s,'Vence (día 15)','d15']),sg.d20.map(s=>[s,'Fin de correspondencia','corr']));
  if(filas.length)h+='<div class="pSeg"><div class="pSub"><span>Seguimiento con plazo este día</span><span>'+filas.length+'</span></div>'
    +filas.map(([s,t,c])=>'<button type="button" class="pSegI cz-'+c+'" data-seg="'+s.id+'"><b>'+esc(s.rad||'Sin número')+'</b><span>'+t+' · '+esc(SG.tipoLb(s.tipo))+'</span></button>').join('')+'</div>';
  const nn=notasDe(k).length;
  h+='<div class="pTip">'+ic('note')+'<span>'+(nn?'<b>'+nn+' nota'+(nn>1?'s':'')+'</b> este día · ':'')+'Clic derecho sobre un día para ver y agregar notas.</span></div>';
  $('calPanel').innerHTML=h;
}

/* ===================== ¿En qué día va un radicado? ===================== */
function renderCalc(){
  const a=$('cDesde').value,b=$('cAl').value||hoyK(),o=$('cRes');
  if(!okK(a)){o.innerHTML='<div class="cHint">'+ic('search')+'<span>Elija la fecha en que llegó el radicado, o toque un día del calendario y pulse <b>Calcular</b>.</span></div>';return}
  const r=SG.infoRad(a,b),pct=Math.max(0,Math.min(100,r.n/20*100));
  o.innerHTML='<div class="cBig cz-'+r.fase+'"><div class="cbN"><b>'+(r.n||'—')+'</b><small>'+(r.n?'de 15':'')+'</small></div><div class="cbS"><span class="cbE">'+esc(r.texto)+'</span>'
      +'<span class="cbR">'+(r.n<=0?'Inicia el '+fCorta(enesimo(a,1)):r.n<15?'Faltan <b>'+r.restan+'</b> día'+(r.restan>1?'s':'')+' hábil'+(r.restan>1?'es':'')+' para el vencimiento':r.n===15?'La respuesta vence este día':'Pasaron <b>'+r.pasados+'</b> día'+(r.pasados>1?'s':'')+' hábil'+(r.pasados>1?'es':'')+' del vencimiento')+'</span></div></div>'
    +'<div class="cTrack cz-'+r.fase+'" aria-hidden="true"><i style="width:'+pct+'%"></i><span class="m15"></span></div>'
    +'<dl class="cDl"><div><dt>Llegó</dt><dd>'+fCorta(a)+'</dd></div><div><dt>Día 10</dt><dd>'+fCorta(r.d10)+'</dd></div><div class="v"><dt>Vence (día 15)</dt><dd>'+fCorta(r.d15)+'</dd></div><div><dt>Correspondencia</dt><dd>'+fCorta(r.d16)+' – '+fCorta(r.d20)+'</dd></div></dl>'
    +'<div class="cAct"><button type="button" class="btnS sm" id="cVer">'+ic('eye')+'Ver en calendario</button><button type="button" class="btnS sm" id="cSeg">'+ic('pin')+'Seguir</button><button type="button" class="btnS sm" id="cCopy">'+ic('copy')+'Copiar texto</button></div>';
}

/* ===================== Radicados en seguimiento ===================== */
function renderSeg(){
  const L=S.segs.map(s=>({s,r:SG.infoRad(s.desde)})).sort((x,y)=>(y.r.n-x.r.n)||String(x.s.rad).localeCompare(String(y.s.rad)));
  $('segCnt').textContent=L.length?L.length+' radicado'+(L.length>1?'s':''):'';
  $('segL').innerHTML=L.length?L.map(({s,r})=>'<li class="cz-'+r.fase+(S.cnt&&S.cnt.id===s.id?' on':'')+(SG.esUrgente(s)?' urg':'')+'" data-seg="'+s.id+'" tabindex="0"><span class="sgN"><b>'+(r.n||'—')+'</b><small>día</small></span>'
      +'<span class="sgT"><b>'+esc(s.rad||'Sin número')+'</b><span>Vence '+fCorta(r.d15)+'</span>'+'<em class="nt">'+esc(SG.motivo(s))+'</em>'+(s.recordar?'<em>'+ic('clock')+'Recordar '+fCorta(s.recordar)+' · '+esc(s.hora||SG.HORA_DEF)+'</em>':'')+(s.pend?'<em class="pd">'+ic('alert')+esc(s.pend)+'</em>':'')+'</span>'
      +'<button type="button" class="icoBtn" data-sed="'+s.id+'" aria-label="Editar seguimiento">'+ic('pen')+'</button></li>').join('')
    :'<li class="vacio sm"><div class="vI">'+ic('pin')+'</div>Pulse <b>Seguir</b> en un día del calendario o en «Radicados del día» del Cuadro de Mando.</li>';
}
/* ---------- modal de seguimiento ---------- */
let segRec='',segHora=SG.HORA_DEF,segAuto=[];
function abrirSeg(pre){
  pre=pre||{};const s=pre.id?S.segs.find(x=>x.id===pre.id):null;S.segEdit=s?s.id:null;
  $('sTit').textContent=s?'Editar seguimiento':'Seguir radicado';
  $('sRad').value=s?s.rad||'':pre.rad||'';$('sDesde').value=s?s.desde:pre.desde||S.sel;$('sNota').value=s?s.nota||(s.tipo&&s.tipo!=='otro'?SG.tipoLb(s.tipo):''):pre.nota||'';
  $('sPend').value=s?s.pend||'':'';segRec=s?s.recordar||'':'';segHora=s&&s.hora||SG.HORA_DEF;$('sHora').value=segHora;
  $('sDel').hidden=!s;$('sErr').textContent='';if(!s&&pre.rad)autoRad(true);pintaSeg();
  $('ovSeg').classList.add('on');$('ovSeg').setAttribute('aria-hidden','false');setTimeout(()=>$(s||pre.rad?'sNota':'sRad').focus(),60);
}
/* v72 · al escribir el radicado trae su fecha de llegada y su ficha desde el Cuadro de Mando */
function autoRad(forzar){
  const info=SG.buscarRad($('sRad').value);
  if(info&&info.desde&&(forzar||!S.segEdit||$('sDesde').value!==info.desde)){$('sDesde').value=info.desde}
  return info;
}
function fichaRad(info){
  const f=$('sFicha'),desde=$('sDesde').value;segAuto=[];
  if(!okK(desde)){f.hidden=true;f.innerHTML='';$('sAuto').innerHTML='';return}
  const r=SG.infoRad(desde),cel=(t,v)=>v?'<div><dt>'+t+'</dt><dd title="'+esc(v)+'">'+esc(v)+'</dd></div>':'';
  segAuto=info&&info.pendientes?info.pendientes.slice(0,6):[];
  f.hidden=false;
  f.innerHTML='<div class="sFichaIn cz-'+r.fase+'"><div class="sfN"><b>'+(r.n||'—')+'</b><small>día</small></div><dl>'
    +cel('Llegó',fCorta(desde))+cel('Vence (día 15)',fCorta(r.d15))+cel('Estado',r.texto)
    +(info?cel('Cuenta',info.cuenta)+cel('Solicitante',info.solicitante)+cel('Gestor',info.gestor)+cel('Trámite',info.tramites)
      +cel('Procesos',(info.procesos||[]).map(p=>p.n).filter(Boolean).join(', ')):'')+'</dl>'
    +(info?'<span class="sfSync" title="Datos tomados del Cuadro de Mando">'+ic('check')+'Sincronizado con el Cuadro</span>':(SG.hayIndice()&&$('sRad').value.replace(/\D/g,'').length>=6?'<span class="sfSync no">No está en el Cuadro de Mando</span>':''))+'</div>';
  const ya=$('sPend').value;
  $('sAuto').innerHTML=segAuto.filter(t=>ya.indexOf(t)<0).map(t=>'<button type="button" data-pa="'+esc(t)+'" title="Agregar a otros pendientes">+ '+esc(t)+'</button>').join('');
}
function pintaSeg(){
  const desde=$('sDesde').value;
  const sug=okK(desde)?SG.sugerenciasRecordar(desde):[];
  $('sRec').innerHTML='<button type="button" data-r="" aria-pressed="'+(!segRec)+'">Sin recordatorio</button>'+sug.map(x=>'<button type="button" data-r="'+x.k+'" aria-pressed="'+(x.k===segRec)+'">'+esc(x.lb)+' · '+fCorta(x.k)+'</button>').join('');
  $('sRecF').value=segRec&&!sug.some(x=>x.k===segRec)?segRec:'';$('sHora').disabled=!segRec;
  if(okK(desde)){const r=SG.infoRad(desde);$('sSub').textContent='Hoy va en el día '+(r.n||'—')+' · vence el '+fLarga(r.d15)}else $('sSub').textContent='Escriba el radicado o elija la fecha de llegada';
  fichaRad(SG.buscarRad($('sRad').value));
}
function cerrarSeg(){$('ovSeg').classList.remove('on');$('ovSeg').setAttribute('aria-hidden','true');S.segEdit=null}
function guardarSeg(){
  const desde=$('sDesde').value,rad=$('sRad').value.trim();
  if(!okK(desde)){$('sErr').textContent='Elija la fecha de llegada del radicado.';return}
  const s=SG.guardarSeguimiento(REPO2,DUENO,{id:S.segEdit||undefined,rad,desde,tipo:'',nota:$('sNota').value,recordar:segRec,hora:$('sHora').value||SG.HORA_DEF,pend:$('sPend').value,cuenta:(SG.buscarRad(rad)||{}).cuenta||''});
  if(segRec){try{if('Notification' in window&&Notification.permission==='default')Notification.requestPermission()}catch(x){}}
  S.segs=cargaSegs();S.notas=cargaNotas();cerrarSeg();S.cnt={desde,rad,id:s.id};S.popCnt=true;render();verCelda(desde,true);
  toast((rad?'Radicado '+rad:'Radicado del '+fCorta(desde))+' en seguimiento'+(s.recordar?' · recordatorio el '+fCorta(s.recordar)+' desde las '+(s.hora||SG.HORA_DEF):''));
}
function quitarSeg(id){
  const s=SG.quitarSeguimiento(REPO2,DUENO,id);if(!s)return;
  S.segs=cargaSegs();S.notas=cargaNotas();if(S.cnt&&S.cnt.id===id)S.cnt=null;render();
  toast('Radicado retirado del seguimiento',()=>{SG.guardarSeguimiento(REPO2,DUENO,{rad:s.rad,desde:s.desde,tipo:s.tipo,nota:s.nota,recordar:s.recordar,hora:s.hora,pend:s.pend});S.segs=cargaSegs();S.notas=cargaNotas();render()});
}

/* ===================== Alerta de vencimiento (abre el calendario automáticamente) ===================== */
function renderAlerta(){
  const urg=S.segs.filter(s=>SG.esUrgente(s)),a=$('alertaV');
  if(!urg.length||!ALERTA){a.hidden=true;return}
  a.hidden=false;
  a.innerHTML='<span class="avI">'+ic('alert')+'</span><div class="avT"><b>'+urg.length+(urg.length===1?' radicado en seguimiento vence':' radicados en seguimiento vencen')+' en 3 días hábiles o menos</b><div class="avL">'
    +urg.map(s=>{const r=SG.infoRad(s.desde);return '<button type="button" data-seg="'+s.id+'"><b>'+esc(s.rad||fCorta(s.desde))+'</b> · día '+r.n+' · '+(r.restan?'faltan '+r.restan:'vence hoy')+'</button>'}).join('')+'</div></div>'
    +'<button type="button" class="icoBtn" id="avX" aria-label="Ocultar aviso">'+ic('x')+'</button>';
}
const ALERTA_PARAM=new URLSearchParams(location.search).get('alerta')==='1';
let ALERTA=true;

/* ===================== Leyenda y estadísticas ===================== */
function renderLeyenda(){
  const L=[['ok','Días 1–14 · hábiles'],['d15','Día 15 · vence'],['corr','Días 16–20 · correspondencia'],['venc','Más de 20 · vencido']];
  $('legend').innerHTML=L.map(([c,t])=>'<span class="chipF cz-'+c+'"><i></i>'+t+'</span>').join('')+'<span class="chipF lgF"><i></i>Festivo</span><span class="chipF t-nota"><i></i>Nota</span>';
}
function renderStats(){
  const id=mesVisible();
  $('sSeg').textContent=S.segs.length;
  $('sVen').textContent=S.segs.filter(s=>SG.esUrgente(s)).length;
  $('sNot').textContent=S.notas.filter(e=>String(e.fecha).slice(0,7)===id).length;
  const h=new Date();$('hMes').textContent=MES[h.getMonth()].slice(0,3).toUpperCase();$('hDia').textContent=h.getDate();
  const pz=plazosDe(h);$('hPill').textContent=(pz.esHabil?'Hoy vence lo que llegó el ':'Último hábil: venció lo del ')+pz.vence15.getDate()+' '+MES[pz.vence15.getMonth()].slice(0,3)+'.';
}

/* ===================== Navegación en la hoja continua ===================== */
const MIN_I=hoy0-60,MAX_I=hoy0+36;
function asegura(i){let cam=false;if(i-2<S.r0){S.r0=Math.max(MIN_I,i-3);cam=true}if(i+2>S.r1){S.r1=Math.min(MAX_I,i+3);cam=true}return cam}
let progHasta=0;
function desplaza(top,suave){const b=$('calBody'),dist=Math.abs(top-b.scrollTop),sv=suave&&dist<b.clientHeight*2.5;progHasta=Date.now()+(sv?900:120);
  if(!sv){b.classList.remove('salto');void b.offsetWidth;b.classList.add('salto')}b.scrollTo({top:Math.max(0,top),behavior:sv?'smooth':'auto'})}
function irMes(i,suave){
  i=Math.max(MIN_I,Math.min(MAX_I,i));if(asegura(i))render();
  const id=K(mesDe(i)).slice(0,7),box=document.querySelector('#calGrid .mBox[data-m="'+id+'"]');
  if(box)desplaza(box.offsetTop-34,suave);
}
function verCelda(k,suave){
  const i=MIk(k);if(asegura(i))render();
  const c=document.querySelector('#calGrid .calD[data-k="'+k+'"]'),b=$('calBody');if(!c)return;
  const box=c.closest('.mBox'),top=box.offsetTop+c.offsetTop,vis0=b.scrollTop+40,vis1=b.scrollTop+b.clientHeight;
  if(top<vis0||top+c.offsetHeight>vis1)desplaza(top-b.clientHeight/2+c.offsetHeight/2,suave);
}
function irA(k,suave){S.sel=k;render();verCelda(k,suave!==false)}
function pasoMes(dir){const [y,m]=mesVisible().split('-').map(Number);irMes(y*12+m-1+dir,true)}
let rafS=0;
$('calBody').addEventListener('scroll',()=>{cierraCtx();if(rafS)return;rafS=requestAnimationFrame(()=>{rafS=0;const b=$('calBody');const libre=Date.now()>progHasta;
  if(libre&&b.scrollTop<260&&S.r0>MIN_I){const h0=b.scrollHeight,t0=b.scrollTop;S.r0=Math.max(MIN_I,S.r0-6);renderGrid();b.scrollTop=t0+(b.scrollHeight-h0)}
  else if(libre&&b.scrollTop+b.clientHeight>b.scrollHeight-260&&S.r1<MAX_I){S.r1=Math.min(MAX_I,S.r1+6);renderGrid()}
  renderBar();renderStats();})},{passive:true});
function pintar(desde,rad,id){S.cnt={desde,rad:rad||'',id:id||null};S.popCnt=true;render();verCelda(desde,true)}

/* ===================== Menú contextual (clic derecho) ===================== */
function abreCtx(k,x,y){
  S.sel=k;render();
  const nt=notasDe(k),d=D(k),m=$('ctx');
  m.innerHTML='<div class="ctxH"><b>'+cap(DIA[d.getDay()])+' '+d.getDate()+' de '+MES[d.getMonth()]+'</b>'+(fes(k)?'<small>Festivo · '+esc(fes(k))+'</small>':'')+'</div>'
    +'<button type="button" role="menuitem" data-c="nueva">'+ic('plus')+'<span>Nueva nota en este día</span></button>'
    +(nt.length?'<div class="ctxS">Notas del día</div>'+nt.map(e=>'<div class="ctxN" data-id="'+e.id+'"><button type="button" role="menuitem" data-c="ed" title="Editar nota">'+ic(e.segId?'pin':'note')+'<span><b>'+esc(e.titulo)+'</b>'+(e.desc?'<small>'+esc(e.desc)+'</small>':'')+'</span></button><button type="button" class="ctxDel" data-c="del" aria-label="Eliminar nota">'+ic('trash')+'</button></div>').join(''):'')
    +'<div class="ctxSep"></div>'
    +'<button type="button" role="menuitem" data-c="pintar">'+ic('eye')+'<span>Ver conteo desde este día</span></button>'
    +'<button type="button" role="menuitem" data-c="seguir">'+ic('pin')+'<span>Seguir un radicado que llegó este día</span></button>'
    +'<button type="button" role="menuitem" data-c="calc">'+ic('search')+'<span>¿En qué día va lo de este día?</span></button>';
  m.hidden=false;m.dataset.k=k;
  const w=m.offsetWidth,h=m.offsetHeight;
  m.style.left=Math.max(6,Math.min(innerWidth-w-6,x))+'px';m.style.top=Math.max(6,Math.min(innerHeight-h-6,y))+'px';
  const p=m.querySelector('button');if(p)p.focus({preventScroll:true});
}
function cierraCtx(){const m=$('ctx');if(m&&!m.hidden)m.hidden=true}
$('calGrid').addEventListener('contextmenu',e=>{const c=e.target.closest('.calD[data-k]');if(!c)return;e.preventDefault();abreCtx(c.dataset.k,e.clientX,e.clientY)});
$('ctx').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;const k=$('ctx').dataset.k,c=b.dataset.c,n=b.closest('.ctxN');cierraCtx();
  if(c==='nueva')abrir(null,{fecha:k});
  else if(c==='ed'&&n)abrir(S.notas.find(x=>x.id===n.dataset.id));
  else if(c==='del'&&n)eliminar(n.dataset.id);
  else if(c==='pintar')pintar(k,'');
  else if(c==='seguir')abrirSeg({desde:k});
  else if(c==='calc')calcDesde(k);});
$('ctx').addEventListener('keydown',e=>{const bs=[...$('ctx').querySelectorAll('button')],i=bs.indexOf(document.activeElement);
  if(e.key==='ArrowDown'){e.preventDefault();(bs[i+1]||bs[0]).focus()}else if(e.key==='ArrowUp'){e.preventDefault();(bs[i-1]||bs[bs.length-1]).focus()}else if(e.key==='Escape'){e.stopPropagation();cierraCtx()}});
document.addEventListener('mousedown',e=>{if(!e.target.closest('#ctx'))cierraCtx()});
window.addEventListener('resize',cierraCtx);
function calcDesde(k){$('cDesde').value=k;$('cAl').value=hoyK();renderCalc();$('tDia').scrollIntoView({behavior:'smooth',block:'nearest'});$('tDia').classList.remove('flash');void $('tDia').offsetWidth;$('tDia').classList.add('flash')}

/* ===================== Modal de notas ===================== */
let ultimoFoco=null;
function abrir(ev,pre){
  ultimoFoco=document.activeElement;S.edit=ev?ev.id:null;const e=ev||Object.assign({titulo:'',fecha:S.sel,desc:'',rad:''},pre||{});
  $('mTit').textContent=ev?'Editar nota':'Nueva nota';
  const d=D(e.fecha);$('mSub').textContent=cap(DIA[d.getDay()])+', '+d.getDate()+' de '+MES[d.getMonth()]+' de '+d.getFullYear();
  $('fTit').value=e.titulo;$('fFec').value=e.fecha;$('fDes').value=e.desc||'';$('fRad').value=e.rad||'';
  $('mDel').hidden=!ev;$('mErr').textContent='';$('fTit').classList.remove('err');
  $('ov').classList.add('on');$('ov').setAttribute('aria-hidden','false');setTimeout(()=>$('fTit').focus(),60);
}
function cerrar(){$('ov').classList.remove('on');$('ov').setAttribute('aria-hidden','true');S.edit=null;if(ultimoFoco&&ultimoFoco.focus)ultimoFoco.focus({preventScroll:true})}
function guardarNota(){
  const t=$('fTit').value.trim(),f=$('fFec').value;
  if(!t){$('fTit').classList.add('err');$('mErr').textContent='Escribe el texto de la nota.';$('fTit').focus();return}
  if(!okK(f)){$('mErr').textContent='Selecciona una fecha válida.';return}
  const data={titulo:t,fecha:f,tipo:'nota',ini:null,fin:null,rad:$('fRad').value.trim(),desc:$('fDes').value.trim()};
  if(S.edit){const e=S.notas.find(x=>x.id===S.edit);Object.assign(e,data,{mod:Date.now()});toast('Nota actualizada')}
  else{S.notas.push(Object.assign({id:uid(),creado:Date.now()},data));toast('Nota creada')}
  persist();cerrar();irA(f);
}
let papelera=null;
function eliminar(id){
  const i=S.notas.findIndex(e=>e.id===id);if(i<0)return;
  papelera={e:S.notas[i],i};S.notas.splice(i,1);persist();render();
  toast('Nota eliminada',()=>{if(papelera){S.notas.splice(papelera.i,0,papelera.e);persist();papelera=null;render();toast('Nota restaurada')}});
}

/* ===================== Toast ===================== */
let tT;
function toast(m,undo){const t=$('toast');$('tMsg').textContent=m;const b=$('tBtn');b.hidden=!undo;b.onclick=()=>{t.classList.remove('on');undo&&undo()};
  t.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>t.classList.remove('on'),undo?5000:2600)}
async function copiar(txt){try{await navigator.clipboard.writeText(txt);toast('Texto copiado')}catch(e){const a=document.createElement('textarea');a.value=txt;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('Texto copiado')}catch(x){toast('No se pudo copiar')}a.remove()}}

/* ===================== Eventos de interfaz ===================== */
$('calPrev').onclick=()=>pasoMes(-1);$('calNext').onclick=()=>pasoMes(1);
$('calHoy').onclick=()=>irA(hoyK());
$('calIr').addEventListener('change',e=>{const v=e.target.value;if(/^\d{4}-\d{2}$/.test(v)){const[y,m]=v.split('-').map(Number);irMes(y*12+m-1,true)}});
$('btnNuevo').onclick=()=>abrir();$('fab').onclick=()=>abrir();
if(INTEGRADO)$('btnTema').hidden=true;
$('btnTema').onclick=()=>{const r=document.documentElement;r.dataset.theme=r.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem('essa.tema',r.dataset.theme)}catch(e){}};
$('cntBar').addEventListener('click',e=>{if(e.target.closest('#cbX')){S.cnt=null;render()}else if(e.target.closest('#cbIr')&&S.cnt)verCelda(S.cnt.desde,true)});
$('alertaV').addEventListener('click',e=>{if(e.target.closest('#avX')){ALERTA=false;renderAlerta();return}const b=e.target.closest('[data-seg]');if(b){const s=S.segs.find(x=>x.id===b.dataset.seg);if(s)pintar(s.desde,s.rad,s.id)}});

$('calGrid').addEventListener('click',e=>{
  const nt=e.target.closest('.it[data-id]');if(nt){const o=S.notas.find(x=>x.id===nt.dataset.id);if(o){abrir(o);return}}
  const c=e.target.closest('.calD[data-k]');if(!c)return;
  S.sel=c.dataset.k;render();
  if(window.innerWidth<=1024)$('calPanel').scrollIntoView({behavior:'smooth',block:'start'});
});
$('calGrid').addEventListener('dblclick',e=>{const c=e.target.closest('.calD');if(c)abrir(null,{fecha:c.dataset.k})});
$('calGrid').addEventListener('keydown',e=>{if(e.target.classList.contains('calD')&&(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))){e.preventDefault();const r=e.target.getBoundingClientRect();abreCtx(e.target.dataset.k,r.left+20,r.top+20)}
  else if((e.key==='Enter'||e.key===' ')&&e.target.classList.contains('calD')){e.preventDefault();abrir(null,{fecha:e.target.dataset.k})}});
$('calGrid').addEventListener('mousemove',e=>{const c=e.target.closest('.calD.cz'),t=$('tip');
  if(!c||!S.cnt){t.hidden=true;return}const n=diaEn(S.cnt.desde,c.dataset.k),f=fase(n);
  t.innerHTML=(c.classList.contains('cz-nh')?'<b>No hábil</b> · sigue en el día '+n:'<b>Día hábil '+n+'</b> · '+esc(f.t));t.hidden=false;
  t.style.left=Math.min(window.innerWidth-t.offsetWidth-8,e.clientX+12)+'px';t.style.top=(e.clientY+14)+'px'});
$('calGrid').addEventListener('mouseleave',()=>{$('tip').hidden=true});

$('calPanel').addEventListener('click',e=>{
  const ac=e.target.closest('[data-act]');
  if(ac){const a=ac.dataset.act;if(a==='pintar')pintar(S.sel,'');else if(a==='calc')calcDesde(S.sel);else if(a==='seguir')abrirSeg({desde:S.sel});return}
  const sg=e.target.closest('[data-seg]');if(sg){const s=S.segs.find(x=>x.id===sg.dataset.seg);if(s)pintar(s.desde,s.rad,s.id)}
});
['cDesde','cAl','cRad'].forEach(id=>$(id).addEventListener('input',renderCalc));
$('cRes').addEventListener('click',e=>{const a=$('cDesde').value,b=$('cAl').value||hoyK(),rad=$('cRad').value.trim();if(!okK(a))return;
  if(e.target.closest('#cVer'))pintar(a,rad);
  else if(e.target.closest('#cSeg')){const ya=S.segs.find(s=>s.desde===a&&(s.rad||'')===rad);abrirSeg(ya?{id:ya.id}:{desde:a,rad})}
  else if(e.target.closest('#cCopy'))copiar(textoRad(rad,a,b));});
$('segL').addEventListener('click',e=>{const d=e.target.closest('[data-sed]');if(d){abrirSeg({id:d.dataset.sed});return}
  const l=e.target.closest('[data-seg]');if(l){const s=S.segs.find(x=>x.id===l.dataset.seg);if(s){$('cDesde').value=s.desde;$('cRad').value=s.rad||'';$('cAl').value=hoyK();renderCalc();pintar(s.desde,s.rad,s.id)}}});
$('segL').addEventListener('keydown',e=>{if(e.key==='Enter'){const l=e.target.closest('[data-seg]');if(l)l.click()}});
/* modal de seguimiento */
let _sugT=0;
function sugiere(inp){clearTimeout(_sugT);_sugT=setTimeout(()=>{const L=SG.sugerirRad(inp.value,8);$('sRadL').innerHTML=L.map(r=>'<option value="'+esc(r.rad)+'">'+esc(fCorta(r.desde)+(r.solicitante?' · '+r.solicitante:''))+'</option>').join('')},120)}
$('sRad').addEventListener('input',()=>{sugiere($('sRad'));if(autoRad(false))$('sErr').textContent='';pintaSeg()});
$('sAuto').addEventListener('click',e=>{const b=e.target.closest('[data-pa]');if(!b)return;const t=$('sPend');t.value=(t.value.trim()?t.value.trim()+'\n':'')+b.dataset.pa;pintaSeg()});
$('sPend').addEventListener('input',()=>fichaRad(SG.buscarRad($('sRad').value)));
$('sHora').addEventListener('change',e=>{segHora=e.target.value||SG.HORA_DEF});
$('cRad').addEventListener('input',()=>{sugiere($('cRad'));const i=SG.buscarRad($('cRad').value);if(i&&i.desde){$('cDesde').value=i.desde;renderCalc()}});
$('sRec').addEventListener('click',e=>{const b=e.target.closest('[data-r]');if(!b)return;segRec=b.dataset.r;pintaSeg()});
$('sRecF').addEventListener('change',e=>{segRec=okK(e.target.value)?e.target.value:'';pintaSeg()});
$('sDesde').addEventListener('change',pintaSeg);
$('sOk').onclick=guardarSeg;$('sCan').onclick=cerrarSeg;$('sX').onclick=cerrarSeg;
$('sDel').onclick=()=>{const id=S.segEdit;cerrarSeg();if(id)quitarSeg(id)};
$('sForm').onsubmit=e=>{e.preventDefault();guardarSeg()};
$('ovSeg').addEventListener('mousedown',e=>{if(e.target===$('ovSeg'))cerrarSeg()});
/* modal de notas */
$('mOk').onclick=guardarNota;$('mCan').onclick=cerrar;$('mX').onclick=cerrar;
$('mDel').onclick=()=>{const id=S.edit;cerrar();eliminar(id)};
$('mForm').onsubmit=e=>{e.preventDefault();guardarNota()};
$('fTit').oninput=()=>{$('fTit').classList.remove('err');$('mErr').textContent=''};
$('ov').addEventListener('mousedown',e=>{if(e.target===$('ov'))cerrar()});

document.addEventListener('keydown',e=>{
  const ovOn=$('ov').classList.contains('on')?'ov':$('ovSeg').classList.contains('on')?'ovSeg':null;
  if(ovOn){
    if(e.key==='Escape'){ovOn==='ov'?cerrar():cerrarSeg()}
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){ovOn==='ov'?guardarNota():guardarSeg()}
    return}
  if(!$('ctx').hidden){if(e.key==='Escape')cierraCtx();return}
  if(e.key==='Escape'&&INTEGRADO){try{window.parent.postMessage({tipo:'essa-cal-cerrar'},'*')}catch(x){}return}
  const tg=e.target.tagName;if(tg==='INPUT'||tg==='TEXTAREA'||tg==='SELECT'||e.ctrlKey||e.metaKey||e.altKey)return;
  const mv={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];
  if(mv!==undefined){e.preventDefault();irA(addK(S.sel,mv));const c=document.querySelector('#calGrid .calD.sel');if(c)c.focus({preventScroll:true});return}
  if(e.key==='PageUp'){e.preventDefault();pasoMes(-1)}
  else if(e.key==='PageDown'){e.preventDefault();pasoMes(1)}
  else if(e.key==='t'||e.key==='T')irA(hoyK());
  else if(e.key==='n'||e.key==='N'){e.preventDefault();abrir()}
});
/* cambios hechos desde el Cuadro de Mando u otra ventana */
const recarga=()=>{const n=cargaNotas(),s=cargaSegs();if(JSON.stringify(n)!==JSON.stringify(S.notas)||JSON.stringify(s)!==JSON.stringify(S.segs)){S.notas=n;S.segs=s;render()}};
for(const w of [window.parent,window.top]){try{if(w&&w!==window)w.addEventListener(SG.EVENTO_CAMBIO,()=>setTimeout(recarga,30))}catch(e){}}
window.addEventListener('focus',recarga);
window.addEventListener('storage',recarga);
let hoyRef=hoyK();setInterval(()=>{if(hoyK()!==hoyRef){hoyRef=hoyK();render()}},60000);

if(!INTEGRADO){try{const t=localStorage.getItem('essa.tema');if(t)document.documentElement.dataset.theme=t}catch(e){}}
$('cAl').value=hoyK();
migrarCalendarioAnterior();
try{if(SG.sincronizar(REPO2,DUENO))S.segs=cargaSegs()}catch(e){}
render();
for(const w of [window,window.parent,window.top]){try{w&&w.addEventListener(SG.IDX_EVENTO,()=>{try{if(SG.sincronizar(REPO2,DUENO)){S.segs=cargaSegs();render()}}catch(e){}})}catch(e){}}
/* v71 · Abierto por la alerta global del Asistente: muestra el aviso y pinta el radicado más próximo a vencer */
function enfocaAlerta(){ALERTA=true;S.segs=cargaSegs();S.notas=cargaNotas();render();
  const u=S.segs.filter(s=>SG.esUrgente(s)).sort((a,b)=>SG.diaEn(b.desde,hoyK())-SG.diaEn(a.desde,hoyK()))[0];
  if(u)pintar(u.desde,u.rad,u.id)}
if(ALERTA_PARAM)setTimeout(enfocaAlerta,250);
window.addEventListener('message',e=>{const d=e.data||{};if(d.tipo==='essa-cal-alerta')enfocaAlerta();else if(d.tipo==='essa-cal-refresca')recarga();
  else if(d.tipo==='essa-cal-seguir'){recarga();const i=SG.buscarRad(d.rad);const desde=d.desde||(i&&i.desde)||'';const ya=S.segs.find(x=>x.rad&&x.rad.replace(/\D/g,'')===String(d.rad||'').replace(/\D/g,''));if(ya){pintar(ya.desde,ya.rad,ya.id);abrirSeg({id:ya.id})}else{if(okK(desde))pintar(desde,d.rad);abrirSeg({rad:d.rad,desde:okK(desde)?desde:S.sel})}}
  else if(d.tipo==='essa-cal-seg'){recarga();const s=S.segs.find(x=>x.id===d.id);if(s){pintar(s.desde,s.rad,s.id);abrirSeg({id:s.id})}}});
requestAnimationFrame(()=>{irMes(hoy0,false);renderBar();verCelda(S.sel,false);requestAnimationFrame(()=>document.documentElement.classList.add('calListo'));
  if(ALERTA_PARAM){const u=S.segs.filter(s=>SG.esUrgente(s)).sort((a,b)=>diaEn(b.desde,hoyK())-diaEn(a.desde,hoyK()))[0];if(u)pintar(u.desde,u.rad,u.id)}});
window.__cal={S,render,irA,pintar,abreCtx,abrirSeg};
})();
