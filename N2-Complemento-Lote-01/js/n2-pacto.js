/* Nós 2 -- isolated candidate, session-only; no storage, network, partner authentication or inference. */
(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.N2Pacto=Object.freeze(api);})(typeof window!=="undefined"?window:this,()=>{
"use strict";
const themes=Object.freeze([
{id:"ritual",title:"Ritual de conexão",description:"Reservar um momento para conversar, sem obrigação."},
{id:"distance",title:"Durante a distância",description:"Escolher um momento de atenção enquanto estiverem separados."},
{id:"surprise",title:"Surpresa a dois",description:"Preparar uma surpresa dentro dos acordos escolhidos."},
{id:"roles",title:"Alternância de papéis",description:"Conversem sobre quem prefere conduzir ou acompanhar, sem papel permanente."},
{id:"care",title:"Acolhimento",description:"Reservar espaço para descansar ou conversar depois."}
]);
const prompts=Object.freeze([
{id:"PER-01",level:1,text:"Gosto de combinar previamente como será nosso momento."},
{id:"PER-02",level:1,text:"Gosto de receber convites sem pressão para responder."},
{id:"PER-03",level:1,text:"Prefiro combinar uma forma de pedir pausa."},
{id:"PER-04",level:2,text:"Gosto de alternar quem toma a iniciativa."},
{id:"PER-05",level:2,text:"Gosto de experiências planejadas como surpresa, dentro dos limites combinados."},
{id:"PER-06",level:2,text:"Tenho interesse em combinar rituais mesmo à distância."},
{id:"PER-07",level:3,text:"Gostaria de conversar sobre diferentes papéis consensuais."},
{id:"PER-08",level:3,text:"Tenho interesse em explorar novos acordos, com possibilidade de recusa."},
{id:"PER-09",level:3,text:"Gostaria de combinar como rever ou encerrar um acordo."},
{id:"PER-10",level:4,text:"Quero conversar sobre limites mais específicos, sem assumir compromisso."},
{id:"PER-11",level:4,text:"Prefiro que novos acordos sejam revistos juntos antes de qualquer experiência."}
]);
const answers=Object.freeze(["Passo","Toparia","Quero","Quero muito"]);
const duration=Object.freeze([1,7,14]);const participants=["A","B"];
const clone=o=>JSON.parse(JSON.stringify(o));
const state=()=>({agreement:null,profile:{A:{answers:{},level:1,advanced:false},B:{answers:{},level:1,advanced:false}},care:null});
function allowedLevel(profile){return profile.advanced?4:3}
function canOfferAdvanced(profile){return prompts.filter(p=>p.level===3).some(p=>[2,3].includes(profile.answers[p.id]))}
function update(s,action,now=Date.now()){
 if(!s||!action||!Number.isFinite(now))throw Error("Entrada inválida");
 const n=clone(s);const a=n.agreement; const side=action.side;
 if(action.type==="clear")return state();
 if(action.type==="propose"){
  if(a&&["active","pending","paused"].includes(a.status))throw Error("Encerre o acordo atual primeiro");
  if(!themes.some(t=>t.id===action.theme)||!duration.includes(action.days))throw Error("Acordo inválido");
  n.agreement={theme:action.theme,days:action.days,reward:action.reward===true,status:"pending",consent:{A:false,B:false},createdAt:now,expiresAt:null};n.care=null;return n;
 }
 if(action.type==="answer"||action.type==="level"||action.type==="advanced"){
  if(!participants.includes(side))throw Error("Participante inválido");
  const profile=n.profile[side];
  if(action.type==="answer"){
   const q=prompts.find(q=>q.id===action.id);
   if(!q||q.level!==profile.level||!Number.isInteger(action.value)||action.value<0||action.value>3)throw Error("Resposta inválida");
   profile.answers[q.id]=action.value;
   if(!canOfferAdvanced(profile)){profile.advanced=false;profile.level=Math.min(3,profile.level)}
  }else if(action.type==="level"){
   if(!Number.isInteger(action.value)||action.value<1||action.value>allowedLevel(profile))throw Error("Nível indisponível");
   profile.level=action.value;
  }else{
   if(action.value!==true){profile.advanced=false;profile.level=Math.min(3,profile.level)}
   else{if(!canOfferAdvanced(profile))throw Error("Avanço opcional ainda indisponível");profile.advanced=true;profile.level=4}
  }
  return n;
 }
 if(!a)throw Error("Nenhum acordo");
 if(a.expiresAt!==null&&now>=a.expiresAt&&["active","paused","pending"].includes(a.status)){a.status="expired";a.consent={A:false,B:false};return n}
 switch(action.type){
 case "accept":
  if(a.status!=="pending"||!participants.includes(side))throw Error("Confirmação indisponível");
  a.consent[side]=true;if(a.consent.A&&a.consent.B){a.status="active";if(a.expiresAt===null)a.expiresAt=now+a.days*86400000}break;
 case "pause":
  if(a.status!=="active"||!participants.includes(side))throw Error("Pausa indisponível");
  a.status="paused";a.consent={A:false,B:false};break;
 case "resume":
  if(a.status!=="paused"||!participants.includes(side))throw Error("Retomada indisponível");
  a.status="pending";a.consent={A:false,B:false};break;
 case "revoke":
  if(!participants.includes(side)||!["active","pending","paused"].includes(a.status))throw Error("Encerramento indisponível");
  a.status="ended";a.consent={A:false,B:false};break;
 case "tick":break;
 case "care":
  if(!["active","paused","ended","expired"].includes(a.status)||!["rest","talk","later"].includes(action.value))throw Error("Opção indisponível");
  n.care=action.value;break;
 default:throw Error("Ação não reconhecida");
 }
 return n;
}
return {themes,prompts,answers,duration,state,update,canOfferAdvanced};
});
