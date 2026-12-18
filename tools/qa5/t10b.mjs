import {boot,newGame,gm,shot,rec,errors,E} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=40;__g.recalc();});
await gm(p,'world.teleportTo',{where:'map',id:'emerald_edge'}); await p.waitForTimeout(1000); await E(p,()=>{__ui.closeAll();});
for(const id of ['toxic','sin_sloth']){ await gm(p,'mon.clearMap'); await gm(p,'mon.spawnEx',{id:'green_slime',count:1,lvl:30,mutation:id,rank:'normal'});
 const r=await E(p,id=>{const m=__g.monsters.filter(m=>!m.dead).pop(); return {hpx:Math.round(m.maxHp/49*100)/100,rank:m.rank};},id); 
 rec(`10.mutation ${id}: hp mult with rank normal`,'INFO',JSON.stringify(r)); }
// statuses via real monster hits (god off, huge hp)
for(const id of ['frozen','stormcharged','toxic']){
  await gm(p,'mon.clearMap'); await E(p,()=>{__g.testFlags.god=false; __g.player.status={}; __g.player.maxHp=1e6; __g.player.hp=1e6;});
  await gm(p,'mon.spawnEx',{id:'forest_wolf',count:4,lvl:30,mutation:id,rank:'normal'});
  let seen=''; for(let i=0;i<60&&!seen;i++){ await p.waitForTimeout(500); await E(p,()=>{__g.player.hp=1e6; for(const m of __g.monsters){ if(!m.dead){m.x=__g.player.x+12; m.y=__g.player.y;} }}); seen=await E(p,()=>Object.keys(__g.player.status||{}).join(',')); }
  const mu=await E(p,id=>JSON.stringify(__D.MUTATIONS.find(m=>m.id===id).status),id);
  rec(`10.mutation ${id}: on-hit status applied to player`,seen?'PASS':'FAIL',`seen=${seen} def=${mu}`);
}
await b.close(); console.log(errors);
