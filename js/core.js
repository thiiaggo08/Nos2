/* Nós 2 — núcleo compartilhado: armazenamento, configurações, cripto, PIN, trava, baralhos sem repetição. */
(function(){
"use strict";
const SCHEMA_VERSION = 1;
const LOCK_MS = 2*60*1000;
const PAGE = (document.documentElement.dataset.page||"");

/* ---------- armazenamento ---------- */
const store = {
  get(k, def){ try{ const v=localStorage.getItem("nos2."+k); return v==null?def:JSON.parse(v); }catch(e){ return def; } },
  set(k, v){ try{ localStorage.setItem("nos2."+k, JSON.stringify(v)); return true; }catch(e){ return false; } },
  del(k){ try{ localStorage.removeItem("nos2."+k); }catch(e){} },
  keys(){ const out=[]; try{ for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k&&k.startsWith("nos2.")) out.push(k); } }catch(e){} return out; },
  wipe(){ store.keys().forEach(k=>{ try{ localStorage.removeItem(k); }catch(e){} }); try{ sessionStorage.clear(); }catch(e){} try{ indexedDB.deleteDatabase("nos2-fotos"); }catch(e){}
    try{ const leg=[]; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k==="nd2"||k==="missao-a-dois-v1"||(k&&k.startsWith("nd_img_"))) leg.push(k); } leg.forEach(k=>localStorage.removeItem(k)); }catch(e){} } // AUD-002 e AUD-013: fotos das posições e restos dos protótipos
};
function migrate(){
  const meta=store.get("meta",null);
  if(!meta){ store.set("meta",{schemaVersion:SCHEMA_VERSION,created:new Date().toISOString()}); return; }
  if(meta.schemaVersion!==SCHEMA_VERSION){ /* futuras migrações entram aqui */ meta.schemaVersion=SCHEMA_VERSION; store.set("meta",meta); }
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
const deck={
  _all(){ return store.get("decks",{}); },
  draw(key, ids, filter){
    ids=ids.map(String); const all=deck._all(); const st=all[key]||{r:null};
    let rem=(st.r||ids.slice()).filter(x=>ids.includes(x));
    let cand=filter?rem.filter(filter):rem;
    if(!cand.length){ rem=ids.slice(); cand=filter?rem.filter(filter):rem; }
    if(!cand.length) return null;
    const pick=cand[randInt(cand.length)];
    rem.splice(rem.indexOf(pick),1);
    all[key]={r:rem}; store.set("decks",all); return pick;
  },
  remaining(key, ids, filter){ ids=ids.map(String); const st=deck._all()[key]; let rem=(st&&st.r?st.r:ids).filter(x=>ids.includes(x)); return filter?rem.filter(filter).length:rem.length; },
  isFresh(key){ const st=deck._all()[key]; return !st||!st.r; },
  reset(key){ const all=deck._all(); delete all[key]; store.set("decks",all); },
  /* devolve itens ao sorteio (ex.: cartas puladas voltam depois da partida) */
  putBack(key, ids){ const all=deck._all(), st=all[key]; if(!st||!st.r) return; ids.map(String).forEach(x=>{ if(!st.r.includes(x)) st.r.push(x); }); store.set("decks",all); }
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
  async check(p){ const r=store.get("pin",null); if(!r) return false; return (await pinDigest(p,unb64u(r.salt),r.iter))===r.hash; },
  fails(){ return store.get("pinfail",{n:0,until:0}); },
  fail(){ const f=pin.fails(); f.n++; if(f.n>=5){ const esperas=[30,60,300,900,1800,3600]; f.lv=Math.min((f.lv||0),esperas.length-1); f.until=Date.now()+esperas[f.lv]*1000; f.lv++; f.n=0; } store.set("pinfail",f); return f; }, // AUD-004: espera cresce
  ok(){ store.del("pinfail"); }
};

/* ---------- trava de sessão ---------- */
const lock={
  isUnlocked(){ try{ if(sessionStorage.getItem("nos2.unlocked")!=="1") return false; const h=+sessionStorage.getItem("nos2.hiddenAt")||0; if(h&&Date.now()-h>LOCK_MS){ lock.lock(false); return false; } return true; }catch(e){ return false; } },
  unlock(){ try{ sessionStorage.setItem("nos2.unlocked","1"); sessionStorage.removeItem("nos2.hiddenAt"); }catch(e){} },
  lock(go){ try{ sessionStorage.removeItem("nos2.unlocked"); sessionStorage.removeItem("nos2.hiddenAt"); }catch(e){} if(go!==false) location.replace("./index.html"); }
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
const VERSAO="38"; // mesma numeração do service worker (sw.js)
/* PWA-01: nova versão espera o toque em "Atualizar"; antes, a página pausa e salva o que estiver em andamento */
function avisoAtualizar(reg){
  if(!reg.waiting||!navigator.serviceWorker.controller||document.getElementById("nos2Upd")) return;
  const d=document.createElement("div"); d.id="nos2Upd"; d.setAttribute("role","status");
  d.style.cssText="position:fixed;left:12px;right:12px;top:calc(10px + env(safe-area-inset-top));z-index:99;background:#2a2015;color:#efe6dc;border:1px solid #b8955a;border-radius:12px;padding:10px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;font:14px/1.3 -apple-system,system-ui,sans-serif;box-shadow:0 6px 24px #0008";
  const t=document.createElement("span"); t.textContent="Nova versão do app disponível.";
  const b=document.createElement("button"); b.textContent="Atualizar"; b.style.cssText="min-height:44px;padding:0 16px;border-radius:10px;border:0;background:#b8955a;color:#1a1208;font:600 15px -apple-system,system-ui,sans-serif";
  b.onclick=()=>{ try{ window.dispatchEvent(new Event("nos2:antesDeAtualizar")); }catch(e){} b.disabled=true; b.textContent="Atualizando…"; if(reg.waiting) reg.waiting.postMessage({tipo:"atualizar"}); };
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
window.Nos2={VERSAO,podeEnviar,compartilhar,lerCopiado,pedirPersistencia,limpa,tela,SCHEMA_VERSION,store,settings,esc,hash,rng,seededShuffle,randInt,copyText,deck,encrypt,decrypt,pin,lock,b64u,unb64u};
})();
