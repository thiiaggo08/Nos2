/* Nós 2 — núcleo compartilhado: armazenamento, configurações, cripto, PIN, trava, baralhos sem repetição. */
(function(){
"use strict";
const SCHEMA_VERSION = 1;
const LOCK_MS = 2*60*1000;
const PAGE = (document.documentElement.dataset.page||"");

/* ---------- armazenamento ---------- */
/* BUILD-023 (D09–D12). Toda gravação em "nos2.*" passa por uma guarda:
   - época compartilhada (nos2-epoca): restaurar, recuperar ou apagar tudo troca a época; uma aba aberta antes disso
     não grava mais nada e mostra um aviso para recarregar (D09/D10). O que ela tentou gravar fica guardado na própria aba.
   - registros alterados por outra aba desde a última leitura desta aba são combinados campo a campo; se os dois
     mudaram o mesmo campo, nada é sobrescrito e o aviso aparece (D09: edições simultâneas sem descarte).
   As rotinas internas de restauração e exclusão gravam sem a guarda. */
const EPOCA="nos2-epoca", recoveryKey="nos2-restore-v1", QUARENTENA="nos2-restore-invalido";
const P=Storage.prototype, nativo={get:P.getItem, set:P.setItem, del:P.removeItem};
let interno=0;
const ehLocal=s=>{ try{ return s===window.localStorage; }catch(e){ return false; } };
const lerBruto=k=>{ try{ return nativo.get.call(localStorage,k); }catch(e){ return null; } };
const comInterno=f=>{ interno++; try{ return f(); } finally{ interno--; } };
const gravarInterno=(k,v)=>comInterno(()=>localStorage.setItem(k,v));
const apagarInterno=k=>comInterno(()=>localStorage.removeItem(k));
const novaEpoca=()=>{ const a=new Uint32Array(2); crypto.getRandomValues(a); return Date.now().toString(36)+"-"+a[0].toString(36)+a[1].toString(36); };
let epocaAba=lerBruto(EPOCA);
if(!epocaAba){ epocaAba=novaEpoca(); try{ comInterno(()=>nativo.set.call(localStorage,EPOCA,epocaAba)); }catch(e){} }
function gravarEpoca(v){ gravarInterno(EPOCA,v); epocaAba=v; }
function trocarEpoca(sufixo){ gravarEpoca(novaEpoca()+(sufixo||"")); base.clear(); }
/* BUILD-024 (DR-W5-04): a época sempre muda (as abas antigas continuam invalidadas), mas uma reversão íntegra
   registra de quais épocas veio. Uma aba cuja época está nessa lista viu exatamente os mesmos dados e retoma sem aviso. */
const idEpoca=e=>String(e||"").split(";")[0];
const origens=e=>{ const m=/;de=([^;]*)/.exec(e||""); return m?m[1].split(",").filter(Boolean):[]; };
const excluida=e=>/;x$/.test(e||"");
function epocaRevertida(anterior){ const l=[idEpoca(anterior),...origens(anterior)].filter(Boolean).slice(0,6); return novaEpoca()+(l.length?";de="+l.join(","):""); }
const base=new Map(); // valor visto por esta aba na primeira leitura ou na última gravação
const conflitos=[];
function guardarConflito(k,v,motivo){
  conflitos.push({k,motivo,t:Date.now()});
  // OBS-W5-01: depois de "Apagar tudo" em outra aba, nada do que esta aba tentou gravar é retido.
  if(excluida(lerBruto(EPOCA))&&lerBruto(EPOCA)!==epocaAba){ descartarConflitos(); avisoConflito(); return; }
  try{ const l=JSON.parse(sessionStorage.getItem("nos2c.conflitos")||"[]"); l.push({k,v,motivo,t:Date.now()}); sessionStorage.setItem("nos2c.conflitos",JSON.stringify(l.slice(-20))); }catch(e){}
  avisoConflito();
}
function descartarConflitos(){ conflitos.length=0; try{ sessionStorage.removeItem("nos2c.conflitos"); }catch(e){} }
function avisoConflito(){
  const mostrar=()=>{ if(document.getElementById("nos2Conflito")) return;
    const d=document.createElement("div"); d.id="nos2Conflito"; d.className="conflito"; d.setAttribute("data-conflito",""); d.setAttribute("role","alert");
    d.style.cssText="position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top));z-index:100;background:#2a2015;color:#efe6dc;border:1px solid #b8955a;border-radius:12px;padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;font:15px/1.35 -apple-system,system-ui,sans-serif";
    const t=document.createElement("span"); t.textContent="Os dados mudaram em outra aba. Para não perder nada, recarregue esta tela antes de continuar.";
    const b=document.createElement("button"); b.textContent="Recarregar"; b.style.cssText="min-height:44px;padding:0 16px;border-radius:10px;border:0;background:#b8955a;color:#1a1208;font:600 15px -apple-system,system-ui,sans-serif;flex:none";
    b.onclick=()=>location.reload(); d.append(t,b); document.body.appendChild(d); };
  if(document.body) mostrar(); else document.addEventListener("DOMContentLoaded",mostrar);
}
// Sem época gravada (armazenamento limpo por fora do app), a aba retoma a sua; só uma época diferente marca a aba como obsoleta.
function obsoleta(){ if(lerBruto("nos2-sync-wipe-pending-v1")!==null||restauracaoPendente()) return true; const e=lerBruto(EPOCA); if(e===null){ try{ comInterno(()=>nativo.set.call(localStorage,EPOCA,epocaAba)); }catch(_){} return false; }
  if(e===epocaAba) return false;
  if(origens(e).includes(idEpoca(epocaAba))){ epocaAba=e; return false; } // reversão íntegra: mesmos dados que esta aba conhecia
  return true; }
const ehRegistro=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const CONFLITO={};
const igualJ=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const MARCAS=new Set(["rev","seq"]); // carimbos de edição: vale o mais recente; qualquer outro campo alterado pelos dois é conflito
function combinar(b,m,t,chave){ // b = base desta aba, m = valor novo desta aba, t = valor atual gravado por outra aba
  if(igualJ(m,t)) return m; if(igualJ(m,b)) return t; if(igualJ(t,b)) return m;
  if(MARCAS.has(chave)&&typeof m==="number"&&typeof t==="number") return Math.max(m,t);
  if(ehRegistro(m)&&ehRegistro(t)&&(b===undefined||ehRegistro(b))){ const bb=b||{}, out=Object.create(null);
    const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k)?o[k]:undefined;
    for(const k of new Set([...Object.keys(t),...Object.keys(m)])){ const r=combinar(own(bb,k),own(m,k),own(t,k),k); if(r===CONFLITO) return CONFLITO; if(r!==undefined) out[k]=r; }
    return out; }
  return CONFLITO;
}
const ler=k=>{ if(k===null) return undefined; try{ return JSON.parse(k); }catch(e){ return CONFLITO; } };
P.getItem=function(k){ const v=nativo.get.call(this,k); if(!interno&&ehLocal(this)&&typeof k==="string"&&k.startsWith("nos2.")&&!base.has(k)) base.set(k,v); return v; };
P.setItem=function(k,v){
  if(interno||!ehLocal(this)||typeof k!=="string"||!k.startsWith("nos2.")) return nativo.set.call(this,k,v);
  v=String(v);
  if(obsoleta()){ guardarConflito(k,v,"época"); return; } // D09/D10: aba obsoleta não grava
  const atual=lerBruto(k), b=base.has(k)?base.get(k):atual;
  if(atual===b){ nativo.set.call(this,k,v); base.set(k,v); return; }
  const r=combinar(ler(b),ler(v),ler(atual));
  if(r===CONFLITO||[ler(b),ler(v),ler(atual)].includes(CONFLITO)){ guardarConflito(k,v,"campo"); return; }
  nativo.set.call(this,k,JSON.stringify(r)); base.set(k,v);
};
P.removeItem=function(k){
  if(interno||!ehLocal(this)||typeof k!=="string"||!k.startsWith("nos2.")) return nativo.del.call(this,k);
  if(obsoleta()){ guardarConflito(k,null,"época"); return; }
  nativo.del.call(this,k); base.set(k,null);
};
// Restauração em andamento (";r"): espera o desfecho (concluída → aviso; revertida íntegra → retoma sem aviso). Limite de 5 s.
const emRestauracao=e=>/;r$/.test(e||"");
const restauracaoPendente=()=>lerBruto(recoveryKey)!==null||emRestauracao(lerBruto(EPOCA));
function comTravaDados(operacao){
  return navigator.locks?.request
    ? navigator.locks.request(recoveryKey,{signal:AbortSignal.timeout(15000)},operacao)
    : Promise.reject(Error("trava-indisponivel"));
}
function conferirEpoca(n){ if(!obsoleta()) return; const e=lerBruto(EPOCA);
  if(restauracaoPendente()&&n<20){ setTimeout(()=>conferirEpoca(n+1),250); return; }
  if(excluida(e)) descartarConflitos(); avisoConflito(); }
window.addEventListener("storage",e=>{
  if(e.key==="nos2-sync-wipe-pending-v1"&&e.newValue!==null){ lock.lock(PAGE!=="index"); if(PAGE==="index") window.Nos2Index?.recheck(); return; }
  if(e.key!==EPOCA&&e.key!==recoveryKey&&e.key!==null) return; conferirEpoca(0);
});
let modulosExclusao;
function prepararExclusao(){
  if(!modulosExclusao){
    modulosExclusao=Promise.all([import("./sync/wipe.mjs"),import("./sync/vault.mjs")]).catch(error=>{
      modulosExclusao=undefined;
      throw error;
    });
  }
  return modulosExclusao;
}
const managedPairingEndpoint='https://nos2-sync-oficial.thiiiaggo.workers.dev/pair';
function pairingEndpoint(configured){
  if(!configured)return null;
  const address=new URL(configured,location.href);
  if(address.origin===location.origin&&['localhost','127.0.0.1'].includes(address.hostname)&&address.pathname==='/pair'&&!address.search&&!address.hash)return address;
  if(location.origin==='https://thiiaggo08.github.io'&&location.pathname.startsWith('/Nos2/')&&address.href===managedPairingEndpoint)return address;
  return null;
}
const store = {
  get(k, def){ try{ const v=localStorage.getItem("nos2."+k); return v==null?def:JSON.parse(v); }catch(e){ return def; } },
  set(k, v){ try{ localStorage.setItem("nos2."+k, JSON.stringify(v)); return true; }catch(e){ return false; } },
  del(k){ try{ localStorage.removeItem("nos2."+k); }catch(e){} },
  keys(){ const out=[]; try{ for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k&&k.startsWith("nos2.")) out.push(k); } }catch(e){} return out; },
  // D10: a cópia de recuperação sai antes de tudo e a época muda, para nenhuma carga ou aba antiga repovoar o perfil
  wipe({localFirst=false}={}){ return comTravaDados(async()=>{
    const [{wipePairingAndData},{openVault}]=await prepararExclusao();
    const configured=document.querySelector('meta[name="nos2-relay-endpoint"]')?.content;
    const endpoint=pairingEndpoint(configured);
    return wipePairingAndData({storage:localStorage,vault:openVault(),locks:navigator.locks,endpoint,localFirst,eraseData:async()=>{
    trocarEpoca(";x");
    apagarInterno(recoveryKey);
    apagarInterno(QUARENTENA);
    for(const k of store.keys()) apagarInterno(k);
    const legados=Object.keys(localStorage).filter(k=>k==="nd2"||k==="missao-a-dois-v1"||k.startsWith("nd_img_"));
    for(const k of legados) apagarInterno(k);
    descartarConflitos();
    sessionStorage.clear();
    await new Promise((resolve,reject)=>{
      const request=indexedDB.deleteDatabase("nos2-fotos");
      request.onsuccess=()=>resolve();
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>reject(Error("fotos-bloqueadas"));
    });
    }});
  }); }
};
// Restore only the same local records as backupData. Never journal the PIN.
const restorable=k=>k.startsWith("nos2.")&&k.length>5&&k!=="nos2.pin"&&k!=="nos2.pinfail";
const snapshot=()=>Object.fromEntries(store.keys().filter(restorable).map(k=>[k,lerBruto(k)]));
/* D12: domínio dos campos conhecidos de Nós Dois. Campos desconhecidos continuam aceitos e preservados. */
const inteiro=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const papelOk=r=>r==null||inteiro(r,0,2);
function respostaOk(v){
  if(Array.isArray(v)) return v.length>=1&&v.length<=2&&inteiro(v[0],0,3)&&papelOk(v[1]); // variante histórica [grau, papel]
  return ehRegistro(v)&&inteiro(v.n,0,3)&&papelOk(v.r);
}
const valores=(o,ok)=>Object.values(o).every(ok);
function validarND(nd){
  if(!ehRegistro(nd)) return false;
  for(const key of ["pos","posLegacy","resp","mapa","quem","posFeita","posRep"]) if(key in nd&&!ehRegistro(nd[key])) return false;
  for(const key of ["posPulo","fantPulo","custom","parCustom"]) if(key in nd&&!Array.isArray(nd[key])) return false;
  if(nd.resp&&!valores(nd.resp,respostaOk)) return false;
  // BUILD-024 (DR-W5-01): ids antigos "p<n>" ainda não migrados aceitam qualquer valor simples (a migração arquiva);
  // posLegacy é o arquivo gravado pela migração: lista de valores antigos (ou um valor 0–2 isolado).
  if(nd.pos&&!Object.entries(nd.pos).every(([k,v])=>/^p\d+$/.test(k)?(v===null||["boolean","number","string"].includes(typeof v)):inteiro(v,0,2))) return false;
  if(nd.posLegacy&&!valores(nd.posLegacy,v=>Array.isArray(v)||inteiro(v,0,2))) return false;
  if(nd.quem&&!valores(nd.quem,v=>inteiro(v,0,3))) return false;
  if(nd.mapa&&!valores(nd.mapa,v=>inteiro(v,0,2))) return false;
  if(nd.posRep&&!valores(nd.posRep,v=>inteiro(v,0,1))) return false;
  if("hora" in nd&&!(nd.hora===null||inteiro(nd.hora,0,2))) return false;
  for(const key of ["posPulo","fantPulo"]) if(nd[key]&&!nd[key].every(x=>typeof x==="string")) return false;
  for(const key of ["custom","parCustom"]) if(nd[key]&&!nd[key].every(c=>ehRegistro(c)&&typeof c.id==="string"&&typeof c.t==="string")) return false;
  return true;
}
function validateBackup(obj){
  if(!ehRegistro(obj)||obj.app!=="nos2"||obj.v!==SCHEMA_VERSION||!ehRegistro(obj.data)) throw "formato";
  const d=obj.data;
  if(!Object.hasOwn(d,"nos2.settings"))throw "formato";
  for(const [k,v] of Object.entries(d)){
    if(!restorable(k)||typeof v!=="string")throw "formato";
    let parsed; try{ parsed=JSON.parse(v); }catch(e){ throw "formato"; }
    if(k==="nos2.settings"&&(!ehRegistro(parsed)||typeof parsed.pass!=="string"||parsed.pass.length<6))throw "formato";
    if(k==="nos2.meta"&&(!ehRegistro(parsed)||parsed.schemaVersion!==SCHEMA_VERSION))throw "formato";
    if(k==="nos2.nd"&&!validarND(parsed))throw "formato";
  }
  return d;
}
function applySnapshot(data){
  const old=snapshot();
  // Drop extra keys and shrink values before growing others.
  for(const k of Object.keys(old))if(!Object.hasOwn(data,k))apagarInterno(k);
  const delta=k=>data[k].length-(old[k]?.length||0);
  for(const k of Object.keys(data).sort((a,b)=>delta(a)-delta(b))){
    if(old[k]!==data[k])gravarInterno(k,data[k]);
  }
  const current=snapshot();
  if(Object.keys(current).length!==Object.keys(data).length||Object.keys(data).some(k=>data[k]!==current[k]))throw Error("verify");
}
/* D11: a cópia de recuperação tem formato próprio com contagem e soma de verificação.
   Só é aplicada se estiver íntegra; o formato antigo (objeto simples da v48) só vale se passar pela mesma validação de um backup.
   Cópia ilegível, vazia, incompleta ou adulterada é posta de lado e o estado atual fica como está. */
