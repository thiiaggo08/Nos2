// In-memory projection of authenticated PSI intersections. Never writes legacy partner data.
export function projectMutual(result, snapshot) {
 if(!Array.isArray(result)||snapshot?.consent!==true||!Array.isArray(snapshot.tokens))return null;
 const own=new Set(snapshot.tokens), f=new Set(), po=new Set(), m=new Set(), hours=new Set(), papeis=Object.create(null);
 for(const token of new Set(result)){
  if(typeof token!=='string'||!own.has(token))continue;
  const x=/^f\|([a-z]{1,4}\d{1,3})(?:\|([01])\|([01]))?$/.exec(token);
  if(x){const [,id,a,b]=x;if(a!==undefined&&a===b)continue;f.add(id);if(a!==undefined)(papeis[id]??=[]).push([+a,+b]);continue;}
  const p=/^p\|(s\d{1,3})$/.exec(token);if(p){po.add(p[1]);continue;}
  const z=/^m\|(z\d{1,2})$/.exec(token);if(z){m.add(z[1]);continue;}
  const h=/^h\|([0-2])$/.exec(token);if(h)hours.add(+h[1]);
 }
 return {modo:'automatico',f:[...f],papeis,po:[...po],m:[...m],hz:hours.size===1?[...hours][0]:null};
}
