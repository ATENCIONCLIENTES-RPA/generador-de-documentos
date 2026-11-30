/* ===================== MOTOR DEL SAC TRÁMITE (módulo independiente) =====================
 Lee el .xlsx en una sola pasada y en segundo plano (Web Worker):
 · No descomprime todo el archivo en memoria: lo recorre por trozos con DecompressionStream.
 · Solo guarda las columnas que la aplicación necesita (no las ~50 del informe).
 · Devuelve tablas compactas (Int32Array) que se transfieren sin copiar.
 Este módulo no usa el DOM: lo importan igual el Worker (sac.worker.js) y, como respaldo, el hilo principal (sac.js). */
const COLS=['RADICADO_ENTRADA','NUMERO_PROCESO','NUMERO_CUENTA','NOMBRE_SOLICITANTE','NOMBRE_SUSCRIPTOR','CEDULA_SOLICITANTE','CEDULA_SUSCRIPTOR',
  'CORREO_SOLICITANTE','FECHA_SOLICITUD','DIRECCION_SOLICITANTE','DIRECCION_SUSCRIPTOR','MUNICIPIO_SOLICITANTE','MUNICIPIO_SUSCRIPTOR',
  'DEPTO_SOLICITANTE','DEPTO_SUSCRIPTOR','CELULAR_SOLICITANTE','TELEFONO_SOLICITANTE','CELULAR_SUSCRIPTOR','TELEFONO_SUSCRIPTOR'];
const ENT={'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'"};
const unesc=s=>s.indexOf('&')<0?s:s.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g,m=>ENT[m]||String.fromCodePoint(m[2]==='x'||m[2]==='X'?parseInt(m.slice(3,-1),16):+m.slice(2,-1)));
const sinTags=s=>unesc(s.replace(/<rPh[\s\S]*?<\/rPh>/g,'').replace(/<[^>]+>/g,''));
const colNum=L=>{ let n=0; for(let i=0;i<L.length;i++) n=n*26+L.charCodeAt(i)-64; return n; };

/* ---------- ZIP: directorio central + entrada como flujo (sin cargar el archivo completo) ---------- */
async function abridorNativo(file){
  if(typeof DecompressionStream==='undefined') throw new Error('nostream');
  const size=file.size, tailN=Math.min(size,65557+22), tail=new DataView(await file.slice(size-tailN,size).arrayBuffer());
  let e=-1; for(let i=tailN-22;i>=0;i--) if(tail.getUint32(i,true)===0x06054b50){ e=i; break; }
  if(e<0) throw new Error('El archivo no es un .xlsx válido.');
  const total=tail.getUint16(e+10,true), cdSize=tail.getUint32(e+12,true), cdOff=tail.getUint32(e+16,true);
  if(total===0xFFFF||cdOff===0xFFFFFFFF) throw new Error('nostream');
  const buf=await file.slice(cdOff,cdOff+cdSize).arrayBuffer(), cd=new DataView(buf), u8=new Uint8Array(buf), td=new TextDecoder(), ent=new Map();
  for(let i=0,p=0;i<total;i++){
    if(cd.getUint32(p,true)!==0x02014b50) throw new Error('El archivo no es un .xlsx válido.');
    const nl=cd.getUint16(p+28,true), el=cd.getUint16(p+30,true), cl=cd.getUint16(p+32,true);
    ent.set(td.decode(u8.subarray(p+46,p+46+nl)),{method:cd.getUint16(p+10,true),csize:cd.getUint32(p+20,true),usize:cd.getUint32(p+24,true),off:cd.getUint32(p+42,true)});
    p+=46+nl+el+cl;
  }
  return {
    nombres:()=>[...ent.keys()],
    async abre(nombre){
      const e=ent.get(nombre); if(!e) return null;
      const lh=new DataView(await file.slice(e.off,e.off+30).arrayBuffer()), ini=e.off+30+lh.getUint16(26,true)+lh.getUint16(28,true);
      const raw=file.slice(ini,ini+e.csize).stream();
      if(e.method===0) return {stream:raw,usize:e.usize};
      if(e.method!==8) throw new Error('nostream');
      return {stream:raw.pipeThrough(new DecompressionStream('deflate-raw')),usize:e.usize};
    }
  };
}

/* Recorre una entrada por trozos de texto. fn(texto) procesa lo que haya y devuelve cuántos caracteres consumió
   (el resto se conserva para el siguiente trozo); si devuelve -1 se detiene la lectura. */