function embrulhar(dados,ep){ const corpo=JSON.stringify(dados); return JSON.stringify({nos2Recuperacao:2,n:Object.keys(dados).length,h:hash(corpo),corpo,ep:typeof ep==="string"?ep:undefined,t:Date.now()}); }
function epocaDoDiario(raw){ try{ const o=JSON.parse(raw); return o&&o.nos2Recuperacao===2&&typeof o.ep==="string"?o.ep:null; }catch(e){ return null; } }
function lerRecuperacao(raw){
  let o; try{ o=JSON.parse(raw); }catch(e){ return null; }
  if(ehRegistro(o)&&o.nos2Recuperacao===2){
    if(typeof o.corpo!=="string"||hash(o.corpo)!==o.h) return null;
    let d; try{ d=JSON.parse(o.corpo); }catch(e){ return null; }
    if(!ehRegistro(d)||Object.keys(d).length!==o.n||!Object.keys(d).every(k=>restorable(k)&&typeof d[k]==="string")) return null;
    return d;
  }
  try{ return validateBackup({app:"nos2",v:SCHEMA_VERSION,data:o}); }catch(e){ return null; }
}
function recoverBackup(){
  const raw=lerBruto(recoveryKey);
  if(raw===null)return;
  const data=lerRecuperacao(raw);
  if(!data){ try{ gravarInterno(QUARENTENA,raw); }catch(e){} apagarInterno(recoveryKey); return; }
  applySnapshot(data); // falha aqui (ex.: falta de espaço) mantém a cópia e bloqueia a abertura (applySnapshot confere byte a byte)
  const ep=epocaDoDiario(raw);
  if(ep){ gravarEpoca(epocaRevertida(ep)); base.clear(); } else trocarEpoca();
  apagarInterno(recoveryKey);
}
function commitBackup(obj){
  const next=validateBackup(obj);
  if(lerBruto("nos2-sync-wipe-pending-v1")!==null)throw "wipe-pending";
  if(!lock.isUnlocked())throw "locked";
  if(lerBruto(recoveryKey)!==null)throw "journal";
  if(obsoleta())throw "stale";
  const raw=embrulhar(snapshot(),lerBruto(EPOCA)||epocaAba);
  gravarInterno(recoveryKey,raw);
  try{
    if(lerBruto(recoveryKey)!==raw)throw Error("journal");
    trocarEpoca(";r");
    applySnapshot(next);
    trocarEpoca();
    apagarInterno(recoveryKey);
  }catch(e){
    try{recoverBackup();}catch(_){ throw "journal";}
    throw e;
  }
}
/* BUILD-024: com a trava obtida, o localStorage desta aba pode ainda não refletir o fim da restauração de outra aba
   (cópia de recuperação ou época ";r" visíveis por alguns milissegundos). Espera até 1 s antes de recusar por "journal". */
