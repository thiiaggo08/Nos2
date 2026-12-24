import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
fs.mkdirSync('qa-evidence',{recursive:true});
const browser=await chromium.launch();
try{
for(const width of [375,390,430]){
const page=await browser.newPage({viewport:{width,height:844},isMobile:true,hasTouch:true});
await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
await page.goto('http://127.0.0.1:8765/index.html');
await page.locator('#v-pin.on').waitFor();
for(const d of '12341234'){await page.keyboard.press(d);await page.waitForTimeout(150);}
await page.locator('#v-home.on').waitFor();
const capture=async name=>{await page.screenshot({path:'qa-evidence/'+width+'-'+name+'.png',fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' horizontal overflow');console.log('PASS',width,name)};
await capture('home');
await page.goto('http://127.0.0.1:8765/nosdois.html');
await page.locator('button[data-t="jogar"]').click();
await page.locator('button[onclick="abrirJogo(\'cartas\')"]').click();
await page.locator('.n2-deck-choice').first().waitFor();
const artwork=await page.locator('.n2-deck-choice .n2-card-back').evaluateAll(async es=>Promise.all(es.map(async e=>{const s=getComputedStyle(e);const url=s.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];if(!url)return {loaded:false};const img=new Image();img.src=url;await img.decode();return {loaded:img.naturalWidth===1536&&img.naturalHeight===1024,position:s.backgroundPosition,size:s.backgroundSize,opacity:s.opacity};})));assert.equal(artwork.length,3);assert.ok(artwork.every(x=>x.loaded&&x.opacity==='1'&&x.size==='330.32% 136.35%'),JSON.stringify(artwork));assert.equal(new Set(artwork.map(x=>x.position)).size,3);console.log('PASS approved sprite decoded and distinct crops',JSON.stringify(artwork));
await capture('decks');
const cards=await page.locator('.n2-deck-choice .n2-card-back').evaluateAll(es=>es.map(e=>({w:e.offsetWidth,h:e.offsetHeight,b:e.parentElement.getBoundingClientRect().height})));
assert.equal(cards.length,3);for(const c of cards){assert.ok(c.h>=c.w*1.5&&c.b>=c.h,JSON.stringify(c))}
console.log('PASS deck geometry',JSON.stringify(cards));
await page.goto('http://127.0.0.1:8765/nosso-pacto.html');
await capture('pacto');
assert.equal(await page.getByText('Candidata de laboratório.',{exact:false}).count(),0);
await page.goto('http://127.0.0.1:8765/cinco-sentidos.html#jogar');
await page.locator('#setup').waitFor();
await capture('cinco');
assert.equal(await page.locator('#setup fieldset label').first().evaluate(e=>getComputedStyle(e).display),'flex');
await page.close();
}
}finally{await browser.close();}
