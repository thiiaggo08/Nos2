(() => {
  const dock=document.querySelector('.n2dock');
  const viewport=window.visualViewport;
  if(!dock||!viewport)return;
  let frame=0, shift=0;
  function place(){
    frame=0;
    const box=dock.getBoundingClientRect();
    const editing=document.activeElement?.matches('input,textarea,select,[contenteditable="true"]');
    const keyboard=editing&&document.documentElement.clientHeight-viewport.height>120;
    const next=box.height&&viewport.scale===1&&!keyboard
      ? Math.round(viewport.offsetTop+viewport.height-(box.bottom-shift)):0;
    if(next!==shift){
      shift=next;
      dock.style.setProperty('--n2-dock-shift',shift+'px');
    }
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(place);}
  for(const event of ['resize','scroll'])viewport.addEventListener(event,schedule,{passive:true});
  for(const event of ['pageshow','resize'])window.addEventListener(event,schedule);
  document.addEventListener('click',schedule,{passive:true});
  schedule();
})();
