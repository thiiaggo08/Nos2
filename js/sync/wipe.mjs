// Experimental integration only. The normal public edition must not load this module.
export const PAIR_KEYS=Object.freeze(['nos2-pair-lab-v1','nos2-pair-preferences-v1']);
export const WIPE_MARKER='nos2-sync-wipe-pending-v1';
export const CONSENT_KEY='nos2-pair-preferences-consent';
export function wipePending(storage){return storage.getItem(WIPE_MARKER)!==null;}
export async function wipePairingAndData({storage,vault,locks,endpoint,fetcher=fetch,eraseData,localFirst=false}){
  if(!locks?.request) throw Error('Trava de exclusão indisponível.');
  // Pairing operations use the same per-key Web Locks. Keep both until wipe finishes.
  return locks.request(PAIR_KEYS[0],{signal:AbortSignal.timeout(15000)},()=>locks.request(PAIR_KEYS[1],{signal:AbortSignal.timeout(15000)},async()=>{
    const alreadyErased=storage.getItem(WIPE_MARKER)==='local-erased';
    if(!alreadyErased){storage.setItem(WIPE_MARKER,'1');if(storage.getItem(WIPE_MARKER)!=='1')throw Error('Marcador de exclusão não confirmado.');}
    // Explicit local-first deletion: retain only encrypted revocation credentials.
    // Retry never claims remote deletion without a positive receipt.
    if(localFirst&&!alreadyErased){
      for(const key of PAIR_KEYS){
        const raw=await vault.getItem(key);
        if(raw===null) continue;
        const state=JSON.parse(raw);
        if(!/^[a-f0-9]{32}$/.test(state?.pair??'')||! /^[a-f0-9]{64}$/.test(state?.token??'')) throw Error('Vínculo inválido: revisão necessária.');
        const receiptOnly=JSON.stringify({pair:state.pair,token:state.token});
        await vault.setItem(key,receiptOnly);
        if(await vault.getItem(key)!==receiptOnly) throw Error('Credencial de revogação não confirmada.');
      }
      storage.removeItem(CONSENT_KEY);
      if(storage.getItem(CONSENT_KEY)!==null) throw Error("Exclusão do consentimento não confirmada.");
      await eraseData();
      storage.setItem(WIPE_MARKER,'local-erased');
      if(storage.getItem(WIPE_MARKER)!=='local-erased')throw Error('Marcador local não confirmado.');
    }
    for(const key of PAIR_KEYS){
      const raw=await vault.getItem(key);
      if(raw===null) continue;
      const state=JSON.parse(raw);
      if(!/^[a-f0-9]{32}$/.test(state?.pair??'')||! /^[a-f0-9]{64}$/.test(state?.token??'')) throw Error('Vínculo inválido: revisão necessária.');
      if(!endpoint) throw Error('Servidor de revogação indisponível.');
      const reply=await fetcher(endpoint,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000),headers:{'Content-Type':'application/json',Authorization:'Bearer '+state.token},body:JSON.stringify({action:'revoke',pair:state.pair})});
      // 404 is ambiguous (absent or unauthorized); never claim remote deletion on it.
      if(!reply.ok||(await reply.json()).revoked!==true) throw Error('Revogação não confirmada.');
      await vault.removeItem(key);
      if(await vault.getItem(key)!==null) throw Error('Exclusão do cofre não confirmada.');
    }
    storage.removeItem(CONSENT_KEY);
    if(storage.getItem(WIPE_MARKER)!=='local-erased') await eraseData();
    if(storage.getItem(CONSENT_KEY)!==null)throw Error('Exclusão do consentimento não confirmada.');
    storage.removeItem(WIPE_MARKER);
    if(storage.getItem(WIPE_MARKER)!==null)throw Error('Finalização da exclusão não confirmada.');
  }));
}