async function recorre(o,fn,prog){
  const rd=o.stream.getReader(), td=new TextDecoder(); let buf='', leidos=0, ultimo=0, parts=[], acum=0;
  try{
    for(;;){
      const {done,value}=await rd.read();
      if(value){ leidos+=value.length; parts.push(td.decode(value,{stream:true})); acum+=value.length; }
      if(!done&&acum<1048576) continue;   /* se procesa de a ~1 MB: menos copias de texto */
      if(done) parts.push(td.decode());
      buf+=parts.join(''); parts=[]; acum=0;
      const used=fn(buf,!!done); if(used<0||done) return;
      if(used) buf=buf.slice(used);
      if(prog&&leidos-ultimo>2097152){ ultimo=leidos; prog(Math.min(1,leidos/(o.usize||leidos||1))); }
    }
  } finally { try{ rd.cancel(); }catch(_){} }
}

/* Cadenas compartidas: solo se extraen las que se usan (need[idx]=1). Se detiene al pasar la última necesaria. */
async function cadenas(ab,need,maxIdx){
  const o=await ab.abre('xl/sharedStrings.xml'), out=new Map(); if(!o||maxIdx<0) return out; let idx=0;
  await recorre(o,(buf)=>{
    let pos=0;
    for(;;){
      const a=buf.indexOf('<si',pos); if(a<0||a+3>=buf.length) return a<0?Math.max(pos,buf.length-3):a;
      const c=buf.charCodeAt(a+3);
      if(c!==62&&c!==32&&c!==47){ pos=a+3; continue; }
      const g=buf.indexOf('>',a); if(g<0) return a;
      let z, fin;
      if(buf.charCodeAt(g-1)===47){ z=g; fin=g+1; idx++; if(idx>maxIdx) return -1; pos=fin; continue; }
      z=buf.indexOf('</si>',g); if(z<0) return a;
      if(need[idx]) out.set(idx,sinTags(buf.slice(g+1,z)));
      idx++; if(idx>maxIdx) return -1; pos=z+5;
    }
  });
  return out;
}

/* Fila 1 (encabezados): se lee con calma porque es una sola fila. */
async function encabezados(ab,hoja){
  const o=await ab.abre(hoja); let txt=null;
  await recorre(o,(buf)=>{ const a=buf.indexOf('<row '); if(a<0) return Math.max(0,buf.length-5); const z=buf.indexOf('</row>',a); if(z<0) return a; txt=buf.slice(a,z); return -1; });
  if(txt==null) throw new Error('El SAC TRÁMITE no tiene filas.');
  const cel=[], need=[]; let maxS=-1;
  for(const m of txt.matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
    const cuerpo=m[3]||''; let v;
    if(/t="s"/.test(m[2])){ const i=+((/<v>([^<]*)<\/v>/.exec(cuerpo)||[])[1]); cel.push([colNum(m[1]),'s',i]); if(i>maxS) maxS=i; need[i]=1; continue; }
    if(/t="inlineStr"/.test(m[2])) v=sinTags((/<is>([\s\S]*?)<\/is>/.exec(cuerpo)||[])[1]||''); else v=unesc((/<v>([^<]*)<\/v>/.exec(cuerpo)||[])[1]||'');
    cel.push([colNum(m[1]),'v',v]);
  }
  const ss=maxS>=0?await cadenas(ab,need,maxS):new Map(), nom=new Map();
  for(const [c,k,v] of cel) nom.set(c,k==='s'?(ss.get(v)||''):v);
  return nom;
}

