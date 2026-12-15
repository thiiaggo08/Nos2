/* Controle local dos dois módulos de mídia; sem armazenamento ou reprodução automática. */
(()=>{
  const active=new Set(), contexts=new Set();
  function allowed(){return !!window.Nos2?.lock.isUnlocked() && !document.hidden;}
  function tone(){
    if(!allowed())return false;
    let ac;
    try{const AC=window.AudioContext||window.webkitAudioContext; if(!AC)return false; ac=new AC(); contexts.add(ac); const o=ac.createOscillator(),g=ac.createGain(); o.frequency.value=660; g.gain.setValueAtTime(.0001,ac.currentTime); g.gain.exponentialRampToValueAtTime(.15,ac.currentTime+.02); g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+1.4); o.connect(g).connect(ac.destination); o.onended=()=>closeContext(ac); o.start(); o.stop(ac.currentTime+1.5); return true;}catch(e){if(ac)closeContext(ac);return false;}
  }
  function closeContext(ac){if(!contexts.delete(ac))return;try{Promise.resolve(ac.close()).catch(()=>{});}catch(e){}}
  function speak(text){if(!allowed())return false;try{const u=new SpeechSynthesisUtterance(text);u.lang="pt-BR";u.rate=.92;const v=speechSynthesis.getVoices().find(v=>/pt[-_]BR/i.test(v.lang));if(v)u.voice=v;speechSynthesis.speak(u);return true;}catch(e){return false;}}
  function cancelSpeech(){try{speechSynthesis.cancel();}catch(e){}}
  function create(src){
    if(!allowed()) throw new Error('Sessão indisponível');
    const media=new Audio(src);
    active.add(media);
    return media;
  }
  function release(media){
    if(!media)return;
    active.delete(media);
    try{media.pause();}catch(e){}
  }
  function stopAll(){for(const m of [...active])release(m);for(const ac of [...contexts])closeContext(ac);cancelSpeech();}
  window.addEventListener('nos2:bloqueio',stopAll);
  window.addEventListener('nos2:antesDeAtualizar',stopAll);
  window.addEventListener('pagehide',stopAll);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll();});
  window.Nos2Media=Object.freeze({create,release,stopAll,tone,speak,cancelSpeech});
})();