async function aguardarOutraRestauracao(){ for(let i=0;i<20&&(lerBruto(recoveryKey)!==null||/;r$/.test(lerBruto(EPOCA)||""));i++) await new Promise(r=>setTimeout(r,50)); }
async function restoreBackup(obj,session=lock.generation()){
  return comTravaDados(async()=>{ await aguardarOutraRestauracao(); if(lock.generation()!==session) throw "locked"; return commitBackup(obj); });
}
function migrate(){
  const meta=store.get("meta",null);
  if(!meta){ store.set("meta",{schemaVersion:SCHEMA_VERSION,created:new Date().toISOString()}); return; }
  if(meta.schemaVersion!==SCHEMA_VERSION){ /* futuras migrações entram aqui */ meta.schemaVersion=SCHEMA_VERSION; store.set("meta",meta); }
}
function avisarRestauracaoPendente(){
  document.documentElement.style.visibility="hidden";
  const m=()=>{ document.body.textContent="Restauração interrompida. Libere espaço sem apagar os dados do app e abra novamente."; document.documentElement.style.visibility=""; };
  if(document.body&&document.readyState!=="loading") m(); else document.addEventListener("DOMContentLoaded",m);
}
// Uma cópia de recuperação pode pertencer a uma aba suspensa. A mesma trava
// protege a restauração, a recuperação e a exclusão, independentemente da idade.
if(restauracaoPendente()&&lerBruto("nos2-sync-wipe-pending-v1")===null){
  document.documentElement.style.visibility="hidden";
  comTravaDados(()=>{
    if(lerBruto("nos2-sync-wipe-pending-v1")!==null)return;
    if(lerBruto(recoveryKey)!==null) recoverBackup();
    if(emRestauracao(lerBruto(EPOCA))) trocarEpoca();
  }).then(()=>location.reload(),()=>avisarRestauracaoPendente());
  throw Error("Recuperação pendente");
}
migrate();

