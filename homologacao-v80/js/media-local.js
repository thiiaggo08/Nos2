/* Áudio local por atividade. Mudo por padrão, sem persistência. */
(()=>{
  const active=new Map(), tones=new Set();
  let enabled=false, volume=.75, mix=null, toggle=null, level=null;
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
      level.textContent=Math.round(volume*100)+"%";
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
    const control=document.createElement("details");
    control.className="n2-sound";
    control.style.cssText="margin:0 0 8px auto;width:max-content;max-width:100%;color:#e0bb80";
    const summary=document.createElement("summary");
    summary.textContent="Som";
    summary.style.cssText="min-height:44px;padding:9px 12px;cursor:pointer;text-align:right;list-style-position:inside";
    const panel=document.createElement("div");
    panel.style.cssText="display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:5px;color:#fff0dd";
    panel.setAttribute("role","group");
    panel.setAttribute("aria-label","Áudio da atividade");
    function button(label,action){
      const b=document.createElement("button");
      b.type="button";
      b.textContent=label;
      b.style.cssText="font:inherit;min-width:44px;min-height:44px;border:1px solid #8b7061;border-radius:8px;background:#20171a;color:#fff0dd;padding:6px";
      b.addEventListener("click",action);
      return b;
    }
    toggle=button("Ativar áudio",()=>setEnabled(!enabled));
    level=document.createElement("output");
    level.setAttribute("aria-label","Volume");
    level.setAttribute("aria-live","polite");
    const down=button("−",()=>setVolume(volume-.1));
    down.setAttribute("aria-label","Diminuir volume");
    const up=button("+",()=>setVolume(volume+.1));
    up.setAttribute("aria-label","Aumentar volume");
    panel.append(toggle,down,level,up);
    control.append(summary,panel);
    const games=document.getElementById("s-jogar");
    const anchor=document.querySelector(".topbar, header");
    if(games)games.prepend(control);
    else if(anchor)anchor.after(control);
    else document.body.prepend(control);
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
