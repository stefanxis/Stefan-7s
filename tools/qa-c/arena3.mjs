import { open, start } from './lib.mjs';
const { b, p, errs } = await open(); await start(p,'mage','pride');
await p.evaluate(()=>{ const g=window.__g; g.char.lvl=25; g.recalc(); });
for (const mode of ['duel','survival','team']) {
await p.evaluate((mode)=>{ const g=window.__g; g.startArena(mode); for(let s=0;s<60*(mode==='survival'?20:60);s++){ const pl=g.player; const mm=g.monsters.find(x=>!x.dead&&!x.dummy); if(mm){ g.aimWorld.x=mm.x; g.aimWorld.y=mm.y; const d=Math.hypot(mm.x-pl.x,mm.y-pl.y); if(d>60){pl.x+=(mm.x-pl.x)/d*1.3; pl.y+=(mm.y-pl.y)/d*1.3;} if(s%15===0) g.basicAttack(Math.atan2(mm.y-pl.y,mm.x-pl.x)); if(s%100===0) g.useHotbar(s/100%4|0);} pl.hp=pl.maxHp; if(mode==='survival'&&s==1000){ pl.hp=0; } g.step(1/60); if(g.arena.over) break;} }, mode);
await p.waitForTimeout(100);
await p.evaluate(()=>{ const g=window.__g; for(let s=0;s<200;s++) g.step(1/60); });
await p.waitForTimeout(300);
await p.screenshot({path:`/tmp/claude-0/s/568070570587/scratchpad/arenares-${mode}.png`});
console.log(mode, await p.evaluate(()=>({open:Object.keys(window.__ui.windows).filter(k=>window.__ui.isOpen(k)), btn:[...document.querySelectorAll('#ds-modals button, .ds-window button')].map(b=>b.textContent.trim()).slice(0,12), map:window.__g.mapDef.id})));
// click first button that looks like leave/close
await p.evaluate(()=>{ const bs=[...document.querySelectorAll('.ds-window button, #ds-modals button')]; const lv=bs.find(b=>/town|leave|ออก|กลับ|exit|close|ปิด/i.test(b.textContent)); if(lv) lv.click(); });
await p.waitForTimeout(500);
console.log('  after', await p.evaluate(()=>({map:window.__g.mapDef.id, arena:!!window.__g.arena, dead:window.__g.player.dead, hp:window.__g.player.hp, open:Object.keys(window.__ui.windows).filter(k=>window.__ui.isOpen(k))})));
}
console.log('errs', JSON.stringify([...new Set(errs)])); await b.close();
