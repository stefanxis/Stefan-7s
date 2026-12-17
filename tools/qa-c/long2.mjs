import { open, start } from './lib.mjs';
const { b, p, errs } = await open(); await start(p,'archer','envy');
await p.waitForTimeout(1000); await p.evaluate(()=>{window.__ui.closeAll(); window.__g.paused=false; const g=window.__g; g.char.lvl=35; g.recalc(); g.hud.setVisible(true);});
const snap=()=>p.evaluate(async()=>{ const g=window.__g; const js=JSON.stringify(g.snapshot()); return {t:Math.round(g.time), saveKB:Math.round(js.length/1024), mons:g.monsters.length, proj:g.projectiles.length, drops:g.drops.length, floats:g.floats.length, simlog:g.sim.log.length, mlist:g.market.listings.length, mlog:g.market.log.length, gl:g.guilds.log.length, ann:g.announceQ.length, logs:g.log.length, lvl:g.char.lvl, gold:g.char.gold, ledger:Math.round(g.ledger.supply), inv:g.char.inv.slots.filter(Boolean).length, dead:g.player.dead, errs:g.errors||0, timers:g.timers.length, heap:Math.round((performance.memory?.usedJSHeapSize||0)/1e6)}; });
console.log(JSON.stringify(await snap()));
const maps = await p.evaluate(()=>window.__D.MAPS.filter(m=>m.kind==='field').map(m=>m.id));
for (let r=0;r<10;r++){
 await p.evaluate((m)=>{ const g=window.__g; window.__ui.closeAll(); g.paused=false; if(g.player.dead) g.respawn('town'); g.loadMap(m,'town'); }, maps[r*2%maps.length]);
 await p.evaluate(()=>{ const g=window.__g; for(let s=0;s<60*60;s++){ const mm=g.monsters.find(x=>!x.dead&&Math.hypot(x.x-g.player.x,x.y-g.player.y)<200); if(mm){ g.aimWorld.x=mm.x; g.aimWorld.y=mm.y; g.input.mouse.cx=undefined; if(s%18===0) g.basicAttack(Math.atan2(mm.y-g.player.y,mm.x-g.player.x)); if(s%70===0) g.useHotbar(s/70%4|0);} if(g.player.dead){ g.respawn('town'); g.loadMap(g.mapDef.id,'town'); } g.player.hp=Math.max(g.player.hp,g.player.maxHp*0.4); g.step(1/60); g.worldTick(1/60); if(s%300==0) g.render(); } });
 console.log(r, JSON.stringify(await snap()));
}
console.log(errs); await b.close();