/* ---------- configurações ---------- */
const DEF_SETTINGS={me:"",nameA:"",nameB:"",pron:"Ela",pass:""};
const settings={
  get(){ return Object.assign({},DEF_SETTINGS,store.get("settings",{})); },
  save(s){ store.set("settings",s); },
  ready(){ const s=settings.get(); return !!(s.me&&s.pass); },
  name(p){ const s=settings.get(); return p==="A"?(s.nameA||"Jogador A"):(s.nameB||"Jogador B"); },
  other(){ return settings.get().me==="B"?"A":"B"; }
};

/* ---------- utilidades ---------- */
const esc=s=>String(s==null?"":s).replace(/[&<>"'`]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;","`":"&#96;"}[c]));
/* AUD-001: higiene de dados vindos de códigos ou arquivos (nunca confiar no conteúdo decifrado) */
const limpa={
  txt(v,max){ return typeof v==="string"?v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,"").slice(0,max||500):""; },
  nome(v){ return limpa.txt(v,40).replace(/'/g,"\u2019").replace(/"/g,"\u201D").replace(/&/g," e ").replace(/[<>`\\]/g,"").replace(/\s+/g," ").trim(); }, // AUD-012: apóstrofo tipográfico em vez de sumir
  int(v,min,max,def){ return Number.isInteger(v)&&v>=min&&v<=max?v:def; },
  id(v,re){ return typeof v==="string"&&re.test(v)?v:null; },
  lista(v,max){ return Array.isArray(v)?v.slice(0,max||500):[]; },
  imagem(v){ return typeof v==="string"&&v.length<3e6&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/]+=*$/.test(v)?v:null; }
};
function hash(s){let h=1779033703^s.length;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19}return h>>>0}
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function seededShuffle(arr,seed){const r=rng(hash(seed));const d=arr.slice();for(let i=d.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[d[i],d[j]]=[d[j],d[i]]}return d}
function randInt(n){ const a=new Uint32Array(1); crypto.getRandomValues(a); return a[0]%n; }
async function copyText(t){
  try{ await navigator.clipboard.writeText(t); return true; }
  catch(e){ try{ const ta=document.createElement("textarea"); ta.value=t; ta.setAttribute("readonly",""); ta.style.position="fixed"; ta.style.opacity="0"; document.body.appendChild(ta); ta.select(); const ok=document.execCommand("copy"); ta.remove(); return ok; }catch(e2){ return false; } }
}

