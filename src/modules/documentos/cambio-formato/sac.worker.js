/* Worker del SAC TRÁMITE: lee el .xlsx fuera del hilo principal para que la pantalla no se congele. */
import { parse } from './sac-core.js';

onmessage=async e=>{
  const {id,file}=e.data;
  try{
    const r=await parse(file,p=>postMessage({id,p}));
    postMessage({id,r},r.cols.map(c=>c[1].buffer));   /* las tablas se transfieren sin copiarse */
  }catch(x){ postMessage({id,err:String(x&&x.message||x)}); }
};
