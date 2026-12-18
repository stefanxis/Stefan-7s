import {boot,newGame,gm,shot,rec,errors,E} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=40;__g.recalc();});
await gm(p,'world.teleportTo',{where:'map',id:'emerald_edge'}); await p.waitForTimeout(1000); await E(p,()=>{__ui.closeAll(); __g.testFlags.god=true; __g.testFlags.freezeAI=true;});
await gm(p,'mon.clearMap');
const ids=await E(p,()=>__D.MUTATIONS.map(m=>m.id));
await gm(p,'mon.spawnEx',{id:'green_slime',count:1,lvl:30}); 
const base=await E(p,()=>{const m=__g.monsters.filter(m=>!m.dead).pop(); const r={hp:m.maxHp,atk:m.stats.atk,def:m.stats.def,spd:m.spd,h:m.h,eva:m.stats.eva}; __g.monsters.splice(__g.monsters.indexOf(m),1); return r;}); console.log('base',base);
let fails=0; const rows=[];
for(const id of ids){
  await gm(p,'mon.clearMap');
  await gm(p,'mon.spawnEx',{id:'green_slime',count:1,lvl:30,mutation:id});
  const r=await E(p,(id)=>{const m=__g.monsters.filter(m=>!m.dead).pop(); const mu=__D.MUTATIONS.find(x=>x.id===id); return {has:!!m.mutation&&m.mutation.id===id,hp:m.maxHp,atk:m.stats.atk,def:m.stats.def,spd:m.spd,h:m.h,eva:m.stats.eva,tag:__g.monTag(m),stage:m.stages,S:mu.stats,el:mu.element,status:mu.status&&mu.status.id,skillAdd:!!mu.skillAdd,sin:mu.sin,drops:mu.drops&&mu.drops.length,name:__g.ui.name(mu.name),tint:mu.tint,dm:mu.dropMult,xm:mu.expMult};},id);
  const S=r.S||{}; const chk=[]; 
  if(!r.has) chk.push('no mutation on monster');
  if(S.hp&&Math.abs(r.hp/base.hp-S.hp)>0.05*S.hp) chk.push(`hp x${(r.hp/base.hp).toFixed(2)} != ${S.hp}`);
  if(S.atk&&Math.abs(r.atk/base.atk-S.atk)>0.05*S.atk) chk.push(`atk x${(r.atk/base.atk).toFixed(2)} != ${S.atk}`);
  if(S.def&&Math.abs(r.def/base.def-S.def)>0.05*S.def) chk.push(`def x${(r.def/base.def).toFixed(2)} != ${S.def}`);
  if(S.spd&&Math.abs(r.spd/base.spd-S.spd)>0.05*S.spd) chk.push(`spd x${(r.spd/base.spd).toFixed(2)} != ${S.spd}`);
  if(S.size&&Math.abs(r.h/base.h-S.size)>0.05*S.size) chk.push(`size x${(r.h/base.h).toFixed(2)} != ${S.size}`);
  if(!r.tag.includes(r.name)) chk.push('tag lacks name: '+r.tag);
  rows.push({id,name:r.name,tag:r.tag,S:JSON.stringify(S),el:r.el,status:r.status,stages:r.stage,chk});
  rec(`10.mutation ${id}: spawns, stats applied, tag shows name`,chk.length?'FAIL':'PASS',`${r.tag} | S=${JSON.stringify(S)} el=${r.el||''} st=${r.status||''} ${chk.join('; ')}`);
}
// behaviour: status on hit
const stt=await E(p,()=>{const res={}; for(const mu of __D.MUTATIONS.filter(m=>m.status)){ __g.testFlags.god=false; __g.player.status={}; __g.player.iframes=0; const m=__g.spawnMonster(__D.MONSTER_BY_ID.green_slime,__g.player.x+20,__g.player.y,{lvl:30,mutation:mu,noMutation:false}); let got=false; for(let i=0;i<60&&!got;i++){ __g.player.iframes=0; __g.player.hp=__g.player.maxHp; __g.hitPlayerFrom&&0; try{ window.__hp(m); }catch(e){} if(Object.keys(__g.player.status||{}).length) got=true; } res[mu.id]=Object.keys(__g.player.status||{}).join(','); __g.monsters.splice(__g.monsters.indexOf(m),1);} __g.testFlags.god=true; return res;}).catch(e=>'ERR '+e.message);
console.log('status test',stt);
await b.close(); console.log(errors); import('node:fs').then(f=>f.writeFileSync('/tmp/claude-0/s/568070570587/scratchpad/qa5/mut-rows.json',JSON.stringify(rows,null,1)));
