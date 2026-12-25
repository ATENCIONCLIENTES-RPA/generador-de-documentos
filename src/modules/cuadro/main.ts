// @ts-nocheck — cuerpo legado del módulo «cuadro», extraído sin cambios de lógica desde el HTML original.
import '../../styles/fonts.css';
import '../shared/module-embedded.css';
import '../../components/guided-tour/guided-tour.css';
import './cuadro.base.css';
import './cuadro.redesign.css';
import '../shared/module-bridge';
import * as SG from '../../services/seguimiento';
import { GuidedTour } from '../../components/guided-tour/guided-tour';
import { SAL_ANALISTAS, HUELLAS_RUTAS, HUELLAS_SUBRUTAS, HUELLAS_ADMIN_DUP, HUELLAS_PLAZO } from './analistas.huellas';

(function(){
  const SUN='<circle cx="12" cy="12" r="4.5"/><path d="M12 2.5v2M12 19.5v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M2.5 12h2M19.5 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>';
  const MOON='<path d="M20.5 14.2a8.5 8.5 0 1 1-9.7-11.7 7 7 0 0 0 9.7 11.7Z"/>';
  const wrap=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
  const logo=document.getElementById('brand2Logo'); if(logo) logo.innerHTML=wrap(SUN);
  const knob=document.getElementById('ttKnob2'), toggle=document.getElementById('themeToggle2');
  function applyTheme(mode){
    document.documentElement.setAttribute('data-theme',mode);
    if(knob) knob.innerHTML=wrap(mode==='dark'?MOON:SUN);
    if(toggle) toggle.title=mode==='dark'?'Cambiar a modo claro':'Cambiar a modo oscuro';
    try{ localStorage.setItem('essa_cm_theme',mode); }catch(e){}
  }
  let saved='light'; try{ saved=localStorage.getItem('essa_cm_theme')||'light'; }catch(e){}
  applyTheme(saved);
  if(toggle) toggle.addEventListener('click',()=>{
    applyTheme(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark');
  });
})();


const APPDATA=(window.AD&&(AD.data||AD.backup))||null;
const appDataGet=k=>APPDATA?APPDATA.getItem(k):localStorage.getItem(k);
const appDataSet=(k,v)=>{ if(APPDATA){ if(!APPDATA.setItem(k,v)) throw new Error('No se pudo guardar en el repositorio local'); return true; } localStorage.setItem(k,v); return true; };
const appDataRemove=k=>APPDATA?APPDATA.removeItem(k):localStorage.removeItem(k);
/* v71 · seguimiento de radicados (ver bloque «Seguimiento de radicados») */
const SG_REPO={getItem:k=>appDataGet(k),setItem:(k,v)=>appDataSet(k,v)};
let _segCache=null, _segDe=null;
let SEG_X=null, SEG_TIPO='insumo', SEG_REC='';

const CFG = {
  diasHabiles: 15,
  medios: ['Escrito','Página Web','E-Mail'],
  criticoDias: 2,
  proximoDias: 5,
  patronRelleno: /0{5,}$/,
  equipo: [],
  diasVencidas: 20,
  rutasExcluidas: ['ESSA-DISTRIBUCION Y ALISTAMIENTO DE CORRESPONDENCIA',
                   'GESTION DOCUMENTAL',
                   'SGEPM - NOVEDADES VENTA DE FACTURAS'],
  prefijosTramite: /^(27|28|29|30|31|39|41)/,   /* v75 · solo procesos PQRS (27xx–31xx, 39xx, 41xx); 1405 y demás quedan por fuera */
  colores: ['#d93025','#f29d38','#f7c600','#2e9e5b','#1565d8','#7b61d8','#61708a']
};

const _FANTASMA={};
const $ = id => { const e=document.getElementById(id); if(e) return e;
  if(!_FANTASMA[id]){ _FANTASMA[id]=document.createElement('div'); reportaError('Elemento #'+id+' no encontrado'); }
  return _FANTASMA[id]; };
const _ERRS=[];
function reportaError(donde,err){
  const msg=donde+(err?': '+(err.message||err):'');
  if(_ERRS.includes(msg)) return; _ERRS.push(msg); console.error('[Cuadro de Control]',msg,err||'');
  let b=document.getElementById('barraErr');
  if(!b){ b=document.createElement('div'); b.id='barraErr';
    b.innerHTML='<b>⚠ Se presentó un error en el cuadro de control.</b> <span></span> '+
      '<button onclick="location.reload()">Recargar</button> <button onclick="this.parentNode.remove()">Cerrar</button>';
    (document.body||document.documentElement).appendChild(b); }
  b.querySelector('span').textContent=_ERRS.slice(-3).join(' · ');
}
window.addEventListener('error',e=>reportaError('Error',e.error||e.message));
window.addEventListener('unhandledrejection',e=>reportaError('Error asíncrono',e.reason));
const seguro=(fn,nombre)=>function(){ try{ return fn.apply(this,arguments); }catch(e){ reportaError(nombre,e); } };

function pascua(y){
  const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,
    f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,
    i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),
    mes=Math.floor((h+l-7*m+114)/31),dia=((h+l-7*m+114)%31)+1;
  return new Date(y,mes-1,dia);
}
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const aLunes=d=>{const x=new Date(d);const w=x.getDay();if(w!==1)x.setDate(x.getDate()+((8-w)%7));return x;};
const clave=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const cacheFest={};
function festivos(y){
  if(cacheFest[y]) return cacheFest[y];
  const P=pascua(y), F=[
    new Date(y,0,1), aLunes(new Date(y,0,6)), aLunes(new Date(y,2,19)),
    addD(P,-3), addD(P,-2), new Date(y,4,1),
    aLunes(addD(P,39)), aLunes(addD(P,60)), aLunes(addD(P,68)),
    aLunes(new Date(y,5,29)), new Date(y,6,20), new Date(y,7,7),
    aLunes(new Date(y,7,15)), aLunes(new Date(y,9,12)), aLunes(new Date(y,10,1)),
    aLunes(new Date(y,10,11)), new Date(y,11,8), new Date(y,11,25)
  ];
  return cacheFest[y]=new Set(F.map(clave));
}
const esHabil = d => d.getDay()!==0 && d.getDay()!==6 && !festivos(d.getFullYear()).has(clave(d));

const HOY=new Date(); HOY.setHours(0,0,0,0);
{ const s=HOY.toLocaleDateString('es-CO',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}).replace(',','');
  $('hoyTxt').textContent=s.charAt(0).toUpperCase()+s.slice(1);
  $('calMesMini').textContent=HOY.toLocaleDateString('es-CO',{month:'short'}).replace('.','');
  $('calDiaMini').textContent=String(HOY.getDate()).padStart(2,'0'); }
const ESCALERA=[], ESCALERA_EXT=[], MAPA_DIA={};
(function(){
  let cur=new Date(HOY), n=0;
  while(n<CFG.diasVencidas){
    if(esHabil(cur)){ n++; const k=clave(cur);
      const it={dia:n,fecha:new Date(cur),k};
      ESCALERA_EXT.push(it); MAPA_DIA[k]=n;
      if(n<=CFG.diasHabiles) ESCALERA.push(it);
    }
    cur=addD(cur,-1);
  }
})();
(function(){ const d15=ESCALERA.find(s=>s.dia===CFG.diasHabiles);
  const f=d15?d15.fecha.toLocaleDateString('es-CO',{day:'2-digit',month:'long',year:'numeric'}):'';
  $('rangoTxt').innerHTML = !d15 ? '' : (esHabil(HOY)
    ? 'Hoy vence lo que llegó el <b>'+f+'</b>'
    : 'Último día hábil: venció lo que llegó el <b>'+f+'</b>'); })();
function aDiaHabil(d){ let x=new Date(d),g=0; while(!esHabil(x)&&g<15){x=addD(x,1);g++;} return x; }
const CACHE_VTO={};
function fechaVence(recibo){
  if(!recibo) return null;
  const k=clave(recibo); if(CACHE_VTO[k]) return CACHE_VTO[k];
  let d=aDiaHabil(recibo), n=1;
  while(n<CFG.diasHabiles){ d=addD(d,1); if(esHabil(d)) n++; }
  return CACHE_VTO[k]=d;
}
function celdaVence(recibo){
  const v=fechaVence(recibo); if(!v) return '—';
  const dd=difDias(v,HOY);
  if(dd<0)   return '<span class="vtoPas">'+dFmt(v)+'</span>';
  if(dd===0) return '<span class="vtoHoy">'+dFmt(v)+' · hoy</span>';
  return dFmt(v)+' <span class="sp">'+DIA_CORTO[v.getDay()]+'</span>';
}

const esFechaObj = v => Object.prototype.toString.call(v)==='[object Date]';
const dFmt = d => esFechaObj(d) && !isNaN(d) ? d.toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'}) : '—';
const difDias = (a,b) => Math.round((new Date(a.getFullYear(),a.getMonth(),a.getDate())-new Date(b.getFullYear(),b.getMonth(),b.getDate()))/86400000);
const txt = v => (v==null||v==='') ? '' : String(v).replace(/_x000D_/g,' ').replace(/\s+/g,' ').trim();
const num = v => v==null||v==='' ? '' : (typeof v==='number' ? (Number.isInteger(v)?String(v):v.toFixed(0)) : String(v).trim());
const esc = t => String(t==null?'':t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const nfmt = n => n.toLocaleString('es-CO');
const _sinTildeCache = new Map();
const sinTilde = s => {
  const str = String(s == null ? '' : s).trim();
  if (!str) return '';
  if (str.length <= 80) {
    const hit = _sinTildeCache.get(str);
    if (hit !== undefined) return hit;
    const res = str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (_sinTildeCache.size < 4000) _sinTildeCache.set(str, res);
    return res;
  }
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
};
const soloNum = v => num(v).replace(/\D/g,'');
const _canonCache = new Map();
const canonNombre = s => {
  const str = String(s == null ? '' : s).replace(/\(.*?\)/g, '').trim();
  if (!str) return '';
  const hit = _canonCache.get(str);
  if (hit !== undefined) return hit;
  const res = sinTilde(str).replace(/\s+/g, ' ').trim();
  if (_canonCache.size < 2000) _canonCache.set(str, res);
  return res;
};
const extraeUsuarioRevision = (r: any): string => {
  if (r == null) return '';
  const val = typeof r === 'object'
    ? (r.USUARIO_RESPONSABLE_REVISION
        ?? r['Usuario Responsable Revision']
        ?? r['USUARIO RESPONSABLE REVISION']
        ?? r['Usuario responsable revisión']
        ?? r['Responsable Revision']
        ?? '')
    : r;
  return txt(val);
};
const limpiaUsuario = (s: any) => extraeUsuarioRevision(s);

function parseFecha(v){
  if(v==null||v==='') return null;
  if(esFechaObj(v)) return isNaN(v)?null:new Date(v.getFullYear(),v.getMonth(),v.getDate());
  if(typeof v==='number'){ const d=new Date(Math.round((v-25569)*86400000));
    return isNaN(d)?null:new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()); }
  const s=String(v).trim();
  let m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if(m) return new Date(+m[3],+m[2]-1,+m[1]);
  m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if(m) return new Date(+m[1],+m[2]-1,+m[3]);
  const d=new Date(s); return isNaN(d)?null:new Date(d.getFullYear(),d.getMonth(),d.getDate());
}
const MEDIOS_OK = CFG.medios.map(sinTilde);
function medioValido(m){
  const s=sinTilde(m);
  if(!s||s==='sin medio') return false;
  return MEDIOS_OK.some(x=>s===x)||/correo|e-?mail/.test(s)||/pagina web|portal web/.test(s)||/^escrito/.test(s);
}
const esCorreo = m => /correo|e-?mail/.test(sinTilde(m));

const _esObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const _str=v=>(v==null||typeof v==='object')?'':String(v);
const _strs=v=>(Array.isArray(v)?v:(v==null||v===''?[]:[v])).filter(x=>x!=null&&typeof x!=='object').map(String).filter(s=>s!=='');
const _fecha=v=>/^\d{4}-\d{2}-\d{2}$/.test(_str(v))?_str(v):'';
const _color=v=>/^#[0-9a-f]{6}$/i.test(_str(v))?_str(v):'';
/* Únicos plazos que puede elegir el usuario autorizado. */
const PLAZOS_VALIDOS=[1,2,3,4,5,10,15];
const plazoValido=n=>PLAZOS_VALIDOS.includes(n);
function sanearMapa(o,fn){ const r={}; if(!_esObj(o)) return r;
  Object.keys(o).forEach(k=>{ try{ const v=fn(o[k],k); if(v!==undefined) r[k]=v; }catch(e){} }); return r; }
const SANEA={
  ajustes:o=>sanearMapa(o,v=>_fecha(v)||undefined),
  plazos:o=>sanearMapa(o,v=>{ const n=parseInt(_str(v),10);
    return plazoValido(n)?n:undefined; }),
  procCancel:o=>sanearMapa(o,v=>{ if(!_esObj(v)) return undefined;
    const e=_str(v.e); if(e!=='c'&&e!=='n') return undefined;
    const r={e}; const f=_fecha(v.f); if(f) r.f=f;
    const u=_str(v.u); if(u) r.u=u; const fv=_fecha(v.v); if(fv) r.v=fv;
    if('j' in v) r.j=_str(v.j).slice(0,500); return r; }),
  marcas:o=>sanearMapa(o,v=>{ if(!_esObj(v)) return undefined; const r=Object.assign({},v);
    if('nota' in r){ r.nota=_str(r.nota); if(!r.nota) delete r.nota; }
    if('color' in r){ r.color=_color(r.color); if(!r.color) delete r.color; }
    if('vis' in r && !_fecha(r.vis)) delete r.vis;
    return (r.nota||r.color)?r:undefined; }),
  evac:o=>sanearMapa(o,(v,k)=>{ if(v==null||v===false) return undefined;
    const r=_esObj(v)?Object.assign({},v):{}; r.f=_fecha(r.f); r.r=_str(r.r)||k; r.u=_str(r.u);
    if('vis' in r && !_fecha(r.vis)) delete r.vis; return r; }),
  exp:o=>sanearMapa(o,v=>{ if(!_esObj(v)) return undefined; const r=Object.assign({},v);
    ['est','n'].forEach(x=>{ if(x in r){ r[x]=_str(r[x]); if(!r[x]) delete r[x]; } });
    if('c' in r){ r.c=_color(r.c); if(!r.c) delete r.c; }
    if('vis' in r && !_fecha(r.vis)) delete r.vis;
    if('ev' in r && !_fecha(r.ev)) delete r.ev; return r; }),
  chk:o=>sanearMapa(o,v=>(v&&typeof v!=='object')?1:undefined),
  cons:o=>sanearMapa(o,(v,k)=>{ if(!_esObj(v)) return undefined; const r=Object.assign({},v);
    if('ev' in r){ r.ev=_fecha(r.ev)||(/^\d{8}$/.test(_str(r.ev))?_str(r.ev).replace(/(\d{4})(\d{2})(\d{2})/,'$1-$2-$3'):''); if(!r.ev) delete r.ev; }
    ['obs','cons'].forEach(x=>{ if(x in r){ r[x]=_str(r[x]); if(!r[x]) delete r[x]; } });
    if('f' in r) r.f=normFoto(r.f,k); return r; }),
  hist:o=>sanearMapa(o,(v,k)=>{ if(!_esObj(v)) return undefined; const r={};
    ['u','r','p','c','t','fr','fv','s','cl','tr','n','o','g','ev','vb','tram'].forEach(x=>r[x]=_str(v[x]));
    if(!r.p) r.p=k; if(!r.u) return undefined; return r; }),
  cuaderno:v=>({ notas:sanearMapa(_esObj(v)&&v.notas,x=>{ const a=_strs(x); return a.length?a:undefined; }),
                 cumple:sanearMapa(_esObj(v)&&v.cumple,x=>{ const a=_strs(x); return a.length?a:undefined; }) }),
  cal:v=>{ const b=SANEA.cuaderno(v); b.u=sanearMapa(_esObj(v)&&v.u,x=>SANEA.cuaderno(x)); return b; },
  listas:(o,def)=>{ const r={}; Object.keys(def).forEach(k=>r[k]=Array.isArray(o&&o[k])?_strs(o[k]):def[k].slice());
    if(_esObj(o)) Object.keys(o).forEach(k=>{ if(!(k in r) && Array.isArray(o[k])) r[k]=_strs(o[k]); }); return r; }
};

const LS='essa_fechas_correo';
let AJUSTES={};
try{ AJUSTES=JSON.parse(appDataGet(LS)||'{}'); }catch(e){ AJUSTES={}; }
AJUSTES=SANEA.ajustes(AJUSTES);
const guardaAjustes=()=>{ try{ appDataSet(LS,JSON.stringify(AJUSTES)); }catch(e){ reportaError('No se pudo guardar ('+LS+'): almacenamiento lleno',e); } };

const LS_PLAZOS='essa_plazos';
let PLAZOS={};
try{ PLAZOS=JSON.parse(appDataGet(LS_PLAZOS)||'{}'); }catch(e){ PLAZOS={}; }
PLAZOS=SANEA.plazos(PLAZOS);
const guardaPlazos=()=>{ try{ appDataSet(LS_PLAZOS,JSON.stringify(PLAZOS)); }
  catch(e){ reportaError('No se pudo guardar ('+LS_PLAZOS+'): almacenamiento lleno',e); } };
const diasRad=d=>PLAZOS[d.llave||d.radicado]||CFG.diasHabiles;

/* Decisión de cancelación POR PROCESO. Se guarda con el número de proceso como
   clave para que cada uno se gestione de forma independiente, aunque el radicado
   tenga varios. e:'c' = cancelar, e:'n' = no cancelar. */
const LS_PCANCEL='essa_proc_cancel';
let PROC_CANCEL={};
try{ PROC_CANCEL=JSON.parse(appDataGet(LS_PCANCEL)||'{}'); }catch(e){ PROC_CANCEL={}; }
PROC_CANCEL=SANEA.procCancel(PROC_CANCEL);
const guardaProcCancel=()=>{ try{ appDataSet(LS_PCANCEL,JSON.stringify(PROC_CANCEL)); }
  catch(e){ reportaError('No se pudo guardar ('+LS_PCANCEL+'): almacenamiento lleno',e); } };
const procEstado=num=>{ const e=PROC_CANCEL[String(num)]; return e&&(e.e==='c'||e.e==='n')?e.e:''; };

let CRUDO={sac:[],mer:[]}, DATOS=[], DATOS_INF=[], INDICE={}, nRelleno=0, nCancel=0, nRuta=0;

const RUTAS_NO = CFG.rutasExcluidas.map(sinTilde);
const rutaExcluida = r => { const s=sinTilde(r); return !!s && RUTAS_NO.some(x=>s===x||s.indexOf(x)===0); };
const estadoCancel = v => /^(c|cancelad[oa])$/.test(sinTilde(v));
const esCancelado = r => estadoCancel(r.SUBESTADO) || estadoCancel(r.ESTADO_FIN_INICIAL);
const tramiteAdmitido = cod => CFG.prefijosTramite.test(String(cod||''));

const LS_MK='essa_marcas';
let MARCAS={};
try{ MARCAS=JSON.parse(appDataGet(LS_MK)||'{}'); }catch(e){ MARCAS={}; }
MARCAS=SANEA.marcas(MARCAS);
const guardaMarcas=()=>{ try{ appDataSet(LS_MK,JSON.stringify(MARCAS)); }catch(e){ reportaError('No se pudo guardar ('+LS_MK+'): almacenamiento lleno',e); } };
const marcaDe = d => MARCAS[d.llave||d.radicado] || {};
const LS_EV='essa_evacuados';
let EVAC={};
try{ EVAC=JSON.parse(appDataGet(LS_EV)||'{}'); }catch(e){ EVAC={}; }
EVAC=SANEA.evac(EVAC);
const guardaEvac=()=>{ try{ appDataSet(LS_EV,JSON.stringify(EVAC)); }catch(e){ reportaError('No se pudo guardar ('+LS_EV+'): almacenamiento lleno',e); } };
const claveR = d => d.llave||d.radicado;
const evacuado = d => !!EVAC[claveR(d)];
const LS_ALERTA='essa_alertas_evacuadas';
let ALERTA_EV={};
try{ const v=JSON.parse(appDataGet(LS_ALERTA)||'{}'); ALERTA_EV=(v&&typeof v==='object'&&!Array.isArray(v))?v:{}; }catch(e){ ALERTA_EV={}; }
const guardaAlertaEv=()=>{ try{ appDataSet(LS_ALERTA,JSON.stringify(ALERTA_EV)); }
  catch(e){ reportaError('No se pudo guardar ('+LS_ALERTA+'): almacenamiento lleno',e); } };
function rgba(hex,a){
  const m=/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex||''));
  if(!m) return 'transparent';
  return 'rgba('+parseInt(m[1],16)+','+parseInt(m[2],16)+','+parseInt(m[3],16)+','+a+')';
}

function tokNombre(s){
  return sinTilde(String(s==null?'':s).replace(/\(.*?\)/g,' '))
    .replace(/^cont?\s*[-.:]\s*/,'').replace(/[^a-z ]/g,' ').split(/\s+/).filter(Boolean);
}
let EQUIPO = [];
function puntaje(v,c){
  if(!v.length || !(v[0]===c[0] || (v[0].startsWith(c[0]) && v[0].length>c[0].length))) return 0;
  let j=0, full=0;
  for(const t of v){
    let ok=false;
    while(j<c.length){
      const ct=c[j], nx=c[j+1];
      if(t===ct){ full++; j++; ok=true; break; }
      if(nx && t===ct+nx){ full+=2; j+=2; ok=true; break; }
      if(nx && t.length>ct.length && t.startsWith(ct) && nx.startsWith(t.slice(ct.length))){
        full++; j+=2; ok=true; break; }
      if(t.length<ct.length && ct.startsWith(t)){ j++; ok=true; break; }
      j++;
    }
    if(!ok) return 0;
  }
  return full>=2 ? full : 0;
}
function sha256hex(str){
  const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const b=new TextEncoder().encode(str), l=b.length, n=((l+9+63)>>6)<<6, m=new Uint8Array(n);
  m.set(b); m[l]=0x80; const dv=new DataView(m.buffer); dv.setUint32(n-4,l*8);
  let H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const W=new Uint32Array(64), r=(x,y)=>(x>>>y)|(x<<(32-y));
  for(let o=0;o<n;o+=64){
    for(let i=0;i<16;i++) W[i]=dv.getUint32(o+i*4);
    for(let i=16;i<64;i++){ const s0=r(W[i-15],7)^r(W[i-15],18)^(W[i-15]>>>3), s1=r(W[i-2],17)^r(W[i-2],19)^(W[i-2]>>>10); W[i]=(W[i-16]+s0+W[i-7]+s1)|0; }
    let a=H[0],bb=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
    for(let i=0;i<64;i++){ const t1=(h+(r(e,6)^r(e,11)^r(e,25))+((e&f)^(~e&g))+K[i]+W[i])|0, t2=((r(a,2)^r(a,13)^r(a,22))+((a&bb)^(a&c)^(bb&c)))|0;
      h=g; g=f; f=e; e=(d+t1)|0; d=c; c=bb; bb=a; a=(t1+t2)|0; }
    H=[(H[0]+a)|0,(H[1]+bb)|0,(H[2]+c)|0,(H[3]+d)|0,(H[4]+e)|0,(H[5]+f)|0,(H[6]+g)|0,(H[7]+h)|0];
  }
  return H.map(v=>(v>>>0).toString(16).padStart(8,'0')).join('');
}
const canonHuella=n=>String(n==null?'':n).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()
  .replace(/[^A-Z ]/g,' ').split(/\s+/).filter(Boolean).sort().join(' ');
const huellaNombre=n=>sha256hex(SAL_ANALISTAS+'|'+canonHuella(n)).slice(0,24);
/* v46 · Administración del equipo (opción A). Las altas y bajas del
   administrador rigen de inmediato en su equipo (capa local) y se vuelcan a un
   nuevo analistas.huellas.ts para la siguiente versión. Solo huellas. */
const LS_HEQ='essa_huellas_equipo';
function heqLee(){ try{ const o=JSON.parse(appDataGet(LS_HEQ)||'null')||{};
  return {alta:(o.alta&&typeof o.alta==='object')?o.alta:{}, quita:(o.quita&&typeof o.quita==='object')?o.quita:{}, baja:Array.isArray(o.baja)?o.baja:[], log:Array.isArray(o.log)?o.log:[]}; }catch(e){ return {alta:{},quita:{},baja:[],log:[]}; } }
const HEQ=heqLee();
function heqMezcla(base,k){ const fuera=new Set(HEQ.baja.concat(HEQ.quita[k]||[]));
  const L=(base||[]).filter(h=>!fuera.has(h)); (HEQ.alta[k]||[]).forEach(h=>{ if(!L.includes(h)) L.push(h); }); return L; }
const HR_EF={}, HS_EF={};
function heqCalcula(){
  Object.keys(HUELLAS_RUTAS||{}).concat(['pq','rc','rs','sp','so']).forEach(k=>{ HR_EF[k]=heqMezcla(HUELLAS_RUTAS[k],k); });
  Object.keys(HUELLAS_SUBRUTAS||{}).concat(['es','so']).forEach(k=>{ HS_EF[k]=heqMezcla(HUELLAS_SUBRUTAS[k],'sub_'+k); });
}
heqCalcula();
const RUTA_POR_HUELLA=new Map();
Object.keys(HR_EF).forEach(k=>(HR_EF[k]||[]).forEach(h=>RUTA_POR_HUELLA.set(h,k)));
const HAY_ANALISTAS=RUTA_POR_HUELLA.size>0;
const CACHE_HUELLA=new Map();
function esAnalista(raw){ const r=txt(raw); if(!r) return '';
  if(!CACHE_HUELLA.has(r)) CACHE_HUELLA.set(r,RUTA_POR_HUELLA.get(huellaNombre(r))||'');
  return CACHE_HUELLA.get(r); }
function respAnalista(d){
  if(!d) return '';
  if(esAnalista(d.respSac)) return d.respSac;
  if(esAnalista(d.gestor)) return d.gestor;
  return '';
}
/* v42 · Sub-rutas de Peticiones (Ruta Especializada y SOMOS): membresía por huella. */
const SUBRUTA_POR_HUELLA=new Map();
Object.keys(HS_EF).forEach(k=>(HS_EF[k]||[]).forEach(h=>{
  const a=SUBRUTA_POR_HUELLA.get(h)||[]; if(!a.includes(k)) a.push(k); SUBRUTA_POR_HUELLA.set(h,a); }));
function subRutasDe(raw){ const r=txt(raw); if(!r) return [];
  return SUBRUTA_POR_HUELLA.get(huellaNombre(r))||[]; }
function rutasDesdeInformes(out){
  if(!HAY_ANALISTAS) return false;
  const det={}, vistos=new Set(), vistosSub=new Set();
  Object.keys(HR_EF).forEach(k=>det[k]=[]);
  Object.keys(HS_EF).forEach(k=>{ if(!det[k]) det[k]=[]; });
  const toma=nm=>{ const r=txt(nm); if(!r) return;
    const h=huellaNombre(r);
    subRutasDe(r).forEach(k=>{ const kk=k+'|'+h; if(!vistosSub.has(kk)){ vistosSub.add(kk); det[k].push(r); } });
    const k=esAnalista(r); if(!k) return;
    if(vistos.has(h)) return; vistos.add(h); det[k].push(r); };
  out.forEach(d=>toma(d.respSac));
  out.forEach(d=>toma(d.gestor));
  let cambio=false;
  Object.keys(det).forEach(k=>{ const L=det[k].sort((a,b)=>a.localeCompare(b,'es'));
    if(L.length && JSON.stringify(L)!==JSON.stringify(RUTAS[k]||[])){ RUTAS[k]=L; cambio=true; } });
  if(cambio){ lsSet(LS_RUTAS,RUTAS); reconstruirEquipo(); ROL=RUTAS[RUTA]||[]; }
  return cambio;
}
const CACHE_EQ={}, ALIAS={};
function equipoDe(raw){
  const r=txt(raw); if(!r) return '';
  if(r in CACHE_EQ) return CACHE_EQ[r];
  let eqList = EQUIPO;
  if(!eqList.length && (USUARIO_FIJO || NOMBRE_FIRMANTE)){
    const uAct = USUARIO_FIJO || NOMBRE_FIRMANTE;
    eqList = [{nombre: uAct, toks: tokNombre(uAct)}];
  }
  const v=tokNombre(r); let best='', bs=0, empate=false;
  eqList.forEach(e=>{ const p=puntaje(v,e.toks);
    if(p>bs){ bs=p; best=e.nombre; empate=false; } else if(p && p===bs) empate=true; });
  let res = (bs && !empate) ? best : '';
  if(!res && eqList.length === 1 && canonNombre(r) === canonNombre(eqList[0].nombre)){
    res = eqList[0].nombre;
  }
  if(res) (ALIAS[res]=ALIAS[res]||new Set()).add(r);
  return CACHE_EQ[r]=res;
}
const PARTICULAS_NOMBRE = new Set(['de','del','la','las','los','y','e','da','van','von','san']);
function normalizaNombre(s){
  return String(s==null?'':s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .toLowerCase()
    .replace(/\(.*?\)/g,' ')
    .replace(/^\s*cont?\s*[-.:]\s*/,'')
    .replace(/[^a-z0-9,]+/g,' ')
    .replace(/\s*,\s*/g,',').replace(/\s+/g,' ').trim();
}
function tokensNombre(s){
  let n=normalizaNombre(s);
  const partes=n.split(',').map(x=>x.trim()).filter(Boolean);
  if(partes.length===2) n=partes[1]+' '+partes[0]; else n=partes.join(' ');
  return n.split(' ').filter(t=>t && !PARTICULAS_NOMBRE.has(t) && /[a-z]/.test(t));
}
function distEdicion(a,b){
  if(a===b) return 0;
  const m=a.length,n=b.length; if(!m) return n; if(!n) return m;
  const d=[]; for(let i=0;i<=m;i++){ d[i]=[i]; } for(let j=1;j<=n;j++) d[0][j]=j;
  for(let i=1;i<=m;i++) for(let j=1;j<=n;j++){
    const c=a[i-1]===b[j-1]?0:1;
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]) d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[m][n];
}
const toleranciaPalabra = len => len>=8 ? 2 : len>=5 ? 1 : 0;
function comparaPalabra(t,c,flex){
  if(t===c) return {tipo:'exacta',coste:0};
  if(t.length===1 && c[0]===t) return {tipo:'inicial',coste:0};
  if(flex){
    const tol=Math.min(toleranciaPalabra(t.length),toleranciaPalabra(c.length));
    if(tol && t[0]===c[0]){ const e=distEdicion(t,c); if(e<=tol) return {tipo:'aprox',coste:e}; }
  }
  return null;
}
function emparejar(v,c,flex){
  let mejor=null;
  const usados=new Array(c.length).fill(false), asign=[];
  (function rec(i,coste){
    if(mejor && coste>mejor.coste) return;
    if(i===v.length){
      const exactas=asign.filter(a=>a.tipo==='exacta').length;
      if(!mejor || coste<mejor.coste || (coste===mejor.coste && exactas>mejor.exactas))
        mejor={coste,exactas,asign:asign.slice()};
      return;
    }
    for(let j=0;j<c.length;j++){
      if(usados[j]) continue;
      const r=comparaPalabra(v[i],c[j],flex); if(!r) continue;
      usados[j]=true; asign.push({i,j,tipo:r.tipo});
      rec(i+1,coste+r.coste);
      asign.pop(); usados[j]=false;
    }
  })(0,0);
  return mejor;
}
function rolesNombre(n){
  if(n<=2) return {pila:[0],apellidos:n===2?[1]:[]};
  const pila=[]; for(let k=0;k<n-2;k++) pila.push(k);
  return {pila,apellidos:[n-2,n-1]};
}
function nivelCoincidencia(firmante,oficial){
  const nf=normalizaNombre(firmante).replace(/,/g,' ').replace(/\s+/g,' ').trim(),
        no=normalizaNombre(oficial).replace(/,/g,' ').replace(/\s+/g,' ').trim();
  if(!nf||!no) return {nivel:0};
  if(nf===no || nf.replace(/ /g,'')===no.replace(/ /g,'')) return {nivel:1,coste:0};
  const v=tokensNombre(firmante), c=tokensNombre(oficial);
  if(!v.length||!c.length) return {nivel:0};
  if(v.length===c.length && v.slice().sort().join(' ')===c.slice().sort().join(' ')) return {nivel:2,coste:0};
  if(v.length>c.length) return {nivel:0};
  const valida=m=>{
    if(!m) return false;
    const roles=rolesNombre(c.length);
    const completas=m.asign.filter(a=>a.tipo!=='inicial').length;
    const conPila=m.asign.some(a=>roles.pila.includes(a.j));
    const conApellido=m.asign.some(a=>roles.apellidos.includes(a.j) && a.tipo!=='inicial');
    return completas>=2 && conPila && conApellido;
  };
  const exacto=emparejar(v,c,false);
  if(valida(exacto)) return {nivel:3,coste:0,faltan:c.length-v.length};
  const flex=emparejar(v,c,true);
  if(valida(flex)){
    const aprox=flex.asign.filter(a=>a.tipo==='aprox').length;
    if(flex.exactas>=1 && aprox<=Math.max(1,Math.floor(v.length/2)))
      return {nivel:4,coste:flex.coste,faltan:c.length-v.length};
  }
  return {nivel:0};
}
const CACHE_ID=new Map();
const claveId = n => normalizaNombre(n).replace(/,/g,' ').replace(/\s+/g,' ').trim();
function poolResponsables(){
  const mapa = new Map();
  CFG.equipo.forEach(n => {
    const c = canonNombre(n);
    if(c && !mapa.has(c)) mapa.set(c, String(n).trim());
  });
  if(CRUDO && Array.isArray(CRUDO.mer)){
    CRUDO.mer.forEach(r => {
      const g = txt(r['Nombre del Gestor']);
      const c = canonNombre(g);
      if(c && c.length >= 4 && !mapa.has(c)) mapa.set(c, g);
    });
  }
  if(CRUDO && Array.isArray(CRUDO.sac)){
    CRUDO.sac.forEach(r => {
      const u = txt(r.NOMBRE_USUARIO_INICIAL_PROCESO);
      const c = canonNombre(u);
      if(c && c.length >= 4 && !mapa.has(c)) mapa.set(c, u);
    });
  }
  return Array.from(mapa.values());
}

function identificarResponsable(nombre){
  const k=String(nombre==null?'':nombre).trim(), ck=claveId(k);
  if(CACHE_ID.has(ck)) return CACHE_ID.get(ck);
  let res;
  if(!k || !tokensNombre(k).some(t=>/[a-z]{2,}/.test(t))) res={estado:'vacio',candidatos:[]};
  else{
    const pool = poolResponsables();
    const hits=[];
    pool.forEach(of=>{ const r=nivelCoincidencia(k,of); if(r.nivel) hits.push({of,nivel:r.nivel,coste:r.coste||0,faltan:r.faltan||0}); });
    hits.sort((x,y)=>(x.nivel-y.nivel)||(x.coste-y.coste)||(x.faltan-y.faltan)||x.of.localeCompare(y.of,'es'));
    if(!hits.length){
      if(pool.length === 0){
        res={estado:'unico',responsable:k,nivel:1,candidatos:[k]};
      } else {
        res={estado:'sin_coincidencia',candidatos:[]};
      }
    } else {
      const top=hits[0].nivel, grupo=top<=2 ? hits.filter(h=>h.nivel===top) : hits;
      res = grupo.length===1 ? {estado:'unico',responsable:grupo[0].of,nivel:grupo[0].nivel,candidatos:[grupo[0].of]}
                             : {estado:'ambiguo',nivel:top,candidatos:grupo.map(h=>h.of)};
    }
  }
  res=Object.freeze({...res,candidatos:Object.freeze(res.candidatos.slice())});
  CACHE_ID.set(ck,res);
  if(res.estado==='unico'){ const ok=claveId(res.responsable); if(!CACHE_ID.has(ok)) CACHE_ID.set(ok,Object.freeze({estado:'unico',responsable:res.responsable,nivel:1,candidatos:Object.freeze([res.responsable])})); }
  return res;
}
function resolverFirmante(nombre){ const r=identificarResponsable(nombre); return r.estado==='unico'?r.responsable:''; }
const claveResponsable = s => { const r=resolverFirmante(s); return canonNombre(r||s); };
/* v44 · Atribución ESTRICTA del gestor de Mercurio a un usuario del equipo: además del
   resolutor del módulo, las palabras del nombre más corto deben estar todas en el más
   largo y coincidir al menos dos (evita que un parecido parcial sume radicados ajenos). */
const CACHE_GM=new Map();
function gestorMercurio(raw){
  const r=txt(raw); if(!r) return '';
  if(CACHE_GM.has(r)) return CACHE_GM.get(r);
  const eq=equipoDe(r); let res='';
  if(eq){
    const a=canonHuella(r).split(' ').filter(Boolean), b=canonHuella(eq).split(' ').filter(Boolean);
    const [corto,largo]=a.length<=b.length?[a,b]:[b,a], L=new Set(largo);
    if(corto.length>=2 && corto.every(t=>L.has(t))) res=eq;
  }
  if(CACHE_GM.size>3000) CACHE_GM.clear();
  CACHE_GM.set(r,res); return res;
}
let nFueraEquipo=0, ALLPROC=[], ALLRAD=[];
let DUP_CACHE=new Map();

/* v68 · procesos de SAC creados con una fecha de solicitud distinta a la fecha de radicación en Mercurio.
   Devuelve null si coinciden; si no, { fMer, procs:[{numero,fSol,fCre}] } para mostrar la observación en «Radicados del día». */
function obsFechaSac(procesos,fMer){
  if(!fMer||!procesos||!procesos.length) return null;
  const km=clave(fMer), dif=[];
  procesos.forEach(p=>{ const f=p.fSolP||p.fCre; if(f && clave(f)!==km) dif.push({numero:p.numero,fSol:f,fCre:p.fCre||null}); });
  return dif.length?{fMer,procs:dif}:null;
}
function textoObsFechaSac(o){
  if(!o) return '';
  const lista=o.procs.map(p=>(p.numero?p.numero+' ':'')+'creado en SAC con fecha '+dFmt(p.fSol)+(p.fCre&&clave(p.fCre)!==clave(p.fSol)?' (registro '+dFmt(p.fCre)+')':'')).join('; ');
  return (o.procs.length===1?'Proceso ':'Procesos ')+lista+' · Mercurio radicó el '+dFmt(o.fMer)+' (fecha usada).';
}
/* v78 · versión corta para la fila; el texto completo queda en el title */
function textoObsFechaSacCorto(o){
  if(!o) return '';
  const f=o.procs.map(p=>dFmt(p.fSol)).filter((v,i,a)=>a.indexOf(v)===i).join(', ');
  return 'SAC '+f+' ≠ Mercurio '+dFmt(o.fMer);
}
function unificar(){
  const merPorRad={};
  CRUDO.mer.forEach(r=>{
    const k=soloNum(r['No. Radicado']); if(k.length<5) return;
    if(rutaExcluida(r['Nombre de la Ruta'])){ nRuta++; return; }
    const fila={
      gestor:txt(r['Nombre del Gestor']), ruta:txt(r['Nombre de la Ruta']),
      entidad:txt(r['Nombre de la Entidad Remitente']),
      referencia:txt(r['Refencia del Documento']??r['Referencia del Documento']),
      estadoMer:txt(r['Estado']),
      fRad:parseFecha(r['Fecha  Radicacion']??r['Fecha Radicacion']??r['Fecha de Entrada'])
    };
    if(!merPorRad[k]) merPorRad[k]={filas:[fila]};
    else merPorRad[k].filas.push(fila);
  });
  /* El informe principal usa el trámite activo de Mercurio (Estado «P»).
     Si el radicado trae varias filas se toma la primera en P y se conservan
     todos sus gestores para poder contarlo una vez por gestor. */
  Object.keys(merPorRad).forEach(k=>{
    const m=merPorRad[k], enP=m.filas.filter(f=>sinTilde(f.estadoMer)==='p');
    const base=enP[0]||m.filas[0];
    m.gestor=base.gestor; m.ruta=base.ruta; m.entidad=base.entidad;
    m.referencia=base.referencia; m.estadoMer=base.estadoMer; m.fRad=base.fRad;
    m.gestoresP=[...new Set(enP.map(f=>f.gestor).filter(Boolean))];
    m.tieneP=enP.length>0;
  });

  const grupos={}; nRelleno=0; nCancel=0; nRuta=0;
  CRUDO.sac.forEach(r=>{
    if(esCancelado(r)){ nCancel++; return; }
    const radTxt=num(r.RADICADO_ENTRADA)||num(r.RADICADO_SALIDA)||'';
    const kRad=soloNum(radTxt);
    const proc=num(r.NUMERO_PROCESO);
    const relleno = kRad && CFG.patronRelleno.test(kRad);
    if(relleno) nRelleno++;
    const gk = (kRad.length>=5 && !relleno) ? 'R:'+kRad : 'P:'+(proc||Math.random());

    if(!grupos[gk]) grupos[gk]={
      radicado: radTxt || '', llave:kRad, relleno,
      fSol:null, fVto:null, cuentas:new Set(), procesos:[],
      medio:'', respSac:'', solicitante:'', municipio:'', subestado:'', tipo:''
    };
    const G=grupos[gk];
    const fs=parseFecha(r.FECHA_SOLICITUD??r.FECHA_REGISTRO_PROCESO);
    const fv=parseFecha(r.FECHA_VENCIMIENTO);
    if(fs && (!G.fSol || fs<G.fSol)) G.fSol=fs;
    if(fv && (!G.fVto || fv<G.fVto)) G.fVto=fv;
    const cta=num(r.NUMERO_CUENTA); if(cta) G.cuentas.add(cta);
    G.ceds=G.ceds||new Set(); { const ced=num(r.CEDULA_SOLICITANTE); if(ced&&ced.length>=5) G.ceds.add(ced); }
    if(!G.medio) G.medio=txt(r.MEDIO_SOLICITUD);
    if(!G.respSac) G.respSac=txt(r.NOMBRE_USUARIO_INICIAL_PROCESO);
    if(!G.solicitante) G.solicitante=txt(r.NOMBRE_SOLICITANTE)||txt(r.NOMBRE_SUSCRIPTOR);
    if(!G.municipio) G.municipio=txt(r.MUNICIPIO_SUSCRIPTOR)||txt(r.MUNICIPIO_SOLICITANTE);
    if(!G.subestado) G.subestado=txt(r.SUBESTADO);
    if(!G.tipo) G.tipo=txt(r.TIPO_TRAMITE);

    const cod=num(r.PROCESO), desc=txt(r.DESCRIPCION_PROCESO);
    G.procesos.push({
      creador: txt(r.NOMBRE_USUARIO_INICIAL_PROCESO),
      tipoResp: txt(r.TIPO_RESPUESTA),
      fSolP: parseFecha(r.FECHA_SOLICITUD),
      fCre: parseFecha(r.FECHA_REGISTRO_PROCESO),
      medioP: txt(r.MEDIO_SOLICITUD),
      numero: proc,
      cuenta: cta,
      codTram: cod,
      tramite: (cod&&desc)?(cod+' - '+desc):(desc||txt(r.DESCRIPCION_TIPO_PROCESO)||'Sin clasificar'),
      ultimaAccion: txt(r.ULTIMA_ACCION_TRAMITE),
      accionFinalizada: txt(r.ULTIMA_ACCION_FINALIZADA),
      respRevision: extraeUsuarioRevision(r),
      obsRevision: txt(r.OBSERVACION_REVISION),
      estadoRevision: txt(r.ESTADO_REVISION),
      numRevision: num(r.NUMERO_REVISION),
      fRevision: parseFecha(r.FECHA_REVISION),
      fProgRevision: parseFecha(r.FECHA_PROGRAMACION_REVISION),
      motivo: txt(r.DESCRIPCION_MOTIVO),
      obsProc: txt(r.OBSERVACION_PROCESO),
      fVto: fv
    });
  });

  const out=[], usados=new Set();
  Object.values(grupos).forEach(G=>{
    const m = G.llave && merPorRad[G.llave] ? merPorRad[G.llave] : null;
    if(m) usados.add(G.llave);
    out.push({
      radicado: G.radicado || (G.procesos[0]?.numero) || '—',
      llave: G.llave, relleno: G.relleno,
      procesos: G.procesos,
      nProc: G.procesos.length,
      cuenta: [...G.cuentas][0]||'',
      nCuentas: G.cuentas.size, cuentas:[...G.cuentas], ceds:[...(G.ceds||[])],
      tramite: G.procesos[0]?.tramite||'Sin clasificar',
      tramites: [...new Set(G.procesos.map(p=>p.tramite))],
      tipo: G.tipo||'Sin tipo',
      /* v68 · la fecha de recibo SIEMPRE es la de Mercurio (fecha de radicación). SAC solo complementa:
         si el proceso se creó en SAC con otra fecha se conserva como observación (fSolSac / obsFechaSac). */
      fSol: (m&&m.fRad)?m.fRad:G.fSol, fSolSac: G.fSol, fMer: (m&&m.fRad)?m.fRad:null,
      obsFechaSac: (m&&m.fRad)?obsFechaSac(G.procesos,m.fRad):null,
      fVto: G.fVto,
      medio: G.medio||'Sin medio',
      respSac: G.respSac, gestor: m?m.gestor:'',
      solicitante: G.solicitante, municipio: G.municipio||'—', subestado: G.subestado,
      estadoMer: m?m.estadoMer:'', ruta: m?m.ruta:'',
      contenido: m?m.referencia:'',
      enMercurio: !!m,
      tieneMer: !!m, gestoresP: m?m.gestoresP:[],
      fuente: m?'SAC + Mercurio':'Solo SAC'
    });
  });

  Object.keys(merPorRad).forEach(k=>{
    if(usados.has(k)) return;
    const m=merPorRad[k];
    out.push({
      radicado:k, llave:k, relleno:false, procesos:[], nProc:0,
      cuenta:'', nCuentas:0, cuentas:[], ceds:[],
      tramite:m.ruta||'Mercurio', tramites:[m.ruta||'Mercurio'], tipo:m.ruta||'Mercurio',
      fSol:m.fRad, fVto:null, medio:'Escrito (Mercurio)',
      respSac:'', gestor:m.gestor, solicitante:m.entidad, municipio:'—', subestado:m.estadoMer,
      estadoMer:m.estadoMer, ruta:m.ruta,
      contenido:m.referencia,
      enMercurio:false,
      tieneMer:true, gestoresP:m.gestoresP,
      fuente:'Solo Mercurio'
    });
  });

  try{ rutasDesdeInformes(out); }catch(e){ reportaError('Analistas PQRS',e); }
  INDICE={};
  out.forEach(d=>{
    d.respEq = equipoDe(d.respSac) || equipoDe(d.gestor);
    d.responsable = d.respEq || d.respSac || d.gestor || 'Sin responsable';
    d.respCanon = d.respEq ? [canonNombre(d.respEq)] : [];
    d.esCorreo = esCorreo(d.medio);
    d.ajuste = (d.esCorreo && AJUSTES[d.llave||d.radicado]) ? parseFecha(AJUSTES[d.llave||d.radicado]) : null;
    d.fEfe = d.ajuste || d.fSol;
    d.plazo = diasRad(d);
    d.fVto = d.fEfe ? venceEn(d.fEfe,d.plazo) : (d.fVto||null);
    const fh = d.fEfe ? aDiaHabil(d.fEfe) : null;
    // El día del radicado se calcula siempre desde su fecha real de recibo (diaBase).
    // Si el plazo se reduce, el caso gana urgencia y avanza de día; si se amplía,
    // retrocede. Al derivarse de una única base no hay clasificaciones duplicadas
    // y el resultado es idéntico tras recargar la página.
    d.diaBase = fh ? (MAPA_DIA[clave(fh)] ?? null) : null;
    d.dia = d.diaBase===null ? null : Math.max(1,d.diaBase+(CFG.diasHabiles-d.plazo));
    d.enVentana = d.dia !== null && d.dia <= CFG.diasHabiles;
    d.vencida = d.dia!==null && d.dia>CFG.diasHabiles && d.dia<=CFG.diasVencidas
                && sinTilde(d.estadoMer)==='p';
    d.medioOk = medioValido(d.medio);
    d.restan = d.fVto ? difDias(d.fVto,HOY) : null;
    d.estadoV = d.restan==null ? 'Sin fecha'
      : d.restan<0 ? 'Vencido'
      : d.restan<=CFG.criticoDias ? 'Crítico'
      : d.restan<=CFG.proximoDias ? 'Próximo' : 'En plazo';
    d.busca=[d.radicado,d.cuenta,d.tramites.join(' '),d.solicitante,d.responsable,d.gestor,d.municipio,
      d.procesos.map(p=>p.numero).join(' ')].join(' ').toLowerCase();
    // Campos normalizados una sola vez: evitan repetir normalizaciones y regex en cada filtrado.
    d.buscaNorm=sinTilde(d.busca);
    d.radNum=soloNum(d.radicado); d.ctaNum=soloNum(d.cuenta);
    d.procNums=d.procesos.map(p=>soloNum(p.numero)); d.excluidoBloque=d.procesos.some(p=>String(p.codTram)==='3904');
    const ks=[d.radNum,d.ctaNum].concat(d.procNums);
    ks.forEach(k=>{ if(k&&k.length>=5) (INDICE[k]=INDICE[k]||[]).push(d); });
  });
  nFueraEquipo = out.filter(d=>!d.respEq).length;
  ALLPROC = out.flatMap(d=>d.procesos.map(p=>({p,d,cre:equipoDe(p.creador),ges:equipoDe(d.gestor)})));
  ALLRAD=out; DUP_IDX=null; DUP_CACHE=new Map();
  DATOS=out.filter(d=>d.respEq);
  /* v44 · Informe principal 100 % desde MERCURIO TRÁMITE.
     Se parte de cada radicado de Mercurio en estado «P» (una sola vez por radicado
     y por gestor) y de ahí se calcula todo el informe: Total en trámite, PQRS por día
     de vencimiento, Radicados del día, Vencidas y Procesos a cerrar hoy.
     SAC solo COMPLEMENTA los datos (procesos, cuenta, fechas) de ese mismo radicado.
     El gestor se atribuye de forma estricta: el nombre de Mercurio debe corresponder
     a la misma persona (sin parecidos parciales que sumen radicados ajenos). */
  const porLlave=new Map();
  out.forEach(d=>{ if(!d.tieneMer||!d.llave) return;
    const p=porLlave.get(d.llave); if(!p||(!p.nProc&&d.nProc)) porLlave.set(d.llave,d); });
  const inf=[], vistosInf=new Set();
  Object.keys(merPorRad).forEach(k=>{
    const m=merPorRad[k], d=porLlave.get(k);
    if(!m||!m.tieneP||!d) return;
    const gestores=new Map();
    (m.gestoresP||[]).forEach(gRaw=>{ const g=gestorMercurio(gRaw); if(g&&!gestores.has(g)) gestores.set(g,gRaw); });
    gestores.forEach((gRaw,g)=>{
      const kk=k+'|'+canonNombre(g); if(vistosInf.has(kk)) return; vistosInf.add(kk);
      const c=Object.assign({},d,{ respEq:g, responsable:g, respCanon:[canonNombre(g)], gestor:gRaw, gestorMer:gRaw });
      c.busca=[c.radicado,c.cuenta,c.tramites.join(' '),c.solicitante,c.responsable,c.gestor,c.municipio,
        c.procesos.map(p=>p.numero).join(' ')].join(' ').toLowerCase();
      c.buscaNorm=sinTilde(c.busca);
      inf.push(c);
    });
  });
  DATOS_INF=inf;

}

// Helpers del aviso: se resuelve el elemento por id en cada uso y nunca se asume
// que exista. El nombre de la función no debe coincidir con el id del elemento
// (#aviso), porque entonces `aviso.style` apunta a la función y no al DOM.
const avisoEl=()=>document.getElementById('aviso');
function muestraAviso(m,e){ const a=avisoEl(); if(!a) return; a.className='aviso'+(e?' err':''); a.innerHTML=m; a.style.display=''; }
function ocultaAviso(){ const a=avisoEl(); if(a) a.style.display='none'; }
/* Aviso flotante para el cambio de vencimiento: queda visible junto a la tabla
   aunque el radicado se mueva de día. */
let _toastPlazo=0;
function avisoPlazo(msg,err){
  const prev=document.getElementById('toastPlazo'); if(prev) prev.remove();
  const t=document.createElement('div');
  t.id='toastPlazo'; t.className='toastPlazo'+(err?' err':'');
  t.setAttribute('role',err?'alert':'status'); t.setAttribute('aria-live',err?'assertive':'polite');
  t.innerHTML='<span class="tpIco" aria-hidden="true">'+m2i(err?'warn':'check')+'</span>'+
    '<span class="tpTxt">'+msg+'</span>'+
    '<button type="button" class="tpCerrar" aria-label="Cerrar aviso">×</button>';
  document.body.appendChild(t);
  const cerrar=()=>{ clearTimeout(_toastPlazo); t.remove(); };
  t.querySelector('.tpCerrar').onclick=cerrar;
  clearTimeout(_toastPlazo);
  _toastPlazo=setTimeout(cerrar,err?12000:9000);
}
['dragover','drop'].forEach(ev=>document.addEventListener(ev,e=>{
  if(!e.dataTransfer || ![...(e.dataTransfer.types||[])].includes('Files')) return;
  e.preventDefault();
  if(ev==='drop'){
    muestraAviso('Los archivos se cargan una sola vez desde <b>Cargue de datos y Perfil</b>. <button type="button" class="btnIrRec" data-ad-nav="recursos">Ir a Cargue de datos y Perfil ›</button>'); }
}));

function base(){
  const todo=$('cTodo').checked, soloM=$('cMedio').checked;
  return DATOS_INF.filter(d=>(todo||d.enVentana)&&(!soloM||d.medioOk)&&!evacuado(d));
}
function baseCanales(){
  const todo=$('cTodo').checked;
  return DATOS_INF.filter(d=>(todo||d.enVentana)&&d.medioOk);
}
// Contexto del filtro: evita normalizar la consulta y el responsable una vez por registro.
let _qRaw=null,_qVal='',_qNum='',_respRaw=null,_respVal='';
function filtroVals(){
  const raw=$('q').value;
  if(raw!==_qRaw){ _qRaw=raw; _qVal=sinTilde(raw); _qNum=_qVal.replace(/\D/g,''); }
  const rawR=USUARIO_FIJO||valorResp();
  if(rawR!==_respRaw){ _respRaw=rawR; _respVal=claveResponsable(rawR); }
  return {q:_qVal,qn:_qNum,r:_respVal,t:$('fTram').value};
}
function pasaFiltros(d, fvOpt){
  if(accesoBloqueado()) return false;
  const fv=fvOpt||filtroVals();
  if(fv.q==='general') return pasaFiltrosSinQ(d);
  const r=fv.r, t=fv.t, q=fv.q, qn=fv.qn;
  if(r && !d.respCanon.includes(r)) return false;
  if(t && !d.tramites.includes(t)) return false;
  if(q){
    const okT=(d.buscaNorm||sinTilde(d.busca)).includes(q);
    const okN=qn.length>=4 && ((d.radNum||soloNum(d.radicado)).includes(qn)||(d.ctaNum||soloNum(d.cuenta)).includes(qn)||
      (d.procNums||d.procesos.map(p=>soloNum(p.numero))).some(n=>n.includes(qn)));
    if(!okT&&!okN) return false;
  }
  return true;
}
function pasaFiltrosSinQ(d){
  if(accesoBloqueado()) return false;
  const fv=filtroVals(), r=fv.r, t=fv.t;
  if(r && !d.respCanon.includes(r)) return false;
  if(t && !d.tramites.includes(t)) return false;
  return true;
}
// Durante un render, filtrar()/vencidas() se calculan una sola vez y se reutilizan.
let _renderCtx=null;
function filtrar(){ if(_renderCtx) return _renderCtx.f; const fv=filtroVals(); return base().filter(p=>pasaFiltros(p,fv)&&!excluidoBloqueDias(p)); }
function vencidas(){
  if(_renderCtx) return _renderCtx.V;
  const soloM=$('cMedio').checked, fv=filtroVals();
  return DATOS_INF.filter(d=>d.vencida && (!soloM||d.medioOk) && !evacuado(d) && pasaFiltros(d,fv)
                        && !excluidoBloqueDias(d))
              .sort((a,b)=>b.dia-a.dia);
}
/* Registro del informe principal (responsable de Mercurio) para una llave. */
const datoInf = k => DATOS_INF.find(x=>claveR(x)===k) || DATOS.find(x=>claveR(x)===k);
function excluidoBloqueDias(x){
  return x.excluidoBloque !== undefined ? x.excluidoBloque : x.procesos.some(p=>String(p.codTram)==='3904');
}
const CACHE_CR=new Map();
const canonResuelto = nombre => {
  const k=String(nombre==null?'':nombre), hit=CACHE_CR.get(k);
  if(hit!==undefined) return hit;
  const v=canonNombre(equipoDe(k)||k);
  if(CACHE_CR.size>4000) CACHE_CR.clear();
  CACHE_CR.set(k,v); return v;
};
function usuariosRegistro(x){
  const us=[];
  x.procesos.forEach(p=>{ if(p.creador) us.push(p.creador); });
  if(x.respSac) us.push(x.respSac);
  if(x.gestor) us.push(x.gestor);
  return us;
}
const LS_USR='essa_usuario_fijo';
const FIRMANTE_HABILITA_RESPONSABLE='j*#eMAFTi2pl';
let RESPONSABLES=[], USUARIO_FIJO='', RESPONSABLE_VISIBLE=false, NOMBRE_FIRMANTE='';
const RESP_HTML='<div class="campo" id="fRespCampo"><label class="lf" for="fResp">Responsable</label>'+
  '<select id="fResp" class="grande"><option value="">— Todos los responsables —</option></select></div>';
const selResp=()=>document.getElementById('fResp');
const valorResp=()=>{ const e=RESPONSABLE_VISIBLE?selResp():null; return e?String(e.value||''):''; };
function montaResp(){
  if(document.getElementById('fRespCampo')) return;
  const host=document.querySelector('.fbFields'); if(!host) return;
  host.insertAdjacentHTML('afterbegin',RESP_HTML);
  const e=selResp(); if(e) e.addEventListener('change',()=>fijarUsuario(e.value));
}
function desmontaResp(){ const c=document.getElementById('fRespCampo'); if(c) c.remove(); }
let ACCESO={estado:'vacio',nombre:'',candidatos:[]}, RESP_FIRMANTE='';
const LS_RESP_CONF='essa_resp_confirmado';
function confirmacionPara(nombre,candidatos){
  try{ const c=JSON.parse(appDataGet(LS_RESP_CONF)||'null');
    return c&&c.nombre===normalizaNombre(nombre)&&candidatos.includes(c.responsable)?c.responsable:''; }catch(e){ return ''; }
}
function confirmarResponsable(u){
  if(!ACCESO.candidatos.includes(u)) return;
  try{ appDataSet(LS_RESP_CONF,JSON.stringify({nombre:normalizaNombre(ACCESO.nombre),responsable:u})); }catch(e){ reportaError('No se pudo guardar la confirmación',e); }
  aplicarAccesoResponsable({nombre:ACCESO.nombre},true);
}
function olvidarConfirmacion(){ try{ appDataRemove(LS_RESP_CONF); }catch(e){} aplicarAccesoResponsable({nombre:ACCESO.nombre},true); }
const accesoBloqueado=()=>!RESPONSABLE_VISIBLE && !USUARIO_FIJO;
function nombreFirmante(perfil){return perfil&&typeof perfil.nombre==='string'?perfil.nombre.trim():'';}
function permiteFiltroResponsable(perfil){
  return nombreFirmante(perfil)===FIRMANTE_HABILITA_RESPONSABLE;
}
function aplicarAccesoResponsable(perfil,refrescar){
  const nombre=nombreFirmante(perfil),visible=permiteFiltroResponsable(perfil);
  const id=visible?{estado:'libre',candidatos:[]}:identificarResponsable(nombre);
  const confirmado=id.estado==='ambiguo'?confirmacionPara(nombre,id.candidatos):'';
  const fijo=visible?'':(id.estado==='unico'?id.responsable:confirmado);
  const estado=visible?'libre':fijo?'fijo':id.estado;
  const cambio=visible!==RESPONSABLE_VISIBLE||nombre!==NOMBRE_FIRMANTE||fijo!==RESP_FIRMANTE||estado!==ACCESO.estado;
  RESPONSABLE_VISIBLE=visible;NOMBRE_FIRMANTE=nombre;RESP_FIRMANTE=fijo;
  ACCESO={estado,nombre,candidatos:id.candidatos.slice(),nivel:id.nivel||0,confirmado:!!confirmado};
  if(visible){ USUARIO_FIJO=''; montaResp(); }
  else{ desmontaResp(); USUARIO_FIJO=fijo; }
  pintaAcceso();
  if(cambio&&refrescar){poblarFiltros();render();}
  return cambio;
}
function pintaResponsables(sel){
  const e=selResp();
  if(!RESPONSABLE_VISIBLE||!e) return;
  e.innerHTML='<option value="">— Todos los responsables —</option>'+
    RESPONSABLES.map(x=>'<option>'+esc(x)+'</option>').join('');
  e.value=sel||'';
}
const ICO_EF={
  vacio:'<path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="8" r="4"/><path d="M19 3v4M17 5h4"/>',
  ambiguo:'<circle cx="9" cy="8" r="3.4"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.6"/><path d="M15.5 14.2A5 5 0 0 1 22 19"/>',
  sin_coincidencia:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3M8.5 8.5l5 5M13.5 8.5l-5 5"/>'
};
const TXT_EF={
  vacio:{badge:'Firmante pendiente',tit:'Registra tu nombre para ver tu bandeja',
    txt:()=>'Debes registrar el campo <b>Nombre completo</b> en el bloque <b>Firmante</b> para continuar.'},
  ambiguo:{badge:'Revisión necesaria',tit:'Encontramos varios responsables posibles',
    txt:n=>'El nombre <b>«'+esc(n)+'»</b> coincide con más de una persona del equipo y no es posible saber con seguridad cuál eres. Confirma tu nombre o ajústalo en el bloque <b>Firmante</b>.'},
  sin_coincidencia:{badge:'Sin coincidencia',tit:'No identificamos al responsable',
    txt:n=>'No encontramos a <b>«'+esc(n)+'»</b> en el equipo de responsables. Revisa que el <b>Nombre completo</b> del bloque <b>Firmante</b> esté escrito correctamente.'}
};
function pintaAcceso(){
  const box=$('estadoFirmante');
  const bloqueo=['vacio','ambiguo','sin_coincidencia'].includes(ACCESO.estado);
  document.body.classList.toggle('cm-sin-firmante',bloqueo);
  if(!box) return;
  if(!bloqueo){ box.removeAttribute('data-estado'); return; }
  const t=TXT_EF[ACCESO.estado];
  box.dataset.estado=ACCESO.estado;
  $('efIco').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+ICO_EF[ACCESO.estado]+'</svg>';
  $('efBadge').lastChild.textContent=t.badge; $('efTit').textContent=t.tit; $('efTxt').innerHTML=t.txt(ACCESO.nombre);
  const lista=$('efCands');
  if(ACCESO.estado==='ambiguo'){
    lista.hidden=false;
    lista.innerHTML='<p class="ef-sub">¿Cuál de estas personas eres?</p>'+ACCESO.candidatos.map(u=>
      '<button type="button" class="ef-cand" data-u="'+esc(u)+'"><span class="ef-av">'+esc(u.split(/\s+/).slice(0,2).map(w=>w[0]).join(''))+'</span><span class="ef-nm">'+esc(u)+'</span>'+
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg></button>').join('');
  }else{ lista.hidden=true; lista.innerHTML=''; }
  $('efPasos').hidden=ACCESO.estado!=='vacio';
}
$('efCands').addEventListener('click',e=>{ const b=e.target.closest('.ef-cand'); if(b) confirmarResponsable(b.dataset.u); });

function fijarUsuario(u){
  if(!RESPONSABLE_VISIBLE) return;
  USUARIO_FIJO=u||'';
  pintaResponsables(USUARIO_FIJO);
  poblarFiltros(); render(); aplicaRutasVisibles();
}

function poblarFiltros(){
  const b=baseCanales(), mapa={};
  b.forEach(d=>{ if(d.respEq){ const c=canonNombre(d.respEq); if(!mapa[c]) mapa[c]=d.respEq; } });
  EQUIPO.forEach(e=>{ const c=canonNombre(e.nombre); if(!mapa[c]) mapa[c]=e.nombre; });
  RESPONSABLES=Object.values(mapa).sort((a,b)=>a.localeCompare(b,'es'));
  const v1=USUARIO_FIJO||valorResp();
  pintaResponsables(RESPONSABLES.includes(v1)?v1:'');
  const tr=[...new Set(b.flatMap(d=>d.procesos.filter(p=>tramiteAdmitido(p.codTram)).map(p=>p.tramite)))]
    .sort((a,b)=>{
    const na=parseInt(a,10),nb=parseInt(b,10);
    if(!isNaN(na)&&!isNaN(nb)&&na!==nb) return na-nb;
    return String(a).localeCompare(String(b),'es');
  });
  const v2=$('fTram').value;
  $('fTram').innerHTML='<option value="">— Todos los trámites —</option>'+tr.map(x=>'<option>'+esc(x)+'</option>').join('');
  $('fTram').value=tr.includes(v2)?v2:'';
}

let DIA_SEL=null, RAD_SEL=null;
/* Radicados que se están mostrando en «Radicados del día» (para exportarlos). */
let RAD_ACTUAL=[];

const DIA_CORTO=['dom','lun','mar','mié','jue','vie','sáb'];
function lunesDe(d){ const x=new Date(d); const w=x.getDay();
  x.setDate(x.getDate()-((w+6)%7)); return clave(x); }

const PALETA=['#b00610','#e8480b','#f98515','#f7c600','#c9d420','#6fb52a','#1f9350'];
const M2I=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
const M2P={
  palette:'<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.3"/><circle cx="12" cy="7.5" r="1.3"/><circle cx="16" cy="10" r="1.3"/><path d="M12 21a2.5 2.5 0 0 1 0-5h2a3 3 0 0 0 3-3"/>',
  maximize:'<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  minimize:'<path d="M4 14h6v6M20 10h-6V4M10 14l-7 7M14 10l7-7"/>',
  pin:'<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  doc:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6M9 9h2"/>',
  bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  info:'<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M12 11v5.2" stroke="#fff" stroke-width="2.2"/><circle cx="12" cy="7.6" r="1.25" fill="#fff" stroke="none"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  clip:'<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M9 4h6v3H9z"/><path d="m9 14 2 2 4-4.5"/>',
  bars:'<path d="M5 20V11M12 20V4M19 20v-6"/>',
  bell:'<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  prev:'<path d="m15 6-6 6 6 6"/>', next:'<path d="m9 6 6 6-6 6"/>',
  all:'<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/>',
  ok:'<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
  download:'<path d="M12 4v11"/><path d="m7.5 11 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>',
  history:'<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 4v4.5H8"/><path d="M12 7.5V12l3 2"/>',
  folder:'<path d="M3.5 7.5a2 2 0 0 1 2-2H10l2 2.5h6.5a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  chat:'<path d="M20.5 12a8 8 0 0 1-11.8 7L4 20l1.2-4.1A8 8 0 1 1 20.5 12z"/><path d="M9.8 9.6a2.2 2.2 0 0 1 4.3.7c0 1.5-2.1 1.7-2.1 3"/><path d="M12 16.6h.01"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash:'<path d="M4 7h16"/><path d="M9 7V4.5h6V7"/><path d="m6.5 7 1 12.5h9l1-12.5"/><path d="M10 11v5M14 11v5"/>',
  star:'<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.8z"/>',
  idcard:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.6-1.6 1.7-2.3 2.5-2.3s1.9.7 2.5 2.3M14.5 10h4M14.5 13.5h3"/>',
  copy:'<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
  dupDocs:'<rect x="8.5" y="6.5" width="11.5" height="15" rx="2.5"/><path d="M15.5 6.5V4a2.5 2.5 0 0 0-2.5-2.5h-7A2.5 2.5 0 0 0 3.5 4v11a2.5 2.5 0 0 0 2.5 2.5h2.5"/>',
  shuffle:'<path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="m15 15 6 6"/><path d="m4 4 5 5"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  cake:'<path d="M4 20h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16c2 1.5 3.5 1.5 5.5 0s3.5-1.5 5.5 0 3 1.2 5 0"/><path d="M12 11V7"/><path d="M12 4.2c.8.9.8 1.8 0 2.6-.8-.8-.8-1.7 0-2.6z"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7.5 8.5 6 8.5-6"/>',
  home:'<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5H15v-6H9v6H5.5A1.5 1.5 0 0 1 4 19z"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.5 3.8 5.5 3.8 9S14.5 18.5 12 21c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>',
  warn:'<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.5"/><path d="M12 17.3h.01"/>',
  ban:'<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  undo:'<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5H15a5 5 0 0 1 0 10h-3"/>',
  back:'<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4.5 20c.6-3.6 3.6-5.5 7.5-5.5s6.9 1.9 7.5 5.5"/>',
  receipt:'<path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9 8.5h6M9 12h6"/>',
  calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  lock:'<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  route:'<circle cx="5.5" cy="18.5" r="2.1"/><circle cx="18.5" cy="5.5" r="2.1"/><path d="M7.1 17 14.2 8.3"/><path d="M14.2 8.3c2.3.5 4-.6 4.3-2.8"/>',
  list:'<path d="M8 6.5h12M8 12h12M8 17.5h12"/><path d="M4 6.5h.01M4 12h.01M4 17.5h.01"/>',
  archive:'<rect x="3.5" y="4" width="17" height="4.5" rx="1.5"/><path d="M5 8.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5"/><path d="M10 12.5h4"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 14.5a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  docSpark:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5"/><path d="M14 3v5h5v1"/><path d="M9 12.5h4M9 16h2"/><path d="m18 14 .9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z"/>'
};
const m2i=n=>'<span class="m2i" aria-hidden="true">'+M2I(M2P[n]||'')+'</span>';
function m2Iconos(raíz){ (raíz||document).querySelectorAll('[data-m2i]').forEach(e=>{ if(e.dataset.m2iOk) return; e.innerHTML=M2I(M2P[e.dataset.m2i]||''); e.dataset.m2iOk='1'; }); }
m2Iconos();
function m2Curva(P){
  const n=P.length; if(n<2) return '';
  const dx=[],dy=[],m=[],t=[];
  for(let i=0;i<n-1;i++){ dx[i]=P[i+1].x-P[i].x; dy[i]=P[i+1].y-P[i].y; m[i]=dy[i]/dx[i]; }
  t[0]=m[0]; t[n-1]=m[n-2];
  for(let i=1;i<n-1;i++) t[i]=(m[i-1]*m[i]<=0)?0:(m[i-1]+m[i])/2;
  for(let i=0;i<n-1;i++){
    if(m[i]===0){ t[i]=0; t[i+1]=0; continue; }
    const a=t[i]/m[i], b=t[i+1]/m[i], q=a*a+b*b;
    if(q>9){ const k=3/Math.sqrt(q); t[i]=k*a*m[i]; t[i+1]=k*b*m[i]; }
  }
  let d='M'+P[0].x.toFixed(3)+' '+P[0].y.toFixed(3);
  for(let i=0;i<n-1;i++){ const h=dx[i]/3;
    d+=' C'+(P[i].x+h).toFixed(3)+' '+(P[i].y+t[i]*h).toFixed(3)+' '+(P[i+1].x-h).toFixed(3)+' '+(P[i+1].y-t[i+1]*h).toFixed(3)+' '+P[i+1].x.toFixed(3)+' '+P[i+1].y.toFixed(3); }
  return d;
}
const VENC_PAG_TAM=7; let VENC_PAG=0;
/* Lista plegable de días hábiles para el vencimiento de cada radicado.
   Solo se ofrecen los siete valores autorizados y sin la letra «d». */
function opcionesPlazo(actual){
  const sel = plazoValido(Number(actual)) ? Number(actual) : CFG.diasHabiles;
  return PLAZOS_VALIDOS.map(k=>'<option value="'+k+'"'+(k===sel?' selected':'')+'>'+k+'</option>').join('');
}
function pintaVencidas(V){
  const tot=V.length, pags=Math.max(1,Math.ceil(tot/VENC_PAG_TAM));
  if(VENC_PAG>=pags) VENC_PAG=pags-1; if(VENC_PAG<0) VENC_PAG=0;
  const ini=VENC_PAG*VENC_PAG_TAM, vis=V.slice(ini,ini+VENC_PAG_TAM);
  const fl=(et,va,cls)=>'<div class="fila"><span class="et">'+et+'</span><span class="va'+(cls?' '+cls:'')+'">'+va+'</span></div>';
  const cab='<div class="m2Head vencHead">'+
      '<span class="m2Ico red" aria-hidden="true">'+M2I(M2P.bell)+'</span>'+
      '<div class="m2HeadTxt"><h2>Vencidas</h2>'+
        '<div class="vencTot"><span class="n2">'+nfmt(tot)+'</span><span class="t2">radicado(s) con estado P</span></div></div>'+
      '<span class="m2Badge">&gt; 15 días hábiles</span></div>';
  const lista = tot
    ? '<div class="vencList" id="vencList">'+vis.map((x,k)=>{
        const i=ini+k;
        const revs=[...new Set(x.procesos.map(p=>p.respRevision).filter(Boolean))];
        const acc=[...new Set(x.procesos.map(p=>p.ultimaAccion).filter(Boolean))];
        return '<div class="vencIt" data-i="'+i+'">'+
          '<div class="viTop"><span class="r">'+esc(x.radicado)+'</span><span class="d">Día '+x.dia+'</span></div>'+
          '<div class="viRows">'+
            fl('Proceso:', x.nProc ? esc(x.procesos.map(p=>p.numero).join(', '))
                                   : '<span class="sinp">sin proceso creado en SAC</span>')+
            (x.nProc ? fl('Trámite:', esc(x.tramites.join(' · '))) : '')+
            (x.cuenta ? fl('Cuenta:', esc(x.cuenta)+
                (x.nCuentas>1?' <span class="sinp">('+x.nCuentas+' cuentas)</span>':'')) : '')+
            fl('Responsable:', esc(x.responsable),'resp')+
            fl('Revisión:', revs.length ? '<span class="rev">'+esc(revs.join(', '))+'</span>'
                                        : '<span class="sinp">sin asignar</span>')+
            (acc.length ? fl('Últ. acción:', esc(acc.join(' · '))) : '')+
          '</div>'+
          '<div class="viFoot">'+(x.fVto ? '<span class="vto">Vence: <b>'+dFmt(x.fVto)+'</b></span>' : '<span></span>')+
            '<label class="chkEvLbl" title="Evacuar del informe"><input type="checkbox" class="chkEv" data-evv="'+i+'">'+M2I(M2P.eye)+'<span>Evacuar</span></label>'+
          '</div>'+
        '</div>';
      }).join('')+'</div>'
    : '<div class="vencVacio">'+M2I(M2P.ok)+'<span>Sin radicados vencidos con los filtros activos.</span></div>';
  const pie = tot
    ? '<div class="vencPager"><div class="vpNav">'+
        '<button type="button" class="vpBtn" data-vp="-1" aria-label="Página anterior"'+(VENC_PAG<=0?' disabled':'')+'>'+M2I(M2P.prev)+'</button>'+
        '<span class="vpTxt">'+(VENC_PAG+1)+' de '+pags+'</span>'+
        '<button type="button" class="vpBtn" data-vp="1" aria-label="Página siguiente"'+(VENC_PAG>=pags-1?' disabled':'')+'>'+M2I(M2P.next)+'</button></div>'+
        '<button type="button" class="vpAll" title="Ver todos los radicados vencidos">'+M2I(M2P.all)+'<span>Ver todas</span></button></div>'
    : '';
  $('vencBody').innerHTML = cab+lista+pie;
  $('vencBody').querySelectorAll('.vencIt').forEach(el=>el.onclick=()=>verDetalle(V[+el.dataset.i]));
  $('vencBody').querySelectorAll('.chkEvLbl').forEach(l=>l.onclick=e=>e.stopPropagation());
  $('vencBody').querySelectorAll('[data-evv]').forEach(ch=>ch.onchange=()=>{
    pedirEvacuar([V[+ch.dataset.evv]],'el radicado',()=>{ ch.checked=false; }); });
  $('vencBody').querySelectorAll('[data-vp]').forEach(b=>b.onclick=()=>{
    VENC_PAG+=(+b.dataset.vp); pintaVencidas(vencidas()); const l=$('vencList'); if(l) l.scrollTop=0; });
  const bt=$('vencBody').querySelector('.vpAll'); if(bt) bt.onclick=()=>abrir('Vencidas',etiqueta(),V);
}
$('rampa').innerHTML=[...PALETA].reverse().map(c=>'<i style="background:'+c+'"></i>').join('');
function escalaColores(vals){
  const unicos=[...new Set(vals.filter(v=>v>0))].sort((a,b)=>b-a);
  const mapa={}, n=unicos.length, ult=PALETA.length-1;
  unicos.forEach((v,i)=>{
    mapa[v] = i===0 ? PALETA[0]
      : (n<=2 ? PALETA[ult]
              : PALETA[1+Math.round((i-1)/(n-2)*(ult-1))]);
  });
  return v => v>0 ? (mapa[v]||PALETA[ult]) : '#E7ECF1';
}

function render(){
  publicaIndice();
  const f=filtrar(), V=vencidas();
  const prevCtx=_renderCtx; _renderCtx={f,V};
  /* La ficha «Vencidas» solo existe si el usuario seleccionado tiene radicados
     vencidos. Se consulta el filtro de responsable vigente (no un valor
     guardado) para que al cambiar de usuario desaparezca o reaparezca sin
     recargar. Los demás filtros no la ocultan. */
  const fvVenc=filtroVals();
  const hayVenc=!accesoBloqueado() && DATOS_INF.some(d=>d.vencida&&!evacuado(d)&&!excluidoBloqueDias(d)
    &&(!fvVenc.r||d.respCanon.includes(fvVenc.r)));
  const gridCarga=document.querySelector('.gridCarga');
  if(gridCarga) gridCarga.classList.toggle('sinVenc',!hayVenc);
  const cardVenc=document.querySelector('.gridCarga .cardVenc');
  if(cardVenc){ cardVenc.hidden=!hayVenc; cardVenc.setAttribute('aria-hidden',hayVenc?'false':'true'); }
  try{
  $('kpis').innerHTML=
    '<div class="kpi kpiTotal" data-k="total" role="button" tabindex="0">'+
      '<i class="kBeam" aria-hidden="true"></i>'+
      '<svg class="kBg" viewBox="0 0 310 70" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">'+
        '<path class="kBgDraw" pathLength="100" d="M0 56 L30 50 L60 54 L95 38 L130 42 L165 26 L200 30 L240 14 L300 8"/>'+
        '<circle class="kBgDot" cx="300" cy="8" r="3.5"/></svg>'+
      '<span class="kIco" aria-hidden="true">'+M2I(M2P.doc)+'</span>'+
      '<div class="kBody"><div class="kEye">Resumen activo</div><div class="kTit">Total en trámite</div>'+
        '<div class="kNum"><span class="v">'+nfmt(f.length)+'</span><span class="kUni">'+(f.length===1?'expediente activo':'expedientes activos')+'</span></div></div>'+
      '<span class="kGo" aria-hidden="true">Ver</span>'+
      '<div class="notaRT"><span class="nIc">'+M2I(M2P.info)+'</span><span>No es en tiempo real: <b>no incluye lo radicado hoy</b></span></div></div>';
  /* El export de «Total en trámite» incluye también lo que quedó en la bandeja
     después del día 15 (vencidas), no solo la ventana de 15 días hábiles. */
  const activos=(()=>{ const v=new Set(); return f.concat(V).filter(x=>!v.has(x)&&v.add(x)); })();
  $('kpis').querySelector('.kpi').onclick=()=>abrir('Total en trámite',etiqueta(),activos);
  const uSel=usuarioHoyDef(true), ph=procHoy(uSel), pend=ph.filter(x=>!CHK[clave(HOY)+'|'+x.p.numero]).length;
  const k2=document.createElement('div'); k2.className='kpi kpiHoy'; k2.setAttribute('role','button'); k2.tabIndex=0;
  k2.innerHTML='<i class="kBeam" aria-hidden="true"></i>'+
    '<svg class="kBg" viewBox="0 0 310 70" preserveAspectRatio="xMaxYMid meet" aria-hidden="true">'+
      '<path class="kBgBase" d="M0 38 L70 38 L84 38 L92 20 L100 58 L110 8 L120 38 L190 38 L204 38 L210 30 L216 44 L222 38 L310 38"/>'+
      '<path class="kBgPulse" pathLength="100" d="M0 38 L70 38 L84 38 L92 20 L100 58 L110 8 L120 38 L190 38 L204 38 L210 30 L216 44 L222 38 L310 38"/></svg>'+
    '<span class="kIco" aria-hidden="true">'+M2I(M2P.bolt)+'</span>'+
    '<div class="kBody"><div class="kEye">Atención inmediata</div><div class="kTit">Procesos a cerrar hoy</div>'+
      '<div class="kNum"><span class="v">'+nfmt(pend)+'</span>'+
      '<span class="kPill">'+(ALLPROC.length?('<b>'+ph.length+'</b> vencen hoy <i class="kDot"></i> '+(uSel?esc(uSel):'todo el equipo')):'Carga los archivos en Cargue de datos y Perfil')+'</span></div></div>'+
    '<span class="kGo" aria-hidden="true">Ver</span>'+
    '<div class="notaRT"><span class="nIc">'+M2I(M2P.clock)+'</span><span><b>Vencen hoy '+dFmt(HOY)+'</b> <i class="kDot"></i> <em class="kClick">Clic para ver</em></span></div>';
  k2.onclick=abrirHoy;
  $('kpis').appendChild(k2);
  $('kpis').querySelectorAll('.kpi').forEach(k=>k.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); k.click(); } });

  pintaVencidas(V);

  const cont={}, contV={};
  // Inicializa todos los días: sin esto, un día sin registros queda `undefined`
  // y la gráfica calcula NaN al proyectar sus puntos.
  ESCALERA.forEach(s=>{ cont[s.dia]=0; contV[s.dia]=0; });
  for(let i=0;i<f.length;i++){ const d=f[i].dia; cont[d]=(cont[d]||0)+1; }
  for(let i=0;i<V.length;i++){ const d=V[i].dia; contV[d]=(contV[d]||0)+1; }
  const vals=ESCALERA.map(s=>cont[s.dia]), mx=Math.max(...vals,0);
  const color=escalaColores(vals);
  const pico=ESCALERA.find(s=>cont[s.dia]===mx&&mx>0);
  $('grafNota').innerHTML = mx ? ('<i class="gnDot"></i><span>Mayor carga: <b>Día '+pico.dia+'</b> ('+dFmt(pico.fecha)+') con <b class="rojo">'+mx+' PQRS</b></span>') : '';

  const totalG=vals.reduce((a,b)=>a+b,0);
  const promDia=ESCALERA.length ? totalG/ESCALERA.length : 0;

  const lunes=new Date(HOY); lunes.setDate(lunes.getDate()-((lunes.getDay()+6)%7));
  const viernes=addD(lunes,4);
  const diasSem=[]; for(let x=new Date(lunes); x<=viernes; x=addD(x,1)) if(esHabil(x)) diasSem.push(new Date(x));
  const kSem=clave(lunes), kUsr=claveResponsable(USUARIO_FIJO||valorResp())||'__equipo';
  let PS=lsGet('essa_prom_semana3',{}); if(!PS||typeof PS!=='object'||PS.sem!==kSem||typeof PS.u!=='object'||!PS.u) PS={sem:kSem,u:{}};
  let snap=PS.u[kUsr];
  const recIni=diasSem.length?ESCALERA_EXT.length&&(()=>{ let d=new Date(diasSem[0]),n=1; while(n<CFG.diasHabiles){ d=addD(d,-1); if(esHabil(d)) n++; } return d; })():null;
  const recFin=diasSem.length?(()=>{ let d=new Date(diasSem[diasSem.length-1]),n=1; while(n<CFG.diasHabiles){ d=addD(d,-1); if(esHabil(d)) n++; } return d; })():null;
  if(DATOS_INF.length && diasSem.length){
    const soloM=$('cMedio').checked, fv=filtroVals();
    const n=DATOS_INF.filter(d=>(!soloM||d.medioOk) && pasaFiltros(d,fv) && (()=>{ const v=fechaVence(d.fEfe); return v && v>=lunes && v<=viernes; })()).length;
    if(!snap || n>snap.n){ snap={n,d:diasSem.length}; PS.u[kUsr]=snap; lsSet('essa_prom_semana3',PS); }
  }
  snap=snap||{n:0,d:diasSem.length};
  const promSem=snap.d?snap.n/snap.d:snap.n;
  const dec=n=>n.toLocaleString('es-CO',{minimumFractionDigits:1,maximumFractionDigits:1});
  $('proms').innerHTML=
    '<div class="prom promSem" title="Semana del '+dFmt(lunes)+' al '+dFmt(viernes)+': '+nfmt(snap.n)+' casos recibidos entre el '+dFmt(recIni)+' y el '+dFmt(recFin)+', en '+snap.d+' día(s) hábil(es)">'+
      '<span class="pIco" aria-hidden="true">'+M2I(M2P.clip)+'</span>'+
      '<div class="pBody"><div class="l">Promedio de casos en esta semana</div><div class="pVal"><span class="v">'+dec(promSem)+'</span></div></div>'+
      '<span class="pPill">Casos / sem</span></div>'+
    '<div class="prom promGen">'+
      '<span class="pIco" aria-hidden="true">'+M2I(M2P.bars)+'</span>'+
      '<div class="pBody"><div class="l">Promedio general</div><div class="pVal"><span class="v">'+dec(promDia)+'</span><span class="u">PQRS por día</span></div></div>'+
      '<span class="pPill">Global</span></div>';

  const orden=[...ESCALERA].sort((a,b)=>b.dia-a.dia);
  const pasoY=(()=>{ const t=mx/4; for(const c of [1,2,5,10,20,25,50,100,200,250,500,1000,2000,5000]) if(c>=t) return c; return Math.ceil(t/1000)*1000; })();
  const maxY=Math.max(pasoY*Math.ceil(mx/pasoY),pasoY*2);
  const ticksY=[]; for(let t=0;t<=maxY;t+=pasoY) ticksY.push(t);
  const pY=v=>v/maxY*100;
  $('grafTicks').innerHTML=ticksY.map(t=>'<span class="tk" style="bottom:'+pY(t)+'%">'+nfmt(t)+'</span>').join('');
  const nCol=orden.length;
  const pts=orden.map((s,i)=>({x:(i+.5)/nCol*100, y:pY(cont[s.dia])}));
  const dLinea=m2Curva(pts.map(p=>({x:p.x,y:100-p.y})));
  const dArea=dLinea? dLinea+' L'+pts[nCol-1].x.toFixed(3)+' 100 L'+pts[0].x.toFixed(3)+' 100 Z' : '';
  const gPrim=!$('graf').dataset.m2; $('graf').dataset.m2='1';
  if(gPrim){ $('graf').classList.add('m2in'); setTimeout(()=>$('graf').classList.remove('m2in'),1400); }
  $('graf').innerHTML=
    '<div class="gPlot" aria-hidden="true">'+ticksY.filter(t=>t>0&&t<maxY).map(t=>'<span class="gLn" style="bottom:'+pY(t)+'%"></span>').join('')+'</div>'+
    orden.map(s=>{
      const v=cont[s.dia], pc=pY(v), c=color(v), esPico=(mx>0&&v===mx);
      return '<div class="col'+(DIA_SEL===s.dia?' sel':'')+(esPico?' pico':'')+'" data-d="'+s.dia+'" title="Día '+s.dia+' · recibidos '+dFmt(s.fecha)+' · vencen '+dFmt(fechaVence(s.fecha))+' · '+v+' PQRS">'+
        '<div class="track"><div class="bar" style="height:'+pc+'%;background-color:'+c+';--bc:'+c+'"></div>'+
          '<span class="val" style="bottom:calc('+pc+'% + 13px);--bc:'+(v?c:'#B8C3D4')+'">'+v+'</span></div>'+
        '<div class="lab"><b>Día '+s.dia+'</b><i>'+DIA_CORTO[s.fecha.getDay()]+'</i>'+
          s.fecha.toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit'})+'</div></div>';
    }).join('')+
    '<div class="gOver" aria-hidden="true"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs>'+
      '<linearGradient id="m2Tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D21624" stop-opacity=".16"/><stop offset="1" stop-color="#D21624" stop-opacity="0"/></linearGradient></defs>'+
      (dLinea?'<path class="gArea" d="'+dArea+'" fill="url(#m2Tg)"/><path class="gLine" d="'+dLinea+'"/>':'')+'</svg>'+
      pts.map((p,i)=>'<i class="gDot'+(mx>0&&cont[orden[i].dia]===mx?' mx':'')+'" style="left:'+p.x+'%;bottom:'+p.y+'%"></i>').join('')+
    '</div>';
  $('graf').querySelectorAll('.col').forEach(c=>c.onclick=()=>selDia(+c.dataset.d));

  const fc0=$('fColor').value, fn0=conNotas();
  const cumple=x=>(!fn0||!!marcaDe(x).nota)&&(!fc0||(fc0==='__sin'?!marcaDe(x).color:marcaDe(x).color===fc0));
  /* el proceso 3904 ya sale de filtrar()/vencidas(): f y V llegan listos a este bloque */
  const diasFiltro=new Set((fc0||fn0)?f.concat(V).filter(cumple).map(x=>x.dia):[]);
  const clsF=d=>diasFiltro.has(d)?' diaFiltro':'';
  const tonoDia=f=>{ const v=fechaVence(f); if(!v) return ' tSin'; const dd=difDias(v,HOY);
    return dd<0?' tVencTono':dd===0?' tHoy':dd<=CFG.criticoDias?' tCrit':dd<=CFG.proximoDias?' tProx':' tPlazo'; };
  const MARCO='<span class="diaMarco" aria-hidden="true"><svg><rect class="mBase" rx="9" pathLength="100"/>'+
    '<rect class="mLuz" rx="9" pathLength="100"/><rect class="mPunto" rx="9" pathLength="100"/></svg></span>';
  const mrc=d=>diasFiltro.has(d)?MARCO:'';
  const diasVenc=[...new Set(V.map(x=>x.dia))].sort((a,b)=>b-a);
  const filasVenc=diasVenc.map(dv=>{
    const it=ESCALERA_EXT.find(s=>s.dia===dv), n=contV[dv]||0;
    return '<tr class="clic vencFila'+(DIA_SEL===dv?' sel':'')+clsF(dv)+'" data-d="'+dv+'" tabindex="0">'+
      '<td>'+mrc(dv)+'<b>Día '+dv+'</b> <span class="badge bVenc">Vencida</span></td>'+
      '<td>'+dFmt(it?it.fecha:null)+'</td><td>'+celdaVence(it?it.fecha:null)+'</td>'+
      '<td class="num n"><span class="cnt">'+nfmt(n)+'</span></td>'+
      '<td class="ver">ver ›</td></tr>';
  }).join('');
  const filasDia=orden.map(s=>{
    const n=cont[s.dia]||0;
    return '<tr class="'+(n?'clic':'cero')+tonoDia(s.fecha)+(DIA_SEL===s.dia?' sel':'')+clsF(s.dia)+'" data-d="'+s.dia+'"'+(n?' tabindex="0"':'')+'>'+
      '<td>'+mrc(s.dia)+'<b>Día '+s.dia+'</b></td><td>'+dFmt(s.fecha)+'</td><td>'+celdaVence(s.fecha)+'</td>'+
      '<td class="num n"><span class="cnt">'+nfmt(n)+'</span></td>'+
      '<td class="ver">ver ›</td></tr>';
  }).join('');
  $('tDias').querySelector('tbody').innerHTML=filasVenc+filasDia;
  $('tDias').querySelectorAll('tr.clic').forEach(tr=>{ tr.onclick=()=>selDia(+tr.dataset.d);
    tr.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); selDia(+tr.dataset.d); setTimeout(()=>{ const t=$('tDias').querySelector('tr[data-d="'+tr.dataset.d+'"]'); if(t) t.focus({preventScroll:true}); },0); } }; });

  pintaRadicados();

  pintaRev();
  if(REV_AUTO && alertasRevision().length && !$('mRev').classList.contains('on')) abrirRev();
  } finally { _renderCtx=prevCtx; }
}

function selDia(d){ DIA_PREV=null; if(conNotas()){ $('fNotas').value=''; pintaFiltro(); } DIA_SEL=d; RAD_SEL=null; cerrarDetalle(); render(); }

function filtroActivo(){ const q=sinTilde($('q').value); return !!$('fTram').value || (!!q && q!=='general'); }
const conNotas=()=>$('fNotas').value==='notas';
let DIA_PREV=null;
function modoMulti(){ return DIA_SEL===null && (filtroActivo() || conNotas()); }
let ORDEN_RAD='asc';
/* ===================== v72–v73 · «Radicados del día» ampliado =====================
   Todos los radicados de todos los días (separados por día y plegables), con buscador, estado por fila,
   descripción de Mercurio editable, notas en la misma fila, selección múltiple, exportación y atajos. */
let RAD_MAX=false;
const RMX={q:'',filtro:'',pleg:new Set(),sel:new Set(),regs:[]};
const LS_ESTADO='essa_estado_rad', LS_DESC='essa_desc_mer';
let ESTADOS={}; try{ ESTADOS=JSON.parse(appDataGet(LS_ESTADO)||'{}')||{}; }catch(e){ ESTADOS={}; }
let DESC_MER={}; try{ DESC_MER=JSON.parse(appDataGet(LS_DESC)||'{}')||{}; }catch(e){ DESC_MER={}; }
const guardaEstados=()=>{ try{ appDataSet(LS_ESTADO,JSON.stringify(ESTADOS)); }catch(e){ reportaError('No se pudo guardar el estado',e); } };
const guardaDesc=()=>{ try{ appDataSet(LS_DESC,JSON.stringify(DESC_MER)); }catch(e){ reportaError('No se pudo guardar la descripción',e); } };
const EST_FIJOS=[['cons','Agregar a consultas'],['rev','Pendiente de revisión'],['dup','Duplicado'],['otro','Otro…']];
const estadoDe=x=>ESTADOS[claveR(x)]||null;
const estadoTxt=e=>!e?'':e.e==='otro'?(e.t||'Otro'):(EST_FIJOS.find(z=>z[0]===e.e)||['',''])[1];
const descMer=x=>{ const k=claveR(x); return DESC_MER[k]!=null?DESC_MER[k]:(x.contenido||''); };
function estadoHtml(x,i,est){
  const otros=[...new Set(Object.values(ESTADOS).filter(z=>z&&z.e==='otro'&&z.t).map(z=>z.t))].slice(0,12);
  const v=est?(est.e==='otro'?'o:'+est.t:est.e):'';
  return '<select class="selEst'+(est?' est-'+est.e:'')+'" data-est="'+i+'" aria-label="Estado del radicado '+esc(x.radicado)+'" title="Estado del radicado">'+
    '<option value="">— Sin estado —</option>'+EST_FIJOS.filter(z=>z[0]!=='otro').map(z=>'<option value="'+z[0]+'"'+(v===z[0]?' selected':'')+'>'+z[1]+'</option>').join('')+
    (otros.length?'<optgroup label="Otros estados">'+otros.map(t=>'<option value="o:'+esc(t)+'"'+(v==='o:'+t?' selected':'')+'>'+esc(t)+'</option>').join('')+'</optgroup>':'')+
    (est&&est.e==='otro'&&!otros.includes(est.t)?'<option value="o:'+esc(est.t)+'" selected>'+esc(est.t)+'</option>':'')+
    '<option value="otro">Otro (escribir)…</option></select>';
}
/* ventanita para escribir un texto (estado «Otro», motivo de seguimiento en bloque) */
function popTexto(ancla,titulo,ph,valor,cb){
  document.querySelectorAll('.rmxPop').forEach(p=>p.remove());
  const p=document.createElement('div'); p.className='rmxPop'; p.setAttribute('role','dialog'); p.setAttribute('aria-label',titulo);
  p.innerHTML='<b>'+esc(titulo)+'</b><input type="text" maxlength="80" placeholder="'+esc(ph)+'" value="'+esc(valor||'')+'"><div><button type="button" class="ok">Guardar</button><button type="button" class="x">Cancelar</button></div>';
  document.body.appendChild(p);
  const r=ancla.getBoundingClientRect();
  p.style.left=Math.max(8,Math.min(r.left,window.innerWidth-p.offsetWidth-10))+'px';
  p.style.top=Math.min(r.bottom+6,window.innerHeight-p.offsetHeight-10)+'px';
  const inp=p.querySelector('input'); inp.focus(); inp.select();
  const fin=ok=>{ const v=inp.value.trim(); p.remove(); cb(ok&&v?v:null); };
  p.querySelector('.ok').onclick=()=>fin(true); p.querySelector('.x').onclick=()=>fin(false);
  inp.onkeydown=e=>{ e.stopPropagation(); if(e.key==='Enter'){ e.preventDefault(); fin(true); } if(e.key==='Escape'){ e.preventDefault(); fin(false); } };
}
/* aplica un estado a uno o varios radicados */
function ponEstado(lista,val,ancla,despues){
  const aplica=(e,t)=>{
    lista.forEach(x=>{ const k=claveR(x);
      if(!e){ delete ESTADOS[k]; return; }
      ESTADOS[k]={e,t:t||'',f:Date.now()};
      if(e==='cons'){ /* también lo pasa a Consultas (como el botón de las notas) */
        MARCAS[k]=MARCAS[k]||{}; if(!MARCAS[k].nota) MARCAS[k].nota='Consulta pendiente';
        CONS[k]=Object.assign(CONS[k]||{},{act:1,f:fotoCons(x)}); delete CONS[k].ev; delete CONS[k].cons; }
    });
    guardaEstados(); if(val==='cons'){ guardaMarcas(); guardaCons(); }
    if(despues) despues(); pintaRadicados();
  };
  if(val==='otro'){ popTexto(ancla,'Escribe el estado','Ej.: Esperando acta de visita','',t=>{ if(t) aplica('otro',t); else pintaRadicados(); }); return; }
  if(val&&val.startsWith('o:')) return aplica('otro',val.slice(2));
  aplica(val||'');
}
function rmxBarra(on){
  const card=$('tRad')&&$('tRad').closest('.card'); if(!card) return;
  const head=card.querySelector('.m2Head');
  let bar=card.querySelector('.rmxBar'), x=card.querySelector('.rmxCerrar');
  if(!on){ if(bar) bar.remove(); if(x) x.remove(); card.querySelectorAll('.rmxAcc').forEach(e=>e.remove()); return; }
  if(bar) return;
  card.querySelectorAll('.rmxAcc,.rmxCerrar').forEach(e=>e.remove());
  bar=document.createElement('div'); bar.className='rmxBar';
  bar.innerHTML='<label class="rmxBus" title="Atajos: ↑↓ moverse · N nota · E estado · S seguir · G generar · V ver · / buscar · Esc salir">'+m2i('search')+'<input type="search" id="rmxQ" placeholder="Buscar radicado, cuenta, solicitante, descripción, nota…" autocomplete="off" aria-label="Buscar en todos los radicados"></label>';
  const txt=head.querySelector('.m2HeadTxt'); txt.insertAdjacentElement('afterend',bar);
  const acc=document.createElement('div'); acc.className='rmxAcc';
  acc.innerHTML='<button type="button" class="rmxB ico" id="rmxPleg" title="Plegar todos los días" aria-label="Plegar todos los días">'+m2i('minimize')+'</button>'+
    '<button type="button" class="rmxB ico" id="rmxDesp" title="Desplegar todos los días" aria-label="Desplegar todos los días">'+m2i('maximize')+'</button>'+
    '<button type="button" class="rmxB" id="rmxExp" title="Exportar a Excel lo que se ve en el panel (con notas, estados y seguimiento)">'+m2i('download')+'Exportar</button>';
  head.querySelector('.radBar').appendChild(acc);
  x=document.createElement('button'); x.type='button'; x.className='rmxCerrar'; x.title='Cerrar el panel ampliado (Esc)'; x.setAttribute('aria-label','Cerrar el panel ampliado'); x.innerHTML='×';
  head.appendChild(x); x.onclick=()=>radMax(false);
  const q=bar.querySelector('#rmxQ'); q.value=RMX.q;
  let t=0; q.addEventListener('input',()=>{ clearTimeout(t); t=setTimeout(()=>{ RMX.q=q.value.trim().toLowerCase(); rmxFiltra(); },120); });
  q.addEventListener('keydown',e=>{ if(e.key==='Escape'&&q.value){ e.stopPropagation(); q.value=''; RMX.q=''; rmxFiltra(); } if(e.key==='Enter'||e.key==='ArrowDown'){ e.preventDefault(); rmxMueve(1,true); } });
  acc.querySelector('#rmxPleg').onclick=()=>{ RMX.regs.forEach(x=>RMX.pleg.add(String(x.dia??''))); rmxFiltra(); };
  acc.querySelector('#rmxDesp').onclick=()=>{ RMX.pleg.clear(); rmxFiltra(); };
  acc.querySelector('#rmxExp').onclick=rmxExporta;
}
function paletaVarios(ancla,lista){
  if(!lista.length) return;
  document.querySelectorAll('.pal').forEach(p=>p.remove());
  const p=document.createElement('div'); p.className='pal';
  p.innerHTML=CFG.colores.map(c=>'<span class="dot" data-c="'+c+'" style="background:'+c+';border-color:'+c+'"></span>').join('')+'<span class="dot vacio" data-c="" title="Quitar marca"></span>';
  document.body.appendChild(p);
  const r=ancla.getBoundingClientRect(); p.style.position='fixed'; p.style.left=Math.min(r.left,window.innerWidth-p.offsetWidth-14)+'px'; p.style.top=(r.bottom+5)+'px';
  p.querySelectorAll('.dot').forEach(el=>el.onclick=ev=>{ ev.stopPropagation(); const c=el.dataset.c;
    lista.forEach(d=>{ const k=d.llave||d.radicado; MARCAS[k]=MARCAS[k]||{}; if(c) MARCAS[k].color=c; else delete MARCAS[k].color; if(!MARCAS[k].color&&!MARCAS[k].nota) delete MARCAS[k]; });
    guardaMarcas(); p.remove(); poblarColores(); render(); });
  setTimeout(()=>document.addEventListener('click',function cerrar(){ p.remove(); document.removeEventListener('click',cerrar); },{once:true}),0);
}
function rmxFiltra(){
  const tb=$('tRad')&&$('tRad').querySelector('tbody'); if(!tb||!RAD_MAX) return;
  const q=RMX.q, words=q?q.split(/\s+/).filter(Boolean):[], fz=RMX.filtro||'', ef=fz.startsWith('e:')?fz.slice(2):'', df=fz.startsWith('d:')?fz.slice(2):null; let vis=0; const porDia={};
  tb.querySelectorAll('tr.fila[data-i]').forEach(tr=>{
    const okQ=!words.length||words.every(w=>tr.dataset.q.indexOf(w)>=0);
    const e=tr.dataset.est||''; const okE=!ef||(ef==='__sin'?!e:e===ef);
    const d=tr.dataset.dia, match=okQ&&okE&&(df===null||d===df);
    if(match){ vis++; porDia[d]=(porDia[d]||0)+1; }
    tr.hidden=!match||RMX.pleg.has(d);
    const n=tr.nextElementSibling; if(n&&n.classList.contains('notaEd')) n.hidden=tr.hidden;
  });
  tb.querySelectorAll('tr.sepDia').forEach(sp=>{ const d=sp.dataset.sep, n=porDia[d]||0, pl=RMX.pleg.has(d);
    sp.hidden=!n; sp.classList.toggle('plegado',pl); const b=sp.querySelector('.sdIn'); if(b) b.setAttribute('aria-expanded',String(!pl));
    const v=sp.querySelector('.sdVis'); if(v) v.textContent=(q||fz)?n+' de ':''; });
  const N=document.getElementById('rmxN'); if(N) N.textContent=(q||fz)?vis+' de '+RMX.regs.length:String(RMX.regs.length);
  const vacio=tb.querySelector('tr.rmxVacio'); if(vacio) vacio.remove();
  if(!vis&&RMX.regs.length){ const tr=document.createElement('tr'); tr.className='rmxVacio'; tr.innerHTML='<td colspan="20" class="vacio">Ningún radicado coincide con la búsqueda o el estado.</td>'; tb.appendChild(tr); }
}
function rmxSelInfo_retirado(){
  const b=document.getElementById('rmxSelBar'); if(!b) return; const n=RMX.regs.filter(x=>RMX.sel.has(claveR(x))).length;
  b.hidden=!n; const N=document.getElementById('rmxSelN'); if(N) N.textContent=n;
  const all=document.getElementById('rmxAll'); if(all){ const vis=[...document.querySelectorAll('#tRad tr.fila[data-i]:not([hidden])')]; all.checked=!!vis.length&&vis.every(tr=>RMX.sel.has(claveR(RMX.regs[+tr.dataset.i]))); all.indeterminate=!all.checked&&n>0; }
}
function rmxEnlaza(tb,regs){
  RMX.regs=regs; pintaFiltro();
  tb.querySelectorAll('.sepDia .sdIn').forEach(b=>b.onclick=()=>{ const d=b.closest('tr').dataset.sep; if(RMX.pleg.has(d)) RMX.pleg.delete(d); else RMX.pleg.add(d); rmxFiltra(); });
  tb.querySelectorAll('.selEst').forEach(se=>{ se.onclick=e=>e.stopPropagation(); se.onchange=()=>ponEstado([regs[+se.dataset.est]],se.value,se); });
  /* nota en la misma fila: se guarda al salir del campo */
  tb.querySelectorAll('.notaIn').forEach(n=>{
    const x=regs[+n.dataset.ni], k=x.llave||x.radicado; let orig=n.textContent;
    n.addEventListener('keydown',e=>{ e.stopPropagation(); if(e.key==='Escape'){ n.textContent=orig; n.blur(); } if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); n.blur(); } });
    n.addEventListener('blur',()=>{ const v=n.textContent.trim(); if(v===orig.trim()) return; orig=v;
      MARCAS[k]=MARCAS[k]||{}; if(v) MARCAS[k].nota=v; else delete MARCAS[k].nota; if(!MARCAS[k].color&&!MARCAS[k].nota) delete MARCAS[k];
      guardaMarcas(); const tr=n.closest('tr'); const b=tr&&tr.querySelector('[data-act="nota"]'); if(b){ b.classList.toggle('tiene',!!v); }
      n.classList.add('guardada'); setTimeout(()=>n.classList.remove('guardada'),900); publicaIndice(); });
  });
  /* descripción de Mercurio editable */
  const editaDesc=i=>{ const x=regs[i], k=claveR(x), sp=tb.querySelector('[data-dm="'+i+'"]'); if(!sp) return;
    const box=sp.parentElement; box.classList.add('editando'); sp.contentEditable='plaintext-only'; if(!descMer(x)) sp.textContent=''; sp.focus();
    try{ const r=document.createRange(); r.selectNodeContents(sp); r.collapse(false); const s0=getSelection(); s0.removeAllRanges(); s0.addRange(r); }catch(e){}
    const fin=ok=>{ sp.contentEditable='false'; box.classList.remove('editando'); sp.onkeydown=sp.onblur=null;
      if(ok){ const v=sp.textContent.trim(); if(v===(x.contenido||'').trim()) delete DESC_MER[k]; else DESC_MER[k]=v; guardaDesc(); }
      pintaRadicados(); };
    sp.onkeydown=e=>{ e.stopPropagation(); if(e.key==='Enter'&&!e.shiftKey){ e.preventDefault(); fin(true); } if(e.key==='Escape'){ e.preventDefault(); fin(false); } };
    sp.onblur=()=>fin(true); };
  tb.querySelectorAll('[data-dme]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); editaDesc(+b.dataset.dme); });
  tb.querySelectorAll('[data-dm]').forEach(sp=>sp.ondblclick=e=>{ e.stopPropagation(); editaDesc(+sp.dataset.dm); });
  tb.querySelectorAll('[data-dmr]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); delete DESC_MER[claveR(regs[+b.dataset.dmr])]; guardaDesc(); pintaRadicados(); });
  rmxFiltra();
}
function rmxMueve(d,desdeBuscador){
  const filas=[...document.querySelectorAll('#tRad tr.fila[data-i]:not([hidden])')]; if(!filas.length) return;
  const act=document.querySelector('#tRad tr.fila.sel:not([hidden])'); let i=act?filas.indexOf(act)+d:(d>0?0:filas.length-1);
  if(desdeBuscador&&!act) i=0; i=Math.max(0,Math.min(filas.length-1,i));
  filas.forEach(t=>t.classList.remove('sel')); const tr=filas[i]; tr.classList.add('sel'); RAD_SEL=RMX.regs[+tr.dataset.i].radicado;
  tr.scrollIntoView({block:'nearest'}); if(desdeBuscador) document.activeElement&&document.activeElement.blur();
}
function rmxExporta(){
  const filas=[...document.querySelectorAll('#tRad tr.fila[data-i]')].filter(tr=>!tr.hidden||RMX.pleg.has(tr.dataset.dia)).map(tr=>RMX.regs[+tr.dataset.i]);
  if(!filas.length) return alert('No hay radicados para exportar.');
  const h=['Día','Fecha de recibo','Vence','Radicado','Descripción Mercurio','Procesos','Cuenta','Solicitante','Responsable','Estado','Nota','Color','Seguimiento','Recordatorio','Pendientes'];
  const l=filas.map(x=>{ const e=ESCALERA_EXT.find(z=>z.dia===x.dia), sg=segDeRad(x), mk=marcaDe(x);
    return ['Día '+(x.dia??''),e?dFmt(e.fecha):'',e?dFmt(fechaVence(e.fecha)):'',x.radicado,descMer(x),(x.procesos||[]).map(p=>p.numero).join(', '),x.cuenta||'',x.solicitante||'',x.responsable||'',
      estadoTxt(estadoDe(x)),mk.nota||'',mk.color?(NOMBRE_COLOR[mk.color]||mk.color):'',sg?SG.motivo(sg):'',sg&&sg.recordar?SG.fCorta(sg.recordar)+' '+(sg.hora||SG.HORA_DEF):'',sg?sg.pend||'':'']; });
  XLSXW.descargar('radicados_todos_los_dias.xlsx',[{nombre:'Radicados',filas:[h].concat(l)}]);
}
/* v74 · botón «Ampliar» en la línea del título de «Radicados del día», al final a la derecha */
function montaBtnMax(){
  const card=document.getElementById('tRad')?.closest('.card'); const head=card&&card.querySelector('.m2Head'); if(!head||document.getElementById('btnRadMax')) return;
  const b=document.createElement('button'); b.type='button'; b.className='btnRadMax'; b.id='btnRadMax'; b.setAttribute('aria-pressed','false');
  b.title='Ampliar: ver todos los radicados de todos los días'; b.innerHTML=m2i('maximize')+'<span>Ampliar</span>';
  head.appendChild(b); b.onclick=e=>{ e.stopPropagation(); radMax(true); };
}
function radMax(on){
  RAD_MAX=!!on; const card=document.getElementById('tRad')?.closest('.card'); if(!card) return;
  if(!RAD_MAX){ RMX.sel.clear(); document.querySelectorAll('.rmxPop').forEach(p=>p.remove()); if(RMX.filtro){ RMX.filtro=''; } }
  { const b=document.getElementById('btnRadMax'); if(b) b.setAttribute('aria-pressed',String(RAD_MAX)); }
  card.classList.toggle('radMax',RAD_MAX); document.documentElement.classList.toggle('radMaxOn',RAD_MAX);
  pintaRadicados(); if(!RAD_MAX) pintaFiltro();
  const sc=card.querySelector('.scroll'); if(sc) sc.scrollTop=0;
  if(RAD_MAX) setTimeout(()=>{ const q=document.getElementById('rmxQ'); if(q) q.focus(); },60);
}
document.addEventListener('keydown',e=>{
  if(!RAD_MAX) return;
  if(document.querySelector('.modal.on,.segRadOv.on,.rmxPop')) return;
  const t=e.target, enCampo=t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  if(e.key==='Escape'){ if(enCampo){ t.blur(); return; } radMax(false); return; }
  if(enCampo||e.ctrlKey||e.metaKey||e.altKey) return;
  const tr=document.querySelector('#tRad tr.fila.sel:not([hidden])');
  const btn=sel=>{ const b=tr&&tr.querySelector(sel); if(b){ e.preventDefault(); b.click(); return true; } return false; };
  if(e.key==='ArrowDown'){ e.preventDefault(); rmxMueve(1); }
  else if(e.key==='ArrowUp'){ e.preventDefault(); rmxMueve(-1); }
  else if(e.key==='/'){ e.preventDefault(); const q=document.getElementById('rmxQ'); if(q) q.focus(); }
  else if(!tr) return;
  else if(e.key==='n'||e.key==='N'){ e.preventDefault(); const n=tr.querySelector('.notaIn'); if(n){ n.focus(); try{ const r=document.createRange(); r.selectNodeContents(n); r.collapse(false); const s0=getSelection(); s0.removeAllRanges(); s0.addRange(r); }catch(x){} } }
  else if(e.key==='e'||e.key==='E'){ e.preventDefault(); const s0=tr.querySelector('.selEst'); if(s0){ s0.focus(); try{ s0.showPicker(); }catch(x){} } }
  else if(e.key==='s'||e.key==='S') btn('[data-act="seg"]');
  else if(e.key==='g'||e.key==='G') btn('[data-act="gen"]:not([aria-disabled="true"])');
  else if(e.key==='v'||e.key==='V') btn('[data-act="ver"]');
});

let PLAZO_FOCO=null;
function cmpRad(a,b){ const x=soloNum(a), y=soloNum(b);
  if(!x||!y) return (x?0:1)-(y?0:1)||String(a).localeCompare(String(b));
  return x.length-y.length || (x<y?-1:x>y?1:0); }

/* Cada proceso se muestra como botón independiente con su tipo entre paréntesis.
   La decisión (cancelar / no cancelar) se toma por proceso y queda guardada. */
function procChipHtml(p, fs){
  const est=procEstado(p.numero), tipo=txt(p.codTram);
  const txtEst=est==='c'?'Marcado para cancelar':est==='n'?'Marcado para no cancelar':'Gestionar cancelación del proceso';
  return '<button type="button" class="procChip'+(est==='c'?' pcCancel':est==='n'?' pcNoCancel':'')+'"'+
    ' data-proc="'+esc(p.numero)+'" title="'+esc(txtEst)+'"'+
    ' style="font-size:'+fs+'px"'+
    ' aria-label="'+esc(txtEst)+': '+esc(p.numero)+(tipo?' tipo '+esc(tipo):'')+'">'+
    '<span class="pcNum">'+esc(p.numero)+(tipo?'<span class="pcTipo"> ('+esc(tipo)+')</span>':'')+'</span></button>';
}
/* Tamaño proporcional al texto más largo del radicado: si «número (tipo)» no
   cabe en la columna, la fuente baja lo justo para mantenerlo en una línea. */
function tallaProc(x){
  const max=Math.max(0,...(x.procesos||[]).map(p=>String(p.numero||'').length+(p.codTram?String(p.codTram).length+3:0)));
  if(!max) return 11.5;
  return Math.round(Math.min(11.5,Math.max(8.8,132/(max*0.6)))*10)/10;
}
function abreProcMenu(ancla,d,numero){
  document.querySelectorAll('.procMenu').forEach(x=>x.remove());
  const p=(d&&d.procesos||[]).find(x=>String(x.numero)===String(numero));
  if(!p) return;
  const est=procEstado(p.numero), tipo=txt(p.codTram);
  const menu=document.createElement('div');
  menu.className='procMenu'; menu.setAttribute('role','menu');
  menu.innerHTML='<div class="pmHead"><span>Proceso</span><b>'+esc(p.numero)+'</b>'+
      (tipo?'<span class="pmTipo">Tipo '+esc(tipo)+'</span>':'')+'</div>'+
    '<button type="button" role="menuitem" class="pmOpt pmNo" data-pe="c">'+m2i('x')+'<span>Cancelar proceso</span></button>'+
    '<button type="button" role="menuitem" class="pmOpt pmOk" data-pe="n">'+m2i('check')+'<span>No cancelar proceso</span></button>'+
    (est?'<button type="button" role="menuitem" class="pmOpt pmClear" data-pe="">'+m2i('undo')+'<span>Quitar decisión</span></button>':'');
  document.body.appendChild(menu);
  const r=ancla.getBoundingClientRect(), vw=document.documentElement.clientWidth, vh=document.documentElement.clientHeight;
  const mw=menu.offsetWidth, mh=menu.offsetHeight;
  let left=Math.max(8,Math.min(r.left+window.scrollX, vw-mw-8));
  let top=r.bottom+window.scrollY+6;
  if(r.bottom+mh+12>vh) top=Math.max(8,r.top+window.scrollY-mh-6);
  menu.style.left=left+'px'; menu.style.top=top+'px';
  menu.querySelectorAll('[data-pe]').forEach(b=>b.onclick=ev=>{
    ev.stopPropagation();
    const v=b.dataset.pe, k=String(p.numero);
    if(v){ const prev=PROC_CANCEL[k]||{};
      PROC_CANCEL[k]={e:v,f:clave(HOY),u:canonNombre(usuarioActivo()),v:p.fVto?clave(p.fVto):(prev.v||'')};
      if(v==='c' && prev.e==='c' && 'j' in prev) PROC_CANCEL[k].j=prev.j; }
    else delete PROC_CANCEL[k];
    guardaProcCancel(); menu.remove(); pintaBtnsCancel();
    if($('mPcC').classList.contains('on')) pintaTablaCancel('c');
    if($('mPcN').classList.contains('on')) pintaTablaCancel('n');
    if($('detModal').classList.contains('on') && RAD_SEL===d.radicado){
      const nd=datoInf(claveR(d)); if(nd) verDetalle(nd);
    }
    pintaRadicados();
  });
  setTimeout(()=>document.addEventListener('click',function cerrar(ev){
    if(menu.contains(ev.target)) return;
    menu.remove(); document.removeEventListener('click',cerrar);
  }),0);
}
function pintaRadicados(){
  ocultaDupTip(); montaBtnMax();
  try{ pintaBtnsCancel(); }catch(e){ reportaError('Cancelar / No cancelar',e); }
  const todo=RAD_MAX;
  const multi=!todo && modoMulti();
  const conPlazo=esUsuarioPlazoEspecial();
  rmxBarra(todo);
  if(DIA_SEL===null && !multi && !todo){
    RAD_ACTUAL=[];
    $('radTit').textContent='Radicados del día'; $('radSub').textContent='Selecciona un día en la tabla o en la gráfica.'; $('radSub').style.display='';
    $('tRad').querySelector('thead').innerHTML='<tr><th style="width:26px"></th><th>Radicado</th><th class="thProc">Procesos</th><th class="thDup" style="width:92px">Duplicados</th><th style="width:96px">Detalles</th>'+
      (conPlazo?'<th class="thVto">Vencimiento</th>':'')+'<th style="width:232px"></th></tr>';
    $('tRad').querySelector('tbody').innerHTML='<tr><td colspan="'+(6+(conPlazo?1:0))+'" class="vacio">Sin día seleccionado.</td></tr>';
    return; }
  const s=(multi||todo)?null:ESCALERA_EXT.find(x=>x.dia===DIA_SEL);
  const esVenc=!multi && !todo && DIA_SEL>CFG.diasHabiles;
  const fc=$('fColor').value;
  let regs;
  if(multi||todo){ const vis=new Set(); regs=filtrar().concat(vencidas()).filter(x=>!vis.has(x)&&vis.add(x))
      .sort((a,b)=>(b.dia??0)-(a.dia??0)||(a.restan??999)-(b.restan??999)); }
  else regs=(esVenc ? vencidas() : filtrar()).filter(x=>x.dia===DIA_SEL).sort((a,b)=>(a.restan??999)-(b.restan??999));
  if(conNotas()) regs=regs.filter(x=>!!marcaDe(x).nota);
  if(fc==='__sin') regs=regs.filter(x=>!marcaDe(x).color);
  else if(fc) regs=regs.filter(x=>marcaDe(x).color===fc);

  if(todo){
    $('radTit').innerHTML='Todos los radicados <span class="radMaxN" id="rmxN">'+regs.length+'</span>';
    $('radSub').style.display='none';
  }else if(multi){
    $('radTit').textContent='Radicados de diferentes días';
    $('radSub').style.display='none';
  }else{
    $('radTit').innerHTML='Radicados del Día '+DIA_SEL+(esVenc?' <span class="badge bVenc">Vencida</span>':'');
    $('radSub').style.display='none';
  }
  regs.sort((a,b)=>(todo?((b.dia??0)-(a.dia??0)):0)||cmpRad(a.radicado,b.radicado)*(ORDEN_RAD==='desc'?-1:1));
  RAD_ACTUAL=regs.slice();
  $('tRad').querySelector('thead').innerHTML='<tr><th style="width:26px"></th><th class="thOrden" id="thRadOrden" title="Ordenar por radicado"'+(todo?' style="width:190px"':'')+'>Radicado <span class="flechaOrd">'+
    (ORDEN_RAD==='desc'?'▼':'▲')+'</span></th>'+(todo?'<th class="thMer">Observación Mercurio · nota</th>':'')+'<th class="thProc">Procesos</th>'+(multi?'<th style="width:70px">Día</th>':'')+
    '<th class="thDup" style="width:92px">Duplicados</th>'+
    '<th style="width:96px">Detalles</th>'+
    (todo?'<th class="thEst" style="width:170px">Estado</th>':'')+
    (conPlazo?'<th class="thVto">Vencimiento</th>':'')+
    '<th style="width:'+(todo?'250':'232')+'px"></th></tr>';
  const thO=document.getElementById('thRadOrden');
  if(thO) thO.onclick=()=>{ ORDEN_RAD=ORDEN_RAD==='desc'?'asc':'desc'; pintaRadicados(); };
  const nCols=6+(multi?1:0)+(conPlazo?1:0)+(todo?2:0);

  const porDia={}; if(todo) regs.forEach(x=>{ porDia[x.dia]=(porDia[x.dia]||0)+1; });
  let diaPrev=Symbol('ini'), nDia=0;
  const sepDia=x=>{ if(!todo||x.dia===diaPrev) return ''; diaPrev=x.dia; nDia++; const e=ESCALERA_EXT.find(z=>z.dia===x.dia), v=(x.dia??0)>CFG.diasHabiles, pl=RMX.pleg.has(String(x.dia));
    return '<tr class="sepDia'+(nDia%2===0?' dAlt':'')+(v?' venc':'')+(x.dia===CFG.diasHabiles?' d15':'')+(pl?' plegado':'')+'" data-sep="'+(x.dia??'')+'"><td colspan="'+nCols+'"><button type="button" class="sdIn" aria-expanded="'+(!pl)+'" title="Plegar o desplegar este día">'+
      '<span class="sdCar" aria-hidden="true">▾</span><b>Día '+(x.dia??'—')+'</b>'+
      (e?'<span>Recibidos el '+dFmt(e.fecha)+' · '+DIA_CORTO[e.fecha.getDay()]+'</span><span>Vence '+dFmt(fechaVence(e.fecha))+'</span>':'')+
      (v?'<span class="badge bVenc">Vencida</span>':x.dia===CFG.diasHabiles?'<span class="sdHoy">Vence hoy</span>':'')+
      '<em><span class="sdVis"></span>'+porDia[x.dia]+' radicado'+(porDia[x.dia]===1?'':'s')+'</em></button></td></tr>'; };
  $('tRad').querySelector('tbody').innerHTML = regs.length ? regs.map((x,i)=>{
    const mk=marcaDe(x), col=mk.color||'', nota=mk.nota||'';
    const sgR=segDeRad(x);
    const ajustado=!!PLAZOS[claveR(x)];
    const fsProc=x.nProc?tallaProc(x):11.5;
    const dup=detectaDuplicados(x);
    const dupBtn=!dup.length?'':(()=>{
      const nF=dup.filter(r=>r.F.size).length, pend=dup.length-nF, fuerte=nF>0;
      return '<button type="button" class="dupRad'+(fuerte?' fuerte':' valida')+'" data-act="dup" data-i="'+i+'"'+
        ' data-dn="'+dup.length+'" data-dnf="'+nF+'" data-dp="'+pend+'" aria-label="'+dup.length+
        ' radicado(s) relacionado(s) en Mercurio, '+(fuerte?nF+' posible(s) duplicado(s), ':'')+
        pend+' por validar. Abrir el detalle">'+m2i(fuerte?'dupDocs':'warn')+
        '<b>'+dup.length+'</b></button>';
    })();
    const kR=claveR(x), est=todo?estadoDe(x):null, dm=todo?descMer(x):'';
    const qTxt=todo?[x.radicado,x.cuenta,x.solicitante,dm,nota,est?estadoTxt(est):'',(x.procesos||[]).map(p=>p.numero+' '+p.tramite).join(' '),sgR?SG.motivo(sgR):''].join(' ').toLowerCase():'';
    return sepDia(x)+'<tr class="fila'+(col?' marcada':'')+(ajustado?' plazoAjustado':'')+(todo&&nDia%2===0?' dAlt':'')+'" data-i="'+i+'"'+(todo?' data-dia="'+(x.dia??'')+'" data-est="'+(est?est.e:'')+'" data-q="'+esc(qTxt)+'"':'')+
      (col?' style="--mk:'+col+';--mkbg:'+rgba(col,.13)+';--mkbg2:'+rgba(col,.22)+'"':'')+'>'+
      '<td><span class="dot'+(col?'':' vacio')+'" data-act="col" data-i="'+i+'"'+
        (col?' style="background:'+col+';border-color:'+col+'"':'')+' title="Marcar con color"></span></td>'+
      '<td class="clicRad" data-i="'+i+'">'+radTxtHtml(x)+
        (x.ajuste?' <span class="badge b-a sinDot" title="Fecha ajustada">'+m2i('calendar')+'</span>':'')+
        (x.obsFechaSac?'<div class="obsFechaSac corta" title="'+esc(textoObsFechaSac(x.obsFechaSac))+'">'+m2i('warn')+'<span>'+esc(textoObsFechaSacCorto(x.obsFechaSac))+'</span></div>':'')+
        (todo?'':(nota?'<div class="notaPrev">'+esc(nota)+'</div>':''))+
        (sgR?'<div class="segPrev'+(SG.esUrgente(sgR)?' urg':'')+'" title="En seguimiento (calendario)">'+m2i('pin')+'<span>'+esc(SG.motivo(sgR))+
          (sgR.recordar?' · <b>recordar '+esc(SG.fCorta(sgR.recordar))+' '+esc(sgR.hora||SG.HORA_DEF)+'</b>':'')+(sgR.pend?' · pendiente: '+esc(sgR.pend.replace(/\n/g,'; ')):'')+'</span></div>':'')+'</td>'+
      (todo?'<td class="merCell"><div class="merIn">'+'<div class="descMer'+(dm?'':' vacia')+(DESC_MER[kR]!=null?' editada':'')+'"><span class="dmTxt" data-dm="'+i+'" title="Descripción de Mercurio · clic en el lápiz para editarla">'+(dm?esc(dm):'Sin descripción en Mercurio')+'</span>'+
          '<button type="button" class="dmEd" data-dme="'+i+'" title="Editar la descripción" aria-label="Editar la descripción de Mercurio">'+m2i('edit')+'</button>'+
          (DESC_MER[kR]!=null?'<button type="button" class="dmRes" data-dmr="'+i+'" title="Volver a la descripción original de Mercurio" aria-label="Restaurar la descripción original">↺</button>':'')+'</div>'+
          '<div class="notaIn" contenteditable="plaintext-only" spellcheck="true" data-ni="'+i+'" data-ph="Escribe una nota…" role="textbox" aria-label="Nota del radicado '+esc(x.radicado)+'">'+esc(nota)+'</div>'+'</div></td>':'')+
      '<td class="procCell">'+(x.nProc?(()=>{ const pq=x.procesos.filter(p=>tramiteAdmitido(p.codTram)); return pq.length?pq.map(p=>procChipHtml(p,fsProc)).join(''):'<span class="sp">Sin proceso PQRS</span>'; })():'<span class="sp">Sin proceso en SAC</span>')+'</td>'+
      (multi?'<td class="clicRad'+(x.dia>CFG.diasHabiles?' vtoPas':'')+'" data-i="'+i+'">Día '+(x.dia??'—')+'</td>':'')+
      '<td class="dupCell">'+(dupBtn||'<span class="sp" title="Sin duplicados en Mercurio">—</span>')+'</td>'+
      '<td class="detCell"><button type="button" class="btnFila btnVer" data-act="ver" data-i="'+i+'"'+
        ' aria-label="Ver detalle del radicado '+esc(x.radicado)+'">Ver</button></td>'+
      (todo?'<td class="estCell">'+estadoHtml(x,i,est)+'</td>':'')+
      (conPlazo?'<td class="vtoCell">'+
        '<select class="selPlazo" data-plazo="'+i+'"'+
        ' title="Días hábiles de respuesta para este radicado"'+
        ' aria-label="Días hábiles de respuesta para el radicado '+esc(x.radicado)+'">'+
        opcionesPlazo(x.plazo??CFG.diasHabiles)+'</select>'+'</td>':'')+
      '<td class="acc">'+
        '<button class="btnFila btnGen" data-act="gen" data-i="'+i+'"'+
          (tieneProcesoSAC(x)?' title="Generar la respuesta de este radicado (Módulo 3)"'
                             :' aria-disabled="true" title="'+MSG_SIN_PROCESO+'"')+'>Generar</button>'+

        (()=>{ const sg=segDeRad(x), r=sg?SG.infoRad(sg.desde):null, urg=sg&&SG.esUrgente(sg);
          return '<button type="button" class="btnFila btnSeg'+(sg?' on':'')+(urg?' urg':'')+'" data-act="seg" data-i="'+i+'"'+
            (x.fSol?'':' aria-disabled="true"')+
            ' title="'+(!x.fSol?'Sin fecha de radicación: no se puede seguir':sg?'En seguimiento · '+esc(SG.motivo(sg))+' · día '+r.n+' de 15':'Agregar al calendario y darle seguimiento')+'"'+
            ' aria-label="'+(sg?'Editar seguimiento del radicado ':'Seguir el radicado ')+esc(x.radicado)+'">'+m2i('pin')+'</button>'; })()+
        '<button class="btnFila btnNota'+(nota?' tiene':'')+'" data-act="nota" data-i="'+i+'" '+
          'title="'+(nota?'Editar observación':'Agregar observación')+'">'+m2i('edit')+
          (nota?'Nota':'Notas')+'</button>'+
        '<label class="chkEvLbl chkEvCompact" title="Evacuar del informe">'+
          '<input type="checkbox" class="chkEv" data-evr="'+i+'" aria-label="Evacuar el radicado '+esc(x.radicado)+'">'+
          '<span class="evIco" aria-hidden="true">'+m2i('warn')+'</span><span class="evTxt">Evacuar</span></label>'+
      '</td></tr>';
  }).join('') : '<tr><td colspan="'+nCols+'" class="vacio">Sin radicados con los filtros activos.</td></tr>';

  const tb=$('tRad').querySelector('tbody');
  const enControl=t=>!!t&&!!t.closest('button:not([aria-disabled="true"]),a,label,input,select,textarea');
  tb.querySelectorAll('tr[data-i]').forEach(tr=>tr.onclick=e=>{
    if(enControl(e.target)) return;
    tb.querySelectorAll('tr').forEach(t=>t.classList.remove('sel'));
    tr.classList.add('sel');
    RAD_SEL=regs[+tr.dataset.i].radicado;
  });
  tb.querySelectorAll('[data-act="ver"]').forEach(el=>el.onclick=e=>{
    e.stopPropagation();
    const tr=el.closest('tr');
    tb.querySelectorAll('tr').forEach(t=>t.classList.remove('sel'));
    if(tr) tr.classList.add('sel');
    verDetalle(regs[+el.dataset.i], el);
  });
  tb.querySelectorAll('[data-act="gen"]:not([aria-disabled="true"])').forEach(el=>el.onclick=e=>{
    e.stopPropagation();
    tb.querySelectorAll('tr').forEach(t=>t.classList.remove('sel'));
    el.closest('tr').classList.add('sel');
    pedirGenerarRespuesta(regs[+el.dataset.i],el);
  });
  tb.querySelectorAll('[data-act="col"]').forEach(el=>el.onclick=e=>{
    e.stopPropagation(); paleta(el,regs[+el.dataset.i]);
  });
  tb.querySelectorAll('[data-act="seg"]').forEach(el=>el.onclick=e=>{
    e.stopPropagation(); if(el.getAttribute('aria-disabled')==='true') return;
    abreSegRad(regs[+el.dataset.i]);
  });
  tb.querySelectorAll('[data-act="nota"]').forEach(el=>el.onclick=e=>{
    e.stopPropagation(); editaNota(el.closest('tr'),regs[+el.dataset.i]);
  });
  tb.querySelectorAll('[data-act="dup"]').forEach(el=>el.onclick=e=>{
    e.stopPropagation();
    tb.querySelectorAll('tr').forEach(t=>t.classList.remove('sel'));
    el.closest('tr').classList.add('sel');
    abreDupRapido(regs[+el.dataset.i]);
  });
  if(todo) rmxEnlaza(tb,regs);
  tb.querySelectorAll('.selPlazo').forEach(sel=>{
    const commit=()=>{
      /* Doble verificación: aunque el control solo se pinta para los usuarios
         autorizados, el guardado también valida el permiso. */
      if(!esUsuarioPlazoEspecial()){ render(); return; }
      const d=regs[+sel.dataset.plazo]; if(!d) return;
      const n=parseInt(sel.value,10);
      if(!plazoValido(n)){ sel.value=String(d.plazo??CFG.diasHabiles); return; }
      const k=claveR(d), antes=PLAZOS[k]||CFG.diasHabiles;
      if(n===antes){ sel.value=String(antes); return; }
      /* El día se recalcula con la fecha real de recibo. Si el nuevo día supera
         el día 15, el radicado saldría del cuadro: se impide el cambio. */
      const baseDia=(d.diaBase===null||d.diaBase===undefined)?null:Number(d.diaBase);
      const nuevoDia=(baseDia===null||!Number.isFinite(baseDia))?null
        :Math.max(1,baseDia+(CFG.diasHabiles-n));
      if(nuevoDia!==null && nuevoDia>CFG.diasHabiles){
        sel.value=String(antes);
        avisoPlazo('No es posible la acción para el radicado No. <b>'+esc(d.radicado)+
          '</b> debido a que el cambio de vencimiento supera el día '+CFG.diasHabiles+' de vencimiento.',true);
        return;
      }
      if(n===CFG.diasHabiles) delete PLAZOS[k]; else PLAZOS[k]=n;
      guardaPlazos(); unificar(); refrescaFotosCons(); render();
      avisoPlazo('El radicado No. <b>'+esc(d.radicado)+'</b> cambió su fecha de vencimiento;'+
        (nuevoDia!==null?(' ahora lo encontrarás en el día <b>'+nuevoDia+'</b> de vencimiento'):'')+
        (n===CFG.diasHabiles?'.':', resaltado en verde.'),false);
      // Repinta también las ventanas que estén abiertas para que el cambio de plazo
      // se refleje de inmediato en consultas, reportes y detalle.
      if($('mCons').classList.contains('on')) pintaCons();
      if($('mConsAnt').classList.contains('on')) pintaConsAnt();
      if($('mRec').classList.contains('on')) pintaRec();
      if($('detModal').classList.contains('on') && RAD_SEL===d.radicado){
        const nd=datoInf(k); if(nd) verDetalle(nd);
      }
    };
    sel.onchange=commit;
  });
  if(PLAZO_FOCO!==null){
    const k=PLAZO_FOCO; PLAZO_FOCO=null;
    const el=tb.querySelector('.selPlazo[data-plazo="'+k+'"]');
    if(el) el.focus();
  }
  tb.querySelectorAll('.procChip').forEach(el=>el.onclick=e=>{
    e.stopPropagation();
    const tr=el.closest('tr');
    const d=tr?regs[+(tr.dataset.i)]:null;
    if(d) abreProcMenu(el,d,el.dataset.proc);
  });
  tb.querySelectorAll('.chkEvLbl').forEach(c=>c.onclick=e=>e.stopPropagation());
  tb.querySelectorAll('[data-evr]').forEach(ch=>ch.onchange=()=>{
    const lab=ch.closest('label');
    if(lab) lab.classList.toggle('evOn',ch.checked);
    pedirEvacuar([regs[+ch.dataset.evr]],'el radicado',()=>{ ch.checked=false; if(lab) lab.classList.remove('evOn'); }); });

}

/* ================= v42 · CANCELAR / NO CANCELAR PROCESOS =================
   Listas del día con los procesos marcados desde el botón de cada proceso en
   «Radicados del día». Solo muestran los procesos del usuario registrado y solo
   los marcados HOY: al día siguiente aparecen vacías para registrar nuevos.
   «Copiar tabla» y el ícono de cada fila copian solo los datos (sin títulos),
   con formato de tabla para pegar en Excel. */
const PC_JUST_DEF='proceso errado';
const PC_COLS={c:['Proceso','Fecha solicitud','Fecha vencimiento','Justificación'],
               n:['Proceso','Fecha de vencimiento','Responsable de cierre']};
function procPorNumero(){
  const mp=new Map(); ALLPROC.forEach(x=>{ const k=String(x.p.numero); if(k&&!mp.has(k)) mp.set(k,x); }); return mp;
}
function nombreRegistrado(){
  return (NOMBRE_FIRMANTE&&NOMBRE_FIRMANTE!==FIRMANTE_HABILITA_RESPONSABLE)?NOMBRE_FIRMANTE:(usuarioActivo()||'');
}
function listaPc(tipo){
  const hoy=clave(HOY), uAct=usuarioActivo(), u=canonNombre(uAct), mp=procPorNumero(), out=[];
  Object.keys(PROC_CANCEL).forEach(k=>{
    const e=PROC_CANCEL[k]; if(!e||e.e!==tipo||e.f!==hoy) return;
    const x=mp.get(String(k));
    if(u){
      if(e.u){ if(e.u!==u) return; }
      else if(!(x&&(x.cre===uAct||x.ges===uAct))) return;
    }
    const fv=x&&x.p.fVto?x.p.fVto:(e.v?parseFecha(e.v):null);
    out.push({k, fv, j:('j' in e)?e.j:PC_JUST_DEF});
  });
  return out.sort((a,b)=>cmpRad(a.k,b.k));
}
function filaPc(tipo,x,jActual){
  return tipo==='c'
    ? [x.k, dFmt(HOY), x.fv?dFmt(x.fv):'', jActual!=null?jActual:x.j]
    : [x.k, x.fv?dFmt(x.fv):'', nombreRegistrado()];
}
function pintaBtnsCancel(){
  [['c','pcCnt'],['n','pcNoCnt']].forEach(([t,id])=>{
    const el=document.getElementById(id); if(!el) return;
    const n=listaPc(t).length; el.textContent=String(n); el.hidden=!n;
  });
}
/* Copia al portapapeles como tabla (HTML + texto con tabulaciones) para pegar en Excel. */
async function copiaTabla(filas,btn){
  const e=v=>String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const tsv=filas.map(f=>f.map(v=>String(v==null?'':v).replace(/[\t\r\n]+/g,' ')).join('\t')).join('\r\n');
  const html='<table border="1" style="border-collapse:collapse">'+filas.map(f=>'<tr>'+f.map(v=>
    '<td style="mso-number-format:\\@">'+e(v)+'</td>').join('')+'</tr>').join('')+'</table>';
  let ok=false;
  try{
    if(navigator.clipboard&&window.ClipboardItem){
      await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html],{type:'text/html'}),'text/plain':new Blob([tsv],{type:'text/plain'})})]);
      ok=true;
    }
  }catch(err){ ok=false; }
  if(!ok){
    try{
      const box=document.createElement('div');
      box.style.cssText='position:fixed;left:-9999px;top:0;opacity:0';
      box.innerHTML=html; document.body.appendChild(box);
      const r=document.createRange(); r.selectNodeContents(box);
      const s=window.getSelection(); s.removeAllRanges(); s.addRange(r);
      ok=document.execCommand('copy'); s.removeAllRanges(); box.remove();
    }catch(err){ ok=false; }
  }
  if(!ok){ try{ await navigator.clipboard.writeText(tsv); ok=true; }catch(err){} }
  if(btn){
    btn.classList.remove('pcOk','pcErr'); void btn.offsetWidth; btn.classList.add(ok?'pcOk':'pcErr');
    const t=btn.querySelector('.pcCopyTxt'); if(t){ const prev=t.dataset.txt||t.textContent; t.dataset.txt=prev;
      t.textContent=ok?'Copiado':'No se pudo copiar'; setTimeout(()=>{ t.textContent=prev; btn.classList.remove('pcOk','pcErr'); },1600); }
    else setTimeout(()=>btn.classList.remove('pcOk','pcErr'),1400);
  }
  return ok;
}
let _tPcJ=0;
function pintaTablaCancel(tipo){
  const tabla=$(tipo==='c'?'tPcC':'tPcN');
  const L=listaPc(tipo);
  $(tipo==='c'?'pcCSub':'pcNSub').textContent=L.length+' proceso(s) · '+dFmt(HOY)+' · la lista se reinicia cada día';
  tabla.querySelector('thead').innerHTML='<tr>'+PC_COLS[tipo].map(c=>'<th>'+esc(c)+'</th>').join('')+'<th class="pcAccTh" aria-label="Copiar fila"></th></tr>';
  const cols=PC_COLS[tipo].length+1;
  tabla.querySelector('tbody').innerHTML=L.length?L.map((x,i)=>{
    const f=filaPc(tipo,x);
    return '<tr data-i="'+i+'">'+
      '<td><span class="procHL">'+esc(f[0])+'</span></td>'+
      '<td>'+esc(f[1]||'—')+'</td>'+
      (tipo==='c'
        ? '<td>'+esc(f[2]||'—')+'</td><td class="pcJust"><input type="text" class="pcJ" data-k="'+esc(x.k)+'" value="'+esc(f[3])+'" maxlength="500" aria-label="Justificación del proceso '+esc(x.k)+'"></td>'
        : '<td>'+esc(f[2]||'—')+'</td>')+
      '<td class="pcAcc"><button type="button" class="pcCopyRow" data-cp="'+i+'" title="Copiar esta fila" aria-label="Copiar la fila del proceso '+esc(x.k)+'">'+m2i('copy')+'</button></td></tr>';
  }).join(''):'<tr><td colspan="'+cols+'" class="vacio">'+(tipo==='c'
      ?'Aún no hay procesos marcados hoy para cancelar. Márcalos desde el botón de cada proceso en «Radicados del día».'
      :'Aún no hay procesos marcados hoy como «No cancelar». Márcalos desde el botón de cada proceso en «Radicados del día».')+'</td></tr>';
  $(tipo==='c'?'pcCCopy':'pcNCopy').disabled=!L.length;
  const filaActual=(i)=>{ const x=L[i]; if(tipo!=='c') return filaPc(tipo,x);
    const inp=tabla.querySelector('.pcJ[data-k="'+CSS.escape(x.k)+'"]'); return filaPc(tipo,x,inp?inp.value:x.j); };
  tabla.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>copiaTabla([filaActual(+b.dataset.cp)],b));
  tabla.querySelectorAll('.pcJ').forEach(inp=>{
    const guarda=()=>{ const k=inp.dataset.k; if(PROC_CANCEL[k]){ PROC_CANCEL[k].j=inp.value; guardaProcCancel(); } };
    inp.addEventListener('input',()=>{ clearTimeout(_tPcJ); _tPcJ=setTimeout(guarda,300); });
    inp.addEventListener('change',guarda); inp.addEventListener('blur',guarda);
  });
  const bAll=$(tipo==='c'?'pcCCopy':'pcNCopy');
  /* v43: copia solo los procesos (sin la fila de títulos). */
  bAll.onclick=()=>{ if(!L.length) return; copiaTabla(L.map((_,i)=>filaActual(i)),bAll); };
}
function abreTablaCancel(tipo){ pintaTablaCancel(tipo); $(tipo==='c'?'mPcC':'mPcN').classList.add('on'); }
function cierraTablaCancel(id){
  const m=$(id); m.querySelectorAll('.pcJ').forEach(inp=>{ const k=inp.dataset.k; if(PROC_CANCEL[k]) PROC_CANCEL[k].j=inp.value; });
  guardaProcCancel(); m.classList.remove('on');
}
$('btnPcCancel').onclick=()=>abreTablaCancel('c');
$('btnPcNoCancel').onclick=()=>abreTablaCancel('n');
$('pcCX').onclick=()=>cierraTablaCancel('mPcC');
$('pcNX').onclick=()=>cierraTablaCancel('mPcN');
['mPcC','mPcN'].forEach(id=>$(id).onclick=e=>{ if(e.target===$(id)) cierraTablaCancel(id); });
document.addEventListener('keydown',e=>{ if(e.key!=='Escape') return;
  ['mPcC','mPcN'].forEach(id=>{ if($(id).classList.contains('on')) cierraTablaCancel(id); }); });
function paleta(ancla,d){
  document.querySelectorAll('.pal').forEach(p=>p.remove());
  const p=document.createElement('div'); p.className='pal';
  p.innerHTML=CFG.colores.map(c=>'<span class="dot" data-c="'+c+'" style="background:'+c+';border-color:'+c+'"></span>').join('')+
    '<span class="dot vacio" data-c="" title="Quitar marca"></span>';
  document.body.appendChild(p);
  const r=ancla.getBoundingClientRect();
  p.style.left=Math.min(r.left+window.scrollX, window.innerWidth-p.offsetWidth-14)+'px';
  p.style.top=(r.bottom+window.scrollY+5)+'px';
  p.querySelectorAll('.dot').forEach(el=>el.onclick=ev=>{
    ev.stopPropagation();
    const k=d.llave||d.radicado, c=el.dataset.c;
    MARCAS[k]=MARCAS[k]||{};
    if(c) MARCAS[k].color=c; else delete MARCAS[k].color;
    if(!MARCAS[k].color && !MARCAS[k].nota) delete MARCAS[k];
    guardaMarcas(); p.remove(); poblarColores(); render();
    if($('mCons').classList.contains('on')) pintaCons();
  });
  setTimeout(()=>document.addEventListener('click',function cerrar(){ p.remove();
    document.removeEventListener('click',cerrar); },{once:true}),0);
}

function editaNota(tr,d){
  const sig=tr.nextElementSibling;
  if(sig && sig.classList.contains('notaEd')){ sig.remove(); return; }
  tr.parentElement.querySelectorAll('.notaEd').forEach(n=>n.remove());
  const k=d.llave||d.radicado, val=(MARCAS[k]&&MARCAS[k].nota)||'';
  const fila=document.createElement('tr'); fila.className='notaEd';
  const enCons=!!(CONS[k]&&CONS[k].act&&!CONS[k].ev);
  fila.innerHTML='<td colspan="'+tr.children.length+'" style="padding:9px 10px">'+
    '<textarea placeholder="Observación o recordatorio para el radicado '+esc(d.radicado)+'…">'+esc(val)+'</textarea>'+
    '<div style="display:flex;gap:7px;margin-top:6px">'+
      '<button class="btn mini" data-a="ok">Guardar</button>'+
      '<button class="btn sec mini" data-a="del">Borrar</button>'+
      '<button class="btn sec mini" data-a="x">Cancelar</button>'+
      (enCons?'<span class="btnAddCons ya">'+m2i('check')+'Ya está en Consultas</span>'
             :'<button class="btnAddCons" data-a="cons" type="button">'+m2i('folder')+'Agregar a consultas</button>')+
      '<span style="font-size:11px;color:var(--texto2);align-self:center">La nota es un recordatorio del día; solo pasa a Consultas con este botón</span>'+
    '</div></td>';
  tr.after(fila);
  const ta=fila.querySelector('textarea'); ta.focus();
  fila.querySelector('[data-a="ok"]').onclick=()=>{
    MARCAS[k]=MARCAS[k]||{};
    const v=ta.value.trim();
    if(v) MARCAS[k].nota=v; else delete MARCAS[k].nota;
    if(!MARCAS[k].color && !MARCAS[k].nota) delete MARCAS[k];
    guardaMarcas(); render();
  };
  fila.querySelector('[data-a="del"]').onclick=()=>{
    if(MARCAS[k]){ delete MARCAS[k].nota; if(!MARCAS[k].color) delete MARCAS[k]; }
    guardaMarcas(); render();
  };
  fila.querySelector('[data-a="x"]').onclick=()=>fila.remove();
  const bc=fila.querySelector('[data-a="cons"]');
  if(bc) bc.onclick=()=>{
    const v=ta.value.trim();
    if(!v){ ta.focus(); ta.placeholder='Escribe la consulta a realizar antes de agregarla…'; return; }
    MARCAS[k]=MARCAS[k]||{}; MARCAS[k].nota=v; guardaMarcas();
    CONS[k]=Object.assign(CONS[k]||{},{act:1,f:fotoCons(d)}); delete CONS[k].ev; delete CONS[k].cons; guardaCons();
    pintaRadicados();
  };
}

function poblarColores(){
  const usados=[...new Set(Object.values(MARCAS).map(m=>m.color).filter(Boolean))];
  const v=$('fColor').value;
  $('fColor').innerHTML='<option value="">— Todos —</option><option value="__sin">Sin marcar</option>'+
    usados.map(c=>'<option value="'+c+'">'+(NOMBRE_COLOR[c]||c)+'</option>').join('');
  $('fColor').value=v;
  pintaFiltro();
}
function pintaFiltro(){
  const s=$('fFiltro'), v=$('fNotas').value==='notas'?'notas':$('fColor').value;
  const cols=[...$('fColor').options].filter(o=>o.value&&o.value!=='__sin');
  s.innerHTML='<option value="">— Todos —</option><option value="notas">Con anotaciones</option>'+
    '<optgroup label="Color"><option value="__sin">Sin marcar</option>'+cols.map(o=>'<option value="'+esc(o.value)+'">'+esc(o.textContent)+'</option>').join('')+'</optgroup>'+
    (RAD_MAX?(()=>{ /* v74 · en el panel ampliado también se filtra por día y por estado */
      const dias=[...new Set(RMX.regs.map(x=>x.dia).filter(d=>d!=null))].sort((a,b)=>b-a);
      const otros=[...new Set(Object.values(ESTADOS).filter(z=>z&&z.e==='otro'&&z.t).map(z=>z.t))];
      return '<optgroup label="Día">'+dias.map(d=>'<option value="d:'+d+'">Día '+d+'</option>').join('')+'</optgroup>'+
        '<optgroup label="Estado"><option value="e:__sin">Sin estado</option><option value="e:cons">Agregar a consultas</option><option value="e:rev">Pendiente de revisión</option><option value="e:dup">Duplicado</option>'+
        (otros.length?'<option value="e:otro">Otros estados (todos)</option>':'')+'</optgroup>'; })():'');
  const vv=RAD_MAX&&RMX.filtro?RMX.filtro:v;
  s.value=[...s.options].some(o=>o.value===vv)?vv:'';
}
const NOMBRE_COLOR={'#d93025':'Rojo','#f29d38':'Naranja','#f7c600':'Amarillo',
  '#2e9e5b':'Verde','#1565d8':'Azul','#7b61d8':'Morado','#61708a':'Gris'};

let DET_OPENER=null;
function cerrarDetalle(){
  const modal=$('detModal'), card=$('detalle');
  if(modal) modal.classList.remove('on');
  if(card) card.classList.remove('on');
  if(DET_OPENER&&document.contains(DET_OPENER)) DET_OPENER.focus({preventScroll:true});
  DET_OPENER=null;
}
function verDetalle(d, opener){
  const yaAbierto=$('detModal').classList.contains('on');
  RAD_SEL=d.radicado;
  const bc={'Vencido':'b-r','Crítico':'b-n','Próximo':'b-a','En plazo':'b-v','Sin fecha':'b-g'};

  const k=d.llave||d.radicado;

  let html='';
  if(d.esCorreo){
    html+='<div class="mailbox"><div class="t">'+M2I(M2P.mail)+'Recibido por correo electr\u00f3nico</div>'+
      '<div style="font-size:12.3px;color:var(--texto2);margin-bottom:8px">'+
      'Fecha oficial del sistema: <b>'+dFmt(d.fSol)+'</b>. Si el correo lleg\u00f3 antes, registra la fecha real '+
      'para contar los d\u00edas desde ah\u00ed. El ajuste queda guardado en este equipo.</div>'+
      '<div class="mailrow">'+
        '<div class="campo"><label class="lf">Fecha de recepci\u00f3n</label>'+
        '<input type="date" id="fAjuste" value="'+(d.ajuste?clave(d.ajuste):(d.fSol?clave(d.fSol):''))+'"></div>'+
        '<button class="btn mini" id="bAjuste">Aplicar</button>'+
        (d.ajuste?'<button class="btn sec mini" id="bQuitar">Quitar ajuste</button>':'')+
      '</div></div>';
  }

  const fila=(et,v,cls)=>'<div class="f'+(cls?' '+cls:'')+'"><span class="k">'+et+'</span><span class="w">'+v+'</span></div>';
  const ficha='<div class="ficha">'+
    fila('Contenido', d.contenido ? esc(d.contenido)
        : '<span class="sp">Sin contenido registrado en Mercurio</span>','f-wide')+
    fila('Radicado',radLinkHtml(d),'f-hero')+
    fila('D\u00eda','D\u00eda '+(d.dia??'\u2014'),'t1')+
    fila('F. radicaci\u00f3n',dFmt(d.fSol)+(d.ajuste?' <span class="badge b-a">\u2192 '+dFmt(d.ajuste)+'</span>':''))+
    (d.obsFechaSac?fila('Fecha en SAC','<span class="obsFechaSac">'+m2i('warn')+'<span>'+esc(textoObsFechaSac(d.obsFechaSac))+'</span></span>','f-wide'):'')+
    fila('F. vencimiento',dFmt(d.fVto)+' <span class="badge '+bc[d.estadoV]+'">'+d.estadoV+'</span>','t1')+
    fila('N\u00famero de cuenta',(d.cuenta?esc(d.cuenta):'\u2014')+
      (d.nCuentas>1?' <span class="badge b-b">'+d.nCuentas+' cuentas</span>':''))+
    fila('Responsable',esc(d.responsable))+
    fila('Solicitante',esc(d.solicitante||'\u2014'))+
    '</div>';

  const conObs=d.procesos.filter(p=>p.obsRevision);
  const obs = conObs.length
    ? '<div class="obsWrap">'+conObs.map(p=>'<div class="obsCard">'+
        '<div class="h">Proceso '+esc(p.numero)+(p.respRevision?' \u00b7 '+esc(p.respRevision):'')+'</div>'+
        '<div class="t">'+esc(p.obsRevision)+'</div></div>').join('')+'</div>'
    : '<div class="ficha"><div class="f"><span class="sp">'+
      (d.nProc?'Este radicado no tiene observaciones de revisi\u00f3n registradas.'
             :'Sin proceso creado en SAC, por lo tanto no hay observaciones.')+'</span></div></div>';

  const tablaProc = d.nProc
    ? '<div class="procWrap"><table class="tablaProc"><thead><tr><th>Proceso</th><th>Tr\u00e1mite</th>'+
      '<th>Cuenta</th><th>Resp. revisi\u00f3n</th><th>Decisi\u00f3n</th></tr></thead><tbody>'+
      d.procesos.map(p=>{
        const est=procEstado(p.numero);
        const dec=est==='c'?'<span class="procState psC">Cancelar</span>'
                 :est==='n'?'<span class="procState psN">No cancelar</span>'
                 :'<span class="sp">Sin decisi\u00f3n</span>';
        return '<tr><td class="rad">'+esc(p.numero)+'</td><td>'+esc(p.tramite)+'</td>'+
        '<td>'+esc(p.cuenta||'\u2014')+'</td>'+
        '<td>'+(p.respRevision?'<b>'+esc(p.respRevision)+'</b>':'<span class="sp">Sin asignar</span>')+'</td>'+
        '<td>'+dec+'</td></tr>'; }).join('')+'</tbody></table></div>'
    : '<div class="ficha"><div class="f"><span class="sp">Sin proceso creado en SAC.</span></div></div>';

  html+='<div class="detCols">'+
    '<div><h4 class="hDatos">Datos del radicado</h4>'+ficha+'</div>'+
    '<div><h4 class="h4Acc hProc">Procesos asociados'+(d.nProc?'<span class="hCnt">'+d.nProc+'</span>':'')+
      ((d.cuentas||[]).some(c=>c&&c!=='0')?'<button class="btnCta" id="btnCta" type="button">'+m2i('home')+'Detalles de la cuenta</button>':'')+'</h4>'+tablaProc+
      '<h4 class="hObs">Observaciones de la revisi\u00f3n'+
      (conObs.length?'<span class="hCnt">'+conObs.length+'</span>':'')+'</h4>'+obs+'</div>'+
    '</div>';

  if(!yaAbierto) DET_OPENER=opener||document.activeElement;
  $('detTit').innerHTML='Detalle del radicado '+radLinkHtml(d);
  $('detSub').textContent=d.tramites.join(' · ');
  $('detBody').innerHTML=html;
  $('detalle').classList.add('on');
  $('detModal').classList.add('on');
  enlazaRadicado($('detalle'),d);
  const bCta=document.getElementById('btnCta'); if(bCta) bCta.onclick=()=>abrirCuenta(d);

  if(d.esCorreo){
    $('bAjuste').onclick=()=>{
      const v=$('fAjuste').value; if(!v) return;
      AJUSTES[k]=v; guardaAjustes(); unificar(); poblarFiltros(); render();
      const nd=datoInf(k); if(nd){ if(nd.dia) DIA_SEL=nd.dia; render(); verDetalle(nd); }
    };
    const bQuitar=document.getElementById('bQuitar');
    if(bQuitar) bQuitar.onclick=()=>{
      delete AJUSTES[k]; guardaAjustes(); unificar(); poblarFiltros(); render();
      const nd=datoInf(k); if(nd){ if(nd.dia) DIA_SEL=nd.dia; render(); verDetalle(nd); }
    };
  }
  const close=document.getElementById('detCerrar');
  if(close) close.focus({preventScroll:true});
}

$('detCerrar').onclick=cerrarDetalle;
$('detModal').onclick=e=>{ if(e.target===$('detModal')) cerrarDetalle(); };
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&$('detModal').classList.contains('on')) cerrarDetalle();
});

let DET=[];
function abrir(titulo,sub,regs){
  DET=regs; $('mTit').textContent=titulo; $('mSub').textContent=sub+' · '+nfmt(regs.length)+' radicado(s)';
  const bc={'Vencido':'b-r','Crítico':'b-n','Próximo':'b-a','En plazo':'b-v','Sin fecha':'b-g'};
  const o=[...regs].sort((a,b)=>(a.dia??99)-(b.dia??99)||(a.restan??999)-(b.restan??999));
  $('mTabla').querySelector('tbody').innerHTML=o.length?o.map(x=>'<tr>'+
    '<td class="rad">'+esc(x.radicado)+'</td>'+
    '<td>'+(x.nProc?esc(x.procesos.map(p=>p.numero).join(', ')):'<span class="sp">Sin proceso creado en SAC</span>')+'</td>'+
    '<td>'+esc(x.cuenta||'—')+'</td><td>'+esc(x.tramites.join(' · '))+'</td>'+
    '<td>'+dFmt(x.fEfe)+'</td><td>'+dFmt(x.fVto)+'</td>'+
    '<td><span class="badge '+bc[x.estadoV]+'">'+x.estadoV+'</span></td>'+
    '<td>'+esc(x.responsable)+'</td><td>'+esc(x.fuente)+'</td></tr>').join('')
    : '<tr><td colspan="9" class="vacio">Sin registros.</td></tr>';
  $('modal').classList.add('on');
}
$('mCerrar').onclick=()=>$('modal').classList.remove('on');
$('modal').onclick=e=>{ if(e.target===$('modal')) $('modal').classList.remove('on'); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape') $('modal').classList.remove('on'); });
function etiqueta(){ const r=USUARIO_FIJO||valorResp(),t=$('fTram').value;
  if(!RESPONSABLE_VISIBLE) return t?('Trámite: '+t):'Todos los trámites';
  return [r?('Responsable: '+r):'Todos los responsables',t?('Trámite: '+t):''].filter(Boolean).join(' · '); }

const XLSXW=(function(){
  const T=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; T[n]=c>>>0; }
  const crc=u=>{ let c=0xFFFFFFFF; for(let i=0;i<u.length;i++) c=T[(c^u[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; };
  const enc=s=>new TextEncoder().encode(s);
  const x=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'');
  const col=n=>{ let s=''; n++; while(n){ const m=(n-1)%26; s=String.fromCharCode(65+m)+s; n=Math.floor((n-1)/26); } return s; };
  function zip(files){
    const parts=[], cen=[]; let off=0;
    files.forEach(f=>{ const nm=enc(f.n), d=f.d, c=crc(d);
      const lh=new DataView(new ArrayBuffer(30));
      lh.setUint32(0,0x04034b50,true); lh.setUint16(4,20,true); lh.setUint16(6,0x0800,true); lh.setUint16(8,0,true);
      lh.setUint32(14,c,true); lh.setUint32(18,d.length,true); lh.setUint32(22,d.length,true); lh.setUint16(26,nm.length,true);
      parts.push(new Uint8Array(lh.buffer),nm,d);
      const ch=new DataView(new ArrayBuffer(46));
      ch.setUint32(0,0x02014b50,true); ch.setUint16(4,20,true); ch.setUint16(6,20,true); ch.setUint16(8,0x0800,true);
      ch.setUint32(16,c,true); ch.setUint32(20,d.length,true); ch.setUint32(24,d.length,true); ch.setUint16(28,nm.length,true);
      ch.setUint32(42,off,true); cen.push(new Uint8Array(ch.buffer),nm);
      off+=30+nm.length+d.length; });
    const cs=cen.reduce((a,b)=>a+b.length,0), e=new DataView(new ArrayBuffer(22));
    e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true);
    e.setUint32(12,cs,true); e.setUint32(16,off,true);
    return new Blob(parts.concat(cen,[new Uint8Array(e.buffer)]),{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  function hoja(filas){
    const ancho=[]; filas.forEach(f=>f.forEach((v,i)=>{ ancho[i]=Math.min(60,Math.max(ancho[i]||8,String(v==null?'':v).length+2)); }));
    const cols='<cols>'+ancho.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols>';
    const rows=filas.map((f,r)=>'<row r="'+(r+1)+'">'+f.map((v,c)=>{ const ref=col(c)+(r+1), st=r===0?' s="1"':'';
      if(typeof v==='number'&&isFinite(v)) return '<c r="'+ref+'"'+st+'><v>'+v+'</v></c>';
      return '<c r="'+ref+'" t="inlineStr"'+st+'><is><t xml:space="preserve">'+x(v)+'</t></is></c>'; }).join('')+'</row>').join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
      cols+'<sheetData>'+rows+'</sheetData>'+(filas.length?'<autoFilter ref="A1:'+col(Math.max(0,filas[0].length-1))+filas.length+'"/>':'')+'</worksheet>';
  }
  function descargar(nombre,hojas){
    const N='http://schemas.openxmlformats.org', f=[];
    f.push({n:'[Content_Types].xml',d:enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="'+N+'/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+
      hojas.map((h,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>')});
    f.push({n:'_rels/.rels',d:enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="'+N+'/package/2006/relationships"><Relationship Id="rId1" Type="'+N+'/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')});
    f.push({n:'xl/workbook.xml',d:enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="'+N+'/spreadsheetml/2006/main" xmlns:r="'+N+'/officeDocument/2006/relationships"><sheets>'+
      hojas.map((h,i)=>'<sheet name="'+x(String(h.nombre).slice(0,31).replace(/[\\\/\?\*\[\]:]/g,' '))+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>')});
    f.push({n:'xl/_rels/workbook.xml.rels',d:enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="'+N+'/package/2006/relationships">'+
      hojas.map((h,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+N+'/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+
      '<Relationship Id="rId'+(hojas.length+1)+'" Type="'+N+'/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')});
    f.push({n:'xl/styles.xml',d:enc('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="'+N+'/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0B3C8A"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>')});
    hojas.forEach((h,i)=>f.push({n:'xl/worksheets/sheet'+(i+1)+'.xml',d:enc(hoja(h.filas))}));
    const a=document.createElement('a'); a.href=URL.createObjectURL(zip(f)); a.download=nombre; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }
  return {descargar};
})();
function exportar(regs,nombre){
  if(!regs.length) return alert('No hay datos para exportar.');
  const h=['Radicado','Procesos','Cuenta','Trámite','Fecha radicación','Fecha ajustada','Día','Vence (15 días hábiles)','Fecha vencimiento SAC',
    'Estado','Responsable','Gestor en Mercurio (P)','Responsable revisión','Observación Mercurio (Contenido)','Observaciones de la revisión','Última acción','Origen','Observación fecha SAC'];
  const l=regs.map(x=>[x.radicado,
    x.nProc?x.procesos.map(p=>p.numero).join(' | '):'Sin proceso creado en SAC',
    x.cuenta,x.tramites.join(' | '),dFmt(x.fSol),x.ajuste?dFmt(x.ajuste):'',x.dia??'',dFmt(fechaVence(x.fEfe)),dFmt(x.fVto),
    x.estadoV,x.responsable,x.gestorMer||(x.gestoresP||[]).join(' | ')||x.gestor||'',
    [...new Set(x.procesos.map(p=>p.respRevision).filter(Boolean))].join(' | '),
    x.contenido||'',
    [...new Set(x.procesos.map(p=>p.obsRevision).filter(Boolean))].join(' | '),
    [...new Set(x.procesos.map(p=>p.ultimaAccion).filter(Boolean))].join(' | '),
    x.fuente,textoObsFechaSac(x.obsFechaSac)]);
  XLSXW.descargar(nombre,[{nombre:'PQRS',filas:[h].concat(l)}]);
}
$('mExp').onclick=()=>exportar(DET,'detalle_pqrs.xlsx');
/* Exporta los radicados que se ven en «Radicados del día» (el día seleccionado o los días filtrados). */
const btnRadExp=$('radExp');
if(btnRadExp) btnRadExp.onclick=()=>{
  if(!RAD_ACTUAL.length) return alert('No hay radicados del día para exportar.');
  const nombre=modoMulti()?'radicados_dias_filtrados.xlsx':('radicados_dia_'+(DIA_SEL??'')+'.xlsx');
  exportar(RAD_ACTUAL,nombre);
};

let _tRenderFiltro=0;
const programaRenderFiltro=()=>{ clearTimeout(_tRenderFiltro); _tRenderFiltro=setTimeout(()=>{ _tRenderFiltro=0; try{ render(); }catch(e){ reportaError('Filtros del cuadro',e); } },120); };
['fTram','q'].forEach(i=>$(i).addEventListener('input',()=>{ if(filtroActivo()) DIA_SEL=null; programaRenderFiltro(); }));
$('fTram').addEventListener('change',()=>{ if(!_tRenderFiltro) return; clearTimeout(_tRenderFiltro); _tRenderFiltro=0; try{ render(); }catch(e){ reportaError('Filtros del cuadro',e); } });
function cambiaNotas(){
  if(conNotas()){ if(DIA_SEL!==null) DIA_PREV=DIA_SEL; DIA_SEL=null; }
  else if(DIA_PREV!==null && !filtroActivo()){ DIA_SEL=DIA_PREV; DIA_PREV=null; }
  render(); }
$('fNotas').addEventListener('change',cambiaNotas);
$('q').addEventListener('input',()=>{ $('lnkRes').style.display = sinTilde($('q').value)==='general' ? '' : 'none'; });
$('q').addEventListener('keydown',e=>{ if(e.key==='Enter'){ clearTimeout(_tRenderFiltro); _tRenderFiltro=0; if(filtroActivo()) DIA_SEL=null; render(); } });
['cMedio','cTodo'].forEach(i=>$(i).addEventListener('change',()=>{poblarFiltros();render();}));
$('fColor').addEventListener('change',()=>{ render(); });
$('fFiltro').addEventListener('change',()=>{
  const v=$('fFiltro').value, eraNotas=$('fNotas').value==='notas';
  if(RAD_MAX&&/^[de]:/.test(v)){ RMX.filtro=v; if($('fColor').value||eraNotas){ $('fColor').value=''; $('fNotas').value=''; if(eraNotas) cambiaNotas(); else render(); pintaFiltro(); } else rmxFiltra(); return; }
  if(RMX.filtro){ RMX.filtro=''; }
  $('fColor').value=(v&&v!=='notas')?v:'';
  $('fNotas').value=v==='notas'?'notas':'';
  if(eraNotas!==(v==='notas')) cambiaNotas();
  else { render(); }
});
poblarColores();
$('limpiar').onclick=()=>{ ['fTram','q'].forEach(i=>$(i).value=''); { const e=selResp(); if(e) e.value=''; }
  USUARIO_FIJO=RESPONSABLE_VISIBLE?'':RESP_FIRMANTE;
  $('fNotas').value=''; $('fColor').value=''; pintaFiltro(); if(DIA_PREV!==null){ DIA_SEL=DIA_PREV; DIA_PREV=null; }
  render(); };
let RES_DIA=[], RES_USR=[];
function resumenGeneral(){
  if(!DATOS_INF.length){ alert('Primero carga los archivos.'); return; }
  const soloM=$('cMedio').checked, fv=filtroVals();
  const enRango=DATOS_INF.filter(d=>d.enVentana && (!soloM||d.medioOk) && !evacuado(d));
  const venc=DATOS_INF.filter(d=>d.vencida && (!soloM||d.medioOk) && !evacuado(d));
  RES_DIA=[];
  [...ESCALERA_EXT].sort((a,b)=>a.dia-b.dia).forEach(s=>{
    const esV=s.dia>CFG.diasHabiles;
    const n=(esV?venc:enRango).filter(x=>x.dia===s.dia).length;
    if(!esV || n) RES_DIA.push({dia:s.dia,fecha:s.fecha,n,venc:esV});
  });
  const totD=RES_DIA.reduce((a,r)=>a+r.n,0), mxD=Math.max(1,...RES_DIA.map(r=>r.n));
  const dias=RES_DIA.map(r=>r.dia);
  const m={}; CFG.equipo.forEach(u=>m[u]={u,t:0,v:0,d:{}});
  enRango.concat(venc).forEach(d=>{ const r=m[d.respEq]; if(!r) return; r.t++; if(d.vencida) r.v++; r.d[d.dia]=(r.d[d.dia]||0)+1; });
  RES_USR=Object.values(m).sort((a,b)=>b.t-a.t||a.u.localeCompare(b.u,'es'));
  const totU=RES_USR.reduce((a,r)=>a+r.t,0), mxU=Math.max(1,...RES_USR.map(r=>r.t));
  const mxC=Math.max(1,...RES_USR.flatMap(r=>dias.map(dd=>r.d[dd]||0)));
  /* v71 · Resumen compacto: barras del total diario del equipo + tabla individual por gestor */
  const nVenc=RES_DIA.filter(r=>r.venc).reduce((a,r)=>a+r.n,0), pico=RES_DIA.reduce((p,r)=>r.n>p.n?r:p,{n:-1,dia:0});
  const conCarga=RES_USR.filter(r=>r.t).length;
  const kpi=(ic,lb,v,cls)=>'<div class="rk'+(cls?' '+cls:'')+'"><span class="rkI">'+m2i(ic)+'</span><div><b>'+v+'</b><small>'+lb+'</small></div></div>';
  $('resKpis').innerHTML=kpi('bars','PQRS del equipo',nfmt(totD))+kpi('clock','En término (días 1–'+CFG.diasHabiles+')',nfmt(totD-nVenc),'ok')+
    kpi('warn','Vencidas (días '+(CFG.diasHabiles+1)+'–'+(CFG.diasHabiles+5)+')',nfmt(nVenc),nVenc?'venc':'')+
    kpi('user','Gestores con carga',conCarga+' <i>de '+RES_USR.length+'</i>')+
    (pico.n>0?kpi('calendar','Día con más ingresos','Día '+pico.dia+' <i>· '+nfmt(pico.n)+'</i>','pico'):'');
  const fCor=f=>String(f.getDate()).padStart(2,'0')+' '+['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][f.getMonth()];
  $('tResUsr').querySelector('thead').innerHTML=
    '<tr class="rmBars"><th class="rmLb"><span>Recibidas por día</span><small>Total del equipo</small></th>'+
      RES_DIA.map((r,i)=>'<th class="rmB'+(r.venc?' venc':'')+(r.dia===CFG.diasHabiles?' d15':'')+'" title="Día '+r.dia+' · recibidas el '+dFmt(r.fecha)+' · vence '+dFmt(fechaVence(r.fecha))+' · '+r.n+' PQRS">'+
        '<div class="rmCol"><em>'+(r.n?nfmt(r.n):'')+'</em><i style="--h:'+Math.max(r.n?6:0,Math.round(r.n/mxD*100))+'%;--d:'+(i*28)+'ms"></i></div></th>').join('')+
      '<th class="rmB tot"><div class="rmCol"><em>'+nfmt(totD)+'</em><span class="rmSum">Σ</span></div></th></tr>'+
    '<tr class="rmHead"><th>Gestor</th>'+
      RES_DIA.map(r=>'<th class="num'+(r.venc?' vtoPas':'')+(r.dia===CFG.diasHabiles?' d15':'')+'" title="Recibidas el '+dFmt(r.fecha)+' · vence '+dFmt(fechaVence(r.fecha))+'"><b>Día '+r.dia+'</b><small>'+fCor(r.fecha)+'</small></th>').join('')+
      '<th class="num">Total</th></tr>';
  $('tResUsr').querySelector('tbody').innerHTML=RES_USR.map(r=>{
    const al=[...(ALIAS[r.u]||[])].filter(x=>canonNombre(x)!==canonNombre(r.u));
    return '<tr class="'+(r.t?'':'cero')+'"><td class="rmU">'+esc(r.u)+
      (al.length?'<div class="alias">Unifica: '+esc(al.join(' · '))+'</div>':'')+'</td>'+
      dias.map(dd=>{ const n=r.d[dd]||0, v=dd>CFG.diasHabiles;
        return '<td class="num rmC'+(v&&n?' vtoPas':'')+(n?'':' z')+'"'+(n?' style="--a:'+(0.10+0.55*n/mxC).toFixed(2)+'"':'')+'>'+(n||'·')+'</td>'; }).join('')+
      '<td class="num rmT"><span class="rmTb" style="--w:'+Math.round(r.t/mxU*100)+'%"></span><b>'+nfmt(r.t)+'</b>'+(r.v?'<small class="rmV" title="Vencidas">'+r.v+' venc.</small>':'')+'</td></tr>';
  }).join('')+
    '<tr class="resTot"><td>Total</td>'+dias.map(dd=>'<td class="num">'+nfmt(RES_USR.reduce((a,r)=>a+(r.d[dd]||0),0))+'</td>').join('')+
    '<td class="num">'+nfmt(totU)+'</td></tr>';
  const sinGestor=totD-totU;
  $('resNota').innerHTML='Pase el cursor sobre cada día para ver la fecha de recibo y de vencimiento.'+(sinGestor>0?' · <b>'+nfmt(sinGestor)+'</b> PQRS sin gestor del equipo asignado.':'');
  $('resSub').textContent='Equipo completo · últimos '+CFG.diasHabiles+' días hábiles más vencidas (días 16 a 20)'+
    (soloM?' · medios Escrito, Página Web y E-Mail':'');
  $('mRes').classList.add('on');
}
$('lnkRes').onclick=e=>{ e.preventDefault(); resumenGeneral(); };
$('resCerrar').onclick=()=>$('mRes').classList.remove('on');
$('mRes').onclick=e=>{ if(e.target===$('mRes')) $('mRes').classList.remove('on'); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape') $('mRes').classList.remove('on'); });
$('resExp').onclick=()=>{
  XLSXW.descargar('resumen_general_pqrs.xlsx',[
    {nombre:'PQRS por día',filas:[['Día','Fecha recibo','Fecha vence','PQRS']].concat(RES_DIA.map(r=>['Día '+r.dia,dFmt(r.fecha),dFmt(fechaVence(r.fecha)),r.n]))},
    {nombre:'PQRS por usuario',filas:[['Usuario'].concat(RES_DIA.map(r=>'Día '+r.dia),['Total'])].concat(
      RES_USR.map(r=>[r.u].concat(RES_DIA.map(x=>r.d[x.dia]||0),[r.t])))}]);
};
let CONF_OK=null, CONF_NO=null, CONF_FOCO=null, CONF_ASYNC=false;
function confPersonaliza(o){ o=o||{}; CONF_ASYNC=false;
  $('mConf').dataset.tone=o.tone||'warn';
  $('confIco').innerHTML=M2I(M2P[o.icon||'warn']);
  $('confSiTxt').textContent=o.ok||'Sí, evacuar';
  $('confSiIc').innerHTML=o.okIcon?M2I(M2P[o.okIcon]):'';
  CONF_FOCO=o.foco||null;
}
function abreConf(foco){ $('mConf').classList.add('on'); setTimeout(()=>{ const b=$(foco==='ok'?'confSi':'confNo'); if(b&&b.focus) b.focus(); },40); }
function cierraConf(cancelado){ $('mConf').classList.remove('on'); if(cancelado&&CONF_NO) CONF_NO(); CONF_OK=CONF_NO=null; CONF_ASYNC=false;
  const f=CONF_FOCO; CONF_FOCO=null; if(f&&document.contains(f)&&f.focus) setTimeout(()=>f.focus({preventScroll:true}),30); }
const tieneProcesoSAC=d=>!!d&&d.nProc>0;
const MSG_SIN_PROCESO='No disponible: este radicado no tiene un proceso creado en SAC.';
const radLinkHtml=(d,i)=>'<button type="button" class="radLink rad" data-act="rad"'+(i!=null?' data-i="'+i+'"':'')+
  (tieneProcesoSAC(d)?' aria-haspopup="dialog" title="Generar la respuesta de este radicado"':' aria-disabled="true" title="'+MSG_SIN_PROCESO+'"')+'>'+esc(d.radicado)+'</button>';
const radTxtHtml=d=>'<span class="radTxt">'+esc(txt(d.radicado))+'</span>';
function enlazaRadicado(raiz,d){ raiz.querySelectorAll('[data-act="rad"]:not([aria-disabled="true"])').forEach(b=>{ b.onclick=e=>{ e.stopPropagation(); e.preventDefault(); pedirGenerarRespuesta(d,b); }; }); }
let GEN_BUSY=false;
const TXT_CARGA=rad=>({title:'Procesando la información',
  detail:'Preparando el radicado '+rad+' para generar la respuesta',
  steps:['Analizando información','Filtrando datos','Procesando información','Preparando respuesta','Abriendo Módulo\u00a03']});
const MSG_ERR_GEN='No fue posible completar el proceso. Inténtalo de nuevo.';
function confOcupado(on){
  const m=$('mConf'),b=$('confSi');
  m.classList.toggle('is-busy',on); b.disabled=on; $('confNo').disabled=on; $('confX').disabled=on;
  b.setAttribute('aria-busy',on?'true':'false');
  if(on){ b.dataset.txt=$('confSiTxt').textContent; $('confSiTxt').textContent='Procesando…'; }
  else if(b.dataset.txt!=null){ $('confSiTxt').textContent=b.dataset.txt; delete b.dataset.txt; }
}
async function irAGenerarRespuesta(d,origen){
  if(GEN_BUSY||!tieneProcesoSAC(d)) return;
  GEN_BUSY=true; confOcupado(true);
  let r;
  try{
    r=(window.AD&&typeof AD.navigate==='function')
      ? await AD.navigate('documentos',{radicado:String(d.radicado)},TXT_CARGA(d.radicado))
      : {ok:false,error:'El Módulo 3 solo está disponible desde el Asistente Documental.'};
  }catch(e){ console.error('[Cuadro de mando] Generar respuesta:',e); r={ok:false,error:MSG_ERR_GEN}; }
  GEN_BUSY=false; confOcupado(false);
  if(r&&r.ok===false&&!r.busy) pedirGenerarRespuesta(d,origen,r.error||MSG_ERR_GEN);
  else if(r&&r.ok) cierraConf(false);
}
function pedirGenerarRespuesta(d,origen,error){
  if(GEN_BUSY||!tieneProcesoSAC(d)) return;
  const radicado=d.radicado;
  if(origen&&!error){ origen.classList.remove('is-picked'); void origen.offsetWidth; origen.classList.add('is-picked'); }
  $('confTit').textContent=error?'No se pudo generar la respuesta':'¿Desea generar la respuesta para este radicado?';
  $('confTxt').innerHTML='<div class="cfRad"><span aria-hidden="true">'+M2I(M2P.doc)+'</span><div><small>Radicado seleccionado</small><strong>'+esc(radicado)+'</strong></div></div>'+
    (error?'<div class="cfError" role="alert">'+M2I(M2P.warn)+'<span>'+esc(error)+'</span></div>':'');
  confPersonaliza(error?{tone:'error',icon:'warn',ok:'Reintentar',okIcon:'all',foco:origen}
                       :{tone:'info',icon:'docSpark',ok:'Generar respuesta',okIcon:'arrow',foco:origen});
  CONF_NO=null; CONF_OK=()=>irAGenerarRespuesta(d,origen); CONF_ASYNC=true;
  abreConf('ok');
}
function pedirEvacuar(regs,que,alCancelar){
  regs=(regs||[]).filter(Boolean);
  if(!regs.length){ if(alCancelar) alCancelar(); return; }
  const uno=regs.length===1;
  $('confTit').textContent=uno?'Evacuar radicado':'Evacuar '+regs.length+' radicados';
  $('confTxt').innerHTML=(uno
      ? '¿Confirmas que el radicado <b>'+esc(regs[0].radicado)+'</b> ya fue gestionado y quieres sacarlo del informe?'
      : '¿Confirmas que quieres sacar del informe '+esc(que)+' (<b>'+regs.length+'</b>)?')+
    (uno?'':'<div class="lista">'+regs.map(r=>esc(r.radicado)).join('<br>')+'</div>')+
    '<div style="margin-top:10px;font-size:12px;color:var(--texto2)">Podrás restaurarlo desde «Evacuados» en la barra de filtros.</div>';
  CONF_NO=alCancelar;
  confPersonaliza({tone:'warn',icon:'archive'});
  CONF_OK=()=>{
    const hoy=clave(HOY);
    regs.forEach(r=>{ EVAC[claveR(r)]={f:hoy,r:r.radicado,u:r.responsable}; });
    guardaEvac(); histEvacuar(regs);
    if(regs.some(r=>r.radicado===RAD_SEL)) cerrarDetalle();
    refrescaEvac();
  };
  abreConf('no');
}
$('confSi').onclick=()=>{ const fn=CONF_OK; if(CONF_ASYNC){ if(fn&&!GEN_BUSY) fn(); return; } CONF_NO=null; cierraConf(false); if(fn) fn(); };
$('confNo').onclick=()=>{ if(!GEN_BUSY) cierraConf(true); };
$('confX').onclick=()=>{ if(!GEN_BUSY) cierraConf(true); };
$('mConf').onclick=e=>{ if(e.target===$('mConf')&&!GEN_BUSY) cierraConf(true); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&$('mConf').classList.contains('on')&&!GEN_BUSY) cierraConf(true); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('mConf').classList.contains('on')) $('mEvac').classList.remove('on'); });

function refrescaEvac(){
  $('lnkEv').textContent='Evacuados ('+Object.keys(EVAC).length+')';
  poblarFiltros(); render();
  if($('mEvac').classList.contains('on')) listaEvac();
}
function listaEvac(){
  const ks=Object.keys(EVAC).sort((a,b)=>(EVAC[b].f||'').localeCompare(EVAC[a].f||''));
  $('evSub').textContent=ks.length+' radicado(s) fuera del informe · guardados en este equipo';
  $('tEvac').querySelector('tbody').innerHTML=ks.length?ks.map(k=>{
    const e=EVAC[k], f=e.f?e.f.split('-').reverse().join('/'):'—';
    return '<tr><td class="rad">'+esc(e.r||k)+'</td><td>'+esc(e.u||'—')+'</td><td>'+f+'</td>'+
      '<td style="text-align:right"><button class="btnFila" data-rest="'+esc(k)+'" type="button">'+m2i('undo')+'Restaurar</button></td></tr>';
  }).join(''):'<tr><td colspan="4" class="vacio">No hay radicados evacuados.</td></tr>';
  $('tEvac').querySelectorAll('[data-rest]').forEach(b=>b.onclick=()=>{
    delete EVAC[b.dataset.rest]; guardaEvac(); refrescaEvac(); });
}
$('lnkEv').onclick=()=>{ listaEvac(); $('mEvac').classList.add('on'); };
$('evX').onclick=()=>$('mEvac').classList.remove('on');
$('mEvac').onclick=e=>{ if(e.target===$('mEvac')) $('mEvac').classList.remove('on'); };
$('evTodo').onclick=()=>{ if(!Object.keys(EVAC).length) return;
  EVAC={}; guardaEvac(); refrescaEvac(); };
$('lnkEv').textContent='Evacuados ('+Object.keys(EVAC).length+')';
$('lnkEvLimp').onclick=()=>{ const n=Object.keys(EVAC).length; if(!n){ alert('No hay radicados evacuados.'); return; }
  confirmar('Limpiar evacuados','¿Borrar el registro de <b>'+n+'</b> radicado(s) evacuado(s)? Todos vuelven a aparecer en el cuadro de mando.',
    ()=>{ EVAC={}; guardaEvac(); refrescaEvac(); },()=>{}); };
function valCelda(td){
  const s=td.querySelector('select'); if(s) return s.value||'';
  const i=td.querySelector('input.nota'); if(i) return i.value||'';
  const t=td.textContent.trim(), f=t.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if(f) return +(f[3]+f[2]+f[1]);
  const n=t.replace(/\./g,'').replace(',','.'); return (n!==''&&!isNaN(n))?+n:t.toLowerCase();
}
function ordenable(tabla,mem){
  const ths=[...tabla.querySelectorAll('thead th')];
  ths.forEach(x=>{ delete x.dataset.o; x.textContent=x.textContent.replace(/ [▲▼]$/,''); });
  const aplica=(i,desc)=>{
    const th=ths[i]; if(!th) return;
    th.dataset.o=desc?'desc':'asc'; th.textContent+=desc?' ▼':' ▲';
    const tb=tabla.querySelector('tbody'), fs=[...tb.rows].filter(r=>r.cells.length>1);
    fs.sort((a,b)=>{ const x=valCelda(a.cells[i]), y=valCelda(b.cells[i]);
      const c=(typeof x==='number'&&typeof y==='number')?x-y:String(x).localeCompare(String(y),'es'); return desc?-c:c; });
    fs.forEach(r=>tb.appendChild(r));
  };
  ths.forEach((th,i)=>{
    if(!th.textContent.trim()) return;
    th.style.cursor='pointer'; th.title='Ordenar';
    th.onclick=()=>{
      const desc=mem?!(mem.i===i&&mem.desc):(th.dataset.o!=='desc');
      if(mem){ mem.i=i; mem.desc=desc; }
      tabla.querySelectorAll('thead th').forEach(x=>{ delete x.dataset.o; x.textContent=x.textContent.replace(/ [▲▼]$/,''); });
      aplica(i,desc);
    };
  });
  if(mem&&mem.i!=null) aplica(mem.i,mem.desc);
}

/* v42 · Peticiones tiene dos sub-rutas: Ruta Especializada (es) y SOMOS (so).
   «Cambio de datos básicos» se retiró. */
const RUTAS_NOM={pq:'Peticiones',es:'Ruta Especializada',rc:'Reclamos',rs:'Recursos',sp:'SSPD',so:'SOMOS'};
const SUB_PQ=['pq','es','so'];
const SUBRUTAS_RESTRINGIDAS=['es','so'];
const RUTAS_DEF={pq:[],rc:[],rs:[],sp:[],so:[],es:[]};
const LS_RUTAS='essa_rutas';
let RUTA='pq';
const LS_ROL='essa_rol_recursos', LS_EXP='essa_expedientes', LS_HOY='essa_checklist_hoy';
const lsGet=(k,d)=>{ try{ return JSON.parse(appDataGet(k))??d; }catch(e){ return d; } };
const lsSet=(k,v)=>{ try{ appDataSet(k,JSON.stringify(v)); }
  catch(e){ reportaError('No se pudo guardar ('+k+'). Almacenamiento lleno: exporta un respaldo y usa «Mantenimiento» en la carpeta de datos',e); } };
let RUTAS=lsGet(LS_RUTAS,null);
if(!RUTAS){ RUTAS=JSON.parse(JSON.stringify(RUTAS_DEF)); const viejo=lsGet(LS_ROL,null); if(Array.isArray(viejo)&&viejo.length) RUTAS.rs=viejo; }
if(typeof RUTAS!=='object'||!RUTAS||Array.isArray(RUTAS)) RUTAS=JSON.parse(JSON.stringify(RUTAS_DEF));
Object.keys(RUTAS_DEF).forEach(k=>{ if(!Array.isArray(RUTAS[k])) RUTAS[k]=RUTAS_DEF[k].slice(); });
RUTAS=SANEA.listas(RUTAS,RUTAS_DEF);
if('cd' in RUTAS){ delete RUTAS.cd; try{ lsSet(LS_RUTAS,RUTAS); }catch(e){} }   /* v42: sin «Cambio de datos básicos» */
function reconstruirEquipo(){
  const vistos=new Set(), lista=[];
  Object.keys(RUTAS).forEach(k=>(Array.isArray(RUTAS[k])?RUTAS[k]:[]).forEach(n=>{
    const c=canonNombre(n); if(c&&!vistos.has(c)){ vistos.add(c); lista.push(String(n).trim()); } }));
  lista.sort((a,b)=>a.localeCompare(b,'es'));
  CFG.equipo=lista;
  EQUIPO=lista.map(n=>({nombre:n, toks:tokNombre(n)}));
  Object.keys(CACHE_EQ).forEach(k=>delete CACHE_EQ[k]);
  Object.keys(ALIAS).forEach(k=>delete ALIAS[k]);
  CACHE_ID.clear();
  CACHE_CR.clear();
  CACHE_GM.clear();
}
reconstruirEquipo();
let ROL=RUTAS[RUTA], EXP=lsGet(LS_EXP,{}), CHK=lsGet(LS_HOY,{});
const _obj=v=>(v&&typeof v==='object'&&!Array.isArray(v))?v:{};
EXP=SANEA.exp(EXP); CHK=SANEA.chk(CHK);
const guardaRutas=()=>{ RUTAS[RUTA]=ROL; lsSet(LS_RUTAS,RUTAS); DUP_IDX=null; DUP_CACHE=new Map(); };
let SUBREC='dup', EXP_VER_EV=false;

function pintaRol(){
  const v=$('recUsr').value;
  const rolEfectivo=ROL.length?ROL:(NOMBRE_FIRMANTE&&!EQUIPO.length?[NOMBRE_FIRMANTE]:[]);
  $('recUsr').innerHTML=rolEfectivo.map(u=>'<option>'+esc(u)+'</option>').join('');
  const act=usuarioActivo();
  $('recUsr').value=(act&&rolEfectivo.includes(act))?act:(rolEfectivo.includes(v)?v:(rolEfectivo[0]||''));
  $('rolChips').innerHTML=ROL.map((u,i)=>'<span class="rolChip">'+esc(u)+' <b data-q="'+i+'" title="Quitar">×</b></span>').join('')||
    '<span class="sp">Sin usuarios en el rol.</span>';
  $('rolAdd').value='';
  $('rolChips').querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{ ROL.splice(+b.dataset.q,1); guardaRutas(); pintaRol(); pintaRec(); });
  const nomR=RUTAS_NOM[RUTA]||RUTA, deLaRuta=/^Ruta /.test(nomR)?'de la '+nomR.replace(/^Ruta /,'ruta '):'de la ruta '+nomR;
  const lblUsr=$('recUsrLbl'); if(lblUsr) lblUsr.textContent='Usuario '+deLaRuta;
  $('rolBoxTit').textContent='Usuarios '+deLaRuta+' (se guarda en este equipo):';
  $('subExp').style.display = RUTA==='rs' ? '' : 'none';
  $('subVen').style.display = RUTA==='es' ? '' : 'none';
  const sub=document.getElementById('subRuta');
  if(sub){
    const vis=rutasVisibles();
    sub.style.display = SUB_PQ.includes(RUTA) ? '' : 'none';
    sub.querySelectorAll('button').forEach(b=>{
      b.classList.toggle('on',b.dataset.r===RUTA);
      b.style.display = vis.includes(b.dataset.r) ? '' : 'none';
      const n=(RUTAS[b.dataset.r]||[]).length, sm=b.querySelector('small'); if(sm) sm.textContent=n; });
  }
  rtSync();
}
function rtSync(){
  const main=SUB_PQ.includes(RUTA)?'pq':RUTA, m=$('mRec');
  m.dataset.ruta=main;
  $('rtWhoNom').textContent=RUTAS_NOM[RUTA]||RUTA;
  $('rtWhoK').textContent=main!==RUTA?'Ruta seleccionada · '+RUTAS_NOM[main]:'Ruta seleccionada';
  const whoN=$('rtWhoN');
  if(whoN){ const n=(RUTAS[RUTA]||[]).length;
    whoN.innerHTML='<b>'+n+'</b> '+(n===1?'usuario':'usuarios');
    whoN.title=n+(n===1?' usuario':' usuarios')+' en la ruta'; }
  ['pq','rc','rs','sp','so'].forEach(k=>{ const n=(RUTAS[k]||[]).length, el=document.getElementById('rtN_'+k);
    if(el){ el.textContent=n; el.title=n+(n===1?' usuario':' usuarios')+' en la ruta'; } });
  m.querySelectorAll('.tab').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.t===main)));
  const sub=document.getElementById('subRuta');
  if(sub) sub.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.r===RUTA)));
  m.querySelectorAll('.subtab button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.s===SUBREC)));
}
/* v51 · «Editar ruta» se retiró: el equipo se administra desde «Administrar equipo». */
$('recRolBtn').onclick=()=>{};
$('rolAddBtn').onclick=()=>{ const inp=$('rolAdd'), u=inp?inp.value.trim():''; if(u&&!ROL.includes(u)){ ROL.push(u); guardaRutas(); pintaRol(); pintaRec(); if(inp) inp.value=''; } };
$('rolReset').onclick=()=>{ ROL=[]; guardaRutas(); pintaRol(); pintaRec(); };

function procesosDe(u){
  const vistos=new Set();
  return ALLPROC.filter(x=>{ const k=x.p.numero; if(vistos.has(k)) return false;
    const ok = x.cre===u || x.ges===u; if(ok) vistos.add(k); return ok; });
}
function medioRec(x){
  const m=x.p.medioP||x.d.medio||'', s=sinTilde(m);
  if(/pagina web|portal|web/.test(s)) return '<span class="medWeb">'+m2i('globe')+'Web</span>';
  if(/^escrito/.test(s)) return '<span class="medEsc">'+m2i('mail')+'Escrito</span>';
  return m?esc(m):'—';
}
function fechaAviso(x){
  if(!/^escrito/.test(sinTilde(x.p.medioP||x.d.medio)) || !x.p.fVto) return '<span class="sp">—</span>';
  let d=new Date(x.p.fVto), n=0;
  while(n<6){ d=addD(d,1); if(esHabil(d)) n++; }
  return '<b>'+dFmt(d)+'</b>';
}
function celdaNota(k,txtN,editando){
  if(!editando && txtN) return '<div class="notaFija">'+esc(txtN)+'</div>'+
    '<div class="notaWrap" style="margin-top:4px"><button class="btn sec mini" data-xed="1">'+m2i('edit')+'Editar</button></div>';
  if(!editando) return '<div class="notaFija vacia">Sin observaciones</div>'+
    '<div class="notaWrap" style="margin-top:4px"><button class="btn sec mini" data-xed="1">'+m2i('edit')+'Escribir</button></div>';
  return '<textarea class="nota" placeholder="Documentos faltantes…">'+esc(txtN)+'</textarea>'+
    '<div class="notaWrap" style="margin-top:4px"><button class="btn mini" data-xg="1">Guardar</button>'+
    '<button class="btn sec mini" data-xcan="1">Cancelar</button></div>';
}
function celdaTxt(txtN,editando,ph){
  if(!editando) return (txtN?'<div class="notaFija">'+esc(txtN)+'</div>':'<div class="notaFija vacia">Sin texto</div>')+
    '<div class="notaWrap" style="margin-top:4px"><button class="btn sec mini" data-xed="1">'+m2i('edit')+(txtN?'Editar':'Escribir')+'</button></div>';
  return '<textarea class="nota" placeholder="'+esc(ph||'')+'">'+esc(txtN)+'</textarea>'+
    '<div class="notaWrap col" style="margin-top:4px"><button class="btn mini" data-xg="1">Guardar</button>'+
    '<button class="btn sec mini" data-xcan="1">Cancelar</button></div>';
}
function aviso3904(x){
  const cta=x.p.cuenta||x.d.cuenta; if(!cta) return '';
  const vistos=new Set();
  const L=ALLPROC.filter(y=>String(y.p.codTram)==='3904' && (y.p.cuenta||y.d.cuenta)===cta &&
    y.p.numero!==x.p.numero && !vistos.has(y.p.numero) && vistos.add(y.p.numero));
  if(!L.length) return '';
  return '<span class="av3904">'+m2i('warn')+'<span>La cuenta '+esc(cta)+' ya tiene proceso 3904 '+
    L.map(y=>'<b>'+esc(y.p.numero)+'</b> ('+dFmt(y.p.fCre||y.p.fSolP)+')').join(', ')+
    '. Verifica si corresponde al expediente de este recurso.</span></span>';
}
/* ==========================================================================
   v48 · DUPLICADOS CONFIGURABLES
   Las reglas base, los umbrales y las listas de inclusión/exclusión se leen de
   REGLAS_DUP (clave «essa_reglas_dup» del repositorio local). Se editan desde
   Rutas → Duplicados → «Reglas de coincidencia» (disponible para todos los usuarios; se guardan en cada equipo).
   ========================================================================== */
const LS_REGLAS='essa_reglas_dup';
const REGLAS_DEF={
  v:1, dias:8, simil:85,
  base:{idCorreo:true, contenido:true, parrafo:true, cuenta:true, remAsunto:true, reenvio:true, doc:true, correoExacto:true, correoSimil:true, simil:true},
  listas:{ correosIncl:[], correosExcl:[], cuentasIncl:[], cuentasExcl:['1434245','1434248','1234','12345'],
           nombresIncl:[], nombresExcl:[], palabrasIncl:[], palabrasExcl:['cordial saludo','atentamente','buenos dias','buenas tardes'],
           docsIncl:[], docsExcl:[], dominiosIncl:[], dominiosExcl:[], asuntosIncl:[], asuntosExcl:[],
           municipiosIncl:[], municipiosExcl:[], rutasIncl:[], rutasExcl:[], radicadosIncl:[], radicadosExcl:[] },
  reglas:[]
};
const CONDS_DUP={
  mismoCorreo:{t:'Mismo correo electrónico'}, mismoRemitente:{t:'Mismo remitente (correo que envía)'},
  mismoAsunto:{t:'Mismo asunto del correo'}, mismaCuenta:{t:'Misma cuenta'}, mismoDoc:{t:'Mismo NIT o cédula'},
  mismoSolicitante:{t:'Mismo nombre de solicitante'}, mismoMunicipio:{t:'Mismo municipio'}, mismaRuta:{t:'Misma ruta de Mercurio'},
  reenvio:{t:'Uno es reenvío (Rv/Fw) del otro'}, contiene:{t:'Ambos contienen la palabra o frase…',v:'texto'},
  simil:{t:'Solicitud parecida al menos…',v:'%'}
};
function saneaReglas(o){
  const r=JSON.parse(JSON.stringify(REGLAS_DEF)); if(!_esObj(o)) return r;
  const n=(v,a,b,d)=>{ v=parseInt(v,10); return isFinite(v)&&v>=a&&v<=b?v:d; };
  r.dias=n(o.dias,0,60,r.dias); r.simil=n(o.simil,50,100,r.simil);
  if(_esObj(o.base)) Object.keys(r.base).forEach(k=>{ if(k in o.base) r.base[k]=!!o.base[k]; });
  if(_esObj(o.listas)) Object.keys(r.listas).forEach(k=>{ if(Array.isArray(o.listas[k]))
    r.listas[k]=[...new Set(_strs(o.listas[k]).map(s=>s.trim()).filter(Boolean))].slice(0,500); });
  if(Array.isArray(o.reglas)) r.reglas=o.reglas.filter(_esObj).slice(0,60).map((x,i)=>({
    id:_str(x.id)||('r'+Date.now().toString(36)+i), nombre:_str(x.nombre).slice(0,80)||'Regla '+(i+1), activa:x.activa!==false,
    dias:n(x.dias,0,60,8), ctas:['igual','validar','ignorar'].includes(x.ctas)?x.ctas:'validar', res:x.res==='W'?'W':'F',
    conds:(Array.isArray(x.conds)?x.conds:[]).filter(c=>_esObj(c)&&CONDS_DUP[c.t]).slice(0,8)
      .map(c=>({t:c.t, v:c.t==='simil'?n(c.v,50,100,85):c.t==='contiene'?_str(c.v).slice(0,120):''}))
      .filter(c=>c.t!=='contiene'||c.v.trim())
  })).filter(x=>x.conds.length);
  return r;
}
let REGLAS_DUP=saneaReglas(lsGet(LS_REGLAS,null));
let RD={};               /* derivados de REGLAS_DUP (sets normalizados) */
/* NIT de 10 dígitos que empieza por 8/9: se quita el dígito de verificación. */
const docNorm=v=>{ let n=String(v==null?'':v).replace(/\D/g,''); if(n.length===10&&/^[89]/.test(n)) n=n.slice(0,9); return n.length>=5?n:''; };
const domNorm=v=>String(v==null?'':v).toLowerCase().trim().replace(/^.*@/,'').replace(/^www\./,'');
const domDe=m=>String(m||'').split('@')[1]||'';
function derivaReglas(){
  const L=REGLAS_DUP.listas, low=a=>new Set(a.map(s=>s.toLowerCase().trim()).filter(Boolean));
  RD={ dias:REGLAS_DUP.dias, simil:REGLAS_DUP.simil/100, base:REGLAS_DUP.base,
    corIn:low(L.correosIncl), corEx:low(L.correosExcl),
    ctaIn:new Set(L.cuentasIncl.map(c=>soloNum(c).replace(/^0+/,'')).filter(Boolean)),
    ctaEx:new Set(L.cuentasExcl.map(c=>soloNum(c).replace(/^0+/,'')).filter(Boolean)),
    nomIn:L.nombresIncl.map(canonNombre).filter(Boolean), nomEx:L.nombresExcl.map(canonNombre).filter(Boolean),
    palIn:L.palabrasIncl.map(normTxt).filter(Boolean), palEx:L.palabrasExcl.map(normTxt).filter(Boolean),
    docIn:new Set(L.docsIncl.map(docNorm).filter(Boolean)), docEx:new Set(L.docsExcl.map(docNorm).filter(Boolean)),
    domIn:new Set(L.dominiosIncl.map(domNorm).filter(Boolean)), domEx:new Set(L.dominiosExcl.map(domNorm).filter(Boolean)),
    asuIn:L.asuntosIncl.map(normTxt).filter(Boolean), asuEx:L.asuntosExcl.map(normTxt).filter(Boolean),
    munIn:new Set(L.municipiosIncl.map(sinTilde).filter(Boolean)), munEx:new Set(L.municipiosExcl.map(sinTilde).filter(Boolean)),
    rutIn:L.rutasIncl.map(sinTilde).filter(Boolean), rutEx:L.rutasExcl.map(sinTilde).filter(Boolean),
    radGr:L.radicadosIncl.map(x=>new Set((String(x).match(/\d{8,}/g)||[]))).filter(g=>g.size>=2),
    radEx:new Set(L.radicadosExcl.flatMap(x=>String(x).match(/\d{8,}/g)||[])),
    reglas:REGLAS_DUP.reglas.filter(r=>r.activa),
    palReglas:[...new Set(REGLAS_DUP.reglas.filter(r=>r.activa).flatMap(r=>r.conds.filter(c=>c.t==='contiene').map(c=>normTxt(c.v))).filter(Boolean))] };
}
function guardaReglas(){ lsSet(LS_REGLAS,REGLAS_DUP); derivaReglas(); DUP_IDX=null; DUP_CACHE=new Map(); }
const VENT_DUP=8;
const normTxt=s=>sinTilde(s).replace(/^(\s*(rv|re|fw|fwd|rta|reenvio)\s*[:.]?\s+)+/,'').replace(/[^a-z0-9]+/g,' ').trim();
derivaReglas();
const ctaNorm=v=>soloNum(v).replace(/^0+/,'');
const conPal=(txt,p)=>(' '+txt+' ').includes(' '+p+' ');
function parrafos(t){
  t=String(t||'').replace(/^Correo Remitente\s+\S+\s+-\s+(Asunto\s+)?/i,'').replace(/-\s*ID\s+\d+\s*-/ig,'\n').replace(/Observacion PQRs:/ig,'\n');
  return t.replace(/([.;!?])\s+(?=[A-ZÁÉÍÓÚÑ0-9])/g,'$1\n').split(/\n+/).map(normTxt).filter(p=>p.split(' ').length>=8);
}
function partesCorreo(t){
  t=String(t||'');
  const m=/^\s*Correo Remitente\s+(\S+)\s+-\s+(?:Asunto\s+)?([\s\S]*?)\s*-\s*ID\s+\d+\s*-?([\s\S]*)$/i.exec(t);
  if(!m) return {rem:'',asunto:'',reenvio:false,cuerpo:t};
  const reenvio=/^\s*(rv|re|fw|fwd|rta|reenvio)\s*[:.]?\s+/.test(sinTilde(m[2]));
  return {rem:m[1].toLowerCase().replace(/[.,;]+$/,''), asunto:normTxt(m[2]), reenvio, cuerpo:m[3]||''};
}
function textoSimil(t){
  const p=partesCorreo(t);
  let s=normTxt(p.asunto+' '+String(p.cuerpo).replace(/Observacion PQRs:/ig,' '))
    .replace(/[\w.+-]+@[\w.-]+\.gov\.co\b/g,' ')
    .replace(/\b\d{1,2} \d{1,2} \d{2,4}\b/g,' ').replace(/\bid \d+\b/g,' ').replace(/\b\d{1,2} \d{2}( \d{2})?\b/g,' ');
  RD.palEx.forEach(w=>{ s=(' '+s+' ').split(' '+w+' ').join(' '); });
  return s.replace(/\s+/g,' ').trim();
}
const tokSimil=s=>s.split(' ').filter(w=>w.length>=3||/^\d{5,}$/.test(w));
function similitud(a,b){
  if(!a.length||!b.length) return 0;
  const big=L=>{ const m=new Map(); for(let i=0;i<L.length;i++){ const k=i<L.length-1?L[i]+' '+L[i+1]:L[i]; m.set(k,(m.get(k)||0)+1); } return m; };
  const uni=L=>{ const m=new Map(); L.forEach(w=>m.set(w,(m.get(w)||0)+1)); return m; };
  const dice=(A,B)=>{ let n=0,ta=0,tb=0; A.forEach(v=>ta+=v); B.forEach(v=>tb+=v); A.forEach((v,k)=>{ const w=B.get(k); if(w) n+=Math.min(v,w); }); return ta+tb?2*n/(ta+tb):0; };
  return Math.max(dice(big(a),big(b)), dice(uni(a),uni(b))*0.97);
}
function docsTexto(t){
  const s=sinTilde(String(t||'')), out=new Set();
  const re=/\b(nit|c\s*\.?\s*c|cedula(?: de ciudadania)?|cc|identificad[oa] con (?:cedula|c\.?c\.?|nit)(?: de ciudadania)?(?: (?:no|numero|n))?)\s*[:.#nº°o]*\s*([\d][\d.\s-]{4,16}\d)/g;
  let m; while((m=re.exec(s))){ let n=m[2].replace(/\D/g,''); if(/nit/.test(m[1])&&n.length===10&&/^[89]/.test(n)) n=n.slice(0,9);
    if(n.length>=6&&n.length<=11&&!/^(\d)\1+$/.test(n)) out.add(n); }
  return out;
}
/* Factura genérica que aparece en muchas solicitudes y no identifica un caso. */
const FACTURA_GEN='254709455';
function facturasDe(t){
  const s=sinTilde(String(t||'')), out=new Set();
  const re=/\bfactura\s*(?:n(?:o|ro|umero)?\.?\s*|n[º°]?\s*|#\s*)?[:.#-]?\s*(\d{3,})/g;
  let m; while((m=re.exec(s))){ const n=m[1].replace(/\D/g,''); if(n.length>=3) out.add(n); }
  return out;
}
function clavesDup(d){
  const t=String(d.contenido||''), basura=n=>/^(\d)\1+$/.test(n)||/^0+$/.test(n);
  const ids=new Set(), pars=new Set(), ctas=new Set(), ctasTodas=new Set(), mails=new Set();
  (t.match(/\bID\s+(\d{3,})/ig)||[]).forEach(m=>ids.add(m.replace(/\D/g,'')));
  parrafos(t).forEach(p=>pars.add(p));
  (d.cuentas||[]).forEach(x=>{ const n=ctaNorm(x); if(n.length>=3&&!basura(n)){ ctasTodas.add(n); if(!RD.ctaEx.has(n)) ctas.add(n); } });
  /* Los correos .gov.co son buzones institucionales: nunca relacionan radicados. */
  const mailOk=e=>/.+@.+/.test(e)&&!/essa\.com\.co$/.test(e)&&!/\.gov\.co$/.test(e)&&!RD.corEx.has(e)&&!RD.domEx.has(domDe(e));
  (t.toLowerCase().match(/[\w.+-]+@[\w-]+\.[\w.]+/g)||[]).forEach(e=>{ e=e.replace(/[.,;]+$/,'').toLowerCase(); if(mailOk(e)) mails.add(e); });
  const docs=docsTexto(t); (d.ceds||[]).forEach(c=>{ const n=docNorm(c); if(n.length>=6&&!basura(n)) docs.add(n); });
  [...docs].forEach(n=>{ if(RD.docEx.has(n)||RD.docEx.has(docNorm(n))) docs.delete(n); });
  const pc=partesCorreo(t), rem=(pc.rem&&mailOk(pc.rem))?pc.rem:'';
  if(rem) mails.add(rem);
  const sim=textoSimil(t), nt=' '+normTxt(t)+' ';
  let sol=canonNombre(d.solicitante||'');
  if(!(sol.split(' ').length>=2 && !/^(essa|api|atencion)/.test(sol)) || RD.nomEx.some(x=>sol.includes(x))) sol='';
  const pals=new Set(RD.palIn.concat(RD.palReglas).filter(p=>nt.includes(' '+p+' ')));
  /* Asunto: si contiene una frase excluida, no se usa para relacionar. */
  const asuEx=RD.asuEx.some(x=>conPal(pc.asunto,x));
  const asuL=new Set(RD.asuIn.filter(x=>pc.asunto&&conPal(pc.asunto,x)));
  let mun=sinTilde(d.municipio||'').replace(/^[—-]$/,''); if(RD.munEx.has(mun)) mun='';
  const ruta=sinTilde(d.ruta||''), rad=soloNum(d.radicado);
  /* Fuera de la búsqueda: radicado excluido, ruta excluida o ruta fuera de las incluidas. */
  const fuera=RD.radEx.has(rad) || (ruta&&RD.rutEx.some(x=>ruta.includes(x))) || (RD.rutIn.length>0 && !RD.rutIn.some(x=>ruta.includes(x)));
  const grupos=new Set(); RD.radGr.forEach((g,i)=>{ if(g.has(rad)) grupos.add(i); });
  const facturas=facturasDe(t);
  return {ids,pars,ctas,ctasTodas,mails,docs,rem,asunto:(!asuEx&&pc.asunto.split(' ').length>=4)?pc.asunto:'',asuL,reenvio:pc.reenvio,
    sim, simTok:tokSimil(sim), sol, pals, mun, ruta, fuera, grupos, facturas, facturaGen:facturas.has(FACTURA_GEN),
    doms:new Set([...mails].map(domDe).filter(x=>x&&RD.domIn.has(x))), normCont:normTxt(d.contenido)};
}
/* Evalúa una condición de una regla personalizada entre dos radicados. */
function cumpleCond(c,kd,ko,sim){
  switch(c.t){
    case 'mismoCorreo': return [...kd.mails].some(m=>ko.mails.has(m));
    case 'mismoRemitente': return !!kd.rem && kd.rem===ko.rem;
    case 'mismoAsunto': return !!kd.asunto && kd.asunto===ko.asunto;
    case 'mismaCuenta': return [...kd.ctas].some(x=>ko.ctas.has(x));
    case 'mismoDoc': return [...kd.docs].some(x=>ko.docs.has(x));
    case 'mismoSolicitante': return !!kd.sol && kd.sol===ko.sol;
    case 'mismoMunicipio': return !!kd.mun && kd.mun===ko.mun;
    case 'mismaRuta': return !!kd.ruta && kd.ruta===ko.ruta;
    case 'reenvio': return !!kd.rem && kd.rem===ko.rem && !!kd.asunto && kd.asunto===ko.asunto && (kd.reenvio||ko.reenvio);
    case 'contiene': { const p=normTxt(c.v); return !!p && kd.pals.has(p) && ko.pals.has(p); }
    case 'simil': return sim()>=(c.v||85)/100;
  }
  return false;
}
/* Etiqueta visible de una regla personalizada. Si el nombre promete una condición
   que la regla no evalúa, se avisa para no atribuir la coincidencia a otro dato. */
function etiquetaRegla(r){
  const tipos=new Set(r.conds.map(c=>c.t)), faltan=[];
  if(/cuenta/i.test(r.nombre) && !tipos.has('mismaCuenta')) faltan.push('cuenta');
  if(/correo/i.test(r.nombre) && !['mismoCorreo','mismoRemitente','reenvio'].some(t=>tipos.has(t))) faltan.push('correo');
  return faltan.length ? r.nombre+' · sin condición de '+faltan.join(' ni ') : r.nombre;
}
function relacionarDup(d,o,kd,ko){
  const F=new Set(), W=new Set(), B=RD.base;
  const fechasOk=!!(d.fSol && o.fSol);
  const dias=fechasOk?Math.abs(difDias(d.fSol,o.fSol)):0;
  const cerca=dias<=RD.dias, mismoDia=fechasOk&&dias===0;
  /* La cuenta y el correo exacto solo relacionan dentro de los 8 días siguientes o antes. */
  const cercaCta=fechasOk && dias<=Math.min(RD.dias,VENT_DUP);
  const ctas=[...kd.ctas].filter(c=>ko.ctas.has(c));
  /* «Cuentas distintas» se calcula con todas las cuentas, incluso las genéricas
     excluidas: si una cuenta está en la lista de exclusión, antes se perdía la
     diferencia y el radicado se marcaba como posible duplicado. */
  const hayCuentas=kd.ctasTodas.size>0 || ko.ctasTodas.size>0;
  const ctasDistintas=hayCuentas && !ctas.length;
  const manual=[...kd.grupos].some(g=>ko.grupos.has(g));
  /* Factura genérica: si aparece en la descripción, solo relaciona cuando ambos
     radicados comparten exactamente el mismo número de factura. */
  const facturaBloquea=!manual && (kd.facturaGen||ko.facturaGen) && ![...kd.facturas].some(f=>ko.facturas.has(f));
  if(facturaBloquea) return {F,W};
  const mismoTxt=()=>{ const a=kd.normCont, b=ko.normCont; return a.length>=10 && a===b; };
  let _s=null; const sim=()=>_s!==null?_s:(_s=similitud(kd.simTok,ko.simTok));
  const pct=()=>Math.round(sim()*100)+' %';
  const pon=(txt)=>(ctasDistintas?W:F).add(txt+(ctasDistintas?' · cuentas distintas':''));
  if(B.idCorreo) kd.ids.forEach(i=>{ if(ko.ids.has(i)) F.add('Mismo ID '+i); });
  if(B.contenido && mismoTxt()) F.add('Contenido idéntico');
  if(B.parrafo){ let np=0; kd.pars.forEach(p=>{ if(ko.pars.has(p)) np++; });
    if(np && ctas.length && cercaCta && !mismoTxt()) F.add(np>1?np+' párrafos idénticos y misma cuenta':'Párrafo idéntico y misma cuenta'); }
  if(B.cuenta && cercaCta) ctas.forEach(c=>{
    F.add('Misma cuenta '+c+' · '+dias+' día(s)');
    if([...kd.mails].some(m=>ko.mails.has(m))) F.add('Mismo correo y cuenta');
    if(kd.sol && kd.sol===ko.sol) F.add('Mismo solicitante y cuenta'); });
  const mismoRem=!!(kd.rem && kd.rem===ko.rem), mismoAs=!!(kd.asunto && kd.asunto===ko.asunto);
  if(B.remAsunto && mismoRem && mismoAs && cerca) pon('Mismo remitente y asunto · '+dias+' día(s)');
  if(B.reenvio && mismoRem && mismoAs && mismoDia && (kd.reenvio||ko.reenvio))
    pon(ko.reenvio&&!kd.reenvio?'Reenvío de este radicado':kd.reenvio&&!ko.reenvio?'Este es un reenvío':'Reenvío del mismo correo');
  if(B.doc) [...kd.docs].filter(x=>ko.docs.has(x)).forEach(n=>{
    if(cerca && !ctasDistintas) F.add('Mismo NIT/cédula '+n+' · '+dias+' día(s)');
    else W.add('Mismo NIT/cédula '+n+' · '+(fechasOk?dias+' días':'sin fecha')+(ctasDistintas?' · cuentas distintas':'')); });
  const mail=[...kd.mails].some(m=>ko.mails.has(m));
  const porCorreo=B.correoSimil && mail && cercaCta && sim()>=RD.simil;
  if(B.correoExacto && mail && cercaCta) F.add('Mismo correo electrónico · '+dias+' día(s)');
  else if(porCorreo) pon('Mismo correo · solicitud '+pct()+' similar');
  if(B.simil && !F.size && !porCorreo && cerca && kd.simTok.length>=6 && ko.simTok.length>=6 && sim()>=RD.simil && !mismoTxt())
    pon('Solicitud '+pct()+' similar');
  /* Listas de inclusión: la cuenta respeta el tope de 8 días; el resto usa los días configurados. */
  if(cercaCta) ctas.filter(c=>RD.ctaIn.has(c)).forEach(c=>F.add('Cuenta en lista: '+c));
  if(cerca){
    [...kd.mails].filter(m=>ko.mails.has(m)&&RD.corIn.has(m)).forEach(m=>F.add('Correo en lista: '+m));
    if(kd.sol && kd.sol===ko.sol && RD.nomIn.some(x=>kd.sol.includes(x))) F.add('Solicitante en lista');
    RD.palIn.filter(p=>kd.pals.has(p)&&ko.pals.has(p)).forEach(p=>F.add('Palabra en lista: «'+p+'»'));
    [...kd.docs].filter(n=>ko.docs.has(n)&&RD.docIn.has(n)).forEach(n=>F.add('NIT/cédula en lista: '+n));
    [...kd.asuL].filter(x=>ko.asuL.has(x)).forEach(x=>F.add('Asunto en lista: «'+x+'»'));
    [...kd.doms].filter(x=>ko.doms.has(x)).forEach(x=>{ if(sim()>=RD.simil) F.add('Dominio en lista: '+x+' · '+pct()+' similar'); });
    if(kd.mun && kd.mun===ko.mun && RD.munIn.has(kd.mun) && sim()>=RD.simil) W.add('Municipio en lista: '+kd.mun+' · '+pct()+' similar');
  }
  /* Radicados agrupados a mano: siempre se relacionan, sin importar los días. */
  if(manual) F.add('Relacionados manualmente');
  /* Reglas personalizadas: se deben cumplir todas sus condiciones */
  RD.reglas.forEach(r=>{
    const pideCuenta=r.conds.some(c=>c.t==='mismaCuenta');
    /* Si el nombre promete «misma cuenta» pero la regla no evalúa esa condición,
       no se deja que marque un posible duplicado cuando las cuentas son distintas. */
    const prometeCuenta=/cuenta/i.test(r.nombre) && !pideCuenta;
    if(pideCuenta && !fechasOk) return;
    if(dias>(pideCuenta?Math.min(r.dias,VENT_DUP):r.dias)) return;
    if(ctasDistintas && r.ctas==='ignorar') return;
    if(!r.conds.every(c=>cumpleCond(c,kd,ko,sim))) return;
    const dest=(ctasDistintas && (r.ctas==='validar' || prometeCuenta))?W
      :(prometeCuenta && !hayCuentas)?W:(r.res==='W'?W:F);
    dest.add(etiquetaRegla(r));
  });
  return {F,W};
}
let DUP_IDX=null;
function indiceDup(){
  if(DUP_IDX) return DUP_IDX;
  const R=ALLRAD.filter(d=>!d.relleno && (HAY_ANALISTAS?!!respAnalista(d):!!d.respEq));
  const ix=new Map(), keys=new Map(), put=(z,d)=>{ if(!ix.has(z)) ix.set(z,[]); ix.get(z).push(d); };
  R.forEach(d=>{ const k=clavesDup(d); keys.set(d,k);
    zonasDup(k).forEach(z=>put(z,d)); });
  return DUP_IDX={R,ix,keys};
}
function zonasDup(k){
  const zs=[...k.ids].map(v=>'i:'+v).concat([...k.pars].map(v=>'p:'+v),[...k.ctas].map(v=>'c:'+v),
    [...k.docs].map(v=>'d:'+v),[...k.mails].map(v=>'m:'+v),[...k.pals].map(v=>'w:'+v));
  if(k.rem&&k.asunto) zs.push('a:'+k.rem+'|'+k.asunto);
  if(k.sol) zs.push('n:'+k.sol);
  k.grupos.forEach(g=>zs.push('g:'+g)); k.asuL.forEach(x=>zs.push('u:'+x)); k.doms.forEach(x=>zs.push('o:'+x));
  if(k.mun&&RD.munIn.has(k.mun)) zs.push('z:'+k.mun);
  if(k.simTok.length>=6) zs.push('s:'+k.simTok.slice(0,4).join(' '));
  return zs;
}
function relacionesDe(d){
  const {ix,keys}=indiceDup(), k=keys.get(d); if(!k||k.fuera) return [];
  const cand=new Set();
  zonasDup(k).forEach(z=>{
    const L=ix.get(z)||[]; if((/^[pmswn]:/.test(z)&&L.length>40)||(/^[oz]:/.test(z)&&L.length>400)) return;
    L.forEach(o=>{ if(o!==d && soloNum(o.radicado)!==soloNum(d.radicado) && !(keys.get(o)||{}).fuera) cand.add(o); }); });
  const out=[];
  cand.forEach(o=>{ const r=relacionarDup(d,o,k,keys.get(o)); if(r.F.size||r.W.size) out.push({o,F:r.F,W:r.W}); });
  return out;
}
function detectaDuplicados(d){
  if(!d || !ALLRAD.length) return [];
  if(DUP_CACHE.has(d)) return DUP_CACHE.get(d);
  const {keys}=indiceDup();
  if(!keys.has(d)) keys.set(d,clavesDup(d));
  const rel=relacionesDe(d);
  DUP_CACHE.set(d,rel);
  return rel;
}
/* v46 · Publica los posibles duplicados (coincidencia fuerte) para Generación documental. */
let _tPubDup=0;
function publicaDuplicados(){
  if(!ALLRAD.length) return;
  const m={};
  DATOS.forEach(d=>{ if(d.relleno||!(d.enVentana||d.vencida)) return;
    const k=soloNum(d.radicado); if(!k) return;
    const L=[...new Set(detectaDuplicados(d).filter(r=>r.F.size).map(r=>soloNum(r.o.radicado)).filter(x=>x&&x!==k))];
    if(L.length) m[k]=L; });
  try{ appDataSet('essa_dup_rad',JSON.stringify({f:clave(HOY),m})); }catch(e){ reportaError('Duplicados para documentos',e); }
}
function programaPublicaDup(){ clearTimeout(_tPubDup); _tPubDup=setTimeout(()=>{ try{ publicaDuplicados(); }catch(e){ reportaError('Duplicados para documentos',e); } },600); }
/* ================= v48 · EDITOR DE REGLAS DE COINCIDENCIA (duplicados) =================
   v67 · Disponible para todos los usuarios. La función esAdminDup() (usuario especial del filtro de
   responsable y huellas de HUELLAS_ADMIN_DUP) se conserva solo para «Administrar equipo». */
function esAdminDup(){
  if(NOMBRE_FIRMANTE===FIRMANTE_HABILITA_RESPONSABLE) return true;
  const adm=new Set(HUELLAS_ADMIN_DUP||[]); if(!adm.size||!NOMBRE_FIRMANTE) return false;
  for(const h of huellasDeNombre(NOMBRE_FIRMANTE)) if(adm.has(h)) return true;
  return false;
}
const BASE_NOM={idCorreo:'Mismo ID de correo',contenido:'Contenido idéntico',parrafo:'Párrafo idéntico + misma cuenta (máx. 8 días)',
  cuenta:'Misma cuenta (máx. 8 días)',remAsunto:'Mismo remitente + mismo asunto',reenvio:'Reenvío (Rv/Fw) del mismo correo el mismo día',
  doc:'Mismo NIT o cédula en el texto',correoExacto:'Mismo correo electrónico (máx. 8 días)',correoSimil:'Mismo correo + solicitud parecida (máx. 8 días)',simil:'Solicitud parecida (sin otro dato en común)'};
const LISTAS_NOM=[
  ['correos','Correos','Ej.: notificaciones@entidad.gov.co','correosIncl','correosExcl',
    'Si dos radicados vienen de este correo, se relacionan siempre.','Este correo nunca se usa para relacionar (buzones genéricos).'],
  ['dominios','Dominios','Ej.: alcaldia.gov.co','dominiosIncl','dominiosExcl',
    'Mismo dominio y solicitud parecida (≥ parecido mínimo): se relacionan.','Ningún correo de este dominio se usa para relacionar (ej.: buzones masivos).'],
  ['cuentas','Cuentas','Ej.: 1434245','cuentasIncl','cuentasExcl',
    'Si dos radicados comparten esta cuenta dentro de los 8 días, se relacionan.','Cuenta genérica: nunca relaciona radicados por sí sola.'],
  ['docs','NIT / cédula','Ej.: 900575973 o 1098765432','docsIncl','docsExcl',
    'Si dos radicados tienen este NIT o cédula, se relacionan siempre.','Este NIT o cédula nunca se usa para relacionar (ej.: NIT de ESSA o de una entidad que radica todo).'],
  ['nombres','Nombres','Ej.: Conjunto Residencial Santa Isabel','nombresIncl','nombresExcl',
    'Si el solicitante contiene este nombre y es el mismo en ambos, se relacionan.','Nombres que no identifican a nadie (ESSA, Atención al cliente…).'],
  ['asuntos','Asuntos','Ej.: derecho de petición poda','asuntosIncl','asuntosExcl',
    'Si el asunto de ambos correos contiene la frase, se relacionan.','Asuntos genéricos que no deben usarse para relacionar (ej.: «solicitud»).'],
  ['palabras','Palabras o frases','Ej.: subsidio estrato 1','palabrasIncl','palabrasExcl',
    'Si ambos radicados contienen la frase, se relacionan.','Se ignoran al calcular el parecido de la solicitud.'],
  ['municipios','Municipios','Ej.: Barrancabermeja','municipiosIncl','municipiosExcl',
    'Mismo municipio y solicitud parecida: quedan «por validar».','El municipio no se usa en las reglas que comparan municipio.'],
  ['rutas','Rutas de Mercurio','Ej.: Atención de peticiones','rutasIncl','rutasExcl',
    'Si agregas rutas aquí, SOLO se buscan duplicados en esas rutas.','Los radicados de esta ruta nunca se marcan como duplicados.'],
  ['radicados','Radicados','Ej.: 20260320059599, 20260320059659','radicadosIncl','radicadosExcl',
    'Escribe 2 o más radicados separados por coma: siempre se relacionan entre sí.','Este radicado nunca se marca como duplicado ni aparece como relacionado.']];
let RG_TAB='reglas', RG_LISTA='correos', RG_EDIT=null, RG_TMP=null;
const rgEsc=s=>esc(s==null?'':s);
function rgModal(){
  let m=document.getElementById('mReglas'); if(m) return m;
  m=document.createElement('div'); m.className='modal'; m.id='mReglas'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true');
  m.innerHTML='<div class="mbox" style="max-width:980px"><div class="mhead"><div><div class="mhTit"><span class="mhIco" aria-hidden="true">'+M2I(M2P.gear)+'</span>'+
    '<div><h3 id="rgTit">Reglas de coincidencia</h3><p id="rgSub">Duplicados · se aplican de inmediato en este equipo</p></div></div></div>'+
    '<div style="display:flex;gap:8px;align-items:center"><button class="rgAyuda" id="rgAyuda" type="button" title="¿Cómo funciona?" aria-label="Ayuda">?</button>'+
    '<button class="cerrar" id="rgX" type="button" aria-label="Cerrar">&times;</button></div></div>'+
    '<div class="mbody" style="padding-top:12px"><div class="rgTabs" id="rgTabs"></div><div id="rgCuerpo"></div>'+
    '<div class="rgPie"><button class="btn sec mini" id="rgExp" type="button">'+M2I(M2P.download)+'Exportar reglas</button>'+
    '<label class="btn sec mini rgImp">'+M2I(M2P.folder)+'Importar reglas<input type="file" id="rgImp" accept=".json,application/json" hidden></label>'+
    '<button class="btn sec mini" id="rgReset" type="button">Restablecer todo</button><span id="rgMsg" role="status"></span></div></div></div>';
  document.body.appendChild(m);
  const st=document.createElement('style');
  st.textContent=
    '#mReglas .mhIco svg{width:20px;height:20px}#mReglas .rgIc svg{width:15px;height:15px}'+
    '#mReglas .rgTabs{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}'+
    '#mReglas .rgTabs button{border:1px solid var(--m2-line,#DCE5F0);background:var(--m2-card,#fff);border-radius:999px;padding:6px 14px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;color:inherit}'+
    '#mReglas .rgTabs button.on{background:#1664B0;border-color:#1664B0;color:#fff}'+
    '#mReglas .rgAyuda{width:32px;height:32px;border-radius:50%;border:1.5px solid #1664B0;background:#EAF1FB;color:#1664B0;font-weight:800;font-size:16px;cursor:pointer}'+
    '#mReglas .rgAyuda:hover{background:#1664B0;color:#fff}'+
    '#mReglas .rgCard{border:1px solid var(--m2-line,#DCE5F0);border-radius:12px;padding:10px 12px;margin-bottom:8px;display:flex;gap:10px;align-items:flex-start;background:var(--m2-card,#fff)}'+
    '#mReglas .rgCard.off{opacity:.55}'+
    '#mReglas .rgCard .rgTxt{flex:1;min-width:0}.rgTxt b{display:block;font-size:13px}.rgTxt small{color:var(--m2-mut,#5B6B7F);font-size:11.5px}'+
    '#mReglas .rgTag{display:inline-block;font-size:10px;font-weight:800;padding:2px 7px;border-radius:99px;margin-right:4px;background:#EAF1FB;color:#1664B0}'+
    '#mReglas .rgTag.w{background:#FFF2E2;color:#9A4A06}'+
    '#mReglas .rgSw{position:relative;width:38px;height:21px;flex:none;cursor:pointer}.rgSw input{opacity:0;width:0;height:0}'+
    '#mReglas .rgSw i{position:absolute;inset:0;border-radius:99px;background:#C9D3E0;transition:.2s}.rgSw i::after{content:"";position:absolute;width:15px;height:15px;left:3px;top:3px;border-radius:50%;background:#fff;transition:.2s}'+
    '#mReglas .rgSw input:checked+i{background:#1F9350}.rgSw input:checked+i::after{left:20px}'+
    '#mReglas .rgIc{border:1px solid var(--m2-line,#DCE5F0);background:none;border-radius:8px;width:30px;height:30px;cursor:pointer;color:inherit}'+
    '#mReglas .rgIc:hover{background:#EAF1FB}#mReglas .rgIc.del:hover{background:#FDECEE;color:#C21F2F}'+
    '#mReglas .rgForm{border:1.5px solid #9DBDE6;border-radius:12px;padding:12px;margin-bottom:10px;background:var(--m2-soft,#F7FAFE)}'+
    '#mReglas .rgRow{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}'+
    '#mReglas .rgRow label{font-size:11px;font-weight:800;letter-spacing:.4px;color:var(--m2-mut,#5B6B7F)}'+
    '#mReglas input[type=text],#mReglas input[type=number],#mReglas select{font:inherit;font-size:12.5px;padding:6px 9px;border:1px solid #CFDAE8;border-radius:9px;background:var(--m2-card,#fff);color:inherit}'+
    '#mReglas .rgCond{display:flex;gap:6px;align-items:center;margin-bottom:6px}'+
    '#mReglas .rgListas{display:grid;grid-template-columns:1fr 1fr;gap:10px}'+
    '#mReglas .rgCol{border:1px solid var(--m2-line,#DCE5F0);border-radius:12px;padding:10px}'+
    '#mReglas .rgCol h5{margin:0 0 2px;font-size:13px}#mReglas .rgCol p{margin:0 0 8px;font-size:11.5px;color:var(--m2-mut,#5B6B7F)}'+
    '#mReglas .rgChips{display:flex;flex-wrap:wrap;gap:5px;min-height:28px;margin-bottom:8px}'+
    '#mReglas .rgAdd{display:flex;gap:6px}#mReglas .rgAdd input{flex:1}'+
    '#mReglas .rgPie{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid var(--m2-line,#DCE5F0)}'+
    '#mReglas .rgPie svg,#mReglas .rgImp svg{width:14px;height:14px;vertical-align:-2px;margin-right:4px}'+
    '#mReglas #rgMsg{font-size:12px;color:#1E7B46;font-weight:700}'+
    '#mReglas .rgHelp{font-size:12.8px;line-height:1.55}#mReglas .rgHelp h5{margin:12px 0 4px;font-size:13.5px;color:#1664B0}'+
    '#mReglas .rgHelp ol,#mReglas .rgHelp ul{margin:4px 0;padding-left:20px}#mReglas .rgHelp code{background:#EAF1FB;padding:1px 5px;border-radius:5px}'+
    '#mReglas .rgHelp .rgEj{border-left:3px solid #1F9350;background:rgba(31,147,80,.07);padding:8px 10px;border-radius:0 9px 9px 0;margin:6px 0}'+
    '@media (max-width:760px){#mReglas .rgListas{grid-template-columns:1fr}}';
  document.head.appendChild(st);
  m.onclick=e=>{ if(e.target===m) m.classList.remove('on'); };
  m.querySelector('#rgX').onclick=()=>m.classList.remove('on');
  m.querySelector('#rgAyuda').onclick=()=>{ RG_TAB=RG_TAB==='ayuda'?'reglas':'ayuda'; rgPinta(); };
  m.querySelector('#rgExp').onclick=()=>{
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(REGLAS_DUP,null,2)],{type:'application/json'}));
    a.download='reglas_duplicados_'+clave(HOY)+'.json'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),3000); rgAviso('Reglas exportadas'); };
  m.querySelector('#rgImp').onchange=async ev=>{ const f=ev.target.files&&ev.target.files[0]; ev.target.value=''; if(!f) return;
    try{ const o=JSON.parse(await f.text()); if(!_esObj(o)||!(o.listas||o.reglas||o.base)) throw new Error('formato');
      REGLAS_DUP=saneaReglas(o); rgAplica('Reglas importadas'); }catch(e){ rgAviso('El archivo no es un archivo de reglas válido',true); } };
  m.querySelector('#rgReset').onclick=()=>confirmar('Restablecer reglas','Se borran las reglas personalizadas y las listas vuelven a sus valores iniciales. ¿Continuar?',
    ()=>{ REGLAS_DUP=saneaReglas(null); RG_EDIT=null; rgAplica('Reglas restablecidas'); },()=>{});
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&m.classList.contains('on')&&!$('mConf').classList.contains('on')) m.classList.remove('on'); });
  return m;
}
function rgAviso(t,err){ const s=document.getElementById('rgMsg'); if(!s) return; s.style.color=err?'#C21F2F':'#1E7B46'; s.textContent=t; clearTimeout(rgAviso._t); rgAviso._t=setTimeout(()=>{ s.textContent=''; },3500); }
function rgAplica(msg){ guardaReglas(); programaPublicaDup(); rgPinta(); if($('mRec').classList.contains('on')) pintaRec(); try{ render(); }catch(e){} if(msg) rgAviso(msg); }
function abreReglasDup(){ const m=rgModal(); RG_TAB='reglas'; RG_EDIT=null; rgPinta(); m.classList.add('on'); }
function rgPinta(){
  const tabs=[['reglas','Reglas'],['listas','Incluir / excluir'],['ajustes','Ajustes generales'],['ayuda','? Ayuda']];
  $('rgTabs').innerHTML=tabs.map(([k,t])=>'<button type="button" data-rt="'+k+'" class="'+(RG_TAB===k?'on':'')+'">'+t+'</button>').join('');
  $('rgTabs').querySelectorAll('[data-rt]').forEach(b=>b.onclick=()=>{ RG_TAB=b.dataset.rt; RG_EDIT=null; rgPinta(); });
  const c=$('rgCuerpo');
  if(RG_TAB==='ayuda'){ c.innerHTML=rgAyudaHtml(); return; }
  if(RG_TAB==='ajustes'){
    c.innerHTML='<div class="rgRow"><label for="rgDias">DÍAS MÁXIMOS ENTRE RADICADOS (CUENTA Y CORREO: MÁX. 8)</label><input type="number" id="rgDias" min="0" max="60" value="'+REGLAS_DUP.dias+'" style="width:80px">'+
      '<label for="rgSim">PARECIDO MÍNIMO DE LA SOLICITUD (%)</label><input type="number" id="rgSim" min="50" max="100" value="'+REGLAS_DUP.simil+'" style="width:80px">'+
      '<button class="btn mini" id="rgGuardaAj" type="button">Guardar</button></div>'+
      '<p style="font-size:12px;color:var(--m2-mut,#5B6B7F);margin:4px 0 10px">Reglas base (vienen con el aplicativo). Apaga las que generen demasiados falsos duplicados:</p>'+
      Object.keys(BASE_NOM).map(k=>'<div class="rgCard'+(REGLAS_DUP.base[k]?'':' off')+'"><label class="rgSw"><input type="checkbox" data-bk="'+k+'"'+(REGLAS_DUP.base[k]?' checked':'')+'><i></i></label>'+
        '<div class="rgTxt"><b>'+BASE_NOM[k]+'</b></div></div>').join('');
    $('rgGuardaAj').onclick=()=>{ REGLAS_DUP.dias=+$('rgDias').value; REGLAS_DUP.simil=+$('rgSim').value; REGLAS_DUP=saneaReglas(REGLAS_DUP); rgAplica('Ajustes guardados'); };
    c.querySelectorAll('[data-bk]').forEach(i=>i.onchange=()=>{ REGLAS_DUP.base[i.dataset.bk]=i.checked; rgAplica(i.checked?'Regla activada':'Regla apagada'); });
    return;
  }
  if(RG_TAB==='listas'){
    const L=LISTAS_NOM.find(x=>x[0]===RG_LISTA)||LISTAS_NOM[0];
    const col=(clave,titulo,desc)=>'<div class="rgCol"><h5>'+titulo+'</h5><p>'+desc+'</p><div class="rgChips">'+
      (REGLAS_DUP.listas[clave].length?REGLAS_DUP.listas[clave].map((v,i)=>'<span class="rolChip">'+rgEsc(v)+' <b data-lq="'+clave+'|'+i+'" title="Quitar">×</b></span>').join(''):'<span class="sp">Lista vacía</span>')+'</div>'+
      '<div class="rgAdd"><input type="text" data-la="'+clave+'" placeholder="'+rgEsc(L[2])+'"><button class="btn mini" data-lb="'+clave+'" type="button">Agregar</button></div></div>';
    c.innerHTML='<div class="rgTabs" style="margin-bottom:10px">'+LISTAS_NOM.map(x=>'<button type="button" data-lt="'+x[0]+'" class="'+(x[0]===L[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div>'+
      '<div class="rgListas">'+col(L[3],'Incluir · siempre relaciona',L[5])+col(L[4],'Excluir · nunca relaciona',L[6])+'</div>';
    c.querySelectorAll('[data-lt]').forEach(b=>b.onclick=()=>{ RG_LISTA=b.dataset.lt; rgPinta(); });
    const add=k=>{ const i=c.querySelector('[data-la="'+k+'"]'); const v=i.value.trim(); if(!v) return;
      if(REGLAS_DUP.listas[k].some(x=>x.toLowerCase()===v.toLowerCase())){ rgAviso('Ya está en la lista',true); return; }
      REGLAS_DUP.listas[k].push(v); rgAplica('Agregado a la lista'); };
    c.querySelectorAll('[data-lb]').forEach(b=>b.onclick=()=>add(b.dataset.lb));
    c.querySelectorAll('[data-la]').forEach(i=>i.onkeydown=e=>{ if(e.key==='Enter') add(i.dataset.la); });
    c.querySelectorAll('[data-lq]').forEach(b=>b.onclick=()=>{ const [k,i]=b.dataset.lq.split('|'); REGLAS_DUP.listas[k].splice(+i,1); rgAplica('Quitado de la lista'); });
    return;
  }
  /* Reglas personalizadas */
  const R=REGLAS_DUP.reglas;
  const desc=r=>r.conds.map(x=>CONDS_DUP[x.t].t.replace('…','')+(x.t==='simil'?' '+x.v+' %':x.t==='contiene'?' «'+x.v+'»':'')).join(' + ');
  c.innerHTML=(RG_EDIT?rgFormHtml():'<div class="rgRow"><button class="btn mini" id="rgNueva" type="button">+ Nueva regla</button>'+
      '<span style="font-size:12px;color:var(--m2-mut,#5B6B7F)">Cada regla relaciona dos radicados cuando se cumplen <b>todas</b> sus condiciones.</span></div>')+
    (R.length?R.map((r,i)=>'<div class="rgCard'+(r.activa?'':' off')+'"><label class="rgSw" title="Activar / apagar"><input type="checkbox" data-ra="'+i+'"'+(r.activa?' checked':'')+'><i></i></label>'+
      '<div class="rgTxt"><b>'+rgEsc(r.nombre)+'</b><small><span class="rgTag'+(r.res==='W'?' w':'')+'">'+(r.res==='W'?'POR VALIDAR':'POSIBLE DUPLICADO')+'</span>'+
      rgEsc(desc(r))+' · máx. '+r.dias+' día(s) · cuentas distintas: '+({igual:'marcar igual',validar:'por validar',ignorar:'ignorar'}[r.ctas])+'</small></div>'+
      '<button class="rgIc" data-re="'+i+'" type="button" title="Editar">'+M2I(M2P.edit)+'</button><button class="rgIc del" data-rd="'+i+'" type="button" title="Eliminar">'+M2I(M2P.trash)+'</button></div>').join('')
      :(RG_EDIT?'':'<div class="vacio">Aún no hay reglas personalizadas. Las reglas base siguen funcionando (ver «Ajustes generales»).</div>'));
  const bn=document.getElementById('rgNueva'); if(bn) bn.onclick=()=>{ RG_EDIT={i:-1}; RG_TMP={nombre:'',activa:true,dias:REGLAS_DUP.dias,ctas:'validar',res:'F',conds:[{t:'mismoCorreo',v:''}]}; rgPinta(); };
  c.querySelectorAll('[data-ra]').forEach(x=>x.onchange=()=>{ R[+x.dataset.ra].activa=x.checked; rgAplica(x.checked?'Regla activada':'Regla apagada'); });
  c.querySelectorAll('[data-re]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.re; RG_EDIT={i}; RG_TMP=JSON.parse(JSON.stringify(R[i])); rgPinta(); });
  c.querySelectorAll('[data-rd]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.rd;
    confirmar('Eliminar regla','¿Eliminar la regla <b>'+rgEsc(R[i].nombre)+'</b>?',()=>{ R.splice(i,1); rgAplica('Regla eliminada'); },()=>{}); });
  if(RG_EDIT) rgFormEventos();
}
function rgFormHtml(){
  const t=RG_TMP, opt=(v,cur)=>'<option value="'+v+'"'+(v===cur?' selected':'')+'>';
  return '<div class="rgForm"><div class="rgRow"><label>NOMBRE</label><input type="text" id="rgNom" value="'+rgEsc(t.nombre)+'" placeholder="Ej.: Mismo correo y misma ruta" style="flex:1;min-width:220px"></div>'+
    '<div style="font-size:11px;font-weight:800;letter-spacing:.4px;color:var(--m2-mut,#5B6B7F);margin-bottom:6px">CONDICIONES (se deben cumplir todas)</div>'+
    t.conds.map((x,i)=>'<div class="rgCond"><select data-ct="'+i+'">'+Object.keys(CONDS_DUP).map(k=>opt(k,x.t)+CONDS_DUP[k].t+'</option>').join('')+'</select>'+
      (x.t==='simil'?'<input type="number" data-cv="'+i+'" min="50" max="100" value="'+(x.v||85)+'" style="width:70px"> %':'')+
      (x.t==='contiene'?'<input type="text" data-cv="'+i+'" value="'+rgEsc(x.v)+'" placeholder="palabra o frase" style="min-width:180px">':'')+
      (t.conds.length>1?'<button class="rgIc del" data-cq="'+i+'" type="button" title="Quitar condición">×</button>':'')+'</div>').join('')+
    '<div class="rgRow"><button class="btn sec mini" id="rgAddC" type="button">+ Agregar condición</button></div>'+
    '<div class="rgRow"><label>DÍAS MÁX.</label><input type="number" id="rgDiasR" min="0" max="60" value="'+t.dias+'" style="width:70px">'+
      '<label>SI LAS CUENTAS SON DISTINTAS</label><select id="rgCtas">'+opt('validar',t.ctas)+'Dejar «por validar»</option>'+opt('igual',t.ctas)+'Marcar igual</option>'+opt('ignorar',t.ctas)+'Ignorar</option></select>'+
      '<label>RESULTADO</label><select id="rgRes">'+opt('F',t.res)+'Posible duplicado</option>'+opt('W',t.res)+'Por validar</option></select></div>'+
    '<div class="rgRow"><button class="btn mini" id="rgGuardaR" type="button">Guardar regla</button><button class="btn sec mini" id="rgCancR" type="button">Cancelar</button></div></div>';
}
function rgFormEventos(){
  const t=RG_TMP, c=$('rgCuerpo'), lee=()=>{ t.nombre=$('rgNom').value; t.dias=+$('rgDiasR').value; t.ctas=$('rgCtas').value; t.res=$('rgRes').value;
    c.querySelectorAll('[data-cv]').forEach(i=>{ t.conds[+i.dataset.cv].v=i.value; }); };
  c.querySelectorAll('[data-ct]').forEach(s=>s.onchange=()=>{ lee(); t.conds[+s.dataset.ct]={t:s.value,v:s.value==='simil'?85:''}; rgPinta(); });
  c.querySelectorAll('[data-cq]').forEach(b=>b.onclick=()=>{ lee(); t.conds.splice(+b.dataset.cq,1); rgPinta(); });
  $('rgAddC').onclick=()=>{ lee(); if(t.conds.length>=8) return; t.conds.push({t:'simil',v:85}); rgPinta(); };
  $('rgCancR').onclick=()=>{ RG_EDIT=null; RG_TMP=null; rgPinta(); };
  $('rgGuardaR').onclick=()=>{ lee();
    if(!t.nombre.trim()){ rgAviso('Ponle un nombre a la regla',true); $('rgNom').focus(); return; }
    if(t.conds.some(x=>x.t==='contiene'&&!String(x.v).trim())){ rgAviso('Escribe la palabra o frase de la condición',true); return; }
    const solo=t.conds.every(x=>['mismoMunicipio','mismaRuta','simil'].includes(x.t));
    if(solo){ rgAviso('Combina municipio, ruta o parecido con otra condición (correo, cuenta, NIT, palabra…)',true); return; }
    const avisaCuenta=/cuenta/i.test(t.nombre) && !t.conds.some(x=>x.t==='mismaCuenta');
    if(RG_EDIT.i<0) REGLAS_DUP.reglas.push(t); else REGLAS_DUP.reglas[RG_EDIT.i]=t;
    REGLAS_DUP=saneaReglas(REGLAS_DUP); RG_EDIT=null; RG_TMP=null;
    rgAplica(avisaCuenta?'Regla guardada; el nombre menciona «cuenta» pero no la evalúa':'Regla guardada'); };
}
function rgAyudaHtml(){
  return '<div class="rgHelp">'+
  '<p>Aquí defines <b>cuándo dos radicados se consideran duplicados</b>. Los cambios se aplican apenas los guardas: la columna «Duplicados» y la vista Rutas → Duplicados se recalculan solas.</p>'+
  '<h5>1. Crear una regla</h5><ol><li>Pestaña <b>Reglas</b> → <b>+ Nueva regla</b>.</li><li>Escribe un <b>nombre</b>: es el texto que aparecerá en «Coincide en».</li>'+
  '<li>Elige una <b>condición</b> en la lista. Con <b>+ Agregar condición</b> sumas más; con la <b>×</b> quitas una. Se deben cumplir <b>todas</b>.</li>'+
  '<li>Define los <b>días máximos</b> entre los dos radicados, qué hacer si tienen <b>cuentas distintas</b> y el <b>resultado</b>.</li><li>Pulsa <b>Guardar regla</b>.</li></ol>'+
  '<div class="rgEj"><b>Ejemplo:</b> «Mismo correo y misma ruta» = <code>Mismo correo electrónico</code> + <code>Misma ruta de Mercurio</code> + <code>Solicitud parecida 80 %</code>, máx. 5 días, resultado <b>Posible duplicado</b>.</div>'+
  '<h5>2. Editar, apagar o borrar</h5><ul><li>El <b>interruptor</b> enciende o apaga la regla sin borrarla.</li><li>El <b>lápiz</b> la edita; la <b>papelera</b> la elimina.</li></ul>'+
  '<h5>3. Listas para incluir o excluir</h5><p>Hay listas de <b>correos, dominios, cuentas, NIT/cédula, nombres, asuntos, palabras, municipios, rutas de Mercurio y radicados</b>. Debajo de cada lista se explica qué hace.</p><ul><li><b>Incluir</b>: si ambos radicados tienen ese dato, se relacionan (en dominios y municipios, además debe parecerse la solicitud).</li>'+
  '<li><b>Radicados · incluir</b>: escribe varios separados por coma para unirlos a mano. <b>Radicados · excluir</b>: ese radicado nunca se marca.</li><li><b>Rutas · incluir</b>: limita la búsqueda solo a esas rutas; déjala vacía para buscar en todas.</li>'+
  '<li><b>Excluir</b>: ese dato nunca sirve para relacionar. Úsalo para buzones genéricos, cuentas comodín (1434245, 1434248) o frases como «cordial saludo».</li>'+
  '<li>Escribe el valor y pulsa <b>Agregar</b> (o Enter). La <b>×</b> lo quita.</li></ul>'+
  '<h5>4. Ajustes generales</h5><ul><li><b>Días máximos</b> y <b>parecido mínimo</b> que usan las reglas base.</li><li>Puedes <b>apagar una regla base</b> si genera falsos duplicados.</li></ul>'+
  '<h5>5. Reglas fijas del aplicativo</h5><ul>'+
  '<li><b>Misma cuenta</b> y <b>mismo correo electrónico</b>: solo relacionan si los radicados se radicaron con <b>8 días o menos</b> de diferencia. Si falta la fecha en alguno, no se aplican.</li>'+
  '<li><b>Correos .gov.co</b>: se omiten siempre; nunca relacionan dos radicados.</li>'+
  '<li><b>Factura 254709455</b>: si aparece en la descripción, el radicado solo se relaciona cuando ambos comparten <b>exactamente el mismo número de factura</b>.</li></ul>'+
  '<h5>6. Compartir con el equipo</h5><ul><li>Las reglas se guardan <b>en este equipo</b>.</li><li><b>Exportar reglas</b> descarga un archivo .json; en otro equipo usa <b>Importar reglas</b> para cargarlo.</li><li><b>Restablecer todo</b> vuelve a la configuración inicial.</li></ul>'+
  '<h5>Consejos</h5><ul><li><b>Municipio</b>, <b>ruta</b> y <b>parecido</b> son muy comunes: combínalos siempre con otra condición (correo, cuenta, NIT o palabra).</li>'+
  '<li>Si dudas, usa el resultado <b>Por validar</b>: el radicado se marca, pero no se lleva al Word como duplicado.</li></ul></div>';
}
function buscaMercurio(q,u){
  const qn=sinTilde(q), por=new Map(); ALLRAD.forEach(d=>por.set(soloNum(d.radicado),d));
  const vistos=new Set(), L=[];
  CRUDO.mer.forEach(r=>{ const ref=txt(r['Refencia del Documento']??r['Referencia del Documento']); if(!ref||!sinTilde(ref).includes(qn)) return;
    const k=soloNum(r['No. Radicado']); if(!k||vistos.has(k)) return; vistos.add(k);
    const d=por.get(k);
    L.push({rad:k, f:d&&d.fSol?d.fSol:parseFecha(r['Fecha  Radicacion']??r['Fecha Radicacion']??r['Fecha de Entrada']),
      ctas:d?(d.cuentas||[]).filter(c=>c&&c!=='0'):[], proc:d?d.procesos.map(p=>p.numero):[],
      resp:d?(d.respEq||d.responsable||''):'', gestor:txt(r['Nombre del Gestor']), ruta:txt(r['Nombre de la Ruta']),
      estado:txt(r['Estado']), ref, mio:d?d.respEq===u:equipoDe(r['Nombre del Gestor'])===u}); });
  L.sort((a,b)=>(b.f||0)-(a.f||0));
  return L;
}
function pintaTablaBusq(tabla,q,L){
  const th=tabla.querySelector('thead'), tb=tabla.querySelector('tbody'), qn=sinTilde(q);
  const marca=t=>{ const i=sinTilde(t).indexOf(qn); if(i<0) return esc(t);
    const a=esc(t.slice(0,i)), b=esc(t.slice(i,i+q.length)), c=esc(t.slice(i+q.length)); return a+'<mark>'+b+'</mark>'+c; };
  th.innerHTML='<tr><th></th><th>Radicado</th><th>Fecha</th><th>Cuenta</th><th>Proceso(s)</th><th>Responsable</th><th>Gestor Mercurio</th><th>Contenido (Mercurio)</th></tr>';
  tb.innerHTML=L.length?L.map(x=>'<tr class="'+(x.mio?'propio':'')+'"><td>'+(x.mio?'<span class="tuyoTag">'+m2i('star')+'TUYO</span>':'')+'</td>'+
    '<td class="rad">'+esc(x.rad)+'</td><td>'+dFmt(x.f)+'</td><td>'+esc(x.ctas.join(', ')||'—')+'</td>'+
    '<td>'+(x.proc.length?x.proc.map(p=>'<span class="procHL">'+esc(p)+'</span>').join(' '):'<span class="sp">Sin proceso</span>')+'</td>'+
    '<td>'+esc(x.resp||'—')+(x.resp&&!x.mio?' <span class="otroAs">otro asesor</span>':'')+'</td>'+
    '<td>'+esc(x.gestor||'—')+(x.ruta?'<div class="sp">'+esc(x.ruta)+'</div>':'')+'</td>'+
    '<td><div class="cont">'+marca(x.ref)+'</div></td></tr>').join('')
    :'<tr><td colspan="8" class="vacio">Ningún radicado de Mercurio contiene «'+esc(q)+'».</td></tr>';
  ordenable(tabla);
}
function pintaBusq(u){
  const q=$('dupQ').value.trim(), L=buscaMercurio(q,u);
  $('recInfo').innerHTML='<b>'+L.length+'</b> radicado(s) de Mercurio contienen «'+esc(q)+'» · búsqueda en todos los radicados, sin importar ruta ni usuario';
  pintaTablaBusq($('tRec'),q,L);
}
function filaDup(d,extra){
  return '<td class="rad">'+esc(d.radicado)+'</td><td>'+dFmt(d.fSol)+'</td><td>'+esc((d.cuentas||[]).join(', ')||'—')+'</td>'+
    '<td>'+(d.nProc?d.procesos.map(p=>'<span class="procHL">'+esc(p.numero)+'</span>').join(' '):'<span class="sp">Sin proceso</span>')+'</td>'+
    '<td>'+esc(respAnalista(d)||d.respEq||d.respSac||d.gestor||'—')+extra+
      (d.gestor&&canonHuella(d.gestor)!==canonHuella(respAnalista(d)||d.respEq||d.respSac)?'<div class="sp">Gestor Mercurio: '+esc(d.gestor)+'</div>':'')+
      '</td><td><div class="cont">'+esc(d.contenido||'—')+'</div></td>';
}
function grupoDup(x,u){
  const dup=x.rel.some(r=>r.F.size);
  return '<div class="dupG'+(dup?' fuerte':'')+'"><div class="dupH">'+
    (dup?'<b class="nivDup">'+m2i('dupDocs')+'Posible duplicado</b>':'<b class="nivCoi">'+m2i('warn')+'Radicado con coincidencias, valida si se encuentra duplicado</b>')+'</div>'+
    '<table><thead><tr><th></th><th>Radicado</th><th>Fecha</th><th>Cuenta</th><th>Proceso(s)</th><th>Responsable</th><th>Contenido (Mercurio)</th><th>Coincide en</th></tr></thead><tbody>'+
    '<tr class="propio"><td><span class="tuyoTag">'+m2i('star')+'TUYO</span></td>'+filaDup(x.d,'')+'<td></td></tr>'+
    x.rel.sort((a,b)=>b.F.size-a.F.size).map(r=>'<tr><td></td>'+filaDup(r.o,r.o.respEq!==u?' <span class="otroAs">otro asesor</span>':'')+
      '<td class="coinc">'+[...r.F].map(z=>'<span class="ch chF">'+esc(z)+'</span>').join('')+[...r.W].map(z=>'<span class="ch">'+esc(z)+'</span>').join('')+'</td></tr>').join('')+
    '</tbody></table></div>';
}
function pintaDup(u){
  const th=$('tRec').querySelector('thead'), tb=$('tRec').querySelector('tbody');
  th.innerHTML='';
  const mios=DATOS.filter(d=>d.respEq===u && (d.enVentana||d.vencida) && !evacuado(d));
  const L=mios.map(d=>({d,rel:detectaDuplicados(d)})).filter(x=>x.rel.length)
    .sort((a,b)=>(b.rel.some(r=>r.F.size)-a.rel.some(r=>r.F.size))||((a.d.fSol||0)-(b.d.fSol||0)));
  const nDup=L.filter(x=>x.rel.some(r=>r.F.size)).length;
  $('recInfo').innerHTML='<b>'+L.length+'</b> radicado(s) de '+esc(u)+' con relación a otros · <span class="estSin">'+nDup+
    ' posible(s) duplicado(s)</span> · <span class="estAlg">'+(L.length-nDup)+' con coincidencias</span>';
  tb.innerHTML='<tr><td style="padding:0;border:0">'+
    (L.length?L.map(x=>grupoDup(x,u)).join(''):'<div class="vacio">No se encontraron posibles duplicados para este usuario.</div>')+'</td></tr>';
}

let DUP_RAD=null, _tDupRap=null;
function pintaDupRapido(){
  const d=DUP_RAD; if(!d) return;
  const rel=detectaDuplicados(d), u=usuarioActivo();
  const nF=rel.filter(r=>r.F.size).length, pend=rel.length-nF;
  $('dupRapSub').textContent='Radicado '+d.radicado+' · '+(d.respEq||'sin responsable en Rutas')+' · '+
    (rel.length?rel.length+' radicado(s) relacionado(s) en Mercurio':'sin relacionados en Mercurio');
  $('dupRapInfo').innerHTML=rel.length
    ? '<b>'+rel.length+'</b> radicado(s) relacionado(s) · <span class="estSin">'+nF+' posible(s) duplicado(s)</span> · '+
      '<span class="estAlg">'+pend+' por validar</span> · mismos criterios de Rutas → Duplicados'
    : 'Sin coincidencias relevantes en Mercurio para este radicado.';
  $('dupRapCuerpo').innerHTML=rel.length?grupoDup({d,rel},u)
    :'<div class="vacio">No se encontraron posibles duplicados para este radicado.</div>';
  const q=$('dupRapQ').value.trim(), hay=sinTilde(q).length>=3;
  $('dupRapBusq').style.display=hay?'':'none';
  if(hay){ const L=buscaMercurio(q,u);
    $('dupRapBusqInfo').innerHTML='<b>'+L.length+'</b> radicado(s) de Mercurio contienen «'+esc(q)+
      '» · búsqueda en todos los radicados, sin importar ruta ni usuario';
    pintaTablaBusq($('tDupRap'),q,L); }
}
function abreDupRapido(d){
  DUP_RAD=d; $('dupRapQ').value=''; $('dupRapBusq').style.display='none';
  try{ pintaDupRapido(); }catch(e){ reportaError('Duplicados rápidos',e); }
  $('mDupRapido').classList.add('on');
}
function cierraDupRapido(){ $('mDupRapido').classList.remove('on'); }
$('dupRapX').onclick=cierraDupRapido;
$('mDupRapido').onclick=e=>{ if(e.target===$('mDupRapido')) cierraDupRapido(); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape') cierraDupRapido(); });
$('dupRapQ').addEventListener('input',()=>{ clearTimeout(_tDupRap); _tDupRap=setTimeout(()=>{ try{ pintaDupRapido(); }catch(e){ reportaError('Duplicados rápidos',e); } },250); });
$('dupRapLimp').onclick=()=>{ $('dupRapQ').value=''; try{ pintaDupRapido(); }catch(e){ reportaError('Duplicados rápidos',e); } };

let DUP_TIP=null, DUP_ACT=null, _tDupTip=0;
function dupTip(){
  if(!DUP_TIP){
    DUP_TIP=document.createElement('div');
    DUP_TIP.id='dupTip'; DUP_TIP.className='dupTip';
    DUP_TIP.setAttribute('role','tooltip'); DUP_TIP.setAttribute('aria-hidden','true');
    document.body.appendChild(DUP_TIP);
  }
  return DUP_TIP;
}
function muestraDupTip(b){
  if(!b) return;
  const n=+b.dataset.dn||0, nF=+b.dataset.dnf||0, pend=+b.dataset.dp||0, fuerte=nF>0;
  const t=dupTip(), anima=!t.classList.contains('on');
  t.className='dupTip '+(fuerte?'f':'v')+(anima?'':' on');
  t.innerHTML=
    '<div class="dupTipHead"><span class="dupTipIco">'+m2i(fuerte?'dupDocs':'warn')+'</span>'+
      '<div class="dupTipTit"><b>'+(fuerte?'Posible duplicado':'Coincidencias por validar')+'</b>'+
      '<span><b>'+n+'</b> radicado(s) relacionado(s) en Mercurio</span></div></div>'+
    '<div class="dupTipRows">'+
      (nF?'<div class="dupTipRow f"><i></i>'+nF+' posible(s) duplicado(s)</div>':'')+
      (pend?'<div class="dupTipRow w"><i></i>'+pend+' por validar</div>':'')+
    '</div>'+
    '<div class="dupTipFoot"><span class="dupTipKey">Clic</span> para ver el detalle</div>';
  const r=b.getBoundingClientRect();
  const w=t.offsetWidth, h=t.offsetHeight;
  let x=Math.round(r.left+r.width/2-w/2);
  x=Math.max(8,Math.min(x,document.documentElement.clientWidth-w-8));
  let y=Math.round(r.top-h-11), abajo=false;
  if(y<8){ y=Math.round(r.bottom+11); abajo=true; }
  t.classList.toggle('abajo',abajo);
  t.style.left=x+'px'; t.style.top=y+'px';
  t.style.setProperty('--tipOx',Math.round(Math.max(14,Math.min(r.left+r.width/2-x,w-14)))+'px');
  DUP_ACT=b;
  if(anima) requestAnimationFrame(()=>{ if(DUP_ACT===b) t.classList.add('on'); });
}
function ocultaDupTip(){ clearTimeout(_tDupTip); DUP_ACT=null; if(DUP_TIP) DUP_TIP.classList.remove('on'); }
(function dupTipEventos(){
  document.addEventListener('mouseover',e=>{
    const b=e.target&&e.target.closest&&e.target.closest('.dupRad');
    if(b){ if(b===DUP_ACT) return; clearTimeout(_tDupTip); _tDupTip=setTimeout(()=>muestraDupTip(b),130); }
    else if(DUP_ACT) ocultaDupTip();
  });
  document.addEventListener('focusin',e=>{ const b=e.target&&e.target.closest&&e.target.closest('.dupRad'); if(b){ clearTimeout(_tDupTip); muestraDupTip(b); } });
  document.addEventListener('focusout',e=>{ if(e.target&&e.target.closest&&e.target.closest('.dupRad')) ocultaDupTip(); });
  document.addEventListener('click',e=>{ if(e.target&&e.target.closest&&e.target.closest('.dupRad')) ocultaDupTip(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') ocultaDupTip(); });
  window.addEventListener('scroll',ocultaDupTip,true);
  window.addEventListener('resize',ocultaDupTip);
})();

const TIPO_DEF={
  rc:['factura','facturacion','consumo','alto consumo','desviacion significativa','cobro','cobran','cobraron','solidaridad',
      'rompimiento de solidaridad','silencio administrativo','reliquidacion','refacturacion','lectura','ajuste','tarifa',
      'doble cobro','pago doble','valor facturado','consumo promedio','estrato','recuperacion de consumo'],
  rs:['recurso','reposicion','apelacion','en subsidio de apelacion','inconformidad con la respuesta','no estoy de acuerdo con la respuesta',
      'respuesta al radicado','revocar','revoque','recurso de reposicion','contra la decision','contra decision','impugno'],
  sp:['superintendencia de servicios publicos','sspd','superservicios','tutela','accion de tutela','cumplimiento sspd','juzgado','fallo de tutela','auto sspd','requerimiento sspd'],
  so:['credito somos','tarjeta somos','financiacion somos','programa somos','somos essa'],
  pq:['falla','sin servicio','interrupcion','reubicacion','traslado de poste','poste','poda','arbol','aseo','alumbrado','copia',
      'copias','certificado','certificacion','solicitud de informacion','informacion','disponibilidad','conexion','reconexion',
      'otros creditos','paz y salvo','cambio de datos','titular','solicitud de factura','copia de factura','duplicado de factura']};
const PESO={rs:3,sp:3,so:4,rc:1.5,pq:1};
const LS_TIPO='essa_tipologias';
let TIPO=lsGet(LS_TIPO,null); if(!TIPO) TIPO=JSON.parse(JSON.stringify(TIPO_DEF));
if(typeof TIPO!=='object'||!TIPO) TIPO={};
Object.keys(TIPO_DEF).forEach(k=>{ if(!Array.isArray(TIPO[k])) TIPO[k]=TIPO_DEF[k].slice(); });
TIPO=SANEA.listas(TIPO,TIPO_DEF);
const guardaTipo=()=>lsSet(LS_TIPO,TIPO);
function rutaDeUsuario(u){ const r=Object.keys(RUTAS).find(k=>k!=='es'&&RUTAS[k].includes(u))||Object.keys(RUTAS).find(k=>RUTAS[k].includes(u))||''; return r==='es'?'pq':r; }
function clasificar(d){
  const txtD=' '+normTxt([d.contenido,(d.tramites||[]).join(' '),d.tipo].join(' '))+' ';
  const sc={}, hit={};
  Object.keys(TIPO).forEach(r=>{ sc[r]=0; hit[r]=[];
    (TIPO[r]||[]).forEach(w=>{ const n=normTxt(w); if(n && txtD.includes(' '+n+' ')){ sc[r]+=(PESO[r]||1)*(n.includes(' ')?1.5:1); hit[r].push(w); } }); });
  if(d.procesos.some(p=>String(p.codTram)==='2753')){ sc.so+=10; hit.so.push('proceso 2753'); }
  if(/ aseo | otros creditos /.test(txtD)) sc.pq+=3;
  const orden=Object.keys(sc).sort((a,b)=>sc[b]-sc[a]);
  return {mejor:orden[0], sc, hit};
}
function pintaRea(u){
  const th=$('tRec').querySelector('thead'), tb=$('tRec').querySelector('tbody');
  const us=new Set([u]);
  const L=[];
  DATOS.filter(d=>us.has(d.respEq) && (d.enVentana||d.vencida) && !evacuado(d)).forEach(d=>{
    const actual=rutaDeUsuario(d.respEq), c=clasificar(d), b=c.mejor;
    if(!actual || b===actual || c.sc[b]<2.5 || c.sc[b]<=c.sc[actual]*2) return;
    if(actual==='rs' && c.sc.rs>0) return;
    L.push({d,actual,sug:b,c}); });
  L.sort((a,b)=>b.c.sc[b.sug]-a.c.sc[a.sug]);
  th.innerHTML='<tr><th>Radicado</th><th>Fecha</th><th>Cuenta</th><th>Proceso(s)</th><th>Responsable</th><th>Ruta actual</th><th>Ruta sugerida</th><th>Palabras encontradas</th><th>Contenido (Mercurio)</th></tr>';
  tb.innerHTML=L.length?L.map(x=>'<tr><td class="rad">'+esc(x.d.radicado)+'</td><td>'+dFmt(x.d.fSol)+'</td>'+
    '<td>'+esc((x.d.cuentas||[]).filter(c=>c&&c!=='0').join(', ')||x.d.cuenta||'—')+'</td>'+
    '<td>'+(x.d.nProc?x.d.procesos.map(p=>'<span class="procHL">'+esc(p.codTram+' · '+p.numero)+'</span>').join(' '):'<span class="sp">Sin proceso</span>')+'</td>'+
    '<td>'+esc(x.d.respEq)+'</td><td>'+esc(RUTAS_NOM[x.actual]||x.actual)+'</td>'+
    '<td><b class="sugR">→ '+esc(RUTAS_NOM[x.sug]||x.sug)+'</b></td>'+
    '<td>'+(x.c.hit[x.sug]||[]).slice(0,6).map(w=>'<span class="ch">'+esc(w)+'</span>').join(' ')+'</td>'+
    '<td><div class="cont">'+esc(x.d.contenido||'—')+'</div></td></tr>').join('')
    :'<tr><td colspan="9" class="vacio">No se encontraron radicados que parezcan de otra ruta.</td></tr>';
  $('recInfo').innerHTML='<b>'+L.length+'</b> radicado(s) que podrían pertenecer a otra ruta · '+esc(u)+
    ' · es una sugerencia por palabras clave, valida antes de reasignar';
  ordenable($('tRec'));
}
function pintaTip(){
  $('tipCuerpo').innerHTML='<div style="font-size:12px;color:#5C6B7D;margin-bottom:8px">Palabras o frases que identifican cada ruta. Agrega o quita para afinar las sugerencias (se guardan en este equipo).</div>'+
    '<div class="tipGrid">'+Object.keys(TIPO_DEF).map(r=>'<div class="tipCol" data-r="'+r+'"><b>'+esc(RUTAS_NOM[r]||r)+'</b><div>'+
      (TIPO[r]||[]).map((w,i)=>'<span class="rolChip">'+esc(w)+' <b data-tr="'+r+'|'+i+'">×</b></span>').join('')+'</div>'+
      '<div style="display:flex;gap:4px;margin-top:4px"><input data-ti="'+r+'" placeholder="Nueva tipología…" style="flex:1;padding:4px 7px;font-size:12px">'+
      '<button class="btn mini" data-ta="'+r+'">+</button></div></div>').join('')+'</div>'+
    '<button class="btn sec mini" id="tipReset" style="margin-top:8px">Restablecer tipologías</button>';
  const add=r=>{ const i=document.querySelector('[data-ti="'+r+'"]'), v=i.value.trim(); if(!v||TIPO[r].includes(v)) return;
    TIPO[r].push(v); guardaTipo(); pintaTip(); pintaRec(); };
  document.querySelectorAll('[data-ta]').forEach(b=>b.onclick=()=>add(b.dataset.ta));
  document.querySelectorAll('[data-ti]').forEach(i=>i.onkeydown=e=>{ if(e.key==='Enter') add(i.dataset.ti); });
  document.querySelectorAll('[data-tr]').forEach(b=>b.onclick=()=>{ const [r,i]=b.dataset.tr.split('|'); TIPO[r].splice(+i,1); guardaTipo(); pintaTip(); pintaRec(); });
  $('tipReset').onclick=()=>{ TIPO=JSON.parse(JSON.stringify(TIPO_DEF)); guardaTipo(); pintaTip(); pintaRec(); };
}
function venceEn(recibo,n){ if(!recibo) return null; let d=aDiaHabil(recibo),k=1; while(k<n){ d=addD(d,1); if(esHabil(d)) k++; } return d; }
function habilesEntre(a,b){ let n=0,s=a<=b?1:-1,x=new Date(a); while(clave(x)!==clave(b)){ x=addD(x,s); if(esHabil(x)) n+=s; } return n; }
function pintaVen(u){
  const th=$('tRec').querySelector('thead'), tb=$('tRec').querySelector('tbody');
  const L=DATOS.filter(d=>d.respEq===u && d.dia!==null && !evacuado(d))
    .map(d=>{ const n=diasRad(d), v=venceEn(d.fEfe,n); return {d,v,r:v?habilesEntre(HOY,v):null}; })
    .sort((a,b)=>(a.r??99)-(b.r??99));
  const nv=L.filter(x=>x.r!==null&&x.r<0).length, nh=L.filter(x=>x.r===0).length;
  th.innerHTML='<tr><th>Radicado</th><th>Cuenta</th><th>Proceso(s)</th><th>F. recibo</th><th>Día</th><th>Vence</th><th>Días háb. restantes</th><th>Estado</th></tr>';
  tb.innerHTML=L.length?L.map(x=>{ const est=x.r<0?'<span class="badge b-r">Vencido</span>':x.r===0?'<span class="badge b-n">Vence hoy</span>':x.r<=2?'<span class="badge b-a">Próximo</span>':'<span class="badge b-v">En plazo</span>';
    return '<tr><td class="rad">'+esc(x.d.radicado)+'</td><td>'+esc(x.d.cuenta||'—')+'</td>'+
      '<td>'+(x.d.nProc?x.d.procesos.map(p=>'<span class="procHL">'+esc(p.numero)+'</span>').join(' '):'<span class="sp">Sin proceso</span>')+'</td>'+
      '<td>'+dFmt(x.d.fEfe)+'</td><td>Día '+x.d.dia+'</td><td><b>'+dFmt(x.v)+'</b></td><td class="num">'+(x.r??'—')+'</td><td>'+est+'</td></tr>'; }).join('')
    :'<tr><td colspan="8" class="vacio">Sin radicados para este usuario.</td></tr>';
  $('recInfo').innerHTML='Plazo de respuesta: <b>'+CFG.diasHabiles+' días hábiles</b> por defecto'+
    ' · '+L.length+' radicado(s) · <span class="estSin">'+nv+' vencido(s)</span> · '+
    '<span class="estAlg">'+nh+' vence(n) hoy</span>';
  ordenable($('tRec'));
}

function usuarioActivo(){ return equipoDe(USUARIO_FIJO||valorResp()||NOMBRE_FIRMANTE||'')||''; }
/* Huellas de las variantes razonables del mismo nombre: el reporte o el perfil
   pueden traer un apellido adicional, escribir los tokens en otro orden o con
   otra grafía. Se comparan subconjuntos de tokens contra HUELLAS_PLAZO; en el
   código solo viven hashes, nunca nombres. */
function huellasDeNombre(n){
  const toks=canonHuella(n).split(' ').filter(Boolean), out=new Set();
  const add=arr=>{ if(arr.length>=2) out.add(huellaNombre(arr.join(' '))); };
  add(toks);
  if(toks.length>2){
    toks.forEach((_,i)=>add(toks.filter((__,j)=>j!==i)));
    if(toks.length>4){
      for(let i=0;i<toks.length;i++)for(let j=i+1;j<toks.length;j++)
        add(toks.filter((_,k)=>k!==i&&k!==j));
    }
  }
  return out;
}
/* v42 · Pertenencia del usuario que inició sesión a una sub-ruta restringida.
   Se compara el firmante (y su equivalente en el equipo) por huellas, tolerando
   variantes de grafía u orden; nunca el responsable consultado en el filtro. */
function subRutasUsuario(){
  const fuentes=[NOMBRE_FIRMANTE, equipoDe(NOMBRE_FIRMANTE)];
  const out=new Set(), vistos=new Set();
  fuentes.forEach(n=>{ const c=canonNombre(n); if(!c||vistos.has(c)) return; vistos.add(c);
    for(const h of huellasDeNombre(n)) (SUBRUTA_POR_HUELLA.get(h)||[]).forEach(k=>out.add(k)); });
  return out;
}
function esUsuarioPlazoEspecial(){
  /* La columna «Vencimiento» (nuevo plazo: 1, 2, 3, 4, 5, 10 o 15 días hábiles)
     solo la ven y la usan los miembros de Ruta Especializada o SOMOS. */
  const s=subRutasUsuario();
  return SUBRUTAS_RESTRINGIDAS.some(k=>s.has(k));
}
function rutasVisibles(){
  const claves=Object.keys(RUTAS);
  const u=canonNombre(usuarioActivo());
  if(NOMBRE_FIRMANTE===FIRMANTE_HABILITA_RESPONSABLE) return claves;
  /* v42: Ruta Especializada y SOMOS solo para sus miembros (por huella). */
  const sub=subRutasUsuario();
  const permitida=k=>!SUBRUTAS_RESTRINGIDAS.includes(k)||sub.has(k);
  const mias=u?claves.filter(k=>permitida(k)&&((RUTAS[k]||[]).some(n=>canonNombre(n)===u)||sub.has(k))):[];
  return mias.length?mias:claves.filter(permitida);
}
function aplicaRutasVisibles(){
  const vis=rutasVisibles();
  const lnk=$('lnkRec'), txtLnk=lnk&&lnk.querySelector('.btnRuta-txt small');
  if(txtLnk) txtLnk.textContent=Object.keys(RUTAS).filter(k=>vis.includes(k)).map(k=>RUTAS_NOM[k]||k).join(' · ');
  const tabs=document.querySelectorAll('#mRec .tab');
  tabs.forEach(t=>{ t.style.display=vis.includes(t.dataset.t)?'':'none'; });
  const g=document.querySelector('#mRec .tabs');
  if(g) g.classList.toggle('solo',vis.length<Object.keys(RUTAS).length);
  if(!vis.includes(RUTA) && vis.length) cambiaRuta(vis[0]);
  else if($('mRec').classList.contains('on')){ pintaRol(); pintaRec(); }
}
function visibilidadTipologias(){
  const ok = SUBREC==='rea' && !!usuarioActivo();
  $('tipBtn').style.display = ok ? '' : 'none';
  if(!ok) $('tipBox').classList.remove('on');
}
function pintaRec(){
  const u=$('recUsr').value, th=$('tRec').querySelector('thead'), tb=$('tRec').querySelector('tbody');
  /* v43 · Ruta Especializada y SOMOS: pestañas reservadas, sin contenido por ahora. */
  const subVacia=SUBRUTAS_RESTRINGIDAS.includes(RUTA);
  $('mRec').classList.toggle('subVacia',subVacia);
  if(subVacia){
    th.innerHTML=''; $('recInfo').textContent='';
    tb.innerHTML='<tr><td class="vacio subVaciaMsg"><b>'+esc(RUTAS_NOM[RUTA]||'Sub-ruta')+'</b><br>Esta sub-ruta aún no tiene funciones. Próximamente se agregarán.</td></tr>';
    return;
  }
  visibilidadTipologias();
  { const br=document.getElementById('btnReglasDup'); if(br) br.hidden=!(SUBREC==='dup');   /* v67 · «Reglas de coincidencia» disponible para todos los usuarios (cada uno guarda las suyas en su equipo) */ }
  $('expBar').style.display = SUBREC==='exp'?'':'none';
  if(!ALLPROC.length){ th.innerHTML=''; tb.innerHTML='<tr><td class="vacio">Carga SAC Trámite y Mercurio Trámite en Cargue de datos y Perfil.</td></tr>'; $('recInfo').textContent=''; return; }
  if(!u){ th.innerHTML=''; $('recInfo').textContent='';
    tb.innerHTML='<tr><td class="vacio">La ruta <b>'+esc(RUTAS_NOM[RUTA])+'</b> está creada pero aún no tiene usuarios. Agrégalos desde «Administrar equipo».</td></tr>'; return; }
  $('dupBar').style.display = SUBREC==='dup'?'':'none';
  if(SUBREC==='ven'){ pintaVen(u); return; }
  if(SUBREC==='dup'){ if(sinTilde($('dupQ').value).length>=3) pintaBusq(u); else pintaDup(u); return; }
  if(SUBREC==='rea'){ pintaRea(u); return; }
  let L=procesosDe(u);
  if(SUBREC==='band'){
    L.sort((a,b)=>(a.p.fVto||0)-(b.p.fVto||0));
    th.innerHTML='<tr><th>Proceso</th><th>Radicado</th><th>Trámite</th><th>F. creación</th><th>F. vencimiento</th><th>Última acción</th><th>Tipo respuesta</th><th>Origen</th></tr>';
    tb.innerHTML=L.length?L.map(x=>{ const dd=x.p.fVto?difDias(x.p.fVto,HOY):null;
      const vc=dd==null?'':dd<0?' class="vtoPas"':dd===0?' class="vtoHoy"':'';
      return '<tr><td class="rad">'+esc(x.p.numero)+'</td><td>'+esc(x.d.radicado)+'</td><td>'+esc(x.p.codTram||'—')+'</td>'+
        '<td>'+dFmt(x.p.fCre||x.p.fSolP)+'</td><td><span'+vc+'>'+dFmt(x.p.fVto)+'</span></td>'+
        '<td>'+esc(x.p.ultimaAccion||'—')+'</td><td>'+esc(x.p.tipoResp||'—')+'</td>'+
        '<td>'+(x.cre===u?'Creado por el usuario':'')+(x.cre!==u&&x.ges===u?'Bandeja Mercurio':'')+
          (x.cre===u&&x.ges&&x.ges!==u?' <span class="notaMer">En Mercurio: '+esc(x.ges)+'</span>':'')+'</td></tr>'; }).join('')
      :'<tr><td colspan="8" class="vacio">Sin procesos en la bandeja de este usuario.</td></tr>';
    $('recInfo').innerHTML='<b>'+nfmt(L.length)+'</b> proceso(s) en SAC para '+esc(u)+' · clic en un encabezado para ordenar';
    ordenable($('tRec')); return;
  }
  const cz=$('expCierre').value, fe=$('expEst').value;
  L=L.filter(x=>/^39/.test(x.p.codTram||''));
  const tipos=[...new Set(ALLPROC.filter(x=>/^39/.test(x.p.codTram||'')).map(x=>x.p.tipoResp||'Sin respuesta'))].sort((a,b)=>a.localeCompare(b,'es'));
  $('expCierre').innerHTML='<option value="">Confirma y Modifica</option><option value="__todos">Todos los cierres</option>'+
    tipos.map(t=>'<option value="'+esc(t)+'">'+esc(t)+'</option>').join('');
  $('expCierre').value=[...$('expCierre').options].some(o=>o.value===cz)?cz:'';
  const cz2=$('expCierre').value;
  if(!cz2) L=L.filter(x=>/^(confirma|modifica)/.test(sinTilde(x.p.tipoResp)));
  else if(cz2!=='__todos') L=L.filter(x=>(x.p.tipoResp||'Sin respuesta')===cz2);
  if(fe) L=L.filter(x=>{ const e=(EXP[x.p.numero]||{}).est||''; return fe==='__n'?!e:e===fe; });
  const nEv=procesosDe(u).filter(x=>/^39/.test(x.p.codTram||'')&&(EXP[x.p.numero]||{}).ev).length;
  $('expEvLnk').textContent=EXP_VER_EV?'← Volver a los expedientes':'Expedientes evacuados ('+nEv+')';
  $('expEvLnk').classList.toggle('on',EXP_VER_EV);
  if(EXP_VER_EV){ L=procesosDe(u).filter(x=>/^39/.test(x.p.codTram||'')&&(EXP[x.p.numero]||{}).ev); }
  else L=L.filter(x=>!(EXP[x.p.numero]||{}).ev);
  th.innerHTML='<tr><th style="width:30px"></th><th>Proceso</th><th>Recurso No.</th><th>Trámite</th><th>Medio</th><th>F. creación</th><th>F. vencim.</th><th>Fecha estimada aviso</th><th>Cierre</th><th>Estado expediente</th><th>¿Hace falta algo?</th><th>'+(EXP_VER_EV?'Evacuado el':'Evacuar')+'</th></tr>';
  tb.innerHTML=L.length?L.map(x=>{ const e=EXP[x.p.numero]||{}, col=e.c||'';
    const cls=e.est==='Completo'?'estCom':e.est==='Con algunos documentos'?'estAlg':e.est==='Sin documentos'?'estSin':'';
    return '<tr class="'+(col?'marcada':'')+'"'+(col?' style="--mk:'+col+';--mkbg:'+rgba(col,.13)+';--mkbg2:'+rgba(col,.22)+'"':'')+'>'+
      '<td><span class="dot'+(col?'':' vacio')+'" data-xc="'+esc(x.p.numero)+'"'+(col?' style="background:'+col+';border-color:'+col+'"':'')+'></span></td>'+
      '<td class="rad">'+esc(x.p.numero)+'</td><td>'+esc(x.d.radicado)+'</td><td>'+esc(x.p.codTram||'—')+'</td>'+
      '<td>'+medioRec(x)+'</td><td>'+dFmt(x.p.fCre||x.p.fSolP)+'</td><td>'+dFmt(x.p.fVto)+'</td><td>'+fechaAviso(x)+'</td><td><b>'+esc(x.p.tipoResp||'—')+'</b>'+aviso3904(x)+'</td>'+
      '<td><select data-xe="'+esc(x.p.numero)+'" class="'+cls+'"><option value="">— Seleccionar —</option>'+
        ['Sin documentos','Con algunos documentos','Completo'].map(o=>'<option'+(e.est===o?' selected':'')+'>'+o+'</option>').join('')+'</select></td>'+
      '<td data-xcel="'+esc(x.p.numero)+'">'+celdaNota(x.p.numero,e.n||'',false)+'</td>'+
      (EXP_VER_EV?'<td style="white-space:nowrap">'+(e.ev?e.ev.split('-').reverse().join('/'):'—')+'<br><button class="btnFila" data-xr="'+esc(x.p.numero)+'" type="button">'+m2i('undo')+'Restaurar</button></td>'
                 :'<td style="text-align:center"><label class="chkEvLbl"><input type="checkbox" class="chkEv" data-xv="'+esc(x.p.numero)+'"> Evacuar</label></td>')+'</tr>'; }).join('')
    :'<tr><td colspan="13" class="vacio">'+(EXP_VER_EV?'No hay expedientes evacuados.':'Sin expedientes 39xx con ese cierre para este usuario.')+'</td></tr>';

  const cnt=k=>L.filter(x=>(EXP[x.p.numero]||{}).est===k).length;
  $('recInfo').innerHTML='<b>'+nfmt(L.length)+'</b> expediente(s) · <span class="estCom">'+cnt('Completo')+' completos</span> · <span class="estAlg">'+
    cnt('Con algunos documentos')+' con algunos</span> · <span class="estSin">'+cnt('Sin documentos')+' sin documentos</span>';
  ordenable($('tRec'));
  const guarda=(k,f)=>{ EXP[k]=Object.assign(EXP[k]||{},f); lsSet(LS_EXP,EXP); };
  tb.querySelectorAll('[data-xe]').forEach(s=>s.onchange=()=>{ guarda(s.dataset.xe,{est:s.value}); pintaRec(); });
  tb.querySelectorAll('.chkEvLbl').forEach(l=>l.onclick=e=>e.stopPropagation());
  tb.querySelectorAll('[data-xv]').forEach(ch=>ch.onchange=()=>{ const k=ch.dataset.xv;
    confirmar('Evacuar expediente','¿Confirmas que el expediente del proceso <b>'+esc(k)+'</b> ya fue gestionado y quieres sacarlo de la lista? '+
      'Conserva su estado, notas y color. Podrás restaurarlo desde «Expedientes evacuados».',
      ()=>{ guarda(k,{ev:clave(HOY)}); pintaRec(); },()=>{ ch.checked=false; }); });
  tb.querySelectorAll('[data-xr]').forEach(b=>b.onclick=()=>{ const k=b.dataset.xr; if(EXP[k]){ delete EXP[k].ev; lsSet(LS_EXP,EXP); } pintaRec(); });
  const activar=td=>{
    const k=td.dataset.xcel;
    td.querySelectorAll('[data-xed]').forEach(b=>b.onclick=()=>{ td.innerHTML=celdaNota(k,(EXP[k]||{}).n||'',true); activar(td);
      const ta=td.querySelector('textarea'); ta.focus(); ta.setSelectionRange(ta.value.length,ta.value.length); });
    const ta=td.querySelector('textarea'); if(!ta) return;
    const crece=()=>{ ta.style.height='auto'; ta.style.height=(ta.scrollHeight+2)+'px'; };
    ta.addEventListener('input',crece); crece();
    td.querySelector('[data-xg]').onclick=()=>{ guarda(k,{n:ta.value.trim()}); td.innerHTML=celdaNota(k,ta.value.trim(),false); activar(td); };
    const c=td.querySelector('[data-xcan]'); if(c) c.onclick=()=>{ td.innerHTML=celdaNota(k,(EXP[k]||{}).n||'',false); activar(td); };
  };
  tb.querySelectorAll('[data-xcel]').forEach(activar);
  tb.querySelectorAll('[data-xc]').forEach(el=>el.onclick=ev=>{ ev.stopPropagation();
    document.querySelectorAll('.pal').forEach(p=>p.remove());
    const p=document.createElement('div'); p.className='pal';
    p.innerHTML=CFG.colores.map(c=>'<span class="dot" data-c="'+c+'" style="background:'+c+';border-color:'+c+'"></span>').join('')+
      '<span class="dot vacio" data-c=""></span>';
    document.body.appendChild(p); const r=el.getBoundingClientRect();
    p.style.left=(r.left+window.scrollX)+'px'; p.style.top=(r.bottom+window.scrollY+5)+'px';
    p.querySelectorAll('.dot').forEach(o=>o.onclick=e2=>{ e2.stopPropagation(); guarda(el.dataset.xc,{c:o.dataset.c}); p.remove(); pintaRec(); });
    setTimeout(()=>document.addEventListener('click',()=>p.remove(),{once:true}),0);
  });
}
document.querySelectorAll('#mRec .tab').forEach(t=>t.onclick=()=>{
  document.querySelectorAll('#mRec .tab').forEach(x=>x.classList.toggle('on',x===t));
  cambiaRuta(t.dataset.t);
});
function cambiaRuta(r){
  RUTA=r; ROL=RUTAS[RUTA];
  if((SUBREC==='exp'&&RUTA!=='rs')||(SUBREC==='ven'&&RUTA!=='es')){ SUBREC=RUTA==='es'?'ven':'dup';
    document.querySelectorAll('#mRec .subtab button').forEach(x=>x.classList.toggle('on',x.dataset.s===SUBREC)); }
  pintaRol(); pintaRec();
}
const subRutaEl=document.getElementById('subRuta');
if(subRutaEl) subRutaEl.querySelectorAll('button').forEach(b=>b.onclick=()=>cambiaRuta(b.dataset.r));
document.querySelectorAll('#mRec .subtab button').forEach(b=>b.onclick=()=>{
  SUBREC=b.dataset.s; document.querySelectorAll('#mRec .subtab button').forEach(x=>{ x.classList.toggle('on',x===b); x.setAttribute('aria-pressed',String(x===b)); }); pintaRec(); });
['recUsr','expCierre','expEst'].forEach(i=>$(i).addEventListener('change',pintaRec));
let _tDupQ=null;
$('dupQ').addEventListener('input',()=>{ clearTimeout(_tDupQ); _tDupQ=setTimeout(()=>pintaRec(),250); });
$('dupQLimp').onclick=()=>{ $('dupQ').value=''; pintaRec(); };
{ const br=document.getElementById('btnReglasDup'); if(br) br.onclick=()=>abreReglasDup(); }
$('expEvLnk').onclick=()=>{ EXP_VER_EV=!EXP_VER_EV; pintaRec(); };
$('tipBtn').onclick=()=>{ const b=$('tipBox'); b.classList.toggle('on'); if(b.classList.contains('on')) pintaTip(); };
$('lnkRec').onclick=e=>{ e.preventDefault(); aplicaRutasVisibles(); pintaRol(); pintaRec(); $('mRec').classList.add('on'); };
$('recX').onclick=()=>$('mRec').classList.remove('on');
$('mRec').onclick=e=>{ if(e.target===$('mRec')) $('mRec').classList.remove('on'); };


(function(){
  const m=document.getElementById('mRec'), bd=m.querySelector('.mbody'), pn=m.querySelector('.rtPanel'), rs=m.querySelector('.recScroll');
  let raf=0;
  function ajusta(){
    raf=0; if(!m.classList.contains('on')) return;
    rs.style.maxHeight='none';
    const top=rs.getBoundingClientRect().top-bd.getBoundingClientRect().top+bd.scrollTop;
    const pie=parseFloat(getComputedStyle(rs).marginBottom)+parseFloat(getComputedStyle(pn).borderBottomWidth)+parseFloat(getComputedStyle(bd).paddingBottom);
    rs.style.maxHeight=Math.max(300,Math.floor(bd.clientHeight-top-pie))+'px';
  }
  const agenda=()=>{ if(!raf) raf=requestAnimationFrame(ajusta); };
  new MutationObserver(r=>{ if(r.every(x=>x.target===rs&&x.attributeName==='style')) return; agenda(); })
    .observe(m,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']});
  addEventListener('resize',agenda);
})();
/* v44 · Llaves de los radicados del informe principal (Mercurio en «P») de un usuario. */
function llavesMer(u){ const s=new Set(); DATOS_INF.forEach(d=>{ if(!evacuado(d)&&(!u||d.respEq===u)) s.add(claveR(d)); }); return s; }
function procHoy(u){
  const hoyK=clave(HOY), vistos=new Set(), ks=llavesMer(u);
  return ALLPROC.filter(x=>ks.has(claveR(x.d)) && x.p.fVto && clave(x.p.fVto)===hoyK &&
    !vistos.has(x.p.numero) && vistos.add(x.p.numero));
}
function usuarioHoyDef(estricto){
  const eq=claveResponsable(USUARIO_FIJO||valorResp());
  const pool=CFG.equipo.length?CFG.equipo:(NOMBRE_FIRMANTE?[NOMBRE_FIRMANTE]:[]);
  const u=pool.find(x=>canonNombre(x)===eq)||((EQUIPO.length===0&&USUARIO_FIJO)?USUARIO_FIJO:'');
  return u || (estricto?'':($('hoyUsr').value||pool[0]||''));
}
const ORD_HOY={i:null,desc:false};
function pintaHoy(){
  const u=$('hoyUsr').value, hoyK=clave(HOY), tb=$('tHoy').querySelector('tbody'), ver=$('hoyVer').value;
  if(!ALLPROC.length){ tb.innerHTML='<tr><td colspan="9" class="vacio">Carga SAC Trámite y Mercurio Trámite en Cargue de datos y Perfil.</td></tr>'; return; }
  const vistos=new Set();
  const ksMer=llavesMer(u);
  let L=ALLPROC.filter(x=>ksMer.has(claveR(x.d)) && x.p.fVto && clave(x.p.fVto)===hoyK && !vistos.has(x.p.numero) && vistos.add(x.p.numero));
  const hecho=x=>!!CHK[hoyK+'|'+x.p.numero];
  const n=L.length, g=L.filter(hecho).length;
  $('hoyProg').textContent=g+' de '+n+' gestionados'+(n?' · '+Math.round(g/n*100)+'%':'');
  $('hoyBar').style.width=(n?g/n*100:0)+'%';
  $('hoySub').textContent='Vencen el '+dFmt(HOY)+' · radicados a cargo de '+u+' en Mercurio Trámite (estado P)';
  if(ver) L=L.filter(x=>ver==='h'?hecho(x):!hecho(x));
  L.sort((a,b)=>hecho(a)-hecho(b));
  tb.innerHTML=L.length?L.map(x=>{ const ok=hecho(x), otra=x.ges && x.ges!==u;
    return '<tr class="'+(ok?'hecho':'')+'"><td style="text-align:center"><input type="checkbox" class="chkEv" data-h="'+esc(x.p.numero)+'"'+(ok?' checked':'')+'></td>'+
      '<td><span class="procHL">'+esc(x.p.numero)+'</span></td><td>'+esc(x.d.radicado)+'</td><td>'+esc(x.p.cuenta||x.d.cuenta||'—')+'</td><td>'+esc(x.p.codTram||'—')+'</td>'+
      '<td>'+dFmt(x.p.fCre||x.p.fSolP)+'</td><td><span class="vtoHoy">'+dFmt(x.p.fVto)+'</span></td>'+
      '<td>'+esc(x.p.ultimaAccion||'—')+'</td><td>'+esc(x.cre||x.p.creador||'—')+'</td>'+
      '<td>'+(x.ges?esc(x.ges):'<span class="sp">Sin radicado en Mercurio</span>')+
      (otra?'<br><span class="notaMer">'+m2i('warn')+'En Mercurio de otra persona</span>':'')+'</td></tr>'; }).join('')
    :'<tr><td colspan="10" class="vacio">'+(n?'Sin procesos en esta vista.':'No hay procesos de este usuario que venzan hoy.')+'</td></tr>';
  tb.querySelectorAll('[data-h]').forEach(c=>c.onchange=()=>{ const k=hoyK+'|'+c.dataset.h;
    if(c.checked) CHK[k]=1; else delete CHK[k];
    Object.keys(CHK).forEach(x=>{ if(!x.startsWith(hoyK)) delete CHK[x]; }); lsSet(LS_HOY,CHK); pintaHoy(); render(); });
  ordenable($('tHoy'),ORD_HOY);
}
function abrirHoy(){
  const def=usuarioHoyDef(false);
  const hoyOpts=CFG.equipo.length?CFG.equipo:(NOMBRE_FIRMANTE?[NOMBRE_FIRMANTE]:[]);
  $('hoyUsr').innerHTML=hoyOpts.map(u=>'<option>'+esc(u)+'</option>').join(''); $('hoyUsr').value=def||hoyOpts[0]||'';
  pintaHoy(); $('mHoy').classList.add('on'); }
['hoyUsr','hoyVer'].forEach(i=>$(i).addEventListener('change',pintaHoy));
$('hoyX').onclick=()=>$('mHoy').classList.remove('on');
$('mHoy').onclick=e=>{ if(e.target===$('mHoy')) $('mHoy').classList.remove('on'); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ $('mRec').classList.remove('on'); $('mHoy').classList.remove('on'); } });
/* ================= SEGUIMIENTO DE REVISIONES (día 13 a 15) ================= */
/* Un proceso requiere seguimiento cuando: está en día 13-15 (misma lógica de d.dia que
   el resto del módulo), tiene USUARIO_RESPONSABLE_REVISION asignado y no tiene
   OBSERVACION_REVISION (txt() ya normaliza null/undefined/''/espacios a '').
   Además pertenece al usuario ACTIVO (Módulo 1): es el DUEÑO del radicado
   (creador del proceso, NOMBRE_USUARIO_INICIAL_PROCESO o gestor de Mercurio), resuelto con
   el mismo resolutor difuso del módulo. Sin usuario identificado la vista queda libre.
   p.respRevision se conserva como el «Responsable» que se MUESTRA (no es el filtro).
   Las notas del radicado se muestran cuando existen, pero no son requisito.
   Los evacuados (gestionados) quedan fuera. */
let REV_AUTO=true;   /* se desactiva al cerrar manualmente: no vuelve a autoabrirse en la sesión */
/* Emite el conteo al shell (encabezado global): el botón «Revisiones» vive en index.html. */
function notificaPadreRev(n){
  try{ if(window.parent&&window.parent!==window) window.parent.dispatchEvent(new CustomEvent('ad-rev-count',{detail:{n:n}})); }catch(e){ /* sin shell */ }
}
/* Pertenencia al usuario ACTIVO (Módulo 1): mismo resolutor difuso que el resto del módulo.
   Sin usuario identificado la vista queda libre, igual que antes. */
function delUsuarioActivo(d){
  const u=canonNombre(usuarioActivo());
  return !u || usuariosRegistro(d).some(n=>canonResuelto(n)===u);
}
const esProcesoRevision = (p: any): boolean =>
  !!(p && (p.respRevision || p.numRevision || p.estadoRevision || p.fRevision || p.fProgRevision));

/* Tipos de proceso que nunca deben generar alerta de revisión. */
const TIPOS_SIN_ALERTA=new Set(['1401']);
function procsRevision(){
  if(_renderCtx && _renderCtx.rev) return _renderCtx.rev;
  const out=[];
  DATOS.forEach(d=>{
    if(evacuado(d)) return;
    /* Mercurio es fuente de validación obligatoria: si el radicado no existe en
       Mercurio (o no hay Mercurio cargado) no se genera ninguna alerta, aunque el
       proceso sí esté en SAC. */
    if(!d.enMercurio) return;
    if(!(d.dia>=13 && d.dia<=15)) return;
    if(!delUsuarioActivo(d)) return;
    d.procesos.forEach(p=>{
      if(!esProcesoRevision(p) || p.obsRevision) return;
      if(TIPOS_SIN_ALERTA.has(String(p.codTram==null?'':p.codTram).trim())) return;
      out.push({d,p});
    });
  });
  if(_renderCtx) _renderCtx.rev=out;
  return out;
}
/* Valor de un campo del proceso: nunca undefined/null → «—». */
const revCampo=v=>{ const t=txt(v); return t?esc(t):'<span class="sp">—</span>'; };
/* ---------- alertas ----------
   Una alerta se da por atendida con «Evacuar alerta» (ALERTA_EV) sin borrar el radicado
   ni su nota. Los códigos de estado se conservan; solo se traducen al mostrarlos. */
const esAlertaEv=(k,nota)=>{ const e=ALERTA_EV[k]; return !!e && (nota==null || e.t===nota); };
const alertasRevision=()=>procsRevision().filter(x=>!esAlertaEv('r:'+x.p.numero));
/* Notas de «Radicados del día»: misma regla de días que las revisiones (13 a 15) y
   calculadas directamente sobre DATOS. No usan filtrar()/vencidas(), así que los filtros
   de «PQRS por día de vencimiento», «Radicados del día», trámite, búsqueda o responsable
   no hacen desaparecer las alertas. */
function alertasNota(){
  const out=[];
  DATOS.forEach(d=>{
    if(evacuado(d)) return;
    if(!(d.dia>=13 && d.dia<=15)) return;
    if(excluidoBloqueDias(d)) return;
    if(!delUsuarioActivo(d)) return;
    const k=claveR(d), nota=marcaDe(d).nota||'';
    if(!nota || esAlertaEv('n:'+k,nota)) return;
    out.push(d);
  });
  return out.sort((a,b)=>(b.dia??0)-(a.dia??0)||cmpRad(a.radicado,b.radicado));
}
/* ---------- filtro por responsable de revisión y exportación ---------- */
const SIN_RESP_LABEL = 'Sin responsable asignado';
let REV_RESP='';   /* identificador dinámico de USUARIO_RESPONSABLE_REVISION obtenido de SAC */
const revRespDe=d=>[...new Set(d.procesos.map(p=>p.respRevision).filter(Boolean))];
function revRespuestas(rev,notas){
  const c=new Map();
  rev.forEach(x=>{ const r=x.p.respRevision||SIN_RESP_LABEL; c.set(r,(c.get(r)||0)+1); });
  notas.forEach(d=>{
    const rs=revRespDe(d);
    if(rs.length) rs.forEach(r=>c.set(r,(c.get(r)||0)+1));
    else c.set(SIN_RESP_LABEL,(c.get(SIN_RESP_LABEL)||0)+1);
  });
  return [...c.entries()].sort((a,b)=>{
    if(a[0]===SIN_RESP_LABEL) return 1;
    if(b[0]===SIN_RESP_LABEL) return -1;
    return a[0].localeCompare(b[0],'es');
  });
}
const revAlertas=(rev,notas)=>{
  if(!REV_RESP) return [rev,notas];
  if(REV_RESP===SIN_RESP_LABEL){
    return [rev.filter(x=>!x.p.respRevision), notas.filter(d=>!revRespDe(d).length)];
  }
  return [rev.filter(x=>x.p.respRevision===REV_RESP), notas.filter(d=>revRespDe(d).includes(REV_RESP))];
};
/* Orden único de las alertas (lista visible y Excel): radicado ascendente con cmpRad,
   sin mezclar tipos. A igual radicado va primero la revisión (por número de proceso)
   y después la nota. */
function alertasOrdenadas(rev,notas){
  const out:any[]=[];
  rev.forEach(x=>out.push({rad:x.d.radicado,pri:0,num:x.p.numero,rev:x}));
  notas.forEach(d=>out.push({rad:d.radicado,pri:1,num:'',nota:d}));
  return out.sort((a,b)=>cmpRad(a.rad,b.rad)||a.pri-b.pri
    ||(a.pri===0?cmpRad(a.num,b.num):0));
}
/* Reconstruye el selector solo si cambió la lista o los conteos, para no cerrar el
   desplegable mientras el usuario lo está usando en un repintado de fondo. */
function pintaRevBarra(rev,notas){
  const sel=$('revResp'); if(!sel) return;
  const entradas=revRespuestas(rev,notas);
  if(REV_RESP && !entradas.some(([r])=>r===REV_RESP)) REV_RESP='';
  const firma=entradas.map(([r,n])=>r+'|'+n).join('\u0001');
  if(sel.dataset.firma!==firma){
    sel.innerHTML='<option value="">— Todos —</option>'+
      entradas.map(([r,n])=>'<option value="'+esc(r)+'">'+esc(r)+' · '+n+'</option>').join('');
    sel.dataset.firma=firma;
  }
  sel.value=REV_RESP;
}
const ESTADO_REV_NOM={P:'Pendiente',F:'Finalizado',T:'Trámite',A:'Activo'};
const estadoRevNom=v=>{ const t=txt(v); return ESTADO_REV_NOM[t.toUpperCase()]||t; };
function pintaRevLista(rev=alertasRevision(),notas=alertasNota()){
  pintaRevBarra(rev,notas);
  const [revVis,notasVis]=revAlertas(rev,notas), filas=[];
  alertasOrdenadas(revVis,notasVis).forEach(a=>{
    if(a.rev){
      const x=a.rev, nota=marcaDe(x.d).nota||'';
      filas.push('<div class="revItem" data-alerta="r:'+esc(x.p.numero)+'">'+
        '<div class="revTope"><span class="revEst">PENDIENTE DE REVISIÓN</span>'+
          '<span class="revRad">Radicado <b>'+revCampo(x.d.radicado)+'</b></span>'+
          '<span>Proceso <b>'+revCampo(x.p.numero)+'</b></span>'+
          '<span class="revDia">Día '+revCampo(x.d.dia)+'</span></div>'+
        '<div class="revGrid">'+
          '<div class="revF"><span class="revL">Cuenta</span><span class="revV">'+revCampo(x.d.cuenta)+'</span></div>'+
          '<div class="revF"><span class="revL">Tipo de proceso</span><span class="revV">'+revCampo(x.p.tramite)+'</span></div>'+
          '<div class="revF"><span class="revL">Responsable</span><span class="revV">'+revCampo(x.p.respRevision)+'</span></div>'+
          '<div class="revF"><span class="revL">Estado</span><span class="revV">'+revCampo(estadoRevNom(x.p.estadoRevision))+'</span></div>'+
        '</div>'+
        '<div class="revF revObs"><span class="revL">OBSERVACION_PROCESO</span><span class="revV">'+revCampo(x.p.obsProc)+'</span></div>'+
        (nota?'<div class="revNotas"><span class="revL">Nota del radicado</span><span class="revV">'+esc(nota)+'</span></div>':'')+
        '<div class="revAcc"><button class="btnFila btnEvacAlerta" type="button" data-alev="r:'+esc(x.p.numero)+'">'+m2i('undo')+'Evacuar alerta</button></div>'+
        '</div>');
      return;
    }
    const d=a.nota, k=claveR(d), nota=marcaDe(d).nota||'', rr=revRespDe(d);
    filas.push('<div class="revItem revNota" data-alerta="n:'+esc(k)+'">'+
      '<div class="revTope"><span class="revEst revEstNota">ALERTA · RADICADOS DEL DÍA</span>'+
        '<span class="revRad">Radicado <b>'+revCampo(d.radicado)+'</b></span>'+
        '<span>Cuenta <b>'+revCampo(d.cuenta)+'</b></span>'+
        '<span class="revDia">Día '+revCampo(d.dia)+'</span></div>'+
      '<div class="revF revNotaTxt"><span class="revL">Nota registrada</span><span class="revV">'+esc(nota)+'</span></div>'+
      (rr.length?'<div class="revF revRespNota"><span class="revL">Responsable de revisión</span><span class="revV">'+esc(rr.join(' · '))+'</span></div>':'')+
      '<div class="revAcc"><button class="btnFila btnEvacAlerta" type="button" data-alev="n:'+esc(k)+'">'+m2i('undo')+'Evacuar alerta</button></div>'+
      '</div>');
  });
  const total=rev.length+notas.length, vis=revVis.length+notasVis.length;
  const cnt=$('revBarN');
  if(cnt) cnt.textContent=REV_RESP?vis+' de '+total+(total===1?' alerta':' alertas'):total+(total===1?' alerta':' alertas');
  $('revLista').innerHTML=filas.length?filas.join('')
    :'<div class="vacio">'+(REV_RESP?'No hay alertas de este responsable.':'No hay alertas pendientes.')+'</div>';
  $('revLista').querySelectorAll('[data-alev]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.alev;
    if(k.indexOf('n:')===0){ const ck=k.slice(2), d=DATOS.find(x=>claveR(x)===ck);
      ALERTA_EV[k]={f:clave(HOY),t:d?(marcaDe(d).nota||''):''}; }
    else ALERTA_EV[k]={f:clave(HOY)};
    guardaAlertaEv(); pintaRev();
  });
}
function pintaRev(){
  const rev=alertasRevision(), notas=alertasNota(), nr=rev.length, nn=notas.length, n=nr+nn, badge=$('revBadge');
  if(REV_RESP && !revRespuestas(rev,notas).some(([r])=>r===REV_RESP)) REV_RESP='';
  const [revVis,notasVis]=revAlertas(rev,notas), f=revVis.length+notasVis.length;
  badge.textContent=String(n); badge.hidden=!n;
  $('revSub').textContent=!n?'Sin alertas pendientes'
    :REV_RESP?f+' de '+n+(n===1?' alerta':' alertas')+' · responsable '+REV_RESP
    :nr&&nn?nr+(nr===1?' revisión pendiente':' revisiones pendientes')+' · '+nn+(nn===1?' nota pendiente':' notas pendientes')
    :nr?nr+(nr===1?' proceso requiere seguimiento':' procesos requieren seguimiento')
    :nn+(nn===1?' nota de «Radicados del día» requiere atención':' notas de «Radicados del día» requieren atención');
  if($('mRev').classList.contains('on')) pintaRevLista(rev,notas);   /* el modal abierto siempre refleja el estado real */
  notificaPadreRev(n);                                      /* el botón global del shell refleja el mismo conteo */
}
/* Exporta exactamente las alertas visibles (tras el filtro de responsable). */
function exportarAlertasRev(){
  const [rev,notas]=revAlertas(alertasRevision(),alertasNota());
  if(!rev.length&&!notas.length) return alert('No hay alertas para exportar.');
  const h=['Tipo de alerta','Radicado','Cuenta','Día','Proceso(s)','Tipo de proceso','Responsable de revisión','Estado de revisión','Observación del proceso','Nota del radicado','Origen'];
  const l=[];
  alertasOrdenadas(rev,notas).forEach(a=>{
    if(a.rev){
      const x=a.rev;
      l.push(['Revisión pendiente',txt(x.d.radicado),txt(x.d.cuenta),x.d.dia??'',txt(x.p.numero),
        txt(x.p.tramite),txt(x.p.respRevision),estadoRevNom(x.p.estadoRevision),txt(x.p.obsProc),
        txt(marcaDe(x.d).nota||''),'Seguimiento de revisiones']);
      return;
    }
    const d=a.nota;
    l.push(['Nota registrada',txt(d.radicado),txt(d.cuenta),d.dia??'',
      d.procesos.map(p=>p.numero).filter(Boolean).join(' | '),d.tramites.join(' | '),revRespDe(d).join(' | '),'','',
      txt(marcaDe(d).nota||''),'Radicados del día']);
  });
  XLSXW.descargar('alertas_revision_'+clave(HOY)+'.xlsx',[{nombre:'Alertas',filas:[h].concat(l)}]);
}
function cerrarRev(){ $('mRev').classList.remove('on'); REV_AUTO=false; }   /* cierre manual: sin reapertura automática */
function abrirRev(){ pintaRevLista(); $('mRev').classList.add('on'); }
$('btnRev').onclick=abrirRev;
$('revResp').onchange=()=>{ REV_RESP=$('revResp').value; pintaRev(); };
$('revExp').onclick=exportarAlertasRev;
$('revX').onclick=cerrarRev;
$('mRev').onclick=e=>{ if(e.target===$('mRev')) cerrarRev(); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&$('mRev').classList.contains('on')) cerrarRev(); });
/* ---------- puente con el shell (botones globales del encabezado) ----------
   Los botones Matrices/CIIU/Calendario/Revisiones viven en index.html (visibles desde
   cualquier módulo). Al pulsarlos, el shell navega al Cuadro y dispara este evento en
   este documento: se ejecuta la MISMA acción del botón local (oculto al embebido),
   sin duplicar lógica. El conteo de revisiones viaja en sentido inverso (notificaPadreRev). */
/* ===== v71 · Seguimiento de radicados desde «Radicados del día» =====
   Guarda en el mismo almacén del Calendario (por firmante). Crea la nota del calendario
   en la fecha «Recordarme el…» y el shell actualiza el contador y las alertas de vencimiento. */
const segsFirmante=()=>{ if(_segCache&&_segDe===NOMBRE_FIRMANTE) return _segCache;
  try{ _segCache=SG.cargar(SG_REPO,SG.SEG_KEY,NOMBRE_FIRMANTE); }catch(e){ _segCache=[]; } _segDe=NOMBRE_FIRMANTE; return _segCache; };
function segDeRad(x){ if(!x||!x.fSol) return null; const r=String(x.radicado||'').trim(), d=clave(x.fEfe||x.fSol), d0=clave(x.fSol);
  return segsFirmante().find(s=>s.rad===r&&(s.desde===d||s.desde===d0))||segsFirmante().find(s=>r&&s.rad===r)||null; }
function pendientesAuto(x){
  const out=[];
  if(!x) return out;
  if(!x.nProc) out.push('Sin proceso creado en SAC');
  (x.procesos||[]).filter(p=>tramiteAdmitido(p.codTram)).forEach(p=>{ try{ if(esProcesoRevision(p)&&!p.obsRevision) out.push('Revisión del proceso '+p.numero+' sin observación'+(p.estadoRevision?' ('+estadoRevNom(p.estadoRevision)+')':'')); }catch(e){} });
  return out;
}
function abreSegRad(x){
  if(!x||!x.fSol) return;
  SEG_X=x; const sg=segDeRad(x), desde=clave(x.fEfe||x.fSol), info=SG.infoRad(desde);
  SEG_REC=sg?sg.recordar||'':(SG.sugerenciasRecordar(desde).find(o=>o.lb==='2 días antes de vencer')||{k:''}).k;
  let ov=document.getElementById('segRadOv');
  if(!ov){ ov=document.createElement('div'); ov.id='segRadOv'; ov.className='segRadOv'; document.body.appendChild(ov);
    ov.addEventListener('mousedown',e=>{ if(e.target===ov) cierraSegRad(); });
    ov.addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.stopPropagation(); cierraSegRad(); } if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)) guardaSegRad(); }); }
  const sug=SG.sugerenciasRecordar(desde), auto=pendientesAuto(x);
  const dato=(l,v)=>v?'<div><dt>'+l+'</dt><dd>'+esc(v)+'</dd></div>':'';
  ov.innerHTML='<div class="segRadBox" role="dialog" aria-modal="true" aria-labelledby="segRadTit">'+
    '<div class="srHead"><span class="srIco fase-'+info.fase+'">'+m2i('pin')+'</span><div class="srTt"><b id="segRadTit">'+(sg?'Editar seguimiento':'Seguir radicado')+'</b>'+
      '<small>'+esc(x.radicado)+' · llegó el '+esc(SG.fCorta(desde))+'</small></div>'+
      '<span class="srDia fase-'+info.fase+'"><b>'+info.n+'</b><small>'+(info.n<=15?'de 15':'días')+'</small></span>'+
      '<button type="button" class="srX" aria-label="Cerrar">×</button></div>'+
    '<div class="srBar fase-'+info.fase+'"><i style="width:'+Math.min(100,Math.round(Math.max(info.n,0)/20*100))+'%"></i><span class="m15"></span></div>'+
    '<p class="srEst">'+esc(info.texto)+' · vence el <b>'+esc(SG.fLarga(info.d15))+'</b>'+(info.restan?' · faltan <b>'+info.restan+'</b> día(s) hábil(es)':'')+'</p>'+
    '<dl class="srDl">'+dato('Cuenta',x.cuenta)+dato('Solicitante',x.solicitante)+dato('Gestor',x.respEq||x.responsable)+dato('Procesos',(x.procesos||[]).map(p=>p.numero).join(', '))+'</dl>'+
    '<label class="srF"><span>Motivo del seguimiento</span><textarea id="srNota" rows="3" maxlength="600" placeholder="Ej.: se pidió visita técnica a Operaciones; revisar la respuesta antes del día 13…">'+esc(sg?SG.motivo(sg)==='Seguimiento'?'':sg.nota||SG.motivo(sg):'')+'</textarea></label>'+
    '<label class="srF"><span>Otros pendientes</span>'+
      (auto.length?'<div class="srAuto">'+auto.map(t=>'<button type="button" data-pa="'+esc(t)+'" title="Agregar a pendientes">+ '+esc(t)+'</button>').join('')+'</div>':'')+
      '<textarea id="srPend" rows="2" maxlength="400" placeholder="Ej.: ingresar la revisión en SAC, adjuntar acta, firmar…">'+esc(sg?sg.pend||'':'')+'</textarea></label>'+
    '<div class="srF"><span>Recordarme el</span><div class="srChips" id="srRec">'+
      sug.map(o=>'<button type="button" data-k="'+o.k+'" aria-pressed="'+(o.k===SEG_REC)+'">'+esc(o.lb)+' <em>'+esc(SG.fCorta(o.k))+'</em></button>').join('')+
      '<button type="button" data-k="" aria-pressed="'+(!SEG_REC)+'">Sin recordatorio</button></div>'+
      '<div class="srFH"><input type="date" class="srFecha" id="srFecha" value="'+SEG_REC+'" aria-label="Otra fecha para el recordatorio">'+
      '<label class="srHora">a partir de las <input type="time" id="srHora" value="'+esc((sg&&sg.hora)||SG.HORA_DEF)+'" step="300"></label></div></div>'+
    '<div class="srPie">'+(sg?'<button type="button" class="srQuitar" id="srQuitar">Dejar de seguir</button>':'<span></span>')+
      '<div><button type="button" class="srCal" id="srCal">'+m2i('calendar')+'Ver calendario</button>'+
      '<button type="button" class="srOk" id="srOk">'+m2i('check')+(sg?'Guardar':'Seguir')+'</button></div></div></div>';
  const marca=(cont,attr,val)=>cont.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset[attr]===val)));
  ov.querySelector('#srRec').onclick=e=>{ const b=e.target.closest('button'); if(!b) return; SEG_REC=b.dataset.k; ov.querySelector('#srFecha').value=SEG_REC; marca(e.currentTarget,'k',SEG_REC); };
  ov.querySelector('#srFecha').onchange=e=>{ SEG_REC=e.target.value||''; marca(ov.querySelector('#srRec'),'k',SEG_REC); };
  const au=ov.querySelector('.srAuto'); if(au) au.onclick=e=>{ const b=e.target.closest('[data-pa]'); if(!b) return; const t=ov.querySelector('#srPend'); t.value=(t.value.trim()?t.value.trim()+'\n':'')+b.dataset.pa; b.remove(); };
  ov.querySelector('.srX').onclick=cierraSegRad;
  ov.querySelector('#srOk').onclick=guardaSegRad;
  ov.querySelector('#srCal').onclick=()=>{ cierraSegRad(); abreCalendario({rad:String(x.radicado||'').trim(),desde}); };
  const q=ov.querySelector('#srQuitar');
  if(q) q.onclick=()=>{ const s0=segDeRad(SEG_X); if(s0) SG.quitarSeguimiento(SG_REPO,NOMBRE_FIRMANTE,s0.id); _segCache=null; cierraSegRad(); pintaRadicados(); avisoPlazo('Radicado <b>'+esc(SEG_X.radicado)+'</b> retirado del seguimiento.'); };
  ov.classList.add('on');
  setTimeout(()=>{ const t=ov.querySelector('#srNota'); if(t) t.focus(); },40);
}
function cierraSegRad(){ const ov=document.getElementById('segRadOv'); if(ov) ov.classList.remove('on'); }
function guardaSegRad(){
  const x=SEG_X; if(!x) return;
  const v=id=>(document.getElementById(id)||{}).value||'';
  if(v('srFecha')) SEG_REC=v('srFecha');
  try{
    const s=SG.guardarSeguimiento(SG_REPO,NOMBRE_FIRMANTE,{rad:String(x.radicado||'').trim(),desde:clave(x.fEfe||x.fSol),
      nota:v('srNota'),pend:v('srPend'),recordar:SEG_REC,hora:v('srHora')||SG.HORA_DEF,cuenta:x.cuenta||''});
    _segCache=null; cierraSegRad(); pintaRadicados();
    if(s.recordar){ try{ if('Notification' in window && Notification.permission==='default') Notification.requestPermission(); }catch(e){} }
    avisoPlazo('Radicado <b>'+esc(x.radicado)+'</b> en seguimiento'+(s.recordar?' · te lo recuerdo el '+esc(SG.fCorta(s.recordar))+' desde las '+esc(s.hora||SG.HORA_DEF):''));
  }catch(e){ reportaError('No se pudo guardar el seguimiento',e); }
}
/* v72 · índice de radicados para el Calendario y Generación documental (autocompletar y sincronizar) */
let _idxT=0;
function publicaIndice(){
  clearTimeout(_idxT);
  _idxT=setTimeout(()=>{
    try{
      const m={};
      DATOS.forEach(d=>{
        const k=String(d.llave||d.radicado||'').replace(/\D/g,''); const f=d.fEfe||d.fSol; if(!k||!f||isNaN(f)) return;
        m[k]={rad:String(d.radicado||k), desde:clave(f), dia:d.dia??null, cuenta:d.cuenta||'', solicitante:d.solicitante||'', gestor:d.respEq||d.responsable||'',
          tramites:(d.tramites||[]).join(' · '), medio:d.medio||'', procesos:(d.procesos||[]).filter(p=>tramiteAdmitido(p.codTram)).map(p=>({n:String(p.numero||''),t:p.tramite||''})),
          pendientes:pendientesAuto(d), nota:marcaDe(d).nota||''};
      });
      const top=window.top||window; top.__adRadIndex={v:Date.now(),m};
      try{ top.dispatchEvent(new CustomEvent(SG.IDX_EVENTO)); }catch(e){}
    }catch(e){ /* sin shell */ }
  },400);
}
let _segT=0;
const segCambio=()=>{ _segCache=null; clearTimeout(_segT); _segT=setTimeout(()=>{ try{ if(document.getElementById('tRad')) pintaRadicados(); }catch(e){} },40); };
window.addEventListener(SG.EVENTO_CAMBIO,segCambio);
try{ if(window.parent&&window.parent!==window) window.parent.addEventListener(SG.EVENTO_CAMBIO,segCambio); }catch(e){}

/* ===== v41 · Calendario v40 (módulo aparte) en ventana flotante =====
   Abre modules/calendario.html en un iframe sobre el Cuadro de Mando.
   Pasa el firmante (?u=) para que cada usuario tenga su propia agenda. */
function abreCalendario(op){
  /* v71: si está dentro del Asistente, el calendario se abre en la ventana global del shell */
  try{ if(window.parent&&window.parent!==window&&window.parent.__adCalendario){ window.parent.__adCalendario.abrir(false,op&&op.rad?op:undefined); return; } }catch(e){}
  let ov=document.getElementById('calFlot');
  if(!ov){
    ov=document.createElement('div'); ov.id='calFlot';
    ov.innerHTML='<div class="calFlotBox" role="dialog" aria-modal="true" aria-label="Calendario">'+
      '<button type="button" class="calFlotX" aria-label="Cerrar calendario" title="Cerrar (Esc)">×</button>'+
      '<iframe title="Calendario"></iframe></div>';
    document.body.appendChild(ov);
    const st=document.createElement('style');
    st.textContent=
      '#calFlot{position:fixed;inset:0;z-index:9000;display:none;place-items:center;padding:12px;'+
        'background:rgba(14,24,40,.42);backdrop-filter:blur(3px)}'+
      '#calFlot.on{display:grid}'+
      '#calFlot .calFlotBox{position:relative;width:min(1240px,94vw);height:min(840px,90vh);border-radius:16px;overflow:hidden;'+
        'background:var(--m2-soft,#F4F7FB);box-shadow:0 30px 70px -20px rgba(10,30,60,.55)}'+
      'html[data-theme="dark"] #calFlot .calFlotBox{background:#0E141E}'+
      '#calFlot iframe{width:100%;height:100%;border:0;display:block}'+
      '#calFlot .calFlotX{position:absolute;top:8px;right:10px;z-index:2;width:30px;height:30px;border-radius:50%;'+
        'border:1px solid rgba(120,140,170,.35);background:rgba(255,255,255,.85);color:#1B2433;font-size:18px;line-height:1;cursor:pointer}'+
      '#calFlot .calFlotX:hover{background:#C8102E;color:#fff;border-color:#C8102E}';
    document.head.appendChild(st);
    const cerrar=()=>ov.classList.remove('on');
    ov.querySelector('.calFlotX').onclick=cerrar;
    ov.addEventListener('mousedown',e=>{ if(e.target===ov) cerrar(); });
    window.addEventListener('message',e=>{ if(e.data&&e.data.tipo==='essa-cal-cerrar') cerrar(); });
    document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&ov.classList.contains('on')) cerrar(); });
  }
  const fr=ov.querySelector('iframe');
  const src=new URL('calendario.html?u='+encodeURIComponent(NOMBRE_FIRMANTE||''),location.href).href;
  if(fr.src!==src) fr.src=src;
  ov.classList.add('on');
  setTimeout(()=>{ try{ fr.contentWindow.focus(); }catch(e){} },60);
}
window.addEventListener('ad-cuadro-tool',e=>{
  const a=e&&e.detail&&e.detail.action;
  if(a==='mat') abreHerr('mat');
  else if(a==='ciiu') abreHerr('ciiu');
  else if(a==='cal') abreCalendario();   /* v41: calendario v40 en ventana flotante */
  else if(a==='rev') abrirRev();
});
const LS_CONS='essa_consultas';
let CONS=SANEA.cons(lsGet(LS_CONS,{}));
const guardaCons=()=>lsSet(LS_CONS,CONS);
if(!appDataGet('essa_mig_cons_act')){
  Object.keys(MARCAS).forEach(k=>{ if(MARCAS[k]&&MARCAS[k].nota){ CONS[k]=CONS[k]||{}; if(!CONS[k].ev) CONS[k].act=1; } });
  Object.keys(CONS).forEach(k=>{ if(CONS[k]&&CONS[k].obs&&!CONS[k].ev) CONS[k].act=1; });
  lsSet(LS_CONS,CONS); try{ appDataSet('essa_mig_cons_act','1'); }catch(e){}
}
function fotoCons(d){
  return {r:d.radicado, fr:d.fSol?clave(d.fSol):'', fv:d.fVto?clave(d.fVto):'', cta:d.cuenta||'', pr:d.procesos.map(p=>p.numero),
    cont:d.contenido||'', dia:d.dia||null, sol:d.solicitante||'', tram:(d.tramites||[]).join(' · '), resp:d.respEq||d.responsable||''};
}
function normFoto(f,k){
  f=(f&&typeof f==='object'&&!Array.isArray(f))?f:{};
  const s=v=>v==null?'':String(v);
  return {r:s(f.r||k), fr:s(f.fr), fv:s(f.fv), cta:s(f.cta), pr:Array.isArray(f.pr)?f.pr.map(s).filter(Boolean):[],
    cont:s(f.cont), dia:f.dia==null?null:f.dia, sol:s(f.sol), tram:s(f.tram), resp:s(f.resp)};
}
function mezclaFoto(vieja,nueva){
  const o=Object.assign({},vieja||{});
  Object.keys(nueva||{}).forEach(k=>{ const v=nueva[k]; if(v!==''&&v!=null&&!(Array.isArray(v)&&!v.length)) o[k]=v; });
  return o;
}
function refrescaFotosCons(){
  const por=new Map(); (ALLRAD.length?ALLRAD:DATOS).forEach(d=>por.set(claveR(d),d));
  const histPorRad={}; Object.values(typeof HIST==='object'&&HIST?HIST:{}).forEach(e=>{ if(e&&e.r) histPorRad[soloNum(e.r)]=e; });
  let cambio=false;
  Object.keys(CONS).forEach(k=>{ const c=CONS[k]; if(!c||typeof c!=='object') return;
    const d=por.get(k); let f=normFoto(c.f,k);
    if(d) f=mezclaFoto(f,fotoCons(d));
    const he=histPorRad[soloNum(f.r||k)]||(f.pr||[]).map(p=>HIST&&HIST[p]).find(Boolean);
    if(he) f=mezclaFoto({fr:he.fr,fv:he.fv,cta:he.c,pr:[he.p],r:he.r},f);
    f=normFoto(f,k);
    if(JSON.stringify(f)!==JSON.stringify(c.f||{})){ c.f=f; cambio=true; } });
  if(cambio) guardaCons();
}
function listaCons(){
  const out=[], vistos=new Set();
  DATOS.forEach(d=>{ const k=claveR(d), c=CONS[k]||{};
    if(c.act && !c.ev){ vistos.add(k); out.push({k,d,f:normFoto(mezclaFoto(c.f,fotoCons(d)),k)}); } });
  Object.keys(CONS).forEach(k=>{ const c=CONS[k]; if(!c||typeof c!=='object'||vistos.has(k)||c.ev||!c.act) return;
    out.push({k,d:null,f:normFoto(c.f,k)}); });
  return out;
}
/* Orden de «Consultas» y «Consultas anteriores».
   El primer clic ordena de forma descendente y el segundo invierte. Los radicados,
   cuentas, procesos y días se comparan como números (no alfabéticamente), y el
   orden se aplica a todos los registros, no solo a la página visible. */
const ORD_CONS={col:null,desc:true};
const ORD_CONS_ANT={col:null,desc:true};
const CONS_COLS_ACT=[{i:1,k:'rad',t:'Radicado'},{i:2,k:'cta',t:'Cuenta'},{i:3,k:'proc',t:'Proceso(s)'},{i:4,k:'dia',t:'Día'}];
const CONS_COLS_ANT=[{i:0,k:'rad',t:'Radicado'},{i:2,k:'cta',t:'Cuenta'},{i:3,k:'proc',t:'Proceso(s)'},{i:4,k:'dia',t:'Día'}];
function consValor(fila,col){
  if(col==='rad')return fila.f.r;
  if(col==='cta')return fila.f.cta;
  if(col==='proc')return fila.f.pr;
  if(col==='dia')return (fila.d&&fila.d.dia!=null)?fila.d.dia:(fila.f.dia!=null?fila.f.dia:null);
  return '';
}
function cmpConsId(a,b){
  const da=String(a==null?'':a).replace(/\D/g,''), db=String(b==null?'':b).replace(/\D/g,'');
  if(da&&db){
    if(da.length!==db.length)return da.length-db.length;
    return da<db?-1:da>db?1:0;
  }
  return String(a==null?'':a).localeCompare(String(b==null?'':b),'es',{numeric:true,sensitivity:'base'});
}
function cmpConsProc(a,b){
  const A=(Array.isArray(a)?a:[]).flatMap(v=>String(v).match(/\d+/g)||[]);
  const B=(Array.isArray(b)?b:[]).flatMap(v=>String(v).match(/\d+/g)||[]);
  for(let i=0;i<Math.max(A.length,B.length);i++){
    if(A[i]==null)return -1;
    if(B[i]==null)return 1;
    const c=cmpConsId(A[i],B[i]);if(c)return c;
  }
  return 0;
}
function ordenaConsFilas(filas,estado){
  if(!estado.col)return filas;
  const desc=estado.desc;
  filas.sort((a,b)=>{
    let c=0;
    if(estado.col==='dia'){
      const x=consValor(a,'dia'), y=consValor(b,'dia');
      if(x==null&&y==null)c=0;else if(x==null)c=1;else if(y==null)c=-1;else c=Number(x)-Number(y);
      return desc?-c:c;
    }
    if(estado.col==='proc'){
      const ea=!(a.f.pr&&a.f.pr.length), eb=!(b.f.pr&&b.f.pr.length);
      if(ea!==eb)return ea?1:-1;
      c=cmpConsProc(a.f.pr,b.f.pr);
      return desc?-c:c;
    }
    c=cmpConsId(consValor(a,estado.col),consValor(b,estado.col));
    return desc?-c:c;
  });
  return filas;
}
function habilitaOrdenCons(tabla,estado,cols){
  const ths=[...tabla.querySelectorAll('thead th')];
  cols.forEach(col=>{
    const th=ths[col.i];if(!th)return;
    th.classList.add('thOrdenCons');
    th.textContent=col.t+(estado.col===col.k?(estado.desc?' ▼':' ▲'):'');
    th.title='Ordenar por '+col.t.toLowerCase();
    th.setAttribute('aria-sort',estado.col===col.k?(estado.desc?'descending':'ascending'):'none');
    th.onclick=()=>{
      if(estado.col===col.k)estado.desc=!estado.desc;
      else{estado.col=col.k;estado.desc=true;}
      if(tabla.id==='tCons')pintaCons();else pintaConsAnt();
    };
  });
}
function pintaCons(){
  const tb=$('tCons').querySelector('tbody'), L=ordenaConsFilas(listaCons(),ORD_CONS);
  $('consSub').textContent=L.length+' consulta(s) activa(s) · se guardan en este equipo';
  tb.innerHTML=L.length?L.map((x,i)=>{ const mk=MARCAS[x.k]||{}, col=mk.color||'', c=CONS[x.k]||{}, f=x.f;
    return '<tr class="'+(col?'marcada':'')+'"'+(col?' style="--mk:'+col+';--mkbg:'+rgba(col,.13)+';--mkbg2:'+rgba(col,.22)+'"':'')+'>'+
      '<td>'+(x.d?'<span class="dot'+(col?'':' vacio')+'" data-cc="'+i+'"'+(col?' style="background:'+col+';border-color:'+col+'"':'')+'></span>':'')+'</td>'+
      '<td class="rad">'+esc(f.r)+'</td><td>'+esc(f.cta||'—')+'</td>'+
      '<td>'+((f.pr||[]).length?f.pr.map(p=>'<span class="procHL">'+esc(p)+'</span>').join(' '):'<span class="sp">Sin proceso en SAC</span>')+'</td>'+
      (()=>{const dia=(x.d&&x.d.dia!=null)?x.d.dia:(f.dia!=null?f.dia:null);return '<td>'+(dia!=null?'Día '+dia:'<span class="sp">—</span>')+'</td>';})()+
      '<td><div class="txtLargo">'+(f.cont?esc(f.cont):'<span class="sp">Sin contenido en Mercurio</span>')+'</div></td>'+
      '<td data-cx="'+i+'|n">'+celdaTxt(mk.nota||'',false,'Qué se debe consultar…')+'</td>'+
      '<td data-cx="'+i+'|o">'+celdaTxt(c.obs||'',false,'Respuesta u observación del profesional…')+'</td>'+
      '<td style="text-align:center"><label class="chkEvLbl"><input type="checkbox" class="chkEv" data-ce="'+i+'"> Evacuar</label><br>'+
        '<button class="btnQuitar" data-cq="'+i+'" title="Advertencia: la consulta y las observaciones del profesional se eliminarán completamente y ya no las volverás a ver (no pasan a Consultas anteriores).">'+
        '<span class="icoAdv">'+M2I(M2P.warn)+'</span> Quitar</button></td></tr>'; }).join('')
    :'<tr><td colspan="9" class="vacio">No hay consultas activas. En «Radicados del día» abre la nota de un radicado y pulsa «Agregar a consultas».</td></tr>';
  const valor=(k,t)=>t==='n'?((MARCAS[k]||{}).nota||''):((CONS[k]||{}).obs||'');
  const guardaVal=(x,t,v)=>{ const k=x.k;
    if(t==='n'){ MARCAS[k]=MARCAS[k]||{}; if(v) MARCAS[k].nota=v; else delete MARCAS[k].nota;
      if(!MARCAS[k].color&&!MARCAS[k].nota) delete MARCAS[k]; guardaMarcas(); render(); }
    else { CONS[k]=CONS[k]||{}; if(v) CONS[k].obs=v; else delete CONS[k].obs; CONS[k].f=x.f; guardaCons(); } };
  const ph={n:'Qué se debe consultar…',o:'Respuesta u observación del profesional…'};
  const activar=td=>{ const [i,t]=td.dataset.cx.split('|'), x=L[+i];
    td.querySelectorAll('[data-xed]').forEach(b=>b.onclick=()=>{ td.innerHTML=celdaTxt(valor(x.k,t),true,ph[t]); activar(td);
      const ta=td.querySelector('textarea'); ta.focus(); ta.setSelectionRange(ta.value.length,ta.value.length); });
    const ta=td.querySelector('textarea'); if(!ta) return;
    const crece=()=>{ ta.style.height='auto'; ta.style.height=(ta.scrollHeight+2)+'px'; };
    ta.addEventListener('input',crece); crece();
    td.querySelector('[data-xg]').onclick=()=>{ const v=ta.value.trim(); guardaVal(x,t,v);
      if(!valor(x.k,'n')&&!valor(x.k,'o')){ pintaCons(); return; }
      td.innerHTML=celdaTxt(v,false,ph[t]); activar(td); };
    td.querySelector('[data-xcan]').onclick=()=>{ td.innerHTML=celdaTxt(valor(x.k,t),false,ph[t]); activar(td); };
  };
  tb.querySelectorAll('[data-cx]').forEach(activar);
  tb.querySelectorAll('[data-cq]').forEach(b=>b.onclick=()=>{ const x=L[+b.dataset.cq];
    confirmar('Quitar consulta','¿Quitar el radicado <b>'+esc(x.f.r)+'</b> de la lista de consultas? Se borran las observaciones del profesional '+
      'y <b>no</b> pasa a «Consultas anteriores». Su nota se conserva como recordatorio en «Radicados del día».',
      ()=>{ delete CONS[x.k]; guardaCons(); pintaRadicados(); pintaCons(); },
      ()=>{}); });
  tb.querySelectorAll('[data-cc]').forEach(el=>el.onclick=e=>{ e.stopPropagation(); paleta(el,L[+el.dataset.cc].d); });
  tb.querySelectorAll('.chkEvLbl').forEach(l=>l.onclick=e=>e.stopPropagation());
  tb.querySelectorAll('[data-ce]').forEach(ch=>ch.onchange=()=>{ const x=L[+ch.dataset.ce];
    confirmar('Evacuar consulta','¿Confirmas que la consulta del radicado <b>'+esc(x.f.r)+'</b> ya fue atendida? '+
      'Pasará a «Consultas anteriores». El radicado <b>sigue</b> en el cuadro de mando.',
      ()=>{ const k=x.k, n=(MARCAS[k]||{}).nota||'', o=(CONS[k]||{}).obs||'';
        CONS[k]=Object.assign(CONS[k]||{},{ev:clave(HOY),f:mezclaFoto((CONS[k]||{}).f,x.f),cons:n,obs:o}); guardaCons(); pintaCons(); },
      ()=>{ ch.checked=false; }); });
  habilitaOrdenCons($('tCons'),ORD_CONS,CONS_COLS_ACT);
}
function confirmar(tit,html,si,no){
  $('confTit').textContent=tit; $('confTxt').innerHTML=html;
  confPersonaliza({tone:'warn',icon:'warn'});
  CONF_NO=no; CONF_OK=si; abreConf('no');
}
function consAntTexto(k){
  const c=CONS[k]||{}, f=normFoto(c.f,k), d=DATOS.find(x=>claveR(x)===k);
  const fr=f.fr||(d&&d.fSol?clave(d.fSol):''), cons=c.cons||(MARCAS[k]||{}).nota||'';
  return sinTilde([f.r,f.cta,(f.pr||[]).join(' '),f.cont,cons,c.obs||'',fr].join(' '));
}
function pintaConsAnt(){
  const tb=$('tConsAnt').querySelector('tbody');
  const q=sinTilde($('consAntQ').value.trim());
  const todas=Object.keys(CONS).filter(k=>CONS[k]&&typeof CONS[k]==='object'&&CONS[k].ev)
    .sort((a,b)=>String(CONS[b].ev).localeCompare(String(CONS[a].ev)));
  const filas=ordenaConsFilas((q?todas.filter(k=>consAntTexto(k).includes(q)):todas)
    .map(k=>({k,c:CONS[k],f:normFoto(CONS[k].f,k),d:null})),ORD_CONS_ANT);
  $('consAntSub').textContent=todas.length+' consulta(s) atendida(s) · solo lectura'+(q?' · '+filas.length+' coincidencia(s)':'');
  tb.innerHTML=filas.length?filas.map(({k,c,f})=>{
    const d=DATOS.find(x=>claveR(x)===k), fr=f.fr||(d&&d.fSol?clave(d.fSol):''), cons=c.cons||(MARCAS[k]||{}).nota||'';
    return '<tr><td class="rad">'+esc(f.r)+'</td><td>'+(fr?fr.split('-').reverse().join('/'):'—')+'</td><td>'+esc(f.cta||'—')+'</td>'+
      '<td>'+((f.pr||[]).length?f.pr.map(p=>'<span class="procHL">'+esc(p)+'</span>').join(' '):'<span class="sp">Sin proceso</span>')+'</td>'+
      '<td>'+(f.dia!=null?'Día '+f.dia:'<span class="sp">—</span>')+'</td>'+
      '<td><div class="txtLargo">'+(f.cont?esc(f.cont):'<span class="sp">—</span>')+'</div></td>'+
      '<td><div class="roTxt">'+esc(cons||'—')+'</div></td>'+
      '<td><div class="roTxt">'+esc(c.obs||'—')+'</div></td>'+
      '<td>'+String(c.ev).split('-').reverse().join('/')+'</td>'+
      '<td class="accAnt"><button class="btnFila" data-back="'+esc(k)+'" type="button">'+m2i('undo')+'Reactivar consulta</button>'+
        '<button class="btnElim" data-del="'+esc(k)+'" title="Advertencia: la consulta se eliminará completamente y ya no la volverás a ver.">'+
        '<span class="icoAdv">'+M2I(M2P.warn)+'</span> Eliminar</button></td></tr>'; }).join('')
    :'<tr><td colspan="10" class="vacio">'+(q?'No hay consultas anteriores que coincidan con la búsqueda.':'No hay consultas anteriores.')+'</td></tr>';
  tb.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{ const k=b.dataset.del, f=(CONS[k]||{}).f||{};
    confirmar('Eliminar consulta','<span class="icoAdv">'+M2I(M2P.warn)+'</span> La consulta del radicado <b>'+esc(f.r||k)+'</b> se <b>eliminará completamente</b> '+
      'de Consultas anteriores y ya no la volverás a ver. Esta acción no se puede deshacer.',
      ()=>{ delete CONS[k]; guardaCons(); pintaConsAnt(); },()=>{}); });
  tb.querySelectorAll('[data-back]').forEach(b=>b.onclick=()=>{ const k=b.dataset.back, c=CONS[k];
    if(c.cons && !(MARCAS[k]||{}).nota){ MARCAS[k]=MARCAS[k]||{}; MARCAS[k].nota=c.cons; guardaMarcas(); }
    delete c.ev; delete c.cons; c.act=1; guardaCons(); pintaConsAnt(); render(); });
  habilitaOrdenCons($('tConsAnt'),ORD_CONS_ANT,CONS_COLS_ANT);
}
$('consAntQ').addEventListener('input',pintaConsAnt);
$('consAntQLimp').onclick=()=>{ $('consAntQ').value=''; pintaConsAnt(); $('consAntQ').focus(); };
$('btnCons').onclick=()=>{ if(!DATOS.length&&!Object.keys(CONS).length){ alert('Primero carga los archivos.'); return; } pintaCons(); $('mCons').classList.add('on'); };
$('consIrAnt').onclick=()=>{ $('mCons').classList.remove('on'); pintaConsAnt(); $('mConsAnt').classList.add('on'); };
$('consX').onclick=()=>$('mCons').classList.remove('on');
$('consAntX').onclick=()=>$('mConsAnt').classList.remove('on');
$('consVolver').onclick=()=>{ $('mConsAnt').classList.remove('on'); pintaCons(); $('mCons').classList.add('on'); };
['mCons','mConsAnt'].forEach(id=>$(id).onclick=e=>{ if(e.target===$(id)) $(id).classList.remove('on'); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ $('mCons').classList.remove('on'); $('mConsAnt').classList.remove('on'); } });
const RETENER={evac:45, marcaColor:45, expediente:120, ajuste:60, consAnt:365, cal:730};
function edadDias(f){ if(!f) return 0; const p=String(f).split('-'); return difDias(HOY,new Date(+p[0],+p[1]-1,+p[2])); }
function mantenimiento(manual){
  if(!CRUDO.sac.length || !CRUDO.mer.length){ if(manual) alert('Carga los dos archivos (SAC y Mercurio) antes de ejecutar el mantenimiento.'); return null; }
  const hoy=clave(HOY), rad=new Set(ALLRAD.map(claveR)), proc=new Set(ALLPROC.map(x=>x.p.numero));
  const r={evac:0,marcas:0,exp:0,aju:0,cons:0,cal:0,pla:0};
  const pasa=(obj,presente,dias,cont,proteger)=>{ Object.keys(obj).forEach(k=>{ const e=obj[k];
    if(e===null||typeof e!=='object'){ if(!presente(k)){ delete obj[k]; r[cont]++; } return; }
    if(presente(k)){ e.vis=hoy; return; }
    if(!e.vis){ e.vis=hoy; return; }
    if(proteger&&proteger(k,e)) return;
    if(edadDias(e.vis)>dias){ delete obj[k]; r[cont]++; } }); };
  pasa(EVAC,k=>rad.has(k),RETENER.evac,'evac');
  pasa(MARCAS,k=>rad.has(k),RETENER.marcaColor,'marcas',(k,e)=>!!e.nota);
  pasa(EXP,k=>proc.has(k),RETENER.expediente,'exp',(k,e)=>!!e.n||!!e.ev);
  Object.keys(AJUSTES).forEach(k=>{ if(!rad.has(k) && edadDias(AJUSTES[k])>RETENER.ajuste){ delete AJUSTES[k]; r.aju++; } });
  if(manual){
    Object.keys(PLAZOS).forEach(k=>{ if(!rad.has(k)){ delete PLAZOS[k]; r.pla++; } });
    guardaPlazos();
  }
  [CAL].concat(Object.values(CAL.u||{})).forEach(b=>{ if(!b||!b.notas) return;
    Object.keys(b.notas).forEach(k=>{ if(edadDias(k)>RETENER.cal){ delete b.notas[k]; r.cal++; } }); });
  guardaEvac(); guardaMarcas(); lsSet(LS_EXP,EXP); guardaAjustes(); guardaCons(); guardaCal();
  try{ appDataSet('essa_mant',hoy); }catch(e){}
  return r;
}
function usoAlmacen(){ if(APPDATA) return APPDATA.getStats().bytes; let n=0; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k.startsWith('essa_')) n+=(localStorage.getItem(k)||'').length*2; } return n; }
function revisaAlmacen(){
  const mb=usoAlmacen()/1048576;
  if(mb>3.5) reportaError('Los datos guardados ocupan '+mb.toFixed(1)+' MB de ~5 MB. Exporta un respaldo y ejecuta el mantenimiento');
}
const LS_CAL='essa_calendario';
let CAL=SANEA.cal(lsGet(LS_CAL,{notas:{},cumple:{}}));
if(typeof CAL.u!=='object'||!CAL.u||Array.isArray(CAL.u)) CAL.u={};
const guardaCal=()=>lsSet(LS_CAL,CAL);
const calDueno=()=>canonNombre(NOMBRE_FIRMANTE||'')||'__sin_perfil';
const calNombre=()=>NOMBRE_FIRMANTE||'Sin perfil configurado';
function calU(){
  const k=calDueno();
  if(!_esObj(CAL.u[k])) CAL.u[k]={notas:{},cumple:{}};
  const b=CAL.u[k]; b.notas=b.notas||{}; b.cumple=b.cumple||{};
  if(k!=='__sin_perfil' && (Object.keys(CAL.notas).length||Object.keys(CAL.cumple).length)){
    Object.entries(CAL.notas).forEach(([d,L])=>{ b.notas[d]=(b.notas[d]||[]).concat(L||[]); });
    Object.entries(CAL.cumple).forEach(([d,L])=>{ b.cumple[d]=(b.cumple[d]||[]).concat(L||[]); });
    CAL.notas={}; CAL.cumple={}; guardaCal();
  }
  return b;
}
function nombresFestivos(y){
  const P=pascua(y), L=[[new Date(y,0,1),'Año Nuevo'],[aLunes(new Date(y,0,6)),'Reyes Magos'],[aLunes(new Date(y,2,19)),'San José'],
    [addD(P,-3),'Jueves Santo'],[addD(P,-2),'Viernes Santo'],[new Date(y,4,1),'Día del Trabajo'],[aLunes(addD(P,39)),'Ascensión'],
    [aLunes(addD(P,60)),'Corpus Christi'],[aLunes(addD(P,68)),'Sagrado Corazón'],[aLunes(new Date(y,5,29)),'San Pedro y San Pablo'],
    [new Date(y,6,20),'Independencia'],[new Date(y,7,7),'Batalla de Boyacá'],[aLunes(new Date(y,7,15)),'Asunción'],
    [aLunes(new Date(y,9,12)),'Día de la Raza'],[aLunes(new Date(y,10,1)),'Todos los Santos'],[aLunes(new Date(y,10,11)),'Indep. de Cartagena'],
    [new Date(y,11,8),'Inmaculada Concepción'],[new Date(y,11,25),'Navidad']];
  const m={}; L.forEach(([d,n])=>m[clave(d)]=(m[clave(d)]?m[clave(d)]+' · ':'')+n); return m;
}
let CAL_MES=new Date(HOY.getFullYear(),HOY.getMonth(),1), CAL_SEL=new Date(HOY);
function pintaCal(){
  const y=CAL_MES.getFullYear(), mo=CAL_MES.getMonth(), fn=Object.assign({},nombresFestivos(y-1),nombresFestivos(y),nombresFestivos(y+1));
  $('calMes').textContent=CAL_MES.toLocaleDateString('es-CO',{month:'long',year:'numeric'});
  const ini=addD(CAL_MES,-((CAL_MES.getDay()+6)%7));
  let html=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'].map((d,i)=>'<div class="calH'+(i===6?' dom':'')+'">'+d+'</div>').join('');
  for(let i=0;i<42;i++){ const d=addD(ini,i), k=clave(d), md=k.slice(5), w=d.getDay();
    if(i>=35 && d.getMonth()!==mo) break;
    const cls=['calD']; if(d.getMonth()!==mo) cls.push('otro'); if(w===0) cls.push('dom'); if(w===6) cls.push('sab');
    if(fn[k]) cls.push('fes'); if(k===clave(HOY)) cls.push('hoy'); if(k===clave(CAL_SEL)) cls.push('sel');
    const U=calU(), ns=U.notas[k]||[], cs=U.cumple[md]||[];
    html+='<div class="'+cls.join(' ')+'" data-k="'+k+'"><span class="n">'+d.getDate()+'</span>'+
      (fn[k]?'<span class="fesN">'+esc(fn[k])+'</span>':'')+
      cs.map(c=>'<span class="it">'+m2i('cake')+esc(c)+'</span>').join('')+
      ns.map(n=>'<span class="it">'+m2i('edit')+esc(n)+'</span>').join('')+'</div>'; }
  $('calGrid').innerHTML=html;
  $('calGrid').querySelectorAll('.calD').forEach(el=>el.onclick=()=>{ const p=el.dataset.k.split('-');
    CAL_SEL=new Date(+p[0],+p[1]-1,+p[2]); if(CAL_SEL.getMonth()!==mo) CAL_MES=new Date(CAL_SEL.getFullYear(),CAL_SEL.getMonth(),1); pintaCal(); });
  pintaCalPanel(fn);
}
function pintaCalPanel(fn){
  const d=CAL_SEL, k=clave(d), md=k.slice(5), w=d.getDay();
  const tipo=fn[k]?['Festivo: '+fn[k],'tagFes']:w===0?['Domingo','tagDom']:w===6?['Sábado','tagSab']:['Día hábil','tagHab'];
  const U=calU(), ns=U.notas[k]||[], cs=U.cumple[md]||[];
  $('calPanel').innerHTML='<div class="calDueno">'+m2i('lock')+' Notas personales de <b>'+esc(calNombre())+'</b></div><h5>'+d.toLocaleDateString('es-CO',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'</h5>'+
    '<span class="tag '+tipo[1]+'">'+esc(tipo[0])+'</span>'+
    '<ul>'+cs.map((c,i)=>'<li>'+m2i('cake')+'<span>'+esc(c)+' <i class="sp">(cada año)</i></span><b data-dc="'+i+'" title="Eliminar">×</b></li>').join('')+
    ns.map((n,i)=>'<li>'+m2i('edit')+'<span>'+esc(n)+'</span><b data-dn="'+i+'" title="Eliminar">×</b></li>').join('')+
    (!cs.length&&!ns.length?'<li class="calVacio">Sin notas para este día.</li>':'')+'</ul>'+
    '<textarea id="calTxt" placeholder="Escribe una nota o el nombre de quien cumple años…"></textarea>'+
    '<div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn mini" id="calAddN" type="button">'+m2i('edit')+'Agregar nota</button>'+
    '<button class="btn sec mini" id="calAddC" type="button">'+m2i('cake')+'Agregar cumpleaños</button></div>';
  const add=t=>{ const v=$('calTxt').value.trim(); if(!v) return;
    if(t==='n'){ (U.notas[k]=U.notas[k]||[]).push(v); } else { (U.cumple[md]=U.cumple[md]||[]).push(v); }
    guardaCal(); pintaCal(); };
  $('calAddN').onclick=()=>add('n'); $('calAddC').onclick=()=>add('c');
  $('calPanel').querySelectorAll('[data-dn]').forEach(b=>b.onclick=()=>{ ns.splice(+b.dataset.dn,1); if(!ns.length) delete U.notas[k]; guardaCal(); pintaCal(); });
  $('calPanel').querySelectorAll('[data-dc]').forEach(b=>b.onclick=()=>{ cs.splice(+b.dataset.dc,1); if(!cs.length) delete U.cumple[md]; guardaCal(); pintaCal(); });
}
$('btnCal').onclick=abreCalendario;   /* v41: calendario v40 en ventana flotante */
$('calPrev').onclick=()=>{ CAL_MES=new Date(CAL_MES.getFullYear(),CAL_MES.getMonth()-1,1); pintaCal(); };
$('calNext').onclick=()=>{ CAL_MES=new Date(CAL_MES.getFullYear(),CAL_MES.getMonth()+1,1); pintaCal(); };
$('calHoy').onclick=()=>{ CAL_MES=new Date(HOY.getFullYear(),HOY.getMonth(),1); CAL_SEL=new Date(HOY); pintaCal(); };
$('calX').onclick=()=>$('mCal').classList.remove('on');
$('mCal').onclick=e=>{ if(e.target===$('mCal')) $('mCal').classList.remove('on'); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape') $('mCal').classList.remove('on'); });

function abreHerr(k){
  try {
    if (window.parent && window.parent !== window) {
      window.parent.dispatchEvent(new CustomEvent('ad-open-consulta', { detail: { id: k } }));
      return;
    }
  } catch (e) {}
  /* Sin shell (Cuadro abierto por separado): se abre la consulta en una pestaña nueva. */
  const u = new URL('../consultas/' + (k === 'mat' ? 'matrices' : 'ciiu') + '.html', document.baseURI).href;
  window.open(u, '_blank');
}
$('btnConsMat').onclick=()=>abreHerr('mat');
$('btnConsCiiu').onclick=()=>abreHerr('ciiu');

function ejecutarMantenimientoManual(){
  const antes=usoAlmacen(), r=mantenimiento(true);
  if(!r) return {ok:false, reason:'sin-datos'};
  poblarColores(); refrescaEvac();
  return {ok:true, r, antes, despues:usoAlmacen()};
}
if(window.AD && AD.registerMaintenance) AD.registerMaintenance(ejecutarMantenimientoManual);
function revisaDia(){ const h=new Date(); h.setHours(0,0,0,0);
  if(clave(h)!==clave(HOY)) reportaError('Cambió el día ('+h.toLocaleDateString('es-CO')+'). Recarga el Asistente Documental para recalcular los días hábiles'); }
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) revisaDia(); });
setInterval(revisaDia,10*60*1000);
render=seguro(render,'Cuadro principal');
pintaRadicados=seguro(pintaRadicados,'Radicados del día');
pintaTablaCancel=seguro(pintaTablaCancel,'Cancelar / No cancelar');
verDetalle=seguro(verDetalle,'Detalle del radicado');
pintaRec=seguro(pintaRec,'Rutas');
pintaRol=seguro(pintaRol,'Usuarios de la ruta');
pintaTip=seguro(pintaTip,'Tipologías');
pintaCons=seguro(pintaCons,'Consultas');
pintaConsAnt=seguro(pintaConsAnt,'Consultas anteriores');
pintaHoy=seguro(pintaHoy,'Procesos a cerrar hoy');
pintaRev=seguro(pintaRev,'Seguimiento de revisiones');
abrirRev=seguro(abrirRev,'Seguimiento de revisiones');
pintaCal=seguro(pintaCal,'Calendario');
pintaHist=seguro(pintaHist,'Histórico');
pintaCuenta=seguro(pintaCuenta,'Detalles de la cuenta');
resumenGeneral=seguro(resumenGeneral,'Resumen general');
listaEvac=seguro(listaEvac,'Evacuados');
poblarFiltros=seguro(poblarFiltros,'Filtros');
const LS_HIST='essa_historico';
let HIST=SANEA.hist(lsGet(LS_HIST,{}));
const esFinalizado=r=>['ESTADO_FIN_INICIAL','ESTADO_PROCESO','SUBESTADO'].some(c=>sinTilde(r[c])==='finalizado');
function actualizaHistorico(){
  if(!CRUDO.sac.length) return 0;
  const porRad=new Map(); ALLRAD.forEach(d=>{ const k=soloNum(d.radicado); if(k) porRad.set(k,d); });
  const hoy=clave(HOY); let nuevos=0, cambios=0;
  CRUDO.sac.forEach(r=>{
    const sal=soloNum(r.RADICADO_SALIDA), proc=num(r.NUMERO_PROCESO);
    if(!sal || !proc || !esFinalizado(r)) return;
    const radTxt=num(r.RADICADO_ENTRADA)||'', kR=soloNum(radTxt), d=kR?porRad.get(kR):null;
    const resp=equipoDe(r.NOMBRE_USUARIO_INICIAL_PROCESO)||(d?equipoDe(d.gestor):'');
    if(!resp) return;
    const kM=d?claveR(d):(kR||radTxt), mk=MARCAS[kM]||{}, cs=CONS[kM]||{};
    const fr=parseFecha(r.FECHA_SOLICITUD), fv=parseFecha(r.FECHA_VENCIMIENTO);
    const prev=HIST[proc];
    const e={u:resp, r:radTxt||'—', p:proc, c:num(r.NUMERO_CUENTA)||'', t:num(r.PROCESO)||'',
      fr:fr?clave(fr):'', fv:fv?clave(fv):'', s:sal,
      cl:txt(r.DESCRIPCION_CLASIFICACION), tr:txt(r.TIPO_RESPUESTA),
      n:mk.nota||(prev&&prev.n)||'', o:cs.obs||cs.cons||(prev&&prev.o)||'',
      g:(prev&&prev.g)||hoy};
    if(!prev){ nuevos++; HIST[proc]=e; return; }
    if(JSON.stringify(prev)!==JSON.stringify(e)){ HIST[proc]=e; cambios++; }
  });
  const uAct=usuarioActivo();
  const reg=(d,u,extra)=>{ if(!d||!u) return; const k='R:'+claveR(d), prev=HIST[k]||{}, mk=MARCAS[claveR(d)]||{}, cs=CONS[claveR(d)]||{};
    const e={u, r:d.radicado||'—', p:(d.procesos||[]).map(p=>p.numero).join(', '), c:(d.cuentas||[]).filter(c=>c&&c!=='0').join(', ')||d.cuenta||'',
      t:(d.procesos||[]).map(p=>p.codTram).filter(Boolean).join(', '), tram:(d.tramites||[]).join(' · '),
      fr:d.fSol?clave(d.fSol):(prev.fr||''), fv:d.fVto?clave(d.fVto):(d.fEfe&&fechaVence(d.fEfe)?clave(fechaVence(d.fEfe)):(prev.fv||'')),
      s:'', cl:'', tr:'', n:mk.nota||prev.n||'', o:cs.obs||cs.cons||prev.o||'', g:prev.g||hoy, vb:hoy, ev:prev.ev||''};
    Object.assign(e,extra||{});
    Object.keys(e).forEach(x=>{ if(e[x]===''&&prev[x]) e[x]=prev[x]; });
    if(JSON.stringify(prev)!==JSON.stringify(e)){ if(!HIST[k]) nuevos++; else cambios++; HIST[k]=e; } };
  if(uAct) DATOS.forEach(d=>{ if(d.respEq===uAct && (d.enVentana||d.vencida)) reg(d,uAct); });
  const porClave=new Map(); ALLRAD.forEach(d=>porClave.set(claveR(d),d));
  Object.keys(EVAC).forEach(k=>{ const ev=EVAC[k]; if(!ev) return; const d=porClave.get(k);
    const u=equipoDe(ev.u)||(d&&d.respEq)||''; const f=_fecha(ev.f)||hoy;
    if(d) reg(d,u,{ev:f});
    else if(HIST['R:'+k]&&!HIST['R:'+k].ev){ HIST['R:'+k].ev=f; cambios++; } });
  if(nuevos||cambios) lsSet(LS_HIST,HIST);
  return nuevos;
}
function histEvacuar(regs){ try{ const hoy=clave(HOY), uAct=usuarioActivo();
  regs.forEach(d=>{ if(!d) return; const u=d.respEq||uAct; if(!u) return; const k='R:'+claveR(d), mk=MARCAS[claveR(d)]||{}, cs=CONS[claveR(d)]||{}, prev=HIST[k]||{};
    HIST[k]=Object.assign({},prev,{u, r:d.radicado||'—', p:(d.procesos||[]).map(p=>p.numero).join(', '),
      c:(d.cuentas||[]).filter(c=>c&&c!=='0').join(', ')||d.cuenta||prev.c||'', t:(d.procesos||[]).map(p=>p.codTram).filter(Boolean).join(', '),
      tram:(d.tramites||[]).join(' · '), fr:d.fSol?clave(d.fSol):(prev.fr||''),
      fv:d.fVto?clave(d.fVto):(d.fEfe&&fechaVence(d.fEfe)?clave(fechaVence(d.fEfe)):(prev.fv||'')),
      s:prev.s||'', cl:prev.cl||'', tr:prev.tr||'', n:mk.nota||prev.n||'', o:cs.obs||cs.cons||prev.o||'', g:prev.g||hoy, vb:hoy, ev:hoy}); });
  lsSet(LS_HIST,HIST); }catch(e){ reportaError('Histórico',e); } }
let HIST_VISTA=[];
function filasHist(){
  const proc=[], rad=[];
  Object.keys(HIST).forEach(k=>{ const e=HIST[k]; if(!e) return; (k.indexOf('R:')===0?rad:proc).push(e); });
  const evPorRad={}; rad.forEach(e=>{ if(e.ev) evPorRad[soloNum(e.r)]=e.ev; });
  const conGest=new Set(proc.map(e=>soloNum(e.r)).filter(Boolean));
  const vigentes=new Set(ALLRAD.map(d=>soloNum(d.radicado)));
  return proc.map(e=>Object.assign({},e,{est:'g',ev:e.ev||evPorRad[soloNum(e.r)]||''}))
    .concat(rad.filter(e=>!conGest.has(soloNum(e.r))).map(e=>Object.assign({},e,{est:e.ev?'e':(vigentes.size&&!vigentes.has(soloNum(e.r))?'f':'b')})));
}
const EST_HIST={g:['Gestionado (SAC)','b-v'],e:['Evacuado','b-b'],b:['En bandeja','b-g'],f:['Ya no aparece en los informes','b-a']};
function pintaHist(){
  const uAct=usuarioActivo(), todos=!uAct;
  const q=sinTilde($('histQ').value), qn=q.replace(/\D/g,'');
  let L=filasHist().filter(e=>e&&(todos||canonNombre(e.u)===canonNombre(uAct)));
  if(q) L=L.filter(e=>sinTilde([e.r,e.p,e.c,e.cl,e.tr,e.n,e.o,e.u,e.s,e.tram,EST_HIST[e.est][0]].join(' ')).includes(q)||(qn.length>=4&&[e.r,e.p,e.c,e.s].some(x=>String(x).includes(qn))));
  L.sort((a,b)=>((b.ev||b.fv||'').localeCompare(a.ev||a.fv||''))||(b.fr||'').localeCompare(a.fr||''));
  HIST_VISTA=L;
  const f=s=>s?s.split('-').reverse().join('/'):'—', n=x=>L.filter(e=>e.est===x).length;
  $('histSub').textContent=nfmt(L.length)+' radicado(s) · '+n('g')+' gestionados en SAC · '+n('e')+' evacuados · '+(n('b')+n('f'))+' de bandeja · '+
    (todos?'todo el equipo':uAct)+' · se conservan aunque ya no vengan en los informes';
  $('tHist').querySelector('thead').innerHTML='<tr><th>Radicado</th><th>Proceso</th><th>Cuenta</th><th>F. radicación</th><th>F. vencimiento</th>'+
    '<th>Estado</th><th>Evacuado el</th><th>Radicado salida</th><th>Cierre</th><th>Notas</th>'+(todos?'<th>Responsable</th>':'')+'</tr>';
  $('tHist').querySelector('tbody').innerHTML=L.length?L.map(e=>'<tr><td class="rad">'+esc(e.r)+'</td>'+
    '<td>'+(e.p?String(e.p).split(', ').map(p=>'<span class="procHL">'+esc(p)+'</span>').join(' '):'<span class="sp">Sin proceso</span>')+(e.t?' <span class="sp">'+esc(e.t)+'</span>':'')+'</td>'+
    '<td>'+esc(e.c||'—')+'</td><td>'+f(e.fr)+'</td><td>'+f(e.fv)+'</td>'+
    '<td><span class="badge '+EST_HIST[e.est][1]+'">'+EST_HIST[e.est][0]+'</span></td><td>'+f(e.ev)+'</td><td>'+esc(e.s||'—')+'</td>'+
    '<td><div class="cierreH"><b>'+esc(e.cl||'—')+'</b><span>'+esc(e.tr||'')+'</span></div></td>'+
    '<td>'+(e.n||e.o?'<div class="roTxt">'+(e.n?esc(e.n):'')+(e.o?(e.n?'<hr>':'')+'<i>'+esc(e.o)+'</i>':'')+'</div>':'<span class="sp">—</span>')+'</td>'+
    (todos?'<td>'+esc(e.u)+'</td>':'')+'</tr>').join('')
    :'<tr><td colspan="11" class="vacio">Aún no hay radicados registrados para este usuario.</td></tr>';
  ordenable($('tHist'));
}
$('histQ').addEventListener('input',()=>pintaHist());
$('histX').onclick=()=>$('mHist').classList.remove('on');
$('mHist').onclick=e=>{ if(e.target===$('mHist')) $('mHist').classList.remove('on'); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape') $('mHist').classList.remove('on'); });
$('histExp').onclick=()=>{ if(!HIST_VISTA.length) return alert('No hay datos para exportar.');
  const f=s=>s?s.split('-').reverse().join('/'):'';
  XLSXW.descargar('historico_pqrs.xlsx',[{nombre:'Histórico',filas:[['Radicado','Proceso','Trámite','Cuenta','F. radicación','F. vencimiento','Estado','Evacuado el','Radicado salida',
    'Clasificación','Tipo respuesta','Nota','Observación profesional','Responsable']].concat(HIST_VISTA.map(e=>[e.r,e.p,e.t,e.c,f(e.fr),f(e.fv),EST_HIST[e.est][0],f(e.ev),e.s,e.cl,e.tr,e.n,e.o,e.u]))}]); };
const CTA_FICHAS=[
  {t:'Datos básicos del suscriptor',d:'Identificación, contacto y ubicación',ic:M2I(M2P.user),c:[['Número de cuenta','NUMERO_CUENTA'],['Suscriptor','NOMBRE_SUSCRIPTOR'],['Cédula o NIT','CEDULA_SUSCRIPTOR'],
    ['Teléfono','TELEFONO_SUSCRIPTOR'],['Celular','CELULAR_SUSCRIPTOR'],['Dirección de la cuenta','DIRECCION_SUSCRIPTOR'],
    ['Municipio','MUNICIPIO_SUSCRIPTOR'],['Barrio','BARRIO_SUSCRIPTOR'],['Departamento','DEPTO_SUSCRIPTOR'],['Zona','ZONA_SUSCRIPTOR']]},
  {t:'Datos de facturación',d:'Tarifa, servicio y valores de la cuenta',ic:M2I(M2P.receipt),c:[['Tarifa','TARIFA'],['Ciclo','CICLO'],['Área','AREA'],['Clase de servicio','CLASE_SERVICIO'],
    ['Estrato','ESTRATO'],['Estado del cliente','ESTADO_CLIENTE'],['Medida de tensión','MEDIDA_TENSION'],['Última factura','NUMERO_FACTURA'],
    ['Periodo de factura','PERIODO_FACTURA'],['Valor congelado (cuenta)','VALOR_CONGELADO_CUENTA'],['Valor reclamado (cuenta)','VALOR_RECLAMADO_CUENTA']]},
  {t:'Datos técnicos',d:'Circuito, transformador y medidor',ic:M2I(M2P.bolt),c:[['Circuito','CIRCUITO'],['Nombre del circuito','NOMBRE_CIRCUITO'],['Transformador','ID_TRAFO'],
    ['Propiedad del transformador','PROPIEDAD_TRAFO'],['Número de medidor','NUMERO_MEDIDOR'],['Marca de medidor','MARCA_MEDIDOR'],
    ['Tipo de medidor','TIPO_MEDIDOR'],['Factor de multiplicación','FACTOR_MULTIPLICACION'],['Estado del medidor','ESTADO_MEDIDOR']]}];
const MONEDA=new Set(['VALOR_CONGELADO_CUENTA','VALOR_RECLAMADO_CUENTA']);
const CTA_NIVEL={NOMBRE_SUSCRIPTOR:' t1',NUMERO_CUENTA:' acc'};
function datosCuenta(cta){
  const L=CRUDO.sac.filter(r=>num(r.NUMERO_CUENTA)===cta);
  if(!L.length) return null;
  L.sort((a,b)=>((parseFecha(b.FECHA_REGISTRO_PROCESO)||0)-(parseFecha(a.FECHA_REGISTRO_PROCESO)||0)));
  const o={};
  CTA_FICHAS.forEach(f=>f.c.forEach(([,col])=>{ for(const r of L){ const v=txt(r[col]); if(v!==''&&v!=='0'||col==='ESTRATO'&&v==='0'){ o[col]=r[col]; break; } } }));
  o.__n=L.length; return o;
}
function valCta(col,v){
  if(v==null||txt(v)==='') return '<span class="sp">Sin dato</span>';
  if(MONEDA.has(col)){ const n=Number(v); return isFinite(n)?'$ '+n.toLocaleString('es-CO'):esc(v); }
  if(col==='ESTRATO' && (txt(v)==='0')) return '<span class="sp">No aplica</span>';
  return esc(num(v));
}
let CTA_D=null;
function pintaCuenta(cta){
  const o=datosCuenta(cta);
  $('ctaTabs').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.c===cta));
  $('ctaTit').innerHTML='Detalles de la cuenta <span class="ctaNum">'+esc(cta)+'</span>';
  if(!o){ $('ctaSub').innerHTML='';
    $('ctaBody').innerHTML='<div class="vacio">La cuenta '+esc(cta)+' no aparece en el SAC Trámite cargado actualmente.</div>'; return; }
  $('ctaSub').innerHTML='<span class="ctaChip">'+o.__n+' proceso(s) de esta cuenta en el informe</span>';
  $('ctaBody').innerHTML='<div class="ctaGrid">'+CTA_FICHAS.map(f=>'<div class="ctaCard"><div class="ctaCardH"><span aria-hidden="true">'+f.ic+'</span><div class="ctaHT"><b>'+esc(f.t)+'</b><small>'+esc(f.d)+'</small></div></div>'+
    f.c.map(([l,col])=>'<div class="ctaF'+(MONEDA.has(col)?' money':(CTA_NIVEL[col]||''))+'"><span class="k">'+esc(l)+'</span><span class="w">'+valCta(col,o[col])+'</span></div>').join('')+'</div>').join('')+'</div>';
}
function abrirCuenta(d){
  const ctas=[...new Set((d.cuentas||[]).map(c=>num(c)).filter(c=>c&&c!=='0'))];
  if(!ctas.length) return;
  CTA_D=d;
  $('ctaTabs').innerHTML=ctas.length>1?ctas.map(c=>'<button data-c="'+esc(c)+'">Cuenta '+esc(c)+'</button>').join(''):'';
  $('ctaTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>pintaCuenta(b.dataset.c));
  pintaCuenta(ctas[0]); $('mCta').classList.add('on');
}
$('ctaX').onclick=()=>$('mCta').classList.remove('on');
$('mCta').onclick=e=>{ if(e.target===$('mCta')) $('mCta').classList.remove('on'); };
document.addEventListener('keydown',e=>{ if(e.key==='Escape') $('mCta').classList.remove('on'); });
(function(){
  document.querySelectorAll('.modal').forEach(m=>{
    const h=m.querySelector('h3'); if(h){ if(!h.id) h.id='mh-'+m.id; m.setAttribute('aria-labelledby',h.id); }
    m.querySelectorAll('.cerrar').forEach(c=>{ c.setAttribute('aria-label','Cerrar'); c.setAttribute('type','button'); });
    let previo=null;
    new MutationObserver(()=>{
      if(m.classList.contains('on')){ if(m.id==='mConf') return; previo=document.activeElement&&document.activeElement!==document.body?document.activeElement:null;
        setTimeout(()=>{ const c=m.querySelector('.cerrar'); if(c&&m.classList.contains('on')) c.focus({preventScroll:true}); },60); }
      else if(previo){ const p=previo; previo=null; if(document.contains(p)&&p.focus) p.focus({preventScroll:true}); }
    }).observe(m,{attributes:true,attributeFilter:['class']});
  });
})();
render();

const FUENTES=[{c:'sac',k:'sac'},{c:'mer',k:'mercurio'}];
const APLICADAS={sac:null,mer:null};
// Recurso neutro para cuando el store todavía no expone una fuente: evita leer
// `status`/`file` de undefined y mantiene la interfaz en estado «pendiente».
const RECURSO_VACIO=Object.freeze({status:'empty',file:null,rowCount:0,error:null,warnings:[]});
const recursoDe=(snap,k)=>(snap&&snap.resources&&snap.resources[k])||RECURSO_VACIO;
const ocupada=r=>!!r&&(r.status==='loading'||r.status==='processing');
const ICO_F={ok:'<path d="M20 6 9 17l-5-5"/>',err:'<path d="M12 7v6M12 17v.01"/>',pend:'<path d="M12 5v14M5 12h14"/>'};
const icoF=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
function textoFuente(r){
  if(!r) return 'Pendiente · cárgalo en Cargue de datos y Perfil';
  if(r.status==='ready') return esc(r.file?r.file.name:'Archivo')+' · '+nfmt(r.rowCount)+' registros';
  if(r.status==='processing') return 'Procesando '+esc(r.file?r.file.name:'')+'…';
  if(r.status==='loading') return 'Recibiendo '+esc(r.file?r.file.name:'')+'…';
  if(r.status==='error') return esc(r.error||'No se pudo procesar');
  return 'Pendiente · cárgalo en Cargue de datos y Perfil';
}
function pintaFuentes(snap){
  const cfg=((window.AD&&window.AD.store&&window.AD.store.config&&window.AD.store.config.resources)||{});
  $('sfList').innerHTML=FUENTES.map(({k})=>{ const r=recursoDe(snap,k);
    const cls=r.status==='ready'?'ok':ocupada(r)?'busy':r.status==='error'?'err':'pend';
    const ic=cls==='busy'?'<i class="fzSpin"></i>':icoF(cls==='ok'?ICO_F.ok:cls==='err'?ICO_F.err:ICO_F.pend);
    return '<li class="'+cls+'"><span class="sfIc">'+ic+'</span><div><b>'+esc((cfg[k]&&cfg[k].label)||k)+'</b><small>'+textoFuente(r)+'</small></div></li>'; }).join('');
}
function estadoVista(snap){
  const rs=FUENTES.map(f=>recursoDe(snap,f.k));
  const sin=!rs.some(r=>r.status==='ready');
  document.body.classList.toggle('cm-sin-datos',sin);
  if(!sin) return;
  const busy=rs.some(ocupada), err=rs.some(r=>r.status==='error');
  const b=$('sfBadge'); b.className='sf-badge'+(busy?' busy':err?' err':'');
  const txt=b.querySelector('span'); if(txt) txt.textContent=busy?'Procesando':err?'Requiere atención':'Esperando datos';
  $('sfTit').textContent=busy?'Preparando la información del Cuadro de Mando…':err?'No se pudo procesar la información':'El Cuadro de Mando aún no tiene información';
}
function aplicarFuentes(snap){
  snap=snap||{resources:{},profile:null};
  let cambio=false;
  FUENTES.forEach(({c,k})=>{ const r=recursoDe(snap,k);
    if(ocupada(r)) return;
    const filas=(r.status==='ready'&&window.AD&&window.AD.store)?window.AD.store.getRows(k):null;
    if(filas!==APLICADAS[c]){ APLICADAS[c]=filas; CRUDO[c]=filas||[]; cambio=true; } });
  if(cambio){
    CACHE_ID.clear();
    Object.keys(CACHE_EQ).forEach(k=>delete CACHE_EQ[k]);
    CACHE_CR.clear();
  }
  const cambioAcceso=aplicarAccesoResponsable(snap.profile,false);
  if(cambio){
    unificar(); poblarFiltros(); render();
    programaPublicaDup();   /* v46 */
    try{ actualizaHistorico(); }catch(e){ reportaError('Histórico',e); }
    try{ refrescaFotosCons(); }catch(e){ reportaError('Consultas anteriores',e); }
    ocultaAviso();
    if(CRUDO.sac.length && CRUDO.mer.length && appDataGet('essa_mant')!==clave(HOY)){
      setTimeout(()=>{ try{ mantenimiento(false); revisaAlmacen(); }catch(e){ reportaError('Mantenimiento',e); } },500); }
  }
  if(cambioAcceso&&!cambio){Object.keys(CACHE_EQ).forEach(k=>delete CACHE_EQ[k]);CACHE_CR.clear();unificar();poblarFiltros();render();}
  if(cambioAcceso) aplicaRutasVisibles();
  pintaFuentes(snap); estadoVista(snap);
}
if(window.AD && AD.store){
  const quitar=AD.store.subscribe(seguro(aplicarFuentes,'Fuentes de datos'));
  window.addEventListener('pagehide',()=>quitar());
}else{
  document.body.classList.add('cm-sin-datos');
}
aplicaRutasVisibles();

(function(){
  const ICN=GuidedTour.ICN;
  const visible=el=>!!el&&getComputedStyle(el).display!=='none'&&!!el.getClientRects().length;
  const primeroVisible=sels=>{ for(const q of sels){ const el=document.querySelector(q); if(visible(el)) return el; } return document.querySelector('main'); };
  const anchor=sel=>()=>{ const el=document.querySelector(sel); if(visible(el))return el;
    return primeroVisible(['.sinFuentes','.hdr2','.filtrosBar','.gridCarga','.panelPQR']); };
  const inicio=()=>primeroVisible(['.hdr2','.sinFuentes','.filtrosBar','.gridCarga','.panelPQR']);   /* el encabezado del módulo no se ve dentro del shell */
  const steps=[
    {resolve:inicio, ic:ICN.wave,
     title:'¡Hola! Bienvenido 👋',
     text:'Este es el Cuadro de Mando: aquí revisas y gestionas tus PQRs en trámite. Te muestro rápidamente cómo funciona.'},
    {resolve:anchor('.sinFuentes'), ic:ICN.folder,
     title:'Los documentos se cargan en Cargue de datos y Perfil',
     text:'SAC Trámite y Mercurio Trámite se cargan una sola vez en el Módulo 1 (Cargue de datos y Perfil). Aquí no encontrarás ningún botón para cargarlos: en cuanto estén procesados allá, aparecen automáticamente en este tablero. No necesitas volver a seleccionarlos.'},
    {resolve:anchor('.filtrosBar'), ic:ICN.search,
     title:'Filtra lo que necesitas ver',
     get text(){ return (RESPONSABLE_VISIBLE?'Filtra por responsable, tipo de trámite o busca por radicado, cuenta o solicitante.':'Filtra por tipo de trámite o busca por radicado, cuenta o solicitante.')+' Desde cada lista abierta puedes exportar a Excel. (Esta barra aparece apenas haya datos cargados en Cargue de datos y Perfil.)'; }},
    {resolve:anchor('.gridCarga'), ic:ICN.board,
     title:'Tu bandeja de trabajo',
     text:'Aquí ves la carga por día hábil y los radicados vencidos. Haz clic en una barra o en un radicado para ver el detalle completo. (También aparece en cuanto cargues SAC y Mercurio.)'},
    {resolve:anchor('.panelPQR'), ic:ICN.list,
     title:'Rutas y seguimiento',
     text:'Desde aquí gestionas las rutas de Mercurio, tipologías, duplicados y los vencimientos próximos de cada equipo.'},
    {resolve:inicio, ic:ICN.calendar,
     title:'Calendario de gestión',
     text:'Consulta los días hábiles y festivos, y agrega notas o cumpleaños del equipo para no perderte nada. El botón «Calendario» vive ahora en el encabezado de la aplicación (junto a «Modo oscuro»), disponible desde cualquier módulo.'},
    {resolve:inicio, ic:ICN.check,
     title:'¡Listo, ya sabes lo esencial! 🎉',
     text:'Puedes volver a ver esta guía cuando quieras con el botón «?» de la barra superior.'}
  ];
  const tour=GuidedTour.mount(steps);
  window.addEventListener('ad-cuadro-tool',e=>{ if(e&&e.detail&&e.detail.action==='guia'&&tour&&tour.start) tour.start(); });
})();

/* v46 · «Administrar equipo» (solo administradores). Opción A: el administrador
   elige a la persona entre los gestores de Mercurio que no están en el equipo,
   le asigna la ruta y el aplicativo calcula su huella. También permite retirar
   a quien ya no esté. Rigen de inmediato en este equipo y se descargan como
   analistas.huellas.ts para la siguiente versión. */
(function(){
  const NOM_EQ={pq:'Peticiones',es:'Ruta Especializada (Peticiones)',so:'SOMOS',rc:'Reclamos',rs:'Recursos',sp:'SSPD'};
  const guarda=()=>{ try{ appDataSet(LS_HEQ,JSON.stringify(HEQ)); }catch(e){ reportaError('No se pudo guardar el cambio del equipo',e); } };
  const agrega=(k,h)=>{ const a=HEQ.alta[k]=HEQ.alta[k]||[]; if(!a.includes(h)) a.push(h); HEQ.baja=HEQ.baja.filter(x=>x!==h);
    if(HEQ.quita[k]) HEQ.quita[k]=HEQ.quita[k].filter(x=>x!==h); };
  const CLAVES=['pq','rc','rs','sp','so','sub_es','sub_so'];
  /* v48 · Mover de ruta: quita a la persona de todas sus rutas y sub-rutas
     (sin tocar el permiso de plazo) y la deja solo en la ruta elegida. */
  function mover(nombre,ruta){
    const hs=huellasDeNombre(nombre); hs.add(huellaNombre(nombre));
    CLAVES.forEach(k=>{ const q=HEQ.quita[k]=HEQ.quita[k]||[]; hs.forEach(h=>{ if(!q.includes(h)) q.push(h); }); if(HEQ.alta[k]) HEQ.alta[k]=HEQ.alta[k].filter(x=>!hs.has(x)); });
    const h=huellaNombre(nombre);
    if(ruta==='es'){ agrega('pq',h); agrega('sub_es',h); }
    else if(ruta==='so'){ agrega('so',h); agrega('sub_so',h); }
    else agrega(ruta,h);
    HEQ.log.push({a:'mover',r:ruta,f:new Date().toISOString().slice(0,10)}); guarda();
  }
  /* Aplica los cambios en pantalla sin recargar. */
  function aplicaYa(){
    try{
      heqCalcula();
      RUTA_POR_HUELLA.clear(); Object.keys(HR_EF).forEach(k=>(HR_EF[k]||[]).forEach(h=>RUTA_POR_HUELLA.set(h,k)));
      SUBRUTA_POR_HUELLA.clear(); Object.keys(HS_EF).forEach(k=>(HS_EF[k]||[]).forEach(h=>{ const a=SUBRUTA_POR_HUELLA.get(h)||[]; if(!a.includes(k)) a.push(k); SUBRUTA_POR_HUELLA.set(h,a); }));
      CACHE_HUELLA.clear();
      if(ALLRAD&&ALLRAD.length){ Object.keys(RUTAS).forEach(k=>{ RUTAS[k]=[]; }); rutasDesdeInformes(ALLRAD); lsSet(LS_RUTAS,RUTAS); reconstruirEquipo(); ROL=RUTAS[RUTA]||[]; }
      try{ aplicaRutasVisibles(); }catch(e){} try{ pintaRol(); }catch(e){} try{ poblarFiltros(); render(); }catch(e){}
    }catch(e){ reportaError('No se pudo aplicar el cambio del equipo',e); }
  }
  function alta(nombre,ruta){
    const h=huellaNombre(nombre);
    if(ruta==='es'){ agrega('pq',h); agrega('sub_es',h); }
    else if(ruta==='so'){ agrega('so',h); agrega('sub_so',h); }
    else agrega(ruta,h);
    HEQ.log.push({a:'alta',r:ruta,f:new Date().toISOString().slice(0,10)}); guarda();
  }
  function baja(nombre){
    const hs=huellasDeNombre(nombre); hs.add(huellaNombre(nombre));
    hs.forEach(h=>{ if(!HEQ.baja.includes(h)) HEQ.baja.push(h); Object.keys(HEQ.alta).forEach(k=>{ HEQ.alta[k]=HEQ.alta[k].filter(x=>x!==h); }); });
    HEQ.log.push({a:'baja',f:new Date().toISOString().slice(0,10)}); guarda();
  }
  function fuera(){
    const m=new Map();
    /* v47 · Se toma directo de MERCURIO TRÁMITE (filas en estado «P»), no del
       informe principal, que solo contiene a quienes ya son del equipo. */
    (CRUDO.mer||[]).forEach(row=>{
      if(sinTilde(txt(row['Estado']))!=='p') return;
      if(rutaExcluida(row['Nombre de la Ruta'])) return;
      const r=txt(row['Nombre del Gestor']), rad=soloNum(row['No. Radicado']); if(!r||rad.length<5) return;
      if(esAnalista(r)||gestorMercurio(r)) return;
      const c=canonNombre(r); if(!c) return; const o=m.get(c)||{n:r,rs:new Set()}; o.rs.add(rad); m.set(c,o); });
    m.forEach(o=>{ o.c=o.rs.size; });
    return [...m.values()].sort((a,b)=>a.n.localeCompare(b.n,'es'));
  }
  function archivoTs(){
    const fueraH=new Set(HEQ.baja), q=a=>'['+a.map(h=>"'"+h+"'").join(', ')+']';
    const R={}; Object.keys(HR_EF).forEach(k=>{ if(HR_EF[k].length||HUELLAS_RUTAS[k]) R[k]=HR_EF[k]; });
    const S={}; Object.keys(HS_EF).forEach(k=>{ if(HS_EF[k].length||HUELLAS_SUBRUTAS[k]) S[k]=HS_EF[k]; });
    const P=(HUELLAS_PLAZO||[]).filter(h=>!fueraH.has(h));
    return "export const SAL_ANALISTAS='"+SAL_ANALISTAS+"';\n"+
      "/* Huellas SHA-256 (nunca nombres) de los usuarios que pueden recalcular el\n   vencimiento además de los miembros de «Somos» y «Ruta especializada».\n   Se incluyen variantes de escritura del mismo nombre para que la persona\n   conserve el acceso aunque el reporte la escriba con otra grafía. */\n"+
      "export const HUELLAS_PLAZO: string[] = [\n"+P.map(h=>"  '"+h+"',").join('\n')+"\n];\n"+
      "export const HUELLAS_RUTAS: Record<string,string[]> = {\n"+Object.keys(R).map(k=>'  '+k+': '+q(R[k])+',').join('\n')+"\n};\n"+
      "/* v42 · Sub-rutas de Peticiones. Solo huellas (nunca nombres).\n   es = Ruta Especializada · so = SOMOS. Sus miembros ven la sub-ruta y la\n   columna «Vencimiento» de «Radicados del día». */\n"+
      "export const HUELLAS_SUBRUTAS: Record<string,string[]> = {\n"+Object.keys(S).map(k=>'  '+k+': '+q(S[k])+',').join('\n')+"\n};\n"+
      "/* v48 · Administradores del editor «Reglas de coincidencia» (duplicados). Solo huellas. */\n"+
      "export const HUELLAS_ADMIN_DUP: string[] = "+q(HUELLAS_ADMIN_DUP||[])+";\n";
  }
  function descarga(){
    const b=new Blob([archivoTs()],{type:'text/plain;charset=utf-8'}), a=document.createElement('a');
    a.href=URL.createObjectURL(b); a.download='analistas.huellas.ts'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }
  function modal(){
    let m=document.getElementById('mEquipo'); if(m) return m;
    m=document.createElement('div'); m.className='modal'; m.id='mEquipo'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true'); m.setAttribute('aria-labelledby','eqTit');
    m.innerHTML='<div class="mbox" style="max-width:900px"><div class="mhead"><div><h3 id="eqTit">Administrar equipo</h3>'+
      '<p>Altas y bajas de usuarios del cuadro de control · rigen de inmediato en este equipo</p></div>'+
      '<button class="cerrar" id="eqX" type="button" aria-label="Cerrar">&times;</button></div><div class="mbody" id="eqCuerpo"></div></div>';
    document.body.appendChild(m);
    const st=document.createElement('style');
    st.textContent='#mEquipo h4{margin:14px 0 6px;font-size:14px}#mEquipo .eqFila{display:flex;gap:8px;flex-wrap:wrap;align-items:center}'+
      '#mEquipo select,#mEquipo input{padding:6px 8px;border:1px solid #C9D3DF;border-radius:6px;font:inherit;min-width:0}'+
      '#mEquipo .eqLista{max-height:220px;overflow:auto;border:1px solid #E1E7EE;border-radius:8px}'+
      '#mEquipo .eqItem{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 10px;border-bottom:1px solid #EEF2F6;font-size:13px}'+
      '#mEquipo .eqRuta{font-size:11px;font-weight:700;color:#0B5CAD;padding:6px 10px;background:#F3F7FC}'+
      '#mEquipo .eqNota{font-size:12px;color:#5C6B7D;margin:6px 0}#mEquipo .eqMsg{font-size:12px;color:#0A7D3B;margin-left:6px}'+
      '#mEquipo .eqAcc{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#mEquipo .eqMov{font-size:11.5px;color:#5C6B7D;display:flex;gap:5px;align-items:center}#mEquipo .eqMov select{padding:3px 6px;font-size:12px}'+
      '#mEquipo .eqPend{background:#FFF7E0;border:1px solid #F1D48A;border-radius:8px;padding:8px 10px;font-size:12.5px;margin-top:12px}'+
      '@media (prefers-color-scheme: dark){#mEquipo .eqRuta{background:#1d2a3a;color:#9cc7ff}#mEquipo .eqPend{background:#3a3220;border-color:#6b5a2a}}';
    document.head.appendChild(st);
    m.querySelector('#eqX').addEventListener('click',()=>m.classList.remove('on'));
    m.addEventListener('click',e=>{ if(e.target===m) m.classList.remove('on'); });
    return m;
  }
  function pinta(msg){
    const c=document.getElementById('eqCuerpo'); if(!c) return;
    const F=fuera(), opR=Object.keys(NOM_EQ).map(k=>'<option value="'+k+'">'+esc(NOM_EQ[k])+'</option>').join('');
    const pend=HEQ.log.length;
    const rutaDe=n=>{ const sb=subRutasDe(n); if(sb.includes('es')) return 'es'; return esAnalista(n)||''; };
    const pers=new Map(); ['pq','es','so','rc','rs','sp'].forEach(k=>(RUTAS[k]||[]).forEach(n=>{ const c=canonNombre(n); if(c&&!pers.has(c)) pers.set(c,n); }));
    const grupos={}; pers.forEach(n=>{ const r=rutaDe(n)||'pq'; (grupos[r]=grupos[r]||[]).push(n); });
    let miembros='';
    ['pq','es','so','rc','rs','sp'].forEach(k=>{ const L=(grupos[k]||[]).sort((a,b)=>a.localeCompare(b,'es')); if(!L.length) return;
      miembros+='<div class="eqRuta">'+esc(NOM_EQ[k])+' · '+L.length+'</div>'+L.map(n=>'<div class="eqItem"><span>'+esc(n)+'</span><span class="eqAcc">'+
        '<label class="eqMov">Ruta <select data-mov="'+esc(n)+'" aria-label="Mover a '+esc(n)+' de ruta">'+Object.keys(NOM_EQ).map(r=>'<option value="'+r+'"'+(r===k?' selected':'')+'>'+esc(NOM_EQ[r])+'</option>').join('')+'</select></label>'+
        '<button class="btn sec mini" type="button" data-baja="'+esc(n)+'">Retirar</button></span></div>').join(''); });
    c.innerHTML=
      '<h4>1. Agregar usuario</h4><p class="eqNota">Gestores con radicados en trámite en Mercurio que hoy no están en el equipo'+(F.length?' ('+F.length+')':'')+'. Si la persona no aparece, escribe su nombre completo tal como figura en Mercurio.</p>'+
      '<div class="eqFila"><input list="eqDl" id="eqNom" placeholder="Nombre completo" style="flex:1 1 260px" aria-label="Nombre del usuario">'+
      '<datalist id="eqDl">'+F.map(o=>'<option value="'+esc(o.n)+'">'+o.c+' radicado(s)</option>').join('')+'</datalist>'+
      '<select id="eqRuta" aria-label="Ruta">'+opR+'</select><button class="btn mini" id="eqAlta" type="button">Agregar</button><span class="eqMsg" id="eqMsg" role="status">'+(msg?esc(msg):'')+'</span></div>'+
      '<h4>2. Equipo actual</h4><p class="eqNota">Para pasar a alguien a otra ruta, cámbiale la ruta en su selector: el cambio se aplica de inmediato. Al retirar a alguien pierde el acceso al cuadro de control.</p>'+
      '<div class="eqLista">'+(miembros||'<div class="eqItem">Carga los informes de SAC y Mercurio para ver el equipo.</div>')+'</div>'+
      '<div class="eqPend"><b>'+pend+'</b> cambio(s) registrado(s) en este equipo. Para que el resto del equipo los tenga, descarga <b>analistas.huellas.ts</b> y reemplázalo en <code>src/modules/cuadro/</code> antes de compilar la siguiente versión.'+
      '<div class="eqFila" style="margin-top:8px"><button class="btn sec mini" id="eqDesc" type="button">Descargar analistas.huellas.ts</button>'+
      '<button class="btn sec mini" id="eqApl" type="button">Recargar para aplicar</button>'+
      '<button class="btn sec mini" id="eqDesh" type="button"'+(pend?'':' disabled')+'>Deshacer todos los cambios</button></div></div>';
    c.querySelector('#eqAlta').addEventListener('click',()=>{
      const n=c.querySelector('#eqNom').value.trim(), r=c.querySelector('#eqRuta').value;
      if(canonHuella(n).split(' ').length<2){ c.querySelector('#eqMsg').textContent='Escribe nombre y apellido.'; return; }
      const ya=esAnalista(n); if(ya){ c.querySelector('#eqMsg').textContent='Ya está en '+(NOM_EQ[ya]||ya)+'.'; return; }
      alta(n,r); aplicaYa(); pinta('Agregado a '+NOM_EQ[r]+'.'); });
    c.querySelectorAll('[data-baja]').forEach(b=>b.addEventListener('click',()=>{
      const n=b.getAttribute('data-baja'); if(!confirm('¿Retirar a '+n+' del equipo? Perderá el acceso al cuadro de control.')) return;
      baja(n); aplicaYa(); pinta(n+' retirado.'); }));
    c.querySelectorAll('[data-mov]').forEach(sel=>sel.addEventListener('change',()=>{
      const n=sel.getAttribute('data-mov'), r=sel.value; mover(n,r); aplicaYa(); pinta(n+' pasó a '+NOM_EQ[r]+'.'); }));
    c.querySelector('#eqDesc').addEventListener('click',descarga);
    c.querySelector('#eqApl').addEventListener('click',()=>location.reload());
    c.querySelector('#eqDesh').addEventListener('click',()=>{ if(!confirm('¿Deshacer todas las altas y bajas registradas en este equipo?')) return;
      try{ appDataRemove(LS_HEQ); }catch(e){} location.reload(); });
  }
  const host=document.getElementById('recRolBtn');
  if(host){
    const b=document.createElement('button'); b.className='btn sec'; b.type='button'; b.id='btnEquipoAdm'; b.hidden=true;
    b.innerHTML='<span class="m2i" data-m2i="gear" aria-hidden="true"></span>Administrar equipo';
    host.insertAdjacentElement('afterend',b); try{ m2Iconos(b.parentElement); }catch(e){}
    b.addEventListener('click',()=>{ modal().classList.add('on'); pinta(''); });
    const sync=()=>{ b.hidden=!esAdminDup(); };
    sync(); setInterval(sync,1500);
  }
})();