/* ---------- baralhos sem repetição até esgotar ---------- */
function createCycle(ids, {random=Math.random, checkpoint}={}) {
  if(!Array.isArray(ids)||!ids.length||ids.some(id=>typeof id!=='string'||!id.trim())||new Set(ids).size!==ids.length) throw Error('catalogo invalido');
  ids=ids.slice(); const canonical=ids.slice().sort(), catalogSet=new Set(ids);
  const validList=a=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(id=>catalogSet.has(id));
  const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw Error('aleatoriedade invalida');const j=Math.floor(r*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
  let remaining=ids.slice(), cycle=1;
  if(checkpoint!==undefined){if(!checkpoint||checkpoint.version!==1||!validList(checkpoint.catalog)||JSON.stringify(checkpoint.catalog.slice().sort())!==JSON.stringify(canonical)||!validList(checkpoint.remaining)||!Number.isSafeInteger(checkpoint.cycle)||checkpoint.cycle<1)throw Error('checkpoint invalido');remaining=checkpoint.remaining.slice();cycle=checkpoint.cycle;}
  return Object.freeze({
    draw(count){if(!Number.isInteger(count)||count<1||count>ids.length)throw Error('quantidade invalida');let next=remaining.slice(), c=cycle, selected=[];
      while(selected.length<count){if(!next.length){if(c===Number.MAX_SAFE_INTEGER)throw Error('limite de ciclos');c++;next=ids.slice();}const selectedSet=new Set(selected);const eligible=next.filter(id=>!selectedSet.has(id));if(!eligible.length)throw Error('estado inconsistente');const batch=shuffle(eligible).slice(0,count-selected.length);selected.push(...batch);const batchSet=new Set(batch);next=next.filter(id=>!batchSet.has(id));}
      remaining=next;cycle=c;return selected;
    },
    checkpoint(){return {version:1,catalog:canonical.slice(),remaining:remaining.slice(),cycle};}
  });
}

const deck={
  _all(){ return store.get("decks",{}); },
  draw(key, ids, filter){
    ids=[...new Set(ids.map(String))]; const idSet=new Set(ids), all=deck._all(); const st=all[key]||{r:null};
    let rem=(Array.isArray(st.r)?[...new Set(st.r)]:ids.slice()).filter(x=>idSet.has(x));
    const eligible=filter?ids.filter(filter):ids;
    if(!eligible.length) return null;
    const eligibleSet=new Set(eligible);let cand=rem.filter(x=>eligibleSet.has(x));
    let cycle=Number.isSafeInteger(st.cycle)&&st.cycle>0?st.cycle:1;
    if(!cand.length){ rem=[...new Set([...rem,...eligible])]; cand=eligible; cycle++; }
    const pick=cand[randInt(cand.length)];
    rem.splice(rem.indexOf(pick),1);
    all[key]={r:rem,cycle}; store.set("decks",all); return pick;
  },
  drawMany(key, ids, count){
    ids=ids.map(String); const idSet=new Set(ids), all=deck._all(); const st=all[key];
    const remaining=st&&Array.isArray(st.r)?[...new Set(st.r.filter(x=>idSet.has(x)))]:ids.slice();
    const cycle=createCycle(ids,{random:()=>randInt(4294967296)/4294967296,checkpoint:{version:1,catalog:ids.slice(),remaining,cycle:st&&Number.isSafeInteger(st.cycle)&&st.cycle>0?st.cycle:1}});
    const selected=cycle.draw(count), checkpoint=cycle.checkpoint(); all[key]={r:checkpoint.remaining,cycle:checkpoint.cycle};
    store.set("decks",all); return selected;
  },
  remaining(key, ids, filter){ ids=ids.map(String); const idSet=new Set(ids), st=deck._all()[key]; let rem=(st&&st.r?st.r:ids).filter(x=>idSet.has(x)); return filter?rem.filter(filter).length:rem.length; },
  cycle(key){ const st=deck._all()[key];return st&&Number.isSafeInteger(st.cycle)&&st.cycle>0?st.cycle:1; },
  isFresh(key){ const st=deck._all()[key]; return !st||!st.r; },
  reset(key){ const all=deck._all(); delete all[key]; store.set("decks",all); },
  /* devolve itens ao sorteio (ex.: cartas puladas voltam depois da partida) */
  putBack(key, ids){ const all=deck._all(), st=all[key]; if(!st||!st.r) return; const present=new Set(st.r); ids.map(String).forEach(x=>{ if(!present.has(x)){st.r.push(x);present.add(x);} }); store.set("decks",all); }
};

/* ---------- cripto (WebCrypto: PBKDF2 + AES-GCM) ---------- */
const te=new TextEncoder(), td=new TextDecoder();
function b64u(bytes){ let s=""; for(let i=0;i<bytes.length;i+=0x8000) s+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000)); return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); }
function unb64u(str){ str=str.replace(/\s+/g,"").replace(/-/g,"+").replace(/_/g,"/"); while(str.length%4) str+="="; const s=atob(str); const out=new Uint8Array(s.length); for(let i=0;i<s.length;i++) out[i]=s.charCodeAt(i); return out; }
const ITER=200000;
async function deriveKey(pass,salt,iter){
  const base=await crypto.subtle.importKey("raw",te.encode(pass),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:iter||ITER,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function pipe(bytes,stream){ const s=new Blob([bytes]).stream().pipeThrough(stream); return new Uint8Array(await new Response(s).arrayBuffer()); }
async function encrypt(obj,pass,prefix){
  let data=te.encode(JSON.stringify(obj)), flag=0;
  if(typeof CompressionStream!=="undefined"){ try{ data=await pipe(data,new CompressionStream("deflate-raw")); flag=1; }catch(e){ data=te.encode(JSON.stringify(obj)); flag=0; } }
  const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await deriveKey(pass,salt);
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:te.encode(prefix)},key,data));
  const out=new Uint8Array(1+16+12+ct.length); out[0]=flag; out.set(salt,1); out.set(iv,17); out.set(ct,29);
  return prefix+b64u(out);
}
async function decrypt(code,pass,prefix){
  code=String(code||"").trim(); if(!code.startsWith(prefix)) throw "formato";
  let raw; try{ raw=unb64u(code.slice(prefix.length)); }catch(e){ throw "formato"; }
  if(raw.length<30) throw "formato";
  const flag=raw[0], salt=raw.slice(1,17), iv=raw.slice(17,29), ct=raw.slice(29);
  if(flag!==0&&flag!==1)throw "formato";
  let data; try{ const key=await deriveKey(pass,salt); data=new Uint8Array(await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:te.encode(prefix)},key,ct)); }catch(e){ throw "senha"; }
  if(flag===1){ if(typeof DecompressionStream==="undefined") throw "formato"; data=await pipe(data,new DecompressionStream("deflate-raw")); }
  try{ return JSON.parse(td.decode(data)); }catch(e){ throw "formato"; }
}