async function parse(file,prog,abridor){
  const ab=abridor||await abridorNativo(file), nombres=ab.nombres();
  const hoja=nombres.find(n=>n==='xl/worksheets/sheet1.xml')||nombres.find(n=>/^xl\/worksheets\/[^/]+\.xml$/.test(n));
  if(!hoja) throw new Error('El SAC TRÁMITE no tiene hojas.');
  const nom=await encabezados(ab,hoja), want=new Int8Array(16385), cols=[], faltan=[];
  COLS.forEach(n=>{ const c=[...nom].find(([k,v])=>String(v).trim()===n); if(c&&c[0]<=16384){ want[c[0]]=cols.length+1; cols.push(n); } else faltan.push(n); });
  if(!cols.includes('RADICADO_ENTRADA')&&!cols.includes('NUMERO_PROCESO')) throw new Error('El SAC TRÁMITE no trae las columnas RADICADO_ENTRADA ni NUMERO_PROCESO.');
  /* --- una sola pasada por la hoja: solo se anotan las celdas de las columnas necesarias --- */
  let cap=65536, n=0, primera=true; const A=cols.map(()=>new Int32Array(cap).fill(-1)), tab=[], lit=new Map();
  const crece=()=>{ const nc=cap*2; for(let i=0;i<A.length;i++){ const x=new Int32Array(nc); x.set(A[i]); x.fill(-1,cap); A[i]=x; } cap=nc; };
  /* Orden de lectura: columnas necesarias de izquierda a derecha, para buscar cada celda por su referencia exacta («K123») dentro de la fila
     y saltarse las ~30 columnas que no se usan. */
  const ord=cols.map((nm,i)=>[[...nom].find(([k,v])=>String(v).trim()===nm)[0],i]).sort((a,b)=>a[0]-b[0]), letras=ord.map(([c])=>{ let s='',x=c; while(x){ const r=(x-1)%26; s=String.fromCharCode(65+r)+s; x=(x-1-r)/26; } return '<c r="'+s; });
  const guarda=(rt,p,q,g,ce,fi)=>{   /* una celda: rt=texto de la fila, q=inicio de atributos, g=fin de la etiqueta, ce=posición de </c> */
    const tag=rt.slice(q,g), ti=tag.indexOf(' t="'), t=ti>=0?tag.charCodeAt(ti+4):0;   /* 115 s/str, 105 inlineStr, 110 n … */
    let code=-1;
    if(t===105){ const s=sinTags(rt.slice(g+1,ce)); if(s){ code=lit.get(s); if(code===undefined){ code=tab.length; tab.push(s); lit.set(s,code); } } }
    else{
      const vs=rt.indexOf('<v>',g);
      if(vs>=0&&vs<ce){
        const raw=rt.slice(vs+3,rt.indexOf('</v>',vs));
        if(t===115&&tag.charCodeAt(ti+5)===34) code=-(+raw)-2;                  /* cadena compartida (se resuelve después) */
        else{ const s=unesc(raw); code=lit.get(s); if(code===undefined){ code=tab.length; tab.push(s); lit.set(s,code); } }
      }
    }
    A[fi][n]=code;
  };
  const o=await ab.abre(hoja);
  await recorre(o,(buf,fin)=>{
    let pos=0;
    for(;;){
      const a=buf.indexOf('<row ',pos); if(a<0) return fin?buf.length:Math.max(pos,buf.length-5);
      const z=buf.indexOf('</row>',a); if(z<0) return a;
      pos=z+6;
      if(primera){ primera=false; continue; }
      if(n>=cap) crece();
      const rt=buf.slice(a,z), ri=rt.indexOf(' r="'), rf=ri>=0&&ri<12?rt.indexOf('"',ri+4):-1;
      if(rf>0){
        const rn=rt.slice(ri+4,rf)+'"'; let desde=rt.indexOf('>');
        for(let k=0;k<ord.length;k++){
          const nd=letras[k]+rn, p=rt.indexOf(nd,desde); if(p<0) continue;
          const q=p+nd.length, g=rt.indexOf('>',q);
          if(rt.charCodeAt(g-1)===47){ desde=g; continue; }
          const ce=rt.indexOf('</c>',g); if(ce<0) continue;
          guarda(rt,p,q,g,ce,ord[k][1]); desde=ce+4;
        }
      }else{   /* fila sin número de fila: se recorre celda por celda */
        let p=0;
        while((p=rt.indexOf('<c r="',p))>=0){
          let q=p+6, col=0, ch; while((ch=rt.charCodeAt(q))>=65&&ch<=90){ col=col*26+ch-64; q++; }
          const w=want[col]; if(!w){ p=q; continue; }
          const g=rt.indexOf('>',q); if(rt.charCodeAt(g-1)===47){ p=g; continue; }
          const ce=rt.indexOf('</c>',g); if(ce<0) break;
          guarda(rt,p,q,g,ce,w-1); p=ce+4;
        }
      }
      n++;
    }
  },prog&&(f=>prog(.06+f*.84)));
  /* --- cadenas compartidas: solo las que aparecen en las columnas necesarias --- */
  let maxS=-1; for(const a of A) for(let i=0;i<n;i++){ const c=a[i]; if(c<=-2&&-c-2>maxS) maxS=-c-2; }
  if(maxS>=0){
    const need=new Uint8Array(maxS+1); for(const a of A) for(let i=0;i<n;i++){ const c=a[i]; if(c<=-2) need[-c-2]=1; }
    prog&&prog(.92);
    const ss=await cadenas(ab,need,maxS), map=new Int32Array(maxS+1).fill(-1);
    for(const [i,s] of ss){ map[i]=tab.length; tab.push(s); }
    for(const a of A) for(let i=0;i<n;i++){ const c=a[i]; if(c<=-2) a[i]=map[-c-2]; }
  }
  prog&&prog(1); lit.clear();
  return {rows:n,tab,cols:cols.map((nm,i)=>[nm,A[i].slice(0,n)]),faltan};
}

export { abridorNativo, parse };
