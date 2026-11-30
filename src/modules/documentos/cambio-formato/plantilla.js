/* Plantilla Word base (se decodifica una sola vez). */
import { PLANTILLA_B64 } from './plantilla-datos.js';

let PLANT_BYTES=null;
const plantilla=()=>PLANT_BYTES||(PLANT_BYTES=Uint8Array.from(atob(PLANTILLA_B64),c=>c.charCodeAt(0)));   /* se decodifica una sola vez */

export { plantilla };
