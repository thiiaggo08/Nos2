import { createDevice } from './client.mjs';
import { wipePending } from './wipe.mjs';
import { openVault, sessionVault, validateLegacyLink } from './vault.mjs';
import { createPreferences } from './preferences.mjs';

export function mountPairing({ endpoint, root, manual, snapshot, titleFor, psi }) {
  const address=Nos2.pairingEndpoint(endpoint);
  if(!address)return;
  const managed=address.origin!==location.origin;
  const activation=document.createElement('input');
  activation.type='password';
  activation.autocomplete='off';
  activation.setAttribute('aria-label','Código individual deste aparelho');
  const activationCode=()=>{
    if(!managed)return undefined;
    const value=activation.value.trim().toLowerCase();
    activation.value='';
    return value;
  };
  const consentKey='nos2-pair-preferences-consent';
  const authorize=()=>Nos2.lock.isUnlocked()&&!Nos2.sync.obsoleta()&&!wipePending(localStorage)?String(Nos2.lock.generation()):false;
  const device=createDevice({endpoint:address,storage:sessionVault(openVault({validateLegacy:validateLegacyLink}),authorize),authorize,protocol:args=>createPreferences(psi,args)});
  let current=false, running=false, linked=false, joinCode="", revision=0;
  const elem=(tag,text)=>{
    const node=document.createElement(tag);
    if(text) node.textContent=text;
    return node;
  };
  const heading=elem('h2','Sincronização privada');
  const status=elem('p','Vincule os aparelhos uma vez para sincronizar as coincidências.');
  status.setAttribute('role','status');
  const invite=elem('textarea');
  invite.setAttribute('aria-label','Convite de pareamento de uso único');
  const confirm=elem('input');
  confirm.setAttribute('aria-label','Número de confirmação do outro aparelho');
  const results=elem('ul');
  results.setAttribute('aria-label','Preferências mútuas');
  const consent=elem('input');
  consent.type='checkbox';
  consent.checked=localStorage.getItem(consentKey)==='1';
  const consentLabel=elem('label');
  consentLabel.append(consent,document.createTextNode(' Sincronizar automaticamente minhas preferências positivas.'));
  const controls=elem('div');
  const clean=()=>{activation.value='';invite.value='';confirm.value='';joinCode="";};
  function button(text,operation){
    const btn=elem('button',text);
    btn.type='button';
    btn.className='btn ghost';
    btn.onclick=async()=>{
      if(btn.disabled || wipePending(localStorage) || !Nos2.lock.isUnlocked() || Nos2.sync.obsoleta()) return;
      const session=authorize(), expected=revision;
      const valid=()=>!!session&&authorize()===session&&expected===revision&&!document.hidden;
      if(!valid()) return;
      btn.disabled=true;
      try{ await operation(valid); }
      catch(e){ if(valid()) status.textContent='Não foi possível concluir. Confira o vínculo ou tente novamente com conexão.'; }
      finally{btn.disabled=false;}
    };
    controls.append(btn);
    return btn;
  }
  const inputSnapshot=()=>{
    if(wipePending(localStorage) || !Nos2.lock.isUnlocked() || Nos2.sync.obsoleta()) throw Error('Sessão indisponível.');
    return {consent:consent.checked,tokens:consent.checked?snapshot():[]};
  };
  const update=async()=>{
    if(running || !current || wipePending(localStorage) || !Nos2.lock.isUnlocked() || document.hidden || !navigator.onLine) return;
    running=true;
    const expected=revision, session=authorize();
    const valid=()=>!!session&&authorize()===session&&!document.hidden&&expected===revision;
    try{
      const message=await device.sync(inputSnapshot);
      if(!valid()) return;
      if(message.active&&!linked) clean();
      linked=message.active;
      manual.hidden=linked;
      status.textContent=!linked?(joinCode?'Mostre apenas esta confirmação ao seu par: '+joinCode:'Aguardando a confirmação do outro aparelho.'):consent.checked
        ?message.result===null?'Vinculado. Aguardando as duas escolhas.':'Coincidências atualizadas.'
        :'Vinculado. Compartilhamento pausado neste aparelho.';
      results.replaceChildren(...(consent.checked?(message.result??[]):[]).map(titleFor).filter(Boolean).map(t=>elem('li',t)));
    }catch(e){
      if(!valid()) return;
      if(e.status===404){
        linked=false;
        results.replaceChildren();
        manual.hidden=false;
        status.textContent='Vínculo encerrado. Gere um novo convite após desvincular neste aparelho.';
      }else if(e.message!=='Aparelho sem vínculo.'){
        status.textContent='Sincronização pendente. Tente novamente quando os aparelhos estiverem conectados.';
      }
    }finally{running=false;}
  };
  button('Gerar convite único', async valid=>{
    const value=await device.invite(activationCode());
    if(!valid()) return;
    invite.value=value;
    status.textContent='Compartilhe o convite em privado com seu par.';
  });
  button('Entrar com convite',async valid=>{
    const code=await device.join(invite.value.trim(),activationCode());
    if(!valid()) return;
    clean();
    joinCode=code;
    status.textContent='Mostre apenas esta confirmação ao seu par: '+joinCode;
  });
  button('Confirmar vínculo',async valid=>{
    await device.confirm(confirm.value.trim().toLowerCase());
    if(!valid()) return;
    clean();
    current=true;
    await update();
  });
  button('Desvincular / aparelho perdido',async valid=>{
    if(!globalThis.confirm('Revogar o vínculo nos dois aparelhos? O próximo vínculo exigirá novo convite e confirmação. Os dados locais não serão transferidos.')) return;
    const receipt=await device.revoke();
    if(!valid()) return;
    revision++;
    clean();
    results.replaceChildren();
    consent.checked=false;
    localStorage.removeItem(consentKey);
    linked=false;
    manual.hidden=false;
    status.textContent=receipt.revoked?'Vínculo revogado. Para trocar de aparelho, faça um novo pareamento.':'Nenhum vínculo armazenado neste aparelho. A revogação remota não foi verificada.';
  });
  const fallback=button('Usar códigos manualmente',()=>{manual.hidden=false;});
  fallback.setAttribute('aria-controls',manual.id);
  consent.onchange=()=>{
    if(wipePending(localStorage)||Nos2.sync.obsoleta()||!Nos2.lock.isUnlocked()){consent.checked=false;return;}
    revision++;
    localStorage.setItem(consentKey,consent.checked?'1':'0');
    results.replaceChildren();
    void update();
  };
  const recovery=elem('p','Se perdeu um aparelho, revogue o vínculo usando o outro aparelho ainda autorizado. Sem credencial válida, não é possível comprovar revogação. Restaure apenas o backup pessoal, não copie o vínculo.');
  root.append(heading,status);
  if(managed){
    const label=elem('label','Código individual deste aparelho');
    label.append(activation);
    root.append(label);
  }
  root.append(consentLabel,invite,confirm,controls,recovery,results);
  current=true;
  setInterval(update,3500);
  addEventListener('online',update);
  addEventListener('offline',()=>{revision++;results.replaceChildren();});
  addEventListener('nos2:preferencias-alteradas',()=>{
    revision++;
    results.replaceChildren();
    void update();
  });
  addEventListener('storage',event=>{
    if(event.key==='nos2-sync-wipe-pending-v1'){ revision++; clean(); results.replaceChildren(); return; }
    if(event.key===consentKey || event.key===null){
      consent.checked=localStorage.getItem(consentKey)==='1';
      revision++; results.replaceChildren(); void update(); return;
    }
    if(event.key==='nos2.nd'){
      revision++;
      results.replaceChildren();
      void update();
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){revision++;clean();results.replaceChildren();}else void update();});
  addEventListener('nos2:bloqueio',()=>{revision++;clean();results.replaceChildren();});
  void update();
}
