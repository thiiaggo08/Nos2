import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await chromium.launch();
try{
const page=await browser.newPage();
const base='http://127.0.0.1:8765';
await page.goto(base+'/index.html');
await page.locator('#v-pin.on').waitFor();
for(const d of '12341234'){await page.keyboard.press(d);await page.waitForTimeout(150);}
await page.locator('#v-home.on').waitFor();
await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
const before=await page.evaluate(async()=>{localStorage.setItem('nos2.qa-upgrade',JSON.stringify({record:'ficticio',settings:{sound:false}}));return Object.fromEntries(Object.entries(localStorage));});
assert.ok(await page.evaluate(async()=> (await caches.keys()).includes('nos2-v79-recuperacao-r01')));
fs.writeFileSync('/tmp/n2-version','80');
assert.ok(await page.evaluate(()=>Nos2.VERSAO.startsWith('79')));
// Real app path: update check -> "Nova versão" banner -> user taps "Atualizar" -> controllerchange reload.
const updateButton=page.locator('#nos2Upd button',{hasText:'Atualizar'});
const swState=()=>page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();const s=w=>w&&{url:w.scriptURL,state:w.state};return {installing:s(r?.installing),waiting:s(r?.waiting),active:s(r?.active),controller:!!navigator.serviceWorker.controller,caches:await caches.keys(),banner:!!document.getElementById('nos2Upd')};});
for(let i=0;i<30&&!(await updateButton.count());i++){
 await page.evaluate(async()=>{try{await (await navigator.serviceWorker.getRegistration()).update()}catch(e){console.warn('update',e.message)}});
 await page.waitForTimeout(2000);
}
if(!(await updateButton.count()))throw Error('Atualizar banner not shown: '+JSON.stringify(await swState()));
console.log('update detected',JSON.stringify(await swState()));
assert.ok(await page.evaluate(()=>Nos2.VERSAO.startsWith('79')),'no automatic update before the tap');
const reloaded=page.waitForEvent('load',{timeout:30000});
await updateButton.click();
await reloaded;
if(await page.locator('#v-pin.on').count()){for(const d of '1234'){await page.keyboard.press(d);await page.waitForTimeout(150);}}
await page.waitForFunction(()=>window.Nos2?.VERSAO.startsWith('80'));
assert.ok(await page.evaluate(async()=>(await navigator.serviceWorker.getRegistration()).active.scriptURL&&!(await navigator.serviceWorker.getRegistration()).waiting));
const after=await page.evaluate(()=>Object.fromEntries(Object.entries(localStorage)));
for(const [k,v] of Object.entries(before))assert.equal(after[k],v,k);
assert.ok(await page.evaluate(async()=>{const k=await caches.keys();return k.includes('nos2-v79-recuperacao-r01')&&k.includes('nos2-v80-recuperacao-r01')}));
// PIN preserved: lock, wrong PIN rejected, original PIN accepted.
await page.locator('#v-home.on').waitFor();
await page.locator('#btnLock').click();
await page.locator('#v-pin.on').waitFor();
for(const d of '9999'){await page.keyboard.press(d);await page.waitForTimeout(150);}
await page.waitForTimeout(500);
assert.equal(await page.locator('#v-home.on').count(),0,'wrong PIN rejected after update');
await page.waitForFunction(()=>!document.querySelector('#v-pin button:disabled'),null,{timeout:35000}).catch(()=>{});
for(const d of '1234'){await page.keyboard.press(d);await page.waitForTimeout(150);}
await page.locator('#v-home.on').waitFor({timeout:10000});
console.log('PASS upgrade V79 to V80 via real Atualizar button preserves PIN, records, settings and rollback cache');
const p=await browser.newPage();
await p.goto(base+'/index.html');
const result=await p.evaluate(async()=>{
const {mountPairing}=await import('/js/sync/pairing.mjs');
const {mountPositionImages}=await import('/js/sync/position-images.mjs');
const endpoint=new URL('https://nos2-sync-oficial.thiiiaggo.workers.dev/pair');
let unlocked=true,read,requests=[];
window.Nos2={pairingEndpoint:()=>endpoint,lock:{isUnlocked:()=>unlocked,generation:()=>1},sync:{obsoleta:()=>false}};
const token='a'.repeat(64);
const canvas=document.createElement('canvas');canvas.width=canvas.height=4;
const jpeg=await new Promise(r=>canvas.toBlob(r,'image/jpeg'));
window.fetch=async(url,opts)=>{const u=new URL(url),body=JSON.parse(opts.body);requests.push({path:u.pathname,body,auth:opts.headers.Authorization});if(opts.headers.Authorization!=='Bearer '+token)return new Response(null,{status:401});return u.pathname==='/pair'?new Response(JSON.stringify({authorized:true}),{headers:{'Content-Type':'application/json'}}):new Response(jpeg,{headers:{'Content-Type':'image/jpeg'}})};
const root=document.createElement('div'),manual=document.createElement('div'),photo=document.createElement('div');photo.dataset.positionPhoto='1';photo.style.cssText='width:100px;height:100px;position:fixed;top:0;left:0;z-index:9999';photo.append(document.createElement('span'));document.body.append(root,manual,photo);
mountPairing({endpoint,root,manual,snapshot:()=>[],titleFor:()=>'',onPhotoReader:r=>read=r});
mountPositionImages(n=>read(n));
const wait=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,50))}throw Error('timeout')};
const input=root.querySelector('input[type=password]'),button=[...root.querySelectorAll('button')].find(b=>b.textContent==='Ativar fotos neste aparelho');
const denied=await read(1)===null;
input.value='b'.repeat(64);button.click();await wait(()=>!button.disabled);const wrong=await read(1)===null;
input.value=token;button.click();await wait(()=>photo.querySelector('img')?.naturalWidth===4);
const valid=requests.some(x=>x.path==='/position'&&x.body.position===1&&!('pair' in x.body)&&x.auth==='Bearer '+token);
unlocked=false;window.dispatchEvent(new Event('nos2:bloqueio'));
return {denied,wrong,valid,cleared:!photo.querySelector('img'),locked:await read(1)===null};
});
assert.deepEqual(result,{denied:true,wrong:true,valid:true,cleared:true,locked:true});
console.log('PASS individual photo UI activation, invalid code, synthetic JPEG and lock cleanup',result);
}finally{await browser.close();}
