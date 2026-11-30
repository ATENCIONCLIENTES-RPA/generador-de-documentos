/* Avisos emergentes. */
import { $, esc } from './dom.js';
import { ic } from './icons.js';

/* ==================================== Avisos emergentes ==================================== */
function toast(msg,tipo){
  const box=$('toasts'), t=document.createElement('div'); t.className='toast'+(tipo&&tipo!=='ok'?' '+tipo:'');
  t.innerHTML='<span class="ti">'+ic(tipo==='err'?'x':tipo==='warn'?'alert':'check')+'</span><span>'+esc(msg)+'</span>';
  box.appendChild(t); while(box.children.length>3) box.firstChild.remove();
  setTimeout(()=>{ t.classList.add('out'); setTimeout(()=>t.remove(),320); },3800);
}

export { toast };
