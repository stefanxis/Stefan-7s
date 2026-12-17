import { open, start } from './lib.mjs';
const { b, p, errs } = await open(); await start(p,'assassin','envy');
await p.evaluate(()=>window.__ui.show('settings')); await p.waitForTimeout(400);
const tabs = await p.evaluate(()=>[...document.querySelectorAll('.ds-window .ds-tab, .ds-window [role=tab]')].map(t=>t.textContent.trim()));
console.log('tabs',tabs);
for (let i=0;i<tabs.length;i++){
  await p.evaluate(i=>{ [...document.querySelectorAll('.ds-window .ds-tab, .ds-window [role=tab]')][i].click(); },i); await p.waitForTimeout(250);
  const inf = await p.evaluate(()=>{ const w=document.querySelector('.ds-window'); const r=w.getBoundingClientRect(); const body=w.querySelector('.ds-body')||w; return {w:Math.round(r.width),h:Math.round(r.height),sh:body.scrollHeight,ch:body.clientHeight,inputs:w.querySelectorAll('input,select,button').length}; });
  console.log(i,tabs[i],JSON.stringify(inf)); await p.screenshot({path:`set-${i}.png`});
  // toggle every checkbox/select/range then restore
  await p.evaluate(()=>{ const w=document.querySelector('.ds-window'); for(const el of w.querySelectorAll('input[type=checkbox]')) el.click(); for(const el of w.querySelectorAll('input[type=range]')){ el.value=el.max; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); } for(const el of w.querySelectorAll('select')){ el.selectedIndex=el.options.length-1; el.dispatchEvent(new Event('change',{bubbles:true})); } });
  await p.waitForTimeout(100);
}
// run game steps and render w/ extreme settings
await p.evaluate(()=>{ window.__ui.closeAll(); const g=window.__g; g.paused=false; for(let i=0;i<120;i++) g.frame(16.7); try{g.render()}catch(e){throw e} });
console.log('settings', await p.evaluate(()=>JSON.stringify(window.__g.settings).slice(0,600)));
console.log('errs',errs); await b.close();
