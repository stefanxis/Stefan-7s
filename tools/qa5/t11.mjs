import {boot,newGame,gm,shot,rec,errors,E} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=90;__g.recalc();});
const list=await E(p,()=>__D.ALL_SKILLS.filter(s=>(s.type==='passive'||s.kind==='passive')&&s.params&&s.params.bonus).map(s=>({id:s.id,cls:s.cls,sin:s.sin,b:s.params.bonus})));
console.log('passives',list.length, list.filter(x=>x.sin).length+' sin');
const PCT=['crit','critDmg','aspd','cspd','eva','block','res','cdr','mspd','lifesteal','mleech'];
let pass=0; const bad=[];
for(const cls of ['swordsman','archer','mage','assassin','paladin','necromancer']){
  await gm(p,'player.setClass',{cls}); await E(p,()=>{__g.char.skills={}; __g.char.sinSkills={}; __g.char.lvl=90; __g.recalc();});
  for(const s of list.filter(x=>x.cls===cls)){
    const r=await E(p,s=>{const c=__g.char; c.skills={}; __g.recalc(); const a={...c.stats}; c.skills[s.id]=1; __g.recalc(); const z={...c.stats}; const d={}; for(const k in s.b) d[k]=[a[k],z[k]]; c.skills={}; __g.recalc(); return d;},s);
    const issues=[]; for(const k in s.b){ const exp=PCT.includes(k)?s.b[k]/100:s.b[k]; const [a,z]=r[k]; if(!(z-a>=exp*0.98-1e-6)) issues.push(`${k}: ${a}->${z} expected +${exp}`); }
    if(issues.length) bad.push(s.id+' '+issues.join(';')); else pass++;
    rec(`11.passive ${s.id}`,issues.length?'FAIL':'PASS',JSON.stringify(Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v.map(x=>Math.round(x*1000)/1000)])))+' '+issues.join(';'));
  }
}
// sin passives (if any)
for(const s of list.filter(x=>x.sin)){ await gm(p,'player.setSin',{sin:s.sin}); const r=await E(p,s=>{const c=__g.char; c.sinSkills={}; __g.recalc(); const a={...c.stats}; c.sinSkills[s.id]=1; __g.recalc(); const z={...c.stats}; const d={}; for(const k in s.b) d[k]=[a[k],z[k]]; c.sinSkills={}; __g.recalc(); return d;},s); const issues=[]; for(const k in s.b){ const exp=PCT.includes(k)?s.b[k]/100:s.b[k]; const [a,z]=r[k]; if(!(z-a>=exp*0.98-1e-6)) issues.push(k);} rec(`11.sin passive ${s.id}`,issues.length?'FAIL':'PASS',JSON.stringify(r)); }
console.log('pass',pass,'bad',bad);
// UI: learn a passive through skills window
await gm(p,'player.setClass',{cls:'swordsman'}); await E(p,()=>{__g.char.skills={swordsman_a01:1}; __g.char.skillPoints=5; __g.recalc(); __ui.closeAll();});
const a0=await E(p,()=>({atk:__g.char.stats.atk,crit:__g.char.stats.crit}));
await p.keyboard.press('KeyK'); await p.waitForTimeout(500);
await E(p,()=>{[...document.querySelectorAll('.ds-tab')].find(t=>/พาสซีฟ/.test(t.innerText)).click();}); await p.waitForTimeout(400); await shot(p,'qa5-110-passive-tab');
const learned=await E(p,()=>{const c=[...document.querySelectorAll('.sk-cell')].find(c=>!c.classList.contains('locked')); if(!c) return null; const nm=c.querySelector('b').innerText; const bt=[...c.querySelectorAll('button')].find(b=>!b.disabled&&/เรียน|▲/.test(b.innerText)); if(bt){bt.click(); return nm+' via '+bt.innerText;} return nm+' no button '+[...c.querySelectorAll('button')].map(b=>b.innerText+(b.disabled?'x':'')).join('/');});
await p.waitForTimeout(400); const a1=await E(p,()=>({atk:__g.char.stats.atk,crit:__g.char.stats.crit,sk:Object.keys(__g.char.skills).join(',')}));
rec('11.learn passive in skills window raises stats',a1.sk.includes('swordsman_p01')&&a1.atk>a0.atk?'PASS':'FAIL',JSON.stringify({learned,a0,a1})); await shot(p,'qa5-111-passive-learned');
await b.close(); console.log(errors);
