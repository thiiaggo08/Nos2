// Lab protocol extension. Events are accepted only from the authenticated transport peer.
// Never interprets PSI coincidences as consent. One bounded event history per pair.
const id=v=>typeof v==='string'&&/^[a-f0-9]{32}$/.test(v);
const themes=new Set(['ritual','distance','surprise','roles','care']);
const days=new Set([1,7,14]), types=new Set(['propose','accept','pause','resume','revoke']);
const limit=256, day=86400000;
const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
const copy=x=>JSON.parse(JSON.stringify(x));
const fail=()=>{throw Error('Evento de acordo inválido.');};
function validated(e,seq){
 if(!e||e.seq!==seq||!id(e.agreement)||!types.has(e.type)||!Number.isSafeInteger(e.at)||e.at<0||!Number.isSafeInteger(e.round)||e.round<0||e.round>limit)fail();
 const out={seq,type:e.type,agreement:e.agreement,at:e.at,round:e.round};
 if(e.type==='propose'){
  if(e.round!==0||!(e.parent===null||id(e.parent))||e.parent===e.agreement||!themes.has(e.theme)||!days.has(e.days)||typeof e.reward!=='boolean')fail();
  Object.assign(out,{parent:e.parent,theme:e.theme,days:e.days,reward:e.reward});
 }
 if(Object.keys(e).length!==Object.keys(out).length||Object.keys(out).some(k=>e[k]!==out[k]))fail();
 return out;
}
function history(h){
 if(!Array.isArray(h)||h.length>limit)fail();return h.map((e,i)=>validated(e,i+1));
}
function derive(local,peer,side,now){
 const other=side==='a'?'b':'a',events=[...local.map(e=>({...e,actor:side})),...peer.map(e=>({...e,actor:other}))];
 let parent=null,result=null,visited=new Set();
 // Concurrent proposals of same generation converge deterministically; acceptance is always scoped to ID/round.
 for(let depth=0;depth<limit*2;depth++){
  const proposals=events.filter(e=>e.type==='propose'&&e.parent===parent&&!visited.has(e.agreement)).sort((a,b)=>a.agreement.localeCompare(b.agreement));
  const p=proposals[0];if(!p)break;visited.add(p.agreement);
  const list=events.filter(e=>e.agreement===p.agreement&&e.type!=='propose');
  const expires=p.at+p.days*day; // fixed conservative validity from proposal; no extension after pause.
  let status='pending', round=0,consent={a:false,b:false};
  if(list.some(e=>e.type==='revoke'))status='ended';
  else if(now>=expires)status='expired';
  else for(let n=0;n<=limit;n++){
   round=n; const group=list.filter(e=>e.round===n);
   consent={a:group.some(e=>e.type==='accept'&&e.actor==='a'),b:group.some(e=>e.type==='accept'&&e.actor==='b')};
   if(group.some(e=>e.type==='pause')){
    consent={a:false,b:false};status='paused';
    if(group.some(e=>e.type==='resume')&&n<limit)continue;
   }else status=consent.a&&consent.b?'active':'pending';
   break;
  }
  result={id:p.agreement,theme:p.theme,days:p.days,reward:p.reward,proposedBy:p.actor,createdAt:p.at,expiresAt:expires,round,status,consent};
  if(!['ended','expired'].includes(status))break;
  // A losing concurrent proposal is never silently promoted; next proposal must reference the terminal canonical ID.
  parent=p.agreement;
 }
 return result;
}
export function createPact({side,saved,now=Date.now,newId=randomId}){
 if(!['a','b'].includes(side))fail();
 const s=saved??{version:1,local:[],peer:[],peerCap:false,advertised:false,sent:0};
 if(s.version!==1)fail();
 s.local=history(s.local);s.peer=history(s.peer);
 if(typeof s.peerCap!=='boolean'||typeof s.advertised!=='boolean'||!Number.isInteger(s.sent)||s.sent<0||s.sent>s.local.length)fail();
 const view=()=>({side,supported:s.peerCap,agreement:derive(s.local,s.peer,side,now())});
 function receive(extra){
  if(extra===undefined)return;
  if(!extra||extra.v!==1||Object.keys(extra).some(k=>!['v','events'].includes(k)))fail();
  if(!s.peerCap){s.peerCap=true;s.advertised=false;} // reply once, including after a legacy peer upgrades
  if(extra.events===undefined)return;
  const next=history(extra.events);
  if(next.length<s.peer.length||s.peer.some((e,i)=>JSON.stringify(e)!==JSON.stringify(next[i])))fail();
  s.peer=next;
 }
 function action(input){
  if(!s.peerCap)throw Error('Atualize os dois aparelhos antes de propor ou confirmar.');
  if(!input||!types.has(input.type)||Object.hasOwn(input,'actor')||Object.hasOwn(input,'side'))fail();
  if(s.local.length>=limit||(!['pause','revoke'].includes(input.type)&&s.local.length>=limit-2))throw Error('Limite do piloto alcançado; apenas pausa ou encerramento podem permanecer disponíveis.');
  const current=view().agreement,at=now();
  let event={seq:s.local.length+1,type:input.type,at,round:current?.round??0,agreement:current?.id};
  if(input.type==='propose'){
   if(current&&!['ended','expired'].includes(current.status))throw Error('Encerre o acordo atual primeiro.');
   if(!themes.has(input.theme)||!days.has(input.days)||typeof input.reward!=='boolean')fail();
   event={...event,agreement:newId(),round:0,parent:current?.id??null,theme:input.theme,days:input.days,reward:input.reward};
  }else{
   if(!current||input.agreement!==current.id||input.round!==current.round)throw Error('Acordo mudou; confira novamente.');
   if(input.type==='accept'&&(current.status!=='pending'||current.consent[side]))throw Error('Confirmação indisponível.');
   if(input.type==='pause'&&current.status!=='active')throw Error('Pausa indisponível.');
   if(input.type==='resume'&&current.status!=='paused')throw Error('Retomada indisponível.');
   if(input.type==='revoke'&&!['active','paused','pending'].includes(current.status))throw Error('Encerramento indisponível.');
  }
  s.local.push(validated(event,event.seq));return view();
 }
 function outgoing(){
  if(!s.advertised){s.advertised=true;return {v:1};}
  if(s.peerCap&&s.sent<s.local.length){s.sent=s.local.length;return {v:1,events:copy(s.local)};}
  return null;
 }
 return {state:s,view,receive,action,outgoing};
}
