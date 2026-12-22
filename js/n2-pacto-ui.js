"use strict";
(() => {
if(!window.Nos2?.pin.exists()||!Nos2.lock.isUnlocked()||Nos2.sync.obsoleta()){document.documentElement.style.visibility="hidden";return;}
const engine=window.N2Pacto,$=id=>document.getElementById(id);let state=engine.state(),side="A",view="pacto";
const message=$("message");function action(a){if(!Nos2.lock.isUnlocked()||Nos2.sync.obsoleta())return;try{state=engine.update(state,a);message.textContent="";render()}catch(e){message.textContent=e.message}}
function el(tag,text){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e}
function btn(text,handler,pressed){const b=el("button",text);b.type="button";if(pressed!==undefined)b.setAttribute("aria-pressed",String(pressed));b.addEventListener("click",handler);return b}
function tab(v){view=v;document.body.dataset.view=v;$("tab-pacto").setAttribute("aria-pressed",String(v==="pacto"));$("tab-profile").setAttribute("aria-pressed",String(v==="profile"));$("pacto").hidden=v!=="pacto";$("profile").hidden=v!=="profile";$("title").textContent=v==="pacto"?"Nosso Pacto":"Responder";$("subtitle").textContent=v==="pacto"?"Confiança. Desejo. Entrega.":"Perfil de preferências";render()}
for(const t of engine.themes){const o=el("option",t.title);o.value=t.id;$("theme").append(o)}
$("propose").addEventListener("submit",e=>{e.preventDefault();action({type:"propose",theme:$("theme").value,days:Number($("days").value),reward:$("reward").checked})});
$("tab-pacto").onclick=()=>tab("pacto");$("tab-profile").onclick=()=>tab("profile");$("reset").onclick=()=>{state=engine.state();side="A";$("reward").checked=false;message.textContent="Demonstração limpa.";render()};
$("side").addEventListener("click",e=>{if(e.target.dataset.side){side=e.target.dataset.side;render()}});
const labels={pending:"Aguardando confirmações",active:"Ativo",paused:"Pausado",ended:"Encerrado",expired:"Expirado"};
function render(){
 const a=state.agreement;const active=a&&["pending","active","paused"].includes(a.status);$("proposal").hidden=!!active;$("agreement").hidden=!a;
 if(a){const t=engine.themes.find(t=>t.id===a.theme);$("agreement-title").textContent=t.title;$("agreement-status").textContent=labels[a.status];$("agreement-status").dataset.state=a.status;$("agreement-detail").textContent=t.description+" · "+a.days+" dia(s)"+(a.reward?" · surpresa simbólica opcional":"");
 const w=$("agreement-actions");w.replaceChildren();
 if(a.status==="pending"){for(const p of ["A","B"]){const b=btn(a.consent[p]?p+" confirmou":"Simular confirmação "+p,()=>action({type:"accept",side:p}));b.disabled=a.consent[p];w.append(b)}}
 if(a.status==="active"){for(const p of ["A","B"])w.append(btn("Pausar · "+p,()=>action({type:"pause",side:p})))}
 if(a.status==="paused")w.append(btn("Solicitar retomada",()=>action({type:"resume",side:"A"})));
 if(active)for(const p of ["A","B"]){const b=btn("Encerrar · "+p,()=>action({type:"revoke",side:p}));b.classList.add("pacto-stop");w.append(b);}
 $("care").hidden=!["active","paused","ended","expired"].includes(a.status);const c=$("care-actions");c.replaceChildren();for(const [v,l] of [["rest","Descansar"],["talk","Conversar"],["later","Depois"]])c.append(btn(l,()=>action({type:"care",value:v}),state.care===v));$("care-response").textContent=state.care? "Opção escolhida nesta sessão. Pode ser alterada.":"";
 }else $("care").hidden=true;
 const p=state.profile[side];for(const b of $("side").querySelectorAll("button"))b.setAttribute("aria-pressed",String(b.dataset.side===side));
 $("levels").replaceChildren();for(let l=1;l<=(p.advanced?4:3);l++)$("levels").append(btn("Nível "+l,()=>action({type:"level",side,value:l}),p.level===l));
 const questions=$("questions");questions.replaceChildren();for(const q of engine.prompts.filter(q=>q.level===p.level)){const f=el("fieldset"),legend=el("legend",q.text),r=el("div");r.className="row";for(const [v,label] of engine.answers.entries())r.append(btn(label,()=>action({type:"answer",side,id:q.id,value:v}),p.answers[q.id]===v));f.append(legend,r);questions.append(f)}
 const adv=$("advanced");adv.replaceChildren();if(engine.canOfferAdvanced(p)&&!p.advanced)adv.append(btn("Explorar nível 4 (opcional)",()=>action({type:"advanced",side,value:true})));if(p.advanced)adv.append(btn("Desativar nível 4",()=>action({type:"advanced",side,value:false})));
}
function clearSession(){state=engine.state();side="A";$("reward").checked=false;render()}
window.addEventListener("nos2:bloqueio",()=>{clearSession();document.documentElement.style.visibility="hidden"});
$("pacto-lock").onclick=()=>Nos2.lock.lock();
window.addEventListener("pagehide",clearSession);
setInterval(()=>{const a=state.agreement;if(a&&a.expiresAt!==null&&Date.now()>=a.expiresAt&&["active","paused","pending"].includes(a.status))action({type:"tick"})},1000);
document.addEventListener("visibilitychange",()=>{if(document.hidden){state=engine.state();render()}else if(state.agreement)action({type:"tick"})});
if(location.hash==="#perfil"){const b=$("pacto-voltar");b.href="nosdois.html#responder";b.setAttribute("aria-label","Voltar a Responder");$("pacto-responder").hidden=true;}
tab(location.hash==="#perfil"?"profile":"pacto");
})();
