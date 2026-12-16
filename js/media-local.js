/* Áudio local por atividade. Mudo por padrão, sem persistência. */
(()=>{
  const active=new Map(), tones=new Set();
  let enabled=false, volume=.75, mix=null, toggle=null, slider=null;
  function gain(){return enabled&&allowed()?volume:0;}
  function refresh(){
    if(mix){mix.gain.gain.setValueAtTime(gain(),mix.context.currentTime);}
    for(const [media,node] of active){
      media.muted=!enabled||volume===0;
      if(!node)media.volume=volume;
    }
    if(toggle){
      toggle.textContent=enabled?"Silenciar áudio":"Ativar áudio";
      toggle.setAttribute("aria-pressed",String(enabled));
      slider.value=String(Math.round(volume*100));
    }
  }
  function route(media){
    if(!mix||active.get(media))return;
    try{
      const node=mix.context.createMediaElementSource(media);
      node.connect(mix.gain);
      active.set(media,node);
    }catch(e){}
  }
  function setEnabled(value){
    enabled=Boolean(value)&&allowed();
    if(enabled){
      try{
        if(!mix){
          const AC=window.AudioContext||window.webkitAudioContext;
          if(AC){
            const context=new AC(), gain=context.createGain();
            gain.connect(context.destination);
            mix={context,gain};
          }
        }
        if(mix){
          Promise.resolve(mix.context.resume()).catch(()=>{});
          for(const media of active.keys())route(media);
        }
      }catch(e){}
    }else{
      cancelSpeech();
      for(const tone of tones)tone.stop();
    }
    refresh();
  }
  function setVolume(value){
    if(!Number.isFinite(value))return;
    volume=Math.min(1,Math.max(0,value));
    if(volume===0)cancelSpeech();
    refresh();
  }
  function reset(){setEnabled(false);}
  function mount(){
    const control=document.createElement("div");
    control.setAttribute("role","group");
    control.setAttribute("aria-label","Áudio da atividade");
    control.style.cssText="display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:8px 12px;margin:0 auto;max-width:680px";
    toggle=document.createElement("button");
    toggle.type="button";
    toggle.style.cssText="font:inherit;min-height:44px;border:1px solid #8b7061;border-radius:8px;background:#20171a;color:#fff0dd;padding:6px 10px";
    toggle.addEventListener("click",()=>setEnabled(!enabled));
    const label=document.createElement("label");
    label.textContent="Volume ";
    slider=document.createElement("input");
    slider.type="range";slider.min="0";slider.max="100";slider.value="75";
    slider.style.cssText="vertical-align:middle;max-width:115px;min-height:44px";
    slider.addEventListener("input",()=>setVolume(Number(slider.value)/100));
    label.append(slider);
    control.append(toggle,label);
    const anchor=document.querySelector(".topbar, header");
    if(anchor)anchor.after(control);else document.body.prepend(control);
    refresh();
  }
  function allowed(){return !!window.Nos2?.lock.isUnlocked() && !document.hidden;}
  function tone(){
    if(!gain()||!mix)return false;
    try{
      const {context}=mix, oscillator=context.createOscillator(), envelope=context.createGain();
      const now=context.currentTime;
      oscillator.frequency.value=660;
      envelope.gain.setValueAtTime(.0001,now);
      envelope.gain.exponentialRampToValueAtTime(.15,now+.02);
      envelope.gain.exponentialRampToValueAtTime(.0001,now+1.4);
      oscillator.connect(envelope).connect(mix.gain);
      oscillator.onended=()=>{tones.delete(oscillator);oscillator.disconnect();envelope.disconnect();};
      tones.add(oscillator);
      oscillator.start();
      oscillator.stop(now+1.5);
      return true;
    }catch(e){return false;}
  }
  function speak(text){if(!gain())return false;try{const u=new SpeechSynthesisUtterance(text);u.lang="pt-BR";u.rate=.92;u.volume=volume;const v=speechSynthesis.getVoices().find(v=>/pt[-_]BR/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u);return true;}catch(e){return false;}}
  function cancelSpeech(){try{speechSynthesis.cancel();}catch(e){}}
  function create(src){
    if(!allowed()) throw new Error('Sessão indisponível');
    const media=new Audio(src);
    active.set(media,null);
    route(media);
    refresh();
    return media;
  }
  function release(media){
    if(!media)return;
    const node=active.get(media);
    if(node)node.disconnect();
    active.delete(media);
    try{media.pause();}catch(e){}
  }
  function stopAll(){reset();for(const m of [...active.keys()])release(m);}
  window.addEventListener('nos2:bloqueio',stopAll);
  window.addEventListener('nos2:antesDeAtualizar',stopAll);
  window.addEventListener('pagehide',stopAll);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll();});
  window.Nos2Media=Object.freeze({create,release,stopAll,tone,speak,cancelSpeech,reset,isAudible:()=>gain()>0});
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();
