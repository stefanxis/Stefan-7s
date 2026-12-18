import {boot,newGame,gm,shot,rec,errors,E,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=60;__g.recalc();});
await E(p,()=>{__ui.closeAll(); __ui.show('dungeonEntry',{map:'root_warren'});}); await p.waitForTimeout(500);
await shot(p,'qa5-60-dungeon-entry');
const clk=sel=>E(p,sel=>{const b=document.querySelector(sel); if(!b||b.disabled) return false; b.click(); return true;},sel);
rec('7.entry window: select Endless mode',await clk('#dm-endless')?'PASS':'FAIL'); await p.waitForTimeout(300);
await shot(p,'qa5-61-endless-selected');
await clk('#dg-enter'); await p.waitForTimeout(2500); await E(p,()=>__ui.closeAll());
const floorInfo=()=>E(p,()=>({map:__g.mapDef.id,floor:__g.run&&__g.run.floor,mode:__g.run&&__g.run.mode,mulHp:__g.run&&__g.run.mul.hp,mulRew:__g.run&&__g.run.mul.reward,boss:__g.boss&&{hp:Math.round(__g.boss.maxHp),lvl:__g.boss.lvl},mons:__g.monsters.filter(m=>!m.boss).length,w:__g.map.w,h:__g.map.h}));
const rows=[]; rows.push(await floorInfo()); console.log(rows[0]);
rec('7.enter endless floor 1',rows[0].mode==='endless'&&rows[0].floor===1?'PASS':'FAIL',JSON.stringify(rows[0]));
for(let f=1;f<=3;f++){
  await E(p,()=>{__g.testFlags.god=true;}); const g0=await E(p,()=>__g.char.gold);
  await E(p,()=>{const b=__g.boss; b.hp=0; __g.kill(b);}); await p.waitForTimeout(1500);
  const st=await E(p,()=>({stairs:!!(__g.dg&&__g.dg.stairs),best:(__g.char.flags.endlessBest||{}).root_warren,gold:__g.char.gold}));
  console.log('floor',f,'clear',st,'goldGain',st.gold-g0);
  rec(`7.floor ${f} boss kill spawns stairs + gold + best`,st.stairs&&st.best===f&&st.gold>g0?'PASS':'FAIL',JSON.stringify(st));
  if(f===1) await shot(p,'qa5-62-floor1-clear');
  await E(p,()=>{const s=__g.dg.stairs; __g.player.x=s.x; __g.player.y=s.y+8;}); await p.waitForTimeout(300);
  await p.keyboard.press('KeyF'); await p.waitForTimeout(2500);
  const ni=await floorInfo(); rows.push(ni); console.log(ni);
  rec(`7.descend to floor ${f+1}`,ni.floor===f+1?'PASS':'FAIL',JSON.stringify(ni));
  if(f===1) await shot(p,'qa5-63-floor2');
}
rec('7.scaling: mob hp mul grows per floor, boss hp & rewards grow',rows[3].mulHp>rows[2].mulHp&&rows[2].mulHp>rows[1].mulHp&&rows[1].mulHp>rows[0].mulHp&&rows[3].mulRew>rows[0].mulRew?'PASS':'FAIL',JSON.stringify(rows.map(r=>[r.floor,r.mulHp,r.mulRew,r.boss&&r.boss.hp,r.w])));
await shot(p,'qa5-64-floor4');
// death ends run (no revives)
await E(p,()=>{__g.testFlags.god=false; __g.player.hp=-1000;}); await p.waitForFunction(()=>__ui.open.length>0,null,{timeout:20000}).catch(()=>{});
console.log(await E(p,()=>({ui:__ui.open.join(),run:__g.run&&{ended:__g.run.ended},best:__g.char.flags.endlessBest})));
await shot(p,'qa5-65-endless-death');
await b.close(); console.log(errors);
