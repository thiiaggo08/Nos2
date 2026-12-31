(function(){
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const themes={mcm:'me-conta-mais',int:'intimas',q:'quentes',pacto:'pacto',vd:'verdade',prel:'preliminares',espero:'espero',conversa:'conversa',cinco:'cinco-sentidos'};
window.n2CardBackHTML=function(deck){return '<span class="n2-card-back" data-baralho="'+(themes[deck]||themes.mcm)+'" aria-hidden="true"></span>'};
window.n2CardHTML=function({deck,id,category,title,text,level=0,duration=0}){
const theme=themes[deck]||themes.mcm;
const pilot={mcm:'C05',int:'INT-018',q:'QUE-053'}[deck]===id&&typeof id==='string';

return '<article class="n2-card'+(pilot?' n2-pilot-card':'')+'" data-baralho="'+theme+'" aria-label="Carta'+(id?' '+esc(id):'')+'"><span class="n2-marca" aria-hidden="true">◎</span><span class="n2-cat">'+esc(category)+'</span>'+(title?'<div class="n2-title">'+esc(title)+'</div>':'')+(text?'<p class="n2-text">'+esc(text)+'</p>':'')+(duration>0?'<span class="n2-duration">Duração sugerida · '+esc(duration)+' min</span>':'')+(id?'<span class="n2-id">'+esc(id)+'</span>':'')+(level?'<span class="n2-level" aria-label="Nível '+level+'">'+('●'.repeat(level))+'</span>':'')+'</article>';
};
})();