/* ---------- PIN ---------- */
async function pinDigest(pin,salt,iter){
  const base=await crypto.subtle.importKey("raw",te.encode("nos2-pin:"+pin),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations:iter,hash:"SHA-256"},base,256);
  return b64u(new Uint8Array(bits));
}
const pin={
  exists(){ return !!store.get("pin",null); },
  async set(p){ const salt=crypto.getRandomValues(new Uint8Array(16)); const iter=150000; store.set("pin",{salt:b64u(salt),iter,hash:await pinDigest(p,salt,iter)}); store.del("pinfail"); },
  // BUILD-024 (DR-W5-02): aba obsoleta não confere PIN nem desbloqueia; recarrega antes (nenhuma tentativa é avaliada).
  async check(p){ if(obsoleta()){ try{ location.reload(); }catch(e){} return new Promise(()=>{}); }
    const r=store.get("pin",null); if(!r) return false; return (await pinDigest(p,unb64u(r.salt),r.iter))===r.hash; },
  fails(){ return store.get("pinfail",{n:0,until:0}); },
  // contador gravado fora da guarda de época: nunca é descartado por conflito entre abas
  fail(){ const f=pin.fails(); if(obsoleta()) return f; f.n++; if(f.n>=5){ const esperas=[30,60,300,900,1800,3600]; f.lv=Math.min((f.lv||0),esperas.length-1); f.until=Date.now()+esperas[f.lv]*1000; f.lv++; f.n=0; } try{ gravarInterno("nos2.pinfail",JSON.stringify(f)); }catch(e){} return f; }, // AUD-004: espera cresce
  ok(){ if(obsoleta()) return; try{ apagarInterno("nos2.pinfail"); }catch(e){} }
};

