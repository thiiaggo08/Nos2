import { createDevice } from './client.mjs';
import { wipePending } from './wipe.mjs';
import { openVault, sessionVault, validateLegacyLink } from './vault.mjs';
import { createCombined } from './combined.mjs';

export function mountPairing({ endpoint, root, manual, fallback, snapshot, titleFor, psi, onMatches=()=>{}, onPhotoReader=()=>{} }) {
  const address=Nos2.pairingEndpoint(endpoint);
  if(!address)throw Error('Serviço de sincronização indisponível nesta versão.');
  const managed=address.origin!==location.origin;
  const activation=document.createElement('input');
  activation.type='password';
  activation.autocomplete='off';
  activation.setAttribute('aria-label','Código individual deste aparelho');
  const activationCode=()=>{
    if(!managed)return undefined;
    const value=activation.value.trim().toLowerCase()||photoToken||'';
    activation.value='';
    return value;
  };
  const consentKey=managed?'nos2-pair-official-consent':'nos2-pair-preferences-consent';
  const authorize=()=>Nos2.lock.isUnlocked()&&!Nos2.sync.obsoleta()&&!wipePending(localStorage)?String(Nos2.lock.generation()):false;
  const device=createDevice({endpoint:address,storage:sessionVault(openVault({validateLegacy:validateLegacyLink}),authorize),authorize,protocol:args=>createCombined(psi,args)});
  let current=false, running=false, linked=false, joinCode="", revision=0;
  let photoToken=null;
  const clearPhoto=()=>{photoToken=null;photoState(false);};
  function photoState(active){window.dispatchEvent(new Event(active?'nos2:fotos-vinculo-ativo':'nos2:fotos-vinculo-encerrado'));}
  onPhotoReader(position=>(linked||photoToken)&&authorize()&&!document.hidden?device.readPosition(position,new URL('/position',address),photoToken??undefined):Promise.resolve(null));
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
  invite.placeholder='Gere ou cole aqui o convite';
  const confirm=elem('input');
  confirm.setAttribute('aria-label','Número de confirmação do outro aparelho');
  confirm.placeholder='Confirmação inicial do seu par';
  const results=elem('ul');
  results.setAttribute('aria-label','Preferências mútuas');
  const consent=elem('input');
  consent.type='checkbox';
  consent.checked=localStorage.getItem(consentKey)==='1';
  const consentLabel=elem('label');
  consentLabel.append(consent,document.createTextNode(' Sincronizar automaticamente minhas preferências positivas.'));
  const controls=elem('div');
  let activationLabel=null;
  const linkControls=()=>{for(const e of [activationLabel,photoButton,invite,confirm,inviteButton,joinButton,confirmButton,copyInvite])if(e)e.hidden=linked;};
  const clearMatches=()=>{onMatches(null);results.replaceChildren();};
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
  manual.hidden=true;
  const update=async()=>{
    if(running || !current || wipePending(localStorage) || !Nos2.lock.isUnlocked() || document.hidden || !navigator.onLine) return;
    running=true;
    const expected=revision, session=authorize();
    const valid=()=>!!session&&authorize()===session&&!document.hidden&&expected===revision;
    try{
      const message=await device.sync(inputSnapshot);
      if(!valid()) return;
      const changed=linked!==message.active;if(message.active&&!linked) clean();
      linked=message.active;linkControls();if(changed)photoState(linked||!!photoToken);
      status.textContent=!linked?(joinCode?'Mostre apenas esta confirmação ao seu par: '+joinCode:'Aguardando a confirmação do outro aparelho.'):consent.checked
        ?message.result===null?'Vinculado. Aguardando as duas escolhas.':'Coincidências atualizadas.'
        :'Vinculado. Compartilhamento pausado neste aparelho.';
      results.replaceChildren(...(consent.checked?(message.result??[]):[]).map(titleFor).filter(Boolean).map(t=>elem('li',t)));
      onMatches(linked&&consent.checked&&Array.isArray(message.result)?message.result:null);
    }catch(e){
      if(!valid()) return;
      clearMatches();if(!photoToken)photoState(false);linked=false;
      if(e.status===404){
        linked=false;linkControls();clearPhoto();
          status.textContent='Vínculo encerrado. Gere um novo convite após desvincular neste aparelho.';
      }else if(e.message!=='Aparelho sem vínculo.'){
        status.textContent='Sincronização pendente. Tente novamente quando os aparelhos estiverem conectados.';
      }
    }finally{running=false;}
  };
  const photoButton=managed?button('Ativar fotos neste aparelho',async valid=>{
    const token=activationCode();
    if(!/^[a-f0-9]{64}$/.test(token??''))throw Error('Código inválido');
    const response=await fetch(address,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:'photo-access'})});
    if(!response.ok||(await response.json()).authorized!==true)throw Error('Ativação recusada');
    if(!valid())return;
    photoToken=token;photoState(true);status.textContent='Fotos autorizadas nesta sessão.';
  }):null;
  const inviteButton=button('Gerar convite único', async valid=>{
    const value=await device.invite(activationCode());
    if(!valid()) return;
    invite.value=value;
    status.textContent='Convite de uso único. Copie e envie em privado ao seu par. Ele ainda deve aceitar o convite.';
  });
  const copyInvite=button('Copiar convite',async valid=>{if(!invite.value.trim())return;if(await Nos2.copyText(invite.value)&&valid())status.textContent='Convite copiado. Compartilhe somente com seu par.';});
  const joinButton=button('Entrar com convite',async valid=>{
    const code=await device.join(invite.value.trim(),activationCode());
    if(!valid()) return;
    clean();
    joinCode=code;
    status.textContent='Mostre apenas esta confirmação ao seu par: '+joinCode;
  });
  const confirmButton=button('Confirmar vínculo',async valid=>{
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
    clearMatches();
    consent.checked=false;
    localStorage.removeItem(consentKey);
    linked=false;linkControls();clearPhoto();
    status.textContent=receipt.revoked?'Vínculo revogado. Para trocar de aparelho, faça um novo pareamento.':'Nenhum vínculo armazenado neste aparelho. A revogação remota não foi verificada.';
  });
  consent.onchange=()=>{
    if(wipePending(localStorage)||Nos2.sync.obsoleta()||!Nos2.lock.isUnlocked()){consent.checked=false;return;}
    revision++;
    localStorage.setItem(consentKey,consent.checked?'1':'0');
    clearMatches();
    void update();
  };
  const recovery=elem('details');recovery.append(elem('summary','Troca ou perda de aparelho'),elem('p','Revogue o vínculo usando o outro aparelho ainda autorizado. Sem credencial válida, não é possível comprovar revogação. Restaure somente o backup pessoal, não copie o vínculo.'));
  root.replaceChildren(heading,status);
  if(managed){
    activationLabel=elem('label','Código individual (fotos ou primeiro vínculo)');
    activationLabel.append(activation);
    root.append(activationLabel);
  }
  root.append(consentLabel,invite,confirm,controls,recovery,results);
  linkControls();current=true;
  async function verifyPhoto(){
    const token=photoToken, session=authorize();
    if(!token||!session||document.hidden||!navigator.onLine)return;
    try{
      const response=await fetch(address,{method:'POST',cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(10000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action:'photo-access'})});
      if(photoToken===token&&authorize()===session&&(!response.ok||(await response.json()).authorized!==true)&&photoToken===token)clearPhoto();
    }catch{if(photoToken===token)clearPhoto();}
  }
  setInterval(()=>{void update();void verifyPhoto();},15000);
  addEventListener('online',update);
  addEventListener('offline',()=>{revision++;clearMatches();linked=false;clearPhoto();status.textContent='Sem conexão. As coincidências não são confirmadas até a internet voltar.';});
  addEventListener('nos2:preferencias-alteradas',()=>{
    revision++;
    clearMatches();
    void update();
  });
  addEventListener('storage',event=>{
    if(event.key==='nos2-sync-wipe-pending-v1'){ revision++; clean(); clearMatches(); clearPhoto(); return; }
    if(event.key===consentKey || event.key===null){
      consent.checked=localStorage.getItem(consentKey)==='1';
      revision++; clearMatches(); void update(); return;
    }
    if(event.key==='nos2.nd'){
      revision++;
      clearMatches();
      void update();
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){revision++;clean();clearMatches();clearPhoto();}else void update();});
  addEventListener('nos2:bloqueio',()=>{revision++;clean();clearMatches();linked=false;clearPhoto();});
  if(navigator.onLine===false)status.textContent='Sem conexão. Aguarde a internet para vincular ou sincronizar.';
  void update();
}
