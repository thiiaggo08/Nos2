// Laboratory only. Origin-local nonextractable key; not a substitute for PIN binding or XSS protection.
const encoder = new TextEncoder(), decoder = new TextDecoder('utf-8',{fatal:true});
const aad = key => encoder.encode('nos2-sync-vault-v1:'+key);
export function createVault({backend,legacy,crypt=globalThis.crypto,validateLegacy=JSON.parse}) {
  if(!crypt?.subtle) throw Error('Armazenamento protegido indisponível.');
  async function decrypt(key,record){
    if(record?.v!==1 || !record.key || !(record.iv instanceof Uint8Array) || record.iv.length!==12) throw Error('Cofre inválido.');
    return decoder.decode(await crypt.subtle.decrypt({name:'AES-GCM',iv:record.iv,additionalData:aad(key)},record.key,record.ciphertext));
  }
  async function setItem(key,value){
    const secret=await crypt.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    const iv=crypt.getRandomValues(new Uint8Array(12));
    const ciphertext=await crypt.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(key)},secret,encoder.encode(value));
    await backend.put(key,{v:1,key:secret,iv,ciphertext});
    if(await decrypt(key,await backend.get(key))!==value) throw Error('Cofre não confirmado.');
  }
  return {
    async getItem(key){
      const record=await backend.get(key);
      if(record){ const value=await decrypt(key,record); const old=legacy.getItem(key); if(old!==null){ if(old!==value) throw Error("Conflito de migração; originais preservados."); legacy.removeItem(key); } return value; }
      const old=legacy.getItem(key);
      if(old===null) return null;
      validateLegacy(old,key); // do not silently discard invalid legacy state
      await setItem(key,old); // only remove legacy after committed and readable
      legacy.removeItem(key);
      return old;
    },
    setItem,
    async removeItem(key){ await backend.remove(key); legacy.removeItem(key); }
  };
}
export function openVault({indexedDB=globalThis.indexedDB,legacy=globalThis.localStorage,validateLegacy=JSON.parse}={}){
  if(!indexedDB||!globalThis.navigator?.locks||!globalThis.isSecureContext) throw Error('Cofre seguro indisponível.');
  const db=new Promise((resolve,reject)=>{
    const req=indexedDB.open('nos2-sync-vault-v1',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('records');
    req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result);};
    req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Cofre bloqueado.'));
  });
  async function op(mode,action){
    const conn=await db;
    return new Promise((resolve,reject)=>{
      const tx=conn.transaction('records',mode);const req=action(tx.objectStore('records'));
      tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error??Error('Transação cancelada.'));tx.onerror=()=>reject(tx.error??req.error);
    });
  }
  return createVault({legacy,validateLegacy,backend:{get:key=>op('readonly',s=>s.get(key)),put:(key,value)=>op('readwrite',s=>s.put(value,key)),remove:key=>op('readwrite',s=>s.delete(key))}});
}

// This is a PIN-session access gate, not PIN-derived encryption or XSS isolation.
export function sessionVault(vault,authorize){
  const capture=()=>{const token=authorize();if(!token)throw Error('Sessão indisponível.');return token;};
  const check=token=>{if(authorize()!==token)throw Error('Sessão indisponível.');};
  const run=async(method,args)=>{const token=capture();const result=await vault[method](...args);check(token);return result;};
  return {
    getItem:(...args)=>run('getItem',args),
    setItem:(...args)=>run('setItem',args),
    removeItem:(...args)=>run('removeItem',args)
  };
}
// Preserve legacy link state byte-for-byte; reject invalid counters or a broken queue.
export function validateLegacyLink(raw){
  const s=JSON.parse(raw), hex=(n,v)=>typeof v==='string'&&v.length===n&&/^[a-f0-9]+$/.test(v), count=v=>Number.isSafeInteger(v)&&v>=0;
  if(!s||!hex(32,s.pair)||!hex(64,s.token)||!hex(64,s.key)||!['a','b'].includes(s.side)||!count(s.send)||!count(s.receive)||!Array.isArray(s.queue)||!s.queue.every((m,i)=>m&&m.seq===s.send+i+1&&Number.isSafeInteger(m.seq)&&hex(32,m.op)&&typeof m.envelope==='string'&&/^[A-Za-z0-9_-]+$/.test(m.envelope))) throw Error('Estado legado inválido; preservado para revisão.');
  return s;
}
