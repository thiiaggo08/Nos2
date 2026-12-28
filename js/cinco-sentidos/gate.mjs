// Only the exact official origin/path and a separate loopback laboratory may enter the UI.
// PIN protects the session interface, not static files hosted in a public repository.
export function allowed(location,api){
 try{
  const official=location.origin==='https://thiiaggo08.github.io'&&/^\/Nos2\/(?:nosdois|nosso-pacto|cinco-sentidos)\.html$/.test(location.pathname);
  const lab=['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&['http:','https:'].includes(location.protocol);
  const privateLab=location.origin==='https://nos2-lab-privado.vercel.app'&&/^\/(?:nosdois|nosso-pacto|cinco-sentidos)\.html$/.test(location.pathname);
  return (official||lab||privateLab)&&api.pin.exists()&&api.lock.isUnlocked()&&!api.sync.obsoleta();
 }catch{return false}
}
