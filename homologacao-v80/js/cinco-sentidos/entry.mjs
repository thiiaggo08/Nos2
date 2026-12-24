import {allowed} from './gate.mjs';
const link=document.getElementById('cinco-preview');
function update(){if(link)link.hidden=!allowed(location,window.Nos2)}
update();window.addEventListener('pageshow',update);window.addEventListener('nos2:bloqueio',()=>{if(link)link.hidden=true});
