import {CATALOG,FAMILIES} from './catalogo.mjs';
const allowedResources=new Set(['paper','texture','familiar-aroma','water']);
const modes=new Set(['individual','compartilhado']);
export function newSession(){return {scope:null,seen:new Map(),cycles:new Map(),active:null,ended:true,paused:false,serial:0};}
export function criteria(input){
 if(!input||!modes.has(input.mode)||!Array.isArray(input.families)||!Array.isArray(input.resources)||!Array.isArray(input.agreed))throw Error('Critérios inválidos');
 if(!input.families.length||input.families.some(x=>!Object.hasOwn(FAMILIES,x)))throw Error('Escolha sentidos válidos');
 if(input.resources.some(x=>!allowedResources.has(x)))throw Error('Recurso inválido');
 if(!Number.isInteger(input.maxMinutes)||input.maxMinutes<1||input.maxMinutes>15)throw Error('Duração inválida');
 const agreed=input.agreed;
 if(agreed.length!==(input.mode==='compartilhado'?2:1)||!agreed.every(x=>x===true))throw Error('Confirmação voluntária necessária');
 return Object.freeze({mode:input.mode,families:Object.freeze([...new Set(input.families)].sort()),resources:Object.freeze([...new Set(input.resources)].sort()),maxMinutes:input.maxMinutes});
}
export function scopeKey(c){return JSON.stringify([c.mode,c.families,c.resources,c.maxMinutes]);}
// Explicitly reviewed resource-free alternatives; no implicit fallback for future cards.
const resourceFreeAlternatives=new Set(['CS-NOVO-VIS-05','CS-NOVO-TAT-01','CS-NOVO-TAT-03','CS-NOVO-TAT-04','CS-NOVO-TAT-05','CS-NOVO-OLF-04','CS-NOVO-PAL-04']);
export function presentation(c,x){
 const available=x.resources.every(r=>c.resources.includes(r));
 const individual=c.mode==='individual';
 const primary=individual?x.individualPrompt:x.prompt, alternative=individual?x.individualAlternative:x.alternative;
 if(available)return {text:primary,alternative,alternativeOnly:false};
 if(resourceFreeAlternatives.has(x.id)&&typeof alternative==='string'&&alternative.trim())return {text:alternative,alternative:null,alternativeOnly:true};
 return null;
}
export function eligible(c,catalog=CATALOG){return catalog.filter(x=>x.status==='candidate'&&c.families.includes(x.family)&&x.minutes<=c.maxMinutes&&presentation(c,x)!==null);}
export function start(s,input){const c=criteria(input);s.scope=c;s.active=null;s.ended=false;s.paused=false;s.serial++;return s;}
export function offer(s,random=Math.random,catalog=CATALOG){
 if(s.ended||s.paused||!s.scope)return {kind:'inactive'};
 if(s.active)return {kind:'card',...s.active};
 const key=scopeKey(s.scope), seen=s.seen.get(key)||new Set(), pool=eligible(s.scope,catalog);
 if(!pool.length)return {kind:'empty'};
 const available=pool.filter(x=>!seen.has(x.id));if(!available.length)return {kind:'exhausted'};
 const rand=random();if(!Number.isFinite(rand)||rand<0||rand>=1)throw Error('Sorteio inválido');
 const item=available[Math.floor(rand*available.length)];s.active={item,view:Object.freeze(presentation(s.scope,item)),token:++s.serial};return {kind:'card',...s.active};
}
export function settle(s,token,choice){
 if(!['complete','skip'].includes(choice)||s.ended||s.paused||!s.active||s.active.token!==token)return false;
 const k=scopeKey(s.scope),seen=s.seen.get(k)||new Set();seen.add(s.active.item.id);s.seen.set(k,seen);s.active=null;return true;
}
export function pause(s){if(!s.ended)s.paused=true;}
export function resume(s,confirmed){if(!s.ended&&confirmed===true)s.paused=false;return !s.paused;}
export function end(s){s.ended=true;s.active=null;s.paused=false;s.serial++;}
export function resetCycle(s,confirmed){if(confirmed!==true||s.ended||s.paused||!s.scope||s.active||!eligible(s.scope).length||eligible(s.scope).some(x=>!s.seen.get(scopeKey(s.scope))?.has(x.id)))return false;const k=scopeKey(s.scope);s.seen.delete(k);s.cycles.set(k,(s.cycles.get(k)||0)+1);return true;}
export function clearHistory(s){end(s);s.scope=null;s.seen.clear();s.cycles.clear();}
export function history(s){if(!s.scope)return {seen:0,cycles:0};const k=scopeKey(s.scope);return {seen:s.seen.get(k)?.size||0,cycles:s.cycles.get(k)||0};}
