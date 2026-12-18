import {boot,newGame,gm,shot,rec,errors,E} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=100;__g.recalc();});
async function run(id,prep,label){
  console.log(await gm(p,'world.teleportTo',{where:'boss',id})); await p.waitForTimeout(2000); await E(p,()=>{__ui.closeAll(); __g.testFlags.god=true; __g.testFlags.oneHit=false;});
  const s0=await E(p,()=>({map:__g.mapDef.id,boss:__g.boss&&__g.boss.def.id,parts:__g.boss.parts.length,hidden:!!__g.boss.def.hidden,cond:JSON.stringify(__g.boss.def.hidden&&__g.boss.def.hidden.cond)})); console.log(s0);
  // negative: lethal with condition unmet
  await E(p,()=>{const m=__g.boss; for(const pt of m.parts) pt.broken=false; m.dodges=0; m.hp=1;});
  await E(p,()=>{const m=__g.boss; __g.kill(m);}); await p.waitForTimeout(300);
  const n=await E(p,()=>({dead:__g.boss.dead,hf:!!__g.boss.hiddenForm})); 
  rec(`9.${label}: condition unmet -> boss dies normally`,n.dead&&!n.hf?'PASS':'FAIL',JSON.stringify(n));
  // positive
  console.log(await gm(p,'world.teleportTo',{where:'boss',id})); await p.waitForTimeout(2000); await E(p,()=>{__ui.closeAll(); __g.testFlags.god=true;});
  await E(p,prep); 
  await E(p,()=>{const m=__g.boss; m.hp=1; __g.player.x=m.x-20; __g.player.y=m.y+30;});
  // real hit: attack key a few times
  for(let i=0;i<6 && !(await E(p,()=>__g.boss.hiddenForm||__g.boss.dead));i++){ await E(p,()=>{const m=__g.boss; __g.player.x=m.x-m.r-10; __g.player.y=m.y; m.invuln=false;}); await p.keyboard.press('Period'); await p.waitForTimeout(400); }
  let a=await E(p,()=>({hf:!!__g.boss.hiddenForm,dead:__g.boss.dead,hp:__g.boss.hp,max:__g.boss.maxHp,codex:!!(__g.char.codex&&__g.char.codex['boss_secret:'+__g.boss.def.id])}));
  if(!a.hf&&a.dead){ rec(`9.${label}: real attack killed (not hidden)`,'FAIL',JSON.stringify(a)); }
  console.log(a); await p.waitForTimeout(800); await shot(p,'qa5-90-hidden-'+label);
  rec(`9.${label}: hidden final form triggers on lethal blow when condition met`,a.hf&&!a.dead&&a.hp>a.max*0.25?'PASS':'FAIL',JSON.stringify(a));
  // second kill -> dies for real; check hidden attacks active
  await p.waitForTimeout(3000);
  const att=await E(p,()=>{const m=__g.boss; return {atk:(m.def.hidden.phase.attacks||[]).map(x=>x.id).join(','),curAtk:m.curAtk&&m.curAtk.id,phase:m.phase};}); console.log(att);
  await E(p,()=>{const m=__g.boss; m.invuln=false; m.transT=0; m.hp=1; __g.kill(m);}); await p.waitForTimeout(800);
  const e=await E(p,()=>({dead:__g.boss.dead})); rec(`9.${label}: second death is final`,e.dead?'PASS':'FAIL',JSON.stringify(e));
}
await run('demiurge',()=>{const m=__g.boss; for(const pt of m.parts) pt.broken=true;},'demiurge-parts');
await run('baalzeth',()=>{__g.boss.dodges=3;},'baalzeth-dodges');
await b.close(); console.log(errors);
