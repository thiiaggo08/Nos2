// Only the exact official origin/path and the authorized laboratories may enter the UI.
// PIN protects the session interface, not static files hosted in a public repository.
export function allowed(location,api){
 try{
  const official=location.origin==='https://thiiaggo08.github.io'&&/^\/Nos2\/(?:nosdois|nosso-pacto|cinco-sentidos)\.html$/.test(location.pathname);
  const lab=['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&['http:','https:'].includes(location.protocol);
  const preview=['https://nos2-lab-privado.vercel.app','https://nos2-lab-privado-git-homologacao-premium-02-thiago-8340.vercel.app'].includes(location.origin)&&/^\/(?:nosso-pacto|cinco-sentidos|envelope)\.html$/.test(location.pathname);
  return (official||lab||preview)&&api.pin.exists()&&api.lock.isUnlocked()&&!api.sync.obsoleta();
 }catch{return false}
}