/* ---------- trava de sessão ---------- */
let sessionGeneration=0;
const lock={
  generation(){ return sessionGeneration; },
  isUnlocked(){ try{ if(lerBruto("nos2-sync-wipe-pending-v1")!==null||(excluida(lerBruto(EPOCA))&&lerBruto(EPOCA)!==epocaAba)) return false; if(sessionStorage.getItem("nos2.unlocked")!=="1") return false; const h=+sessionStorage.getItem("nos2.hiddenAt")||0; if(h&&Date.now()-h>LOCK_MS){ lock.lock(false); return false; } return true; }catch(e){ return false; } },
  unlock(){ sessionGeneration++; try{ sessionStorage.setItem("nos2.unlocked","1"); sessionStorage.removeItem("nos2.hiddenAt"); }catch(e){} },
  lock(go){
    sessionGeneration++;
    try{ sessionStorage.removeItem("nos2.unlocked"); sessionStorage.removeItem("nos2.hiddenAt"); }catch(e){}
    // Interrupção local, sem presumir identidade independente ou avançar jogos.
    try{ window.dispatchEvent(new Event("nos2:bloqueio")); }catch(e){}
    try{ speechSynthesis.cancel(); }catch(e){}
    try{ document.querySelectorAll("audio,video").forEach(m=>m.pause()); }catch(e){}
    try{ tela.encerrar(); }catch(e){}
    if(go!==false) location.replace("./index.html");
  }
};
function irParaPIN(){ try{ sessionStorage.setItem("nos2.retorno",(location.pathname.split("/").pop()||"index.html")+location.search+location.hash); }catch(e){} document.documentElement.style.visibility="hidden"; location.replace("./index.html"); }
function onHide(){ try{ if(sessionStorage.getItem("nos2.unlocked")==="1") sessionStorage.setItem("nos2.hiddenAt",String(Date.now())); }catch(e){} }
function onShow(){
  if(PAGE==="index"){ if(window.Nos2Index) window.Nos2Index.recheck(); return; }
  if(!lock.isUnlocked()) irParaPIN();
  else { try{ sessionStorage.removeItem("nos2.hiddenAt"); }catch(e){} }
}
document.addEventListener("visibilitychange",()=>{ if(document.hidden) onHide(); else onShow(); });
window.addEventListener("pagehide",onHide);
window.addEventListener("pageshow",e=>{ if(e.persisted) onShow(); });

/* páginas de modo: nada aparece sem PIN */
if(PAGE && PAGE!=="index"){
  if(!lock.isUnlocked()||!pin.exists()) irParaPIN();
}

