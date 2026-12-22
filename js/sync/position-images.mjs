// Render only while visible and unlocked; do not persist remote bytes.
export function mountPositionImages(read,{root=document.body,page=document,events=window,observer=IntersectionObserver,mutations=MutationObserver,urls=URL}={}){
 const active=new Map(),selector='[data-position-photo]';
 const remove=(node,entry)=>{
  viewport.unobserve(node);active.delete(node);
  if(entry.url)urls.revokeObjectURL(entry.url);
  entry.image?.remove();if(entry.fallback)entry.fallback.hidden=false;
 };
 async function load(node){
  const e=active.get(node);if(!e||e.started||page.hidden)return;
  e.started=true;viewport.unobserve(node);
  try{
   const blob=await read(Number(node.dataset.positionPhoto));
   if(!blob||page.hidden||!node.isConnected||active.get(node)!==e)return;
   if(blob.type!=='image/jpeg')return;
   const image=page.createElement('img');
   image.alt=node.dataset.positionAlt??'Ilustração do catálogo';
   image.style.cssText='width:100%;height:100%;object-fit:contain;border-radius:10px;background:#fff';
   e.url=urls.createObjectURL(blob);e.fallback=node.firstElementChild;e.image=image;
   image.onload=()=>{if(active.get(node)===e&&e.fallback)e.fallback.hidden=true};
   image.onerror=()=>{if(active.get(node)===e)remove(node,e)};
   node.append(image);image.src=e.url;
  }catch{}
 }
 const viewport=new observer(changes=>{for(const c of changes)if(c.isIntersecting)void load(c.target)});
 function scan(){for(const [n,e] of active)if(!n.isConnected)remove(n,e);if(page.hidden)return;
  for(const n of root.querySelectorAll(selector))if(!active.has(n)){active.set(n,{});viewport.observe(n)}}
 function reset(){for(const [n,e] of active)remove(n,e)}
 function refresh(){reset();scan()}
 new mutations(records=>{if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.matches?.(selector)||n.querySelector?.(selector))))scan()}).observe(root,{childList:true,subtree:true});
 for(const name of ['nos2:bloqueio','pagehide','offline','nos2:fotos-vinculo-encerrado'])events.addEventListener(name,reset);
 for(const name of ['online','nos2:fotos-vinculo-ativo'])events.addEventListener(name,refresh);
 page.addEventListener('visibilitychange',()=>page.hidden?reset():scan());scan();
 return {reset,refresh};
}
