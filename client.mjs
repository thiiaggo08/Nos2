const utf8 = new TextEncoder();
const decoder = new TextDecoder('utf-8',{fatal:true});
const random = n => crypto.getRandomValues(new Uint8Array(n));
const hex = value => Array.from(value,b=>b.toString(16).padStart(2,'0')).join('');
const toBytes = value => Uint8Array.from(value.match(/../g)??[],p=>parseInt(p,16));
const b64url = value => btoa(value.reduce((str,b)=>str+String.fromCharCode(b),'')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unbase = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const pairId = /^[a-f0-9]{32}$/;
const keyPart = /^[a-f0-9]{64}$/;

async function keyFor(link) {
  const material=await crypto.subtle.importKey('raw',toBytes(link.key),'HKDF',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:toBytes(link.pair),info:utf8.encode('nos2-pair-v1')},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}

async function crypt(link, message, plaintext) {
  const side=plaintext===undefined?(link.side==='a'?'b':'a'):link.side;
  const aad=utf8.encode(JSON.stringify([link.pair,side,message.seq,message.op]));
  const key=await keyFor(link);
  if (plaintext===undefined) {
    const raw=unbase(message.envelope);
    return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.subarray(0,12),additionalData:aad},key,raw.subarray(12)));
  }
  const iv=random(12);
  const sealed=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,utf8.encode(plaintext)));
  const raw=new Uint8Array(iv.length+sealed.length);
  raw.set(iv);
  raw.set(sealed,iv.length);
  return b64url(raw);
}

