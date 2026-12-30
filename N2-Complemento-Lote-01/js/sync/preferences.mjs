// Candidate: authenticated transport plus a fresh, fixed-width DH-PSI round.
// Only approved positive tokens are consumed. The relay never receives the local set.
const width=768;
const id=/^[a-f0-9]{32}$/;
const preference=/^(f\|[a-z]{1,4}\d{1,3}(\|[01]\|[01])?|p\|s\d{1,3}|m\|z\d{1,2}|h\|[0-2])$/;
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const fresh=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
const encode=points=>{
  const bytes=new Uint8Array(width*32);
  points.forEach((point,i)=>bytes.set(point,i*32));
  let binary='';
  for(const byte of bytes) binary+=String.fromCharCode(byte);
  return btoa(binary);
};
function decode(text){
  if(typeof text!=='string'||text.length!==32768||!/^[A-Za-z0-9+/]+$/.test(text)) throw Error('Lote de pontos inválido.');
  const raw=Uint8Array.from(atob(text),c=>c.charCodeAt(0));
  if(raw.length!==width*32) throw Error('Lote de pontos inválido.');
  const points=Array.from({length:width},(_,i)=>raw.subarray(i*32,(i+1)*32));
  const keys=points.map(hex);
  if(new Set(keys).size!==width||keys.includes('0'.repeat(64))) throw Error('Pontos duplicados ou neutros.');
  return points;
}
function shuffle(items){
  const limit=2**32;
  for(let i=items.length-1;i>0;i--){
    const bound=i+1, ceiling=limit-limit%bound;
    let value;
    do { value=crypto.getRandomValues(new Uint32Array(1))[0]; } while(value>=ceiling);
    const target=value%bound;
    [items[i],items[target]]=[items[target],items[i]];
  }
  return items;
}
function selection(snapshot){
  if (!snapshot?.consent) return null;
  if (!Array.isArray(snapshot.tokens)||snapshot.tokens.some(t=>typeof t!=='string'||!preference.test(t))) throw Error('Preferência fora do escopo.');
  const tokens=[...new Set(snapshot.tokens)].sort();
  if(tokens.length>width) throw Error('Limite de preferências excedido.');
  return tokens;
}

export function createPreferences(psi,{side,saved}){
  const state=saved??{local:null,selected:null,peer:null,round:null,match:null};
  const outbox=[];
  const clear=()=>{state.round=null;state.match=null;};
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const announce=()=>outbox.push({k:'revision',r:state.local,active:state.selected!==null});
  function prepare(sid){
    const scalar=psi.randomScalar();
    const labels=shuffle(state.selected.concat(Array(width-state.selected.length).fill(null)));
    const points=labels.map(label=>label===null
      ?psi.randomPointBytes()
      :psi.mulPoint(psi.hashToPoint('nos2-auto-v1|'+sid+'|'+label),scalar));
    return {scalar:psi.scalarToHex(scalar),labels,points:encode(points)};
  }
  function start(){
    if(side!=='a'||!state.peer?.active||state.selected===null||state.round||state.match) return;
    const sid=fresh(), a=state.local, b=state.peer.r;
    const prepared=prepare(sid);
    state.round={sid,a,b,scalar:prepared.scalar,labels:prepared.labels};
    outbox.push({k:'start',sid,a,b,p:prepared.points});
  }
  function update(snapshot){
    const tokens=selection(snapshot);
    if(state.local!==null&&same(tokens,state.selected)) return;
    clear();
    state.local=fresh();
    state.selected=tokens;
    announce();
    start();
  }
  function result(snapshot){
    if(state.selected===null||!same(selection(snapshot),state.selected)) return null;
    return state.match?.tokens??null;
  }
  function saveMatch(tokens){
    state.match={tokens:[...new Set(tokens)].sort()};
    state.round=null;
  }
  function accept(message,snapshot){
    update(snapshot);
    if(!message||typeof message!=='object') throw Error('Mensagem inválida.');
    const { k,sid,a,b }=message;
    if(k==='revision'){
      if(!id.test(message.r)||typeof message.active!=='boolean') throw Error('Revisão inválida.');
      if(state.peer?.r===message.r) return;
      state.peer={r:message.r,active:message.active};
      clear();
      start();
      return;
    }
    if(!id.test(sid)||!id.test(a)||!id.test(b)) throw Error('Sessão inválida.');
    if(state.selected===null||!state.peer?.active) return;
    if(side==='a'?(a!==state.local||b!==state.peer.r):(b!==state.local||a!==state.peer.r)) return;
    if(k==='start'&&side==='b'){
      if(state.round?.sid===sid||state.match) return;
      const points=decode(message.p);
      const prepared=prepare(sid);
      const scalar=psi.scalarFromHex(prepared.scalar);
      const doubled=points.map(point=>psi.mul(point,scalar));
      state.round={sid,a,b,labels:prepared.labels,expect:doubled.map(hex)};
      outbox.push({k:'reply',sid,a,b,p:prepared.points,d:encode(doubled)});
      return;
    }
    const round=state.round;
    if(!round||round.sid!==sid) return;
    if(k==='reply'&&side==='a'){
      const scalar=psi.scalarFromHex(round.scalar);
      const theirs=decode(message.p).map(point=>psi.mul(point,scalar));
      const expected=new Set(theirs.map(hex));
      const ours=decode(message.d);
      saveMatch(round.labels.filter((label,i)=>label!==null&&expected.has(hex(ours[i]))));
      outbox.push({k:'finish',sid,a,b,d:encode(theirs)});
    }else if(k==='finish'&&side==='b'){
      const ours=decode(message.d);
      const expected=new Set(round.expect);
      saveMatch(round.labels.filter((label,i)=>label!==null&&expected.has(hex(ours[i]))));
    }
  }
  return {state,outbox,update,accept,result};
}
