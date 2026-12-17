import { open, start } from './lib.mjs';
const { b, p, errs } = await open(); await start(p,'mage','pride');
const st=()=>p.evaluate(()=>({map:window.__g.mapDef.id, arena:window.__g.arena&&window.__g.arena.mode, dead:window.__g.player.dead, hp:Math.round(window.__g.player.hp), open:Object.keys(window.__ui.windows).filter(k=>window.__ui.isOpen(k)), paused:window.__g.paused, state:window.__g.state}));
const die = (mode, extra)=>p.evaluate(({mode,extra})=>{ const g=window.__g; window.__ui.closeAll(); g.paused=false; g.startArena(mode, extra); for(let s=0;s<200;s++) g.step(1/60); g.player.hp=0; g.playerDie(); for(let s=0;s<400;s++) g.step(1/60); },{mode,extra});
for (const [mode,extra] of [['duel'],['tournament'],['team'],['survival'],['guildwar'],['dummy'],['boss',{bossId:'pharaoh',kind:'replay'}],['raid',{force:true}]]) {
  await die(mode,extra); console.log(mode, JSON.stringify(await st()));
  await p.evaluate(()=>{ const bs=[...document.querySelectorAll('.ds-window button')]; const x=bs.find(b=>b.textContent.trim()==='✕'); if(x) x.click(); }); await p.waitForTimeout(300);
  console.log('  after x', JSON.stringify(await st()));
  await p.evaluate(()=>{ const g=window.__g; window.__ui.closeAll(); if(g.player.dead) g.respawn('town'); }); 
}
console.log('errs', JSON.stringify([...new Set(errs)])); await b.close();
