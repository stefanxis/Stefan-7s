import { open, start } from './lib.mjs';
const { b, p, errs } = await open(); await start(p,'paladin','gluttony');
await p.waitForTimeout(1000); await p.evaluate(()=>{window.__ui.closeAll(); window.__g.paused=false; window.__g.char.lvl=30; window.__g.recalc();});
const types=['blood-moon','merchant-caravan','monster-invasion','treasure-rain','plague','festival','meteor-fall','demon-portal','guild-tournament','eclipse','harvest-bounty','boss-awakening'];
for (const t of types) {
  const mapId = await p.evaluate(()=>window.__D.MAPS.find(m=>m.kind==='field'&&m.lvl[0]>=15&&m.connections.some(c=>c.to==='town'))?.id || window.__D.MAPS.find(m=>m.kind==='field').id);
  const r = await p.evaluate(({t,mapId})=>{ const g=window.__g; window.__ui.closeAll(); g.paused=false; g.loadMap(mapId,'town'); g.player.hp=g.player.maxHp; const before=g.sim.activeEvents().length; g.sim.triggerEvent(t, g.rnd); const ev=g.sim.activeEvents().map(e=>e.type);
    const o={t, ev, news:(g.sim.log||[]).length}; try{ for(let s=0;s<60*40;s++){ g.player.hp=Math.max(g.player.hp,g.player.maxHp*0.6); g.step(1/60); g.worldTick(1/60);} }catch(e){ o.err=e.message+' '+e.stack.split('\n')[1]; }
    o.mons=g.monsters.length; o.drops=g.drops.length; o.nan=[g.player.x,g.player.hp,g.char.gold,g.char.exp].some(v=>!Number.isFinite(v)); o.active=g.sim.activeEvents().map(e=>e.type); o.ann=g.announceQ.length; return o; },{t,mapId});
  console.log(JSON.stringify(r));
}
await p.screenshot({path:'ev.png'}); console.log(errs); await b.close();
