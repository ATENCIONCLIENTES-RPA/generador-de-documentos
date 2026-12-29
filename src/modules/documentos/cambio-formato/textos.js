/* Utilidades de texto: nombres propios, orden «Nombres Apellidos», fechas en español. */
const titulo=s=>String(s||'').toLowerCase().replace(/(^|[\s,.(-])([a-záéíóúñ])/g,(m,a,b)=>a+b.toUpperCase())
  .replace(/\b(De|Del|La|Las|Los|Y)\b/g,x=>x.toLowerCase()).replace(/^./,x=>x.toUpperCase());
const sinT=s=>String(s==null?'':s).replace(/ñ/g,'\u0001').replace(/Ñ/g,'\u0002').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\u0001/g,'ñ').replace(/\u0002/g,'Ñ').toLowerCase();
const sinTodo=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const DIC_NOM={};
('Rodríguez Martínez González Gómez Pérez Sánchez Ramírez Díaz Hernández López García Jiménez Álvarez Suárez Gutiérrez Fernández Vásquez Velásquez Vélez Muñoz Peña Ordóñez Núñez Ibáñez '+
 'Cárdenas Ríos Ángel Martín Benítez Domínguez Méndez Báez Sáenz Páez Rincón Calderón Chacón León Cortés Bermúdez Márquez Avendaño Patiño Castaño Londoño Peñaloza Montañez Montaño '+
 'Durán Beltrán Guzmán Gaitán Arévalo Tobón Pabón Bolívar Rendón Garzón Marín Barón Estupiñán Albarracín Gualdrón Quiñones Niño Niña Cañas Ñañez Gamboa Núñez '+
 'María José Andrés Jesús Julián Sebastián Iván Óscar Héctor Víctor Nicolás Tomás Lucía Sofía Ángela Mónica Verónica Inés Raúl Rubén Germán Joaquín Adrián Fabián Damián Efraín Elías Isaías '+
 'Ángeles Ávila Moisés Cristóbal Hernán Rocío Dámaris Débora Bárbara Fátima Darío Félix Néstor Aníbal Benjamín Agustín Valentín Josué Estéfany Yéssica').split(' ')
  .forEach(w=>{ DIC_NOM[sinT(w)]=w; DIC_NOM[sinTodo(w)]=w; });
const PART_NOM=new Set(['de','del','la','las','los','y','san','santa','da','di','van','von']);
/* Regla de orden del solicitante: el SAC trae «APELLIDOS NOMBRES». Con cédula se pasa a «Nombres Apellidos»:
   4 palabras → las 2 últimas al inicio; 3 → la última al inicio; 2 → se invierten; «de la Cruz», «de los Ángeles»,
   «de Jesús», «de Dios»… cuentan como una sola palabra. Con NIT (9 dígitos que inician en 8 o 9) queda igual. */
function ordenaNombre(nombre,ced){
  const orig=String(nombre||'').trim(), base=String(ced||'').split('-')[0].replace(/\D/g,'');
  if(!orig||!base||(base.length===9&&/^[89]/.test(base))) return orig;
  const ws=orig.replace(/[,;]+/g,' ').split(/\s+/).filter(Boolean), B=[], pend=[];
  ws.forEach((w,i)=>{ if(PART_NOM.has(sinTodo(w))&&i<ws.length-1){ pend.push(w); return; } B.push(pend.concat(w)); pend.length=0; });
  if(pend.length){ if(B.length) B[B.length-1].push(...pend); else B.push(pend.slice()); }
  const n=B.length, orden=n===4?[2,3,0,1]:n===3?[2,0,1]:n===2?[1,0]:B.map((_,i)=>i);
  const fmt=w=>{ const k=sinTodo(w); if(PART_NOM.has(k)) return k; const t=DIC_NOM[sinT(w)]||DIC_NOM[k];
    return t||w.toLocaleLowerCase('es-CO').replace(/(^|[-'’])(\p{L})/gu,(m,a,b)=>a+b.toLocaleUpperCase('es-CO')); };
  const out=orden.map(i=>B[i].map(fmt).join(' ')).join(' ');
  return out.charAt(0).toLocaleUpperCase('es-CO')+out.slice(1);
}
const MESES_ES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const fechaEsISO=t=>{ const m=/(\d{1,2})\s+de\s+([a-záéíóúñ]+)\s+de\s+(\d{4})/i.exec(String(t||'')); if(!m) return ''; const i=MESES_ES.indexOf(sinTodo(m[2])); return i<0?'':m[3]+'-'+String(i+1).padStart(2,'0')+'-'+m[1].padStart(2,'0'); };
/* v81 · la fecha del SAC puede llegar como número de serie de Excel, como fecha (Date), en milisegundos o como texto
   (dd/mm/aaaa, aaaa-mm-dd…): nunca debe romper la lectura de la carta («Invalid time value»). */
const isoDe=d=>{ if(!(d instanceof Date)||!isFinite(d.getTime())) return ''; const y=d.getFullYear(); if(y<1900||y>2200) return ''; return y+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const serialISO=n=>{
  try{
    if(n==null||n==='') return '';
    if(n instanceof Date) return isoDe(n);
    if(typeof n==='string'){ const t=n.trim(); let m;
      if((m=/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/.exec(t))) return isoDe(new Date(+m[3],+m[2]-1,+m[1]));
      if((m=/^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t))) return isoDe(new Date(+m[1],+m[2]-1,+m[3]));
      if(!/^\d+(\.\d+)?$/.test(t)) return '';
    }
    const x=+n; if(!isFinite(x)||x<=0) return '';
    if(x<200000){ const d=new Date(Date.UTC(1899,11,30)+Math.floor(x)*86400000); return isFinite(d.getTime())?d.toISOString().slice(0,10):''; }   // serie de Excel
    return isoDe(new Date(x));   // milisegundos
  }catch(e){ return ''; }
};
const fechaBonita=iso=>{ const [y,m,d]=iso.split('-'); return (+d)+' de '+MESES_ES[+m-1]+' de '+y; };

export { PART_NOM, fechaBonita, fechaEsISO, ordenaNombre, serialISO, sinTodo, titulo };
