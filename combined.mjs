import {createPreferences} from './preferences.mjs';
import {createPact} from './pacto-protocol.mjs';
// Capability is carried on a valid revision frame. Old preference clients ignore the extra field.
// No Pact event leaves the device until authenticated peer capability has been observed.
export function createCombined(psi,{side,saved,now}){
 const preferences=createPreferences(psi,{side,saved});
 const pact=createPact({side,saved:preferences.state.pacto,now});
 preferences.state.pacto=pact.state;
 const send=()=>{
  if(!preferences.state.local)return;
  const ext=pact.outgoing();if(ext)preferences.outbox.push({k:'revision',r:preferences.state.local,active:preferences.state.selected!==null,pacto:ext});
 };
 return {state:preferences.state,outbox:preferences.outbox,
  update(s){preferences.update(s);send();},
  accept(frame,s){preferences.accept(frame,s);if(frame.k==='revision'&&frame.pacto!==undefined)pact.receive(frame.pacto);send();},
  result:s=>preferences.result(s),pactView:pact.view,pactAction:pact.action};
}
