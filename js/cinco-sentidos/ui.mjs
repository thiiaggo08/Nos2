import {allowed} from './gate.mjs';
const $=id=>document.getElementById(id), authorize=()=>allowed(location,window.Nos2);
if(authorize()){
 const [{FAMILIES},M]=await Promise.all([import('./catalogo.mjs'),import('./motor.mjs')]);
 if(authorize()){
 const s=M.newSession();let current=null,adapted=false,lastAdvance=-Infinity;
 const el=(tag,v)=>{const n=document.createElement(tag);n.textContent=v;return n};
 if(location.hash==='#pacto')$('return').href='nosso-pacto.html';
 for(const [id,label] of Object.entries(FAMILIES)){const l=el('label',''),i=el('input','');i.type='checkbox';i.name='family';i.value=id;l.append(i,document.createTextNode(' '+label));$('families').append(l)}
 const notice=t=>$('notice').textContent=t;
 function clear(){M.clearHistory(s);current=null;adapted=false;$('card').replaceChildren();$('history').textContent='';$('session').hidden=true;$('setup').hidden=false;$('setup').reset();$('agree1').checked=$('agree2').checked=false;$('agree2label').hidden=true;notice('Sessão encerrada. Nenhuma resposta foi registrada.')}
 function check(){if(authorize())return true;clear();$('preview').hidden=true;return false}
 function render(){if(!check())return;current=M.offer(s);adapted=false;$('adapt').textContent='Adaptar';const h=M.history(s);$('history').textContent='Nesta sessão: '+h.seen+' concluídas ou puladas';$('card').replaceChildren();const card=current.kind==='card';for(const id of ['done','skip','pause'])$(id).hidden=!card;$('resume').hidden=true;$('reset').hidden=current.kind!=='exhausted';$('adapt').hidden=!card||current.view.alternativeOnly||!current.view.alternative;if(card){$('card').innerHTML=window.n2CardHTML({deck:'cinco',id:current.item.id,category:FAMILIES[current.item.family]||'Cinco Sentidos',title:current.item.title,text:current.view.text});$('card').append(el('p',current.item.minutes+' min sugeridos'))}else $('card').append(el('p',current.kind==='exhausted'?'Ciclo concluído. Escolha reiniciar ou encerrar.':'Nenhuma experiência disponível para os critérios selecionados.'))}
 $('setup').addEventListener('change',()=>{const shared=$('setup').querySelector('input[name=mode]:checked').value==='compartilhado';$('agree2label').hidden=!shared;if(!shared)$('agree2').checked=false});
 $('setup').addEventListener('submit',e=>{e.preventDefault();if(!check())return;const f=new FormData(e.target),mode=f.get('mode');try{M.start(s,{mode,families:f.getAll('family'),resources:f.getAll('resource'),maxMinutes:Number(f.get('duration')),agreed:mode==='compartilhado'?[$('agree1').checked,$('agree2').checked]:[$('agree1').checked]});$('setup').hidden=true;$('session').hidden=false;notice('Qualquer pessoa pode mudar de ideia ou encerrar.');render()}catch(e){notice(e.message)}});
 function advance(choice,event){const now=performance.now();if(event?.detail>1||now-lastAdvance<300)return;if(check()&&current?.kind==='card'&&M.settle(s,current.token,choice)){lastAdvance=now;render()}}
 $('done').onclick=e=>advance('complete',e);$('skip').onclick=e=>advance('skip',e);
 $('adapt').onclick=()=>{if(!check()||s.paused||current?.kind!=='card'||current.view.alternativeOnly||!current.view.alternative)return;adapted=!adapted;$('card').querySelector('.n2-text').textContent=adapted?current.view.alternative:current.view.text;$('adapt').textContent=adapted?'Ver proposta inicial':'Adaptar'};
 $('pause').onclick=()=>{if(!check())return;M.pause(s);$('card').replaceChildren(el('p','Pausa. Retomem somente se quiserem.'));for(const id of ['done','skip','adapt','pause'])$(id).hidden=true;$('resume').hidden=false};
 $('resume').onclick=()=>{if(check()&&M.resume(s,true))render()};$('reset').onclick=()=>{if(check()&&M.resetCycle(s,true))render()};$('end').onclick=clear;
 $('lock').onclick=()=>{clear();$('preview').hidden=true;window.Nos2.lock.lock()};window.addEventListener('nos2:bloqueio',()=>{clear();$('preview').hidden=true});window.addEventListener('pagehide',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();else check()});$('preview').hidden=false;
 }
}
