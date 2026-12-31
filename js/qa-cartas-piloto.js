(() => {
  const host = document.getElementById('pilotos');
  const face = document.getElementById('carta');
  const decks = [['mcm','C05','Me Conta Mais'],['int','INT-018','Cartas Íntimas'],['q','QUE-053','Ousado']];
  let index = 0;
  function render(){
    if(!window.Nos2?.pin.exists() || !window.Nos2.lock.isUnlocked()) {
      face.replaceChildren();
      host.hidden = true;
      return;
    }
    const [deck,id,label] = decks[index];
    const card = window.N2_CARTAS_FINAL[deck].find(item=>item.id===id);
    face.innerHTML = window.n2CardHTML({deck,id,category:label,title:card.title,text:deck==='q'?card.text.replace(' por 2 minutos',''):card.text,level:deck==='q'?3:0,duration:deck==='q'?2:0});
    document.getElementById('anterior').disabled = index===0;
    document.getElementById('proxima').disabled = index===decks.length-1;
    host.hidden = false;
  }
  document.getElementById('anterior').onclick=()=>{index=Math.max(0,index-1);render();};
  document.getElementById('proxima').onclick=()=>{index=Math.min(decks.length-1,index+1);render();};
  window.addEventListener('nos2:bloqueio',render);
  window.addEventListener('pageshow',render);
  render();
})();