/* service worker */
const VERSAO="78-candidata-oficial-r01"; // mesma numeração do service worker (sw.js)
/* PWA-01: nova versão espera o toque em "Atualizar"; antes, a página pausa e salva o que estiver em andamento */
function avisoAtualizar(reg){
  if(!reg.waiting||!navigator.serviceWorker.controller||document.getElementById("nos2Upd")) return;
  if(PAGE!=="index") return;
  const d=document.createElement("div"); d.id="nos2Upd"; d.setAttribute("role","status");
  d.style.cssText="position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top));z-index:99;background:#2a2015;color:#efe6dc;border:1px solid #b8955a;border-radius:12px;padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;font:14px/1.3 -apple-system,system-ui,sans-serif;box-shadow:0 6px 24px #0008";
  const t=document.createElement("span"); t.textContent="Nova versão do app disponível.";
  const b=document.createElement("button"); b.textContent="Atualizar"; b.style.cssText="min-height:44px;padding:0 16px;border-radius:10px;border:0;background:#b8955a;color:#1a1208;font:600 15px -apple-system,system-ui,sans-serif";
  b.onclick=()=>{ const home=document.getElementById("v-home"); if(!lock.isUnlocked()||!home||!home.getClientRects().length){t.textContent="Volte ao início desbloqueado para atualizar.";return;} if(!reg.waiting){d.remove();return;} try{window.dispatchEvent(new Event("nos2:antesDeAtualizar"));}catch(e){t.textContent="Não foi possível preparar a atualização. Tente novamente.";return;} b.disabled=true;b.textContent="Atualizando…";reg.waiting.postMessage({tipo:"atualizar"}); };
  d.append(t,b); document.body.appendChild(d);
}
if("serviceWorker" in navigator && location.protocol!=="file:"){
  let recarregou=false;
  navigator.serviceWorker.addEventListener("controllerchange",()=>{ if(recarregou) return; if(document.getElementById("nos2Upd")){ recarregou=true; location.reload(); } });
  window.addEventListener("load",()=>{ navigator.serviceWorker.register("./sw.js").then(reg=>{
    avisoAtualizar(reg);
    reg.addEventListener("updatefound",()=>{ const w=reg.installing; if(w) w.addEventListener("statechange",()=>{ if(w.state==="installed") avisoAtualizar(reg); }); });
    document.addEventListener("visibilitychange",()=>{ if(!document.hidden) reg.update().catch(()=>{}); });
  }).catch(()=>{}); });
}

/* ---------- tela acesa nas sessões guiadas (4.2) ----------
   Cada sessão começa com "Manter a tela acesa" ligado. Ao pausar ou encerrar, o bloqueio automático volta ao normal. */
const tela={
  quer:true, lock:null, rodando:false,
  suportado(){ return "wakeLock" in navigator; },
  pedindo:false,
  async pedir(){ if(!tela.quer||!tela.rodando||document.hidden||!tela.suportado()||tela.lock||tela.pedindo) return;
    tela.pedindo=true;
    try{ const l=await navigator.wakeLock.request("screen");
      if(!tela.quer||!tela.rodando||document.hidden){ l.release(); } // pausaram enquanto o pedido chegava
      else { tela.lock=l; l.addEventListener("release",()=>{ if(tela.lock===l) tela.lock=null; }); } }
    catch(e){ tela.lock=null; }
    tela.pedindo=false; },
  soltar(){ try{ if(tela.lock) tela.lock.release(); }catch(e){} tela.lock=null; },
  iniciarSessao(){ tela.quer=true; tela.rodando=true; tela.pedir(); },
  continuar(){ tela.rodando=true; tela.pedir(); },
  pausar(){ tela.rodando=false; tela.soltar(); },
  encerrar(){ tela.rodando=false; tela.soltar(); },
  alternar(on){ tela.quer=!!on; if(on) tela.pedir(); else tela.soltar(); },
  html(){ return `<label style="display:flex;gap:10px;align-items:center;margin:12px 0;font-size:14px;min-height:44px;cursor:pointer"><input type="checkbox" style="width:22px;height:22px" ${tela.quer?"checked":""} onchange="Nos2.tela.alternar(this.checked)"> Manter a tela acesa</label>`; }
};
document.addEventListener("visibilitychange",()=>{ if(document.hidden) tela.soltar(); });

/* PWA-02: pede ao sistema para não apagar os dados (sem presumir que aceite) */
async function pedirPersistencia(){ try{ if(!navigator.storage||!navigator.storage.persist) return "indisponivel"; if(await navigator.storage.persisted()) return "sim"; return (await navigator.storage.persist())?"sim":"nao"; }catch(e){ return "indisponivel"; } }
/* Códigos: compartilhar e ler o que foi copiado (iPhone pede "Colar" na primeira vez) */
const podeEnviar=()=>!!navigator.share;
async function compartilhar(texto){ try{ await navigator.share({text:texto}); return "ok"; }catch(e){ return e&&e.name==="AbortError"?"cancelou":"erro"; } }
async function lerCopiado(){ try{ return (navigator.clipboard&&navigator.clipboard.readText)?String(await navigator.clipboard.readText()||""):""; }catch(e){ return ""; } }
const sync={ obsoleta:()=>obsoleta(), aviso:()=>avisoConflito() };
window.Nos2={VERSAO,pairingEndpoint,prepararExclusao,sync,restoreBackup,podeEnviar,compartilhar,lerCopiado,pedirPersistencia,limpa,tela,SCHEMA_VERSION,store,settings,esc,hash,rng,seededShuffle,randInt,copyText,deck,encrypt,decrypt,pin,lock,b64u,unb64u};
})();
