import {createDevice} from './sync/client.mjs';
import {createCombined} from './sync/combined.mjs';
import {browserSnapshot} from './sync/snapshot.mjs';
import {wipePending} from './sync/wipe.mjs';
import {openVault,sessionVault,validateLegacyLink} from './sync/vault.mjs';

if(window.Nos2?.pin.exists()&&Nos2.lock.isUnlocked()&&!Nos2.sync.obsoleta()){
 const $=id=>document.getElementById(id), engine=window.N2Pacto;
 const authorize=()=>Nos2.lock.isUnlocked()&&!Nos2.sync.obsoleta()&&!wipePending(localStorage)?String(Nos2.lock.generation()):false;
 let view=null, fresh=false, busy=false, epoch=0, profile=engine.state(), device=null, care=null, careId=null;
 const endpoint=Nos2.pairingEndpoint(document.querySelector('meta[name="nos2-relay-endpoint"]')?.content);
 const status=$('sync-status'), labels={pending:'Aguardando confirmações',active:'Acordo confirmado pelos aparelhos',paused:'Pausado',ended:'Encerrado',expired:'Expirado'};
 function button(label,handler,disabled=false){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=disabled;b.onclick=handler;return b}
 function text(tag,value){const e=document.createElement(tag);e.textContent=value;return e}
 function render(){
  const a=view?.agreement, open=a&&['pending','active','paused'].includes(a.status);
  $('proposal').hidden=!(device&&fresh&&view?.supported&&!open);$('agreement').hidden=!a;
  const w=$('agreement-actions');w.replaceChildren();
  if(a){
   const t=engine.themes.find(t=>t.id===a.theme);
   $('agreement-title').textContent=t?.title??'Nosso acordo';
   $('agreement-status').textContent=fresh?labels[a.status]:'Sem confirmação atual · '+(labels[a.status]??'');
   $('agreement-detail').textContent=(t?.description??'')+' · '+a.days+' dia(s)'+(a.reward?' · surpresa simbólica opcional':'');
   if(a.status==='pending'){w.append(text('p',a.consent[view.side]?'Você confirmou.':'Sua confirmação ainda não foi dada.'));w.append(button('Confirmar minha escolha',()=>act('accept'),busy||!fresh||a.consent[view.side]));}
   if(a.status==='active')w.append(button('Pausar',()=>act('pause'),busy));
   if(a.status==='paused')w.append(button('Solicitar nova confirmação',()=>act('resume'),busy||!fresh));
   if(open){const b=button('Encerrar acordo',()=>act('revoke'),busy);b.classList.add('pacto-stop');w.append(b)}
  }
  // Optional private aftercare; do not infer or send the peer's choice.
  if(careId!==a?.id){care=null;careId=a?.id??null}
  $('care').hidden=!(a&&['active','paused','ended','expired'].includes(a.status));
  $('care-actions').replaceChildren();for(const [v,label] of [['rest','Descansar'],['talk','Conversar'],['later','Depois']]){
   const b=button(label,()=>{if(authorize()){care=v;render()}});b.setAttribute('aria-pressed',String(care===v));$('care-actions').append(b);
  }
  $('care-response').textContent=care?'Sua escolha fica só neste aparelho, nesta sessão.':'';
  $('propose').querySelector('button').disabled=busy||!fresh||!view?.supported;
 }
 function tab(v){if(v==='pacto'&&document.body.dataset.view==='profile')profile=engine.state();$('reset').hidden=v!=='profile';document.body.dataset.view=v;$('tab-pacto').setAttribute('aria-pressed',String(v==='pacto'));$('tab-profile').setAttribute('aria-pressed',String(v==='profile'));$('pacto').hidden=v!=='pacto';$('profile').hidden=v!=='profile';$('title').textContent=v==='pacto'?'Nosso Pacto':'Responder';$('subtitle').textContent=v==='pacto'?'Confiança. Desejo. Entrega.':'Perfil privado';renderProfile()}
 const privateSide='A'; // local-only profile state; never transmitted, never selects the peer.
 function renderProfile(){const p=profile.profile[privateSide];$('levels').replaceChildren();for(let l=1;l<=(p.advanced?4:3);l++){const b=button('Nível '+l,()=>profileChange({type:'level',value:l}));b.setAttribute('aria-pressed',String(p.level===l));$('levels').append(b)} $('profile-progress').textContent=Object.keys(p.answers).length===1?'1 resposta nesta sessão':Object.keys(p.answers).length+' respostas nesta sessão';
  $('questions').replaceChildren();for(const q of engine.prompts.filter(q=>q.level===p.level)){const f=document.createElement('fieldset');f.append(text('legend',q.text));for(const [v,label] of engine.answers.entries()){const b=button(label,()=>profileChange({type:'answer',id:q.id,value:v}));b.setAttribute('aria-pressed',String(p.answers[q.id]===v));f.append(b)}$('questions').append(f)}
  $('advanced').replaceChildren();if(engine.canOfferAdvanced(p)&&!p.advanced)$('advanced').append(button('Explorar nível 4 (opcional)',()=>profileChange({type:'advanced',value:true})));if(p.advanced)$('advanced').append(button('Desativar nível 4',()=>profileChange({type:'advanced',value:false})));
 }
 function profileChange(a){if(!authorize())return;profile=engine.update(profile,{...a,side:privateSide});renderProfile()}
 function valid(g,session){return g===epoch&&session&&authorize()===session&&!document.hidden}
 async function refresh(){
  if(!device||busy||!authorize()||document.hidden)return;
  busy=true;const g=epoch, session=authorize();render();
  if(navigator.onLine===false){try{const cached=await device.pactRead();if(valid(g,session)){view=cached;fresh=false;status.textContent='Sem internet. Estado local; nenhuma confirmação atual do outro aparelho.';}}catch(e){if(valid(g,session)){view=null;fresh=false;status.textContent='Sem vínculo local disponível.';}}finally{busy=false;if(valid(g,session))render()}return;}
  try{const result=await device.sync(browserSnapshot);if(!valid(g,session))return;fresh=!!result.active;view=result.pact??null;
    status.textContent=!result.active?'Vínculo pendente. Conclua em Conexão.':!view?.supported?'Atualize os dois aparelhos para habilitar acordos.':'Vínculo confirmado. As escolhas recebidas não substituem consentimento no momento.';}
  catch(e){if(valid(g,session)){fresh=false;if(e.status===404||e.message==='Aparelho sem vínculo.')view=null;else {try{const cached=await device.pactRead();if(valid(g,session))view=cached}catch(_){if(valid(g,session))view=null}}if(valid(g,session))status.textContent='Sincronização indisponível. Estado local, sem confirmação atual.'}}
  finally{busy=false;if(valid(g,session))render()}
 }
 async function act(type){
  if(!device||busy||!authorize()||!view?.supported||(!fresh&&!['pause','revoke'].includes(type)))return;
  busy=true;const a=view.agreement,g=epoch,session=authorize();render();
  try{const input=type==='propose'?{type,theme:$('theme').value,days:Number($('days').value),reward:$('reward').checked}:{type,agreement:a.id,round:a.round};
    const next=await device.pactAction(browserSnapshot,input);if(!valid(g,session))return;view=next;fresh=false;status.textContent='Escolha registrada neste aparelho. Aguardando sincronização.';}
  catch(e){if(valid(g,session)){fresh=false;status.textContent='Ação não confirmada. Verifique o vínculo e tente novamente.'}}
  finally{busy=false;if(valid(g,session)){render();void refresh()}}
 }
 for(const t of engine.themes){const o=text('option',t.title);o.value=t.id;$('theme').append(o)}
 $('propose').onsubmit=e=>{e.preventDefault();void act('propose')};
 $('tab-pacto').onclick=()=>tab('pacto');$('tab-profile').onclick=()=>tab('profile');
 $('reset').onclick=()=>{if(authorize()&&document.body.dataset.view==='profile'){profile=engine.state();renderProfile();}};
 $('pacto-lock').onclick=()=>Nos2.lock.lock();
 function clear(){epoch++;fresh=false;view=null;profile=engine.state();care=null;careId=null;$('reward').checked=false;render();renderProfile()}
 window.addEventListener('nos2:bloqueio',()=>{clear();document.documentElement.style.visibility='hidden'});
 window.addEventListener('pagehide',clear);
 window.addEventListener('offline',()=>{epoch++;fresh=false;status.textContent='Sem internet. Pausa ou encerramento podem ficar pendentes de entrega ao outro aparelho.';render()});
 window.addEventListener('online',refresh);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clear()}else void refresh()});
 if(location.hash==='#perfil'){$('pacto-voltar').href='nosdois.html#responder';$('pacto-voltar').setAttribute('aria-label','Voltar a Responder');$('pacto-responder').hidden=true}
 if(endpoint){try{device=createDevice({endpoint,storage:sessionVault(openVault({validateLegacy:validateLegacyLink}),authorize),authorize,protocol:args=>createCombined(window.NosPSI,args)});status.textContent='Verificando vínculo…';setInterval(refresh,15000);void refresh()}catch(e){status.textContent='Cofre ou sincronização indisponível. Nenhum acordo foi ativado.'}}
 else status.textContent='Sincronização não configurada neste laboratório. Nenhum acordo pode ser ativado.';
 tab(location.hash==='#perfil'?'profile':'pacto');render();
}