export function createDevice({ endpoint, storage, fetcher=fetch, protocol=null, authorize=()=>true }) {
  const official=String(endpoint)==='https://nos2-sync-oficial.thiiiaggo.workers.dev/pair';
  const key=official?'nos2-pair-official-v1':protocol?'nos2-pair-preferences-v1':'nos2-pair-lab-v1';
  let state=null;
  let actions=Promise.resolve();
  let activeSession=null;
  const check=()=>{if(!activeSession||authorize()!==activeSession) throw Error("Sessão indisponível.");};
  const serial = fn => {
    const requested=authorize();
    const run=async()=>{
      activeSession=requested;
      try {
        check();
        state=JSON.parse(await storage.getItem(key)??'null');
        check();
        const result=await fn();
        check(); // never expose a completed result to an invalidated session
        return result;
      } finally { state=null; activeSession=null; }
    };
    const next=actions.then(()=>globalThis.navigator?.locks
      ? navigator.locks.request(key,run)
      : run());
    actions=next.catch(()=>{});
    return next;
  };
  const save = () => {check();return storage.setItem(key,JSON.stringify(state));};
  const reset = async () => { check();await storage.removeItem(key); state=null; };
  async function api(action, fields={}) {
    check();
    const response=await fetcher(endpoint,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+state.token},
      body:JSON.stringify({action,pair:state.pair,...fields})});
    check();
    if (!response.ok) throw Object.assign(Error('Operação recusada'),{status:response.status});
    const result=await response.json();
    check();
    return result;
  }
  function newDevice(side, pair, pairingKey, activation) {
    if (state) throw Error('Desvincule o aparelho antes de iniciar outro vínculo.');
    if(activation!==undefined&&!keyPart.test(activation))throw Error('Código do aparelho inválido.');
    state={token:activation??hex(random(32)),side,pair,key:pairingKey,send:0,receive:0,queue:[]};
  }
  async function queue(messages) {
    for (const content of messages) {
      const message={seq:state.send+state.queue.length+1,op:hex(random(16))};
      message.envelope=await crypt(state,message,content);
      state.queue.push(message);
    }
  }
  async function flush() {
    let sent=0;
    if(state.send) await api('commit',{seq:state.send});
    while(state.queue.length){
      const current=state.queue[0];
      try { await api('push',current); } catch(e) { if(e.status===429) break; throw e; }
      state.send=current.seq;
      state.queue.shift();
      await save();
      sent++;
      await api('commit',{seq:state.send});
    }
    return sent;
  }
  const photoCache={session:null,items:new Map()};
  const device={
    // Open photos: parallel requests (no queue, no vault read); memory-only cache dropped when the session changes.
    readPosition:async(position,photoEndpoint)=>{
      const session=authorize();if(!session)throw Error('Sessão indisponível.');
      if(photoCache.session!==session){photoCache.session=session;photoCache.items.clear();}
      if(photoCache.items.has(position))return photoCache.items.get(position);
      const pending=(async()=>{
      if(!Number.isInteger(position)||position<1||position>491||position===442)return null;
      // Local test only. Production URL is intentionally not wired to either homologation worker.
      const dest=new URL(photoEndpoint,endpoint);
      const relay=new URL(endpoint);
      if(dest.origin!==relay.origin||(!official&&!['localhost','127.0.0.1'].includes(dest.hostname))||dest.pathname!=='/position'||dest.search||dest.hash)return null;
      const response=await fetcher(dest,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000),
        headers:{'Content-Type':'application/json'},body:JSON.stringify({position})});
      if(authorize()!==session)throw Error('Sessão indisponível.');
      if(!response.ok||response.headers.get('Content-Type')!=='image/jpeg')return null;
      const blob=await response.blob();if(authorize()!==session)throw Error('Sessão indisponível.');
      return blob;
      })();
      photoCache.items.set(position,pending);
      pending.then(b=>{if(!b)photoCache.items.delete(position)},()=>photoCache.items.delete(position));
      return pending;
    },
    invite:activation=>serial(async()=>{
      newDevice('a',null,hex(random(32)),activation);
      const invite=hex(random(32));
      const answer=await api('create',{invite}).catch(async e=>{ await reset(); throw e; });
      state.pair=answer.pair;
      await save();
      return [state.pair,invite,state.key].join('.');
    }),
    join:(invitation,activation)=>serial(async()=>{
      const [pair,invite,code,...extra]=String(invitation).split('.');
      if (extra.length || !pairId.test(pair) || !keyPart.test(invite) || !keyPart.test(code)) throw Error('Convite inválido.');
      const starting=!state;
      if (starting) {
        newDevice('b',pair,code,activation);
        await save();
      } else if (state.side!=='b'||state.pair!==pair||state.key!==code) {
        throw Error('O aparelho já tem outro vínculo.');
      }
      try { return (await api('join',{invite})).code; }
      catch(error){ if(starting&&[400,403,404].includes(error.status))await reset(); throw error; }
    }),
    confirm:code=>serial(()=>api('confirm',{code})),
    status:()=>serial(()=>api('status')),
    enqueue:dummy=>serial(async()=>{
      if (!state || !state.pair || !/^teste:[a-z0-9 -]{1,120}$/i.test(dummy)) throw Error('Somente marcadores fictícios de teste.');
      if (protocol) throw Error('O canal de preferências usa somente mensagens do protocolo.');
      await queue([dummy]);
      await save();
    }),
    flush:()=>serial(flush),
    sync:snapshot=>serial(async()=>{
      if (!protocol || !state?.pair) throw Error('Aparelho sem vínculo.');
      const status=await api('status');
      if (!status.active) return { active:false, result:null };
      const engine=protocol({ side:state.side, saved:state.preferences });
      engine.update(snapshot());
      const persist=async()=>{
        state.preferences=engine.state;
        await queue(engine.outbox.splice(0).map(frame=>JSON.stringify(frame)));
        await save();
      };
      await persist();
      await flush();
      if(state.receive) await api('ack',{seq:state.receive});
      const {messages}=await api('pull',{after:state.receive});
      for(const message of messages){
        if(message.seq!==state.receive+1) throw Error('Sequência incompleta.');
        const content=await crypt(state,message);
        check();
        engine.accept(JSON.parse(content),snapshot());
        state.receive=message.seq;
        await persist();
      }
      if(state.receive) await api('ack',{seq:state.receive});
      await flush();
      return {active:true,result:engine.result(snapshot()),...(engine.pactView?{pact:engine.pactView()}: {})};
    }),
    pactRead:()=>serial(async()=>{
      if(!protocol||!state?.pair)return null;
      const engine=protocol({side:state.side,saved:state.preferences});
      return engine.pactView?engine.pactView():null;
    }),
    // One encrypted link and storage key; local actions are persisted before remote delivery.
    pactAction:(snapshot,input)=>serial(async()=>{
      if(!protocol||!state?.pair)throw Error('Aparelho sem vínculo.');
      if(!['pause','revoke'].includes(input?.type)){
        if(!(await api('status')).active)throw Error('Vínculo ainda não confirmado.');
      }
      const engine=protocol({side:state.side,saved:state.preferences});
      if(!engine.pactAction)throw Error('Nosso Pacto indisponível nesta versão.');
      engine.update(snapshot());
      const result=engine.pactAction(input);
      engine.update(snapshot());
      state.preferences=engine.state;
      await queue(engine.outbox.splice(0).map(frame=>JSON.stringify(frame)));
      await save();
      return result;
    }),
    receive:handler=>serial(async()=>{
      if (protocol) throw Error('O canal de preferências usa somente mensagens do protocolo.');
      if(state.receive) await api('ack',{seq:state.receive});
      const {messages}=await api('pull',{after:state.receive});
      for (const message of messages) {
        if (message.seq!==state.receive+1) throw Error('Sequência incompleta.');
        const content=await crypt(state,message);
        if (!/^teste:[a-z0-9 -]{1,120}$/i.test(content)) throw Error('Marcador inválido.');
        check();
        await handler(message.op,content);
        state.receive=message.seq;
        await save();
      }
      if(state.receive) await api('ack',{seq:state.receive});
      return messages.length;
    }),
    revoke:()=>serial(async()=>{
      if (!state) return { localOnly:true };
      // A missing link is not proof that this credential was authorized to revoke it.
      const reply=await api('revoke');
      if (reply?.revoked!==true) throw Error('Revogação não confirmada.');
      await reset();
      return { revoked:true };
    }),
    start({ handler, onError, interval=4000 }) {
      let running=false, stopped=false;
      const tick=async()=>{
        if (running||stopped||document.hidden||navigator.onLine===false) return;
        running=true;
        try {
          if ((await device.status()).active) {
            await device.flush();
            await device.receive(handler);
          }
        } catch (e) { onError?.(e); }
        finally { running=false; }
      };
      addEventListener('online',tick);
      document.addEventListener('visibilitychange',tick);
      const timer=setInterval(tick,interval);
      void tick();
      return ()=>{
        stopped=true;
        clearInterval(timer);
        removeEventListener('online',tick);
        document.removeEventListener('visibilitychange',tick);
      };
    }
  };
  return device;
}
