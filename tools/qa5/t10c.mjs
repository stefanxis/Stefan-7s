import {boot,newGame,gm,shot,rec,errors,E} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=40;__g.recalc();});
await gm(p,'world.teleportTo',{where:'map',id:'emerald_edge'}); await p.waitForTimeout(1000); await E(p,()=>{__ui.closeAll(); __g.testFlags.god=true;});
await gm(p,'mon.clearMap'); await gm(p,'mon.spawnEx',{id:'green_slime',count:1,lvl:30,mutation:'splitting',rank:'normal'});
await E(p,()=>{const m=__g.monsters.find(m=>!m.dead); m.hp=0; __g.kill(m);}); await p.waitForTimeout(300);
const sp=await E(p,()=>__g.monsters.filter(m=>!m.dead&&m.isSplit).length); rec('10.splitting: death spawns 2 children',sp===2?'PASS':'FAIL','children '+sp);
await gm(p,'mon.clearMap'); await gm(p,'mon.spawnEx',{id:'green_slime',count:1,lvl:30,mutation:'mythic',rank:'normal'});
await E(p,()=>{const m=__g.monsters.find(m=>!m.dead); m.hp=0; __g.kill(m);}); await p.waitForTimeout(300);
const my=await E(p,()=>{const m=__g.monsters.find(m=>m.mutation&&m.mutation.id==='mythic'); return {dead:m.dead,stage:m.stage,hp:Math.round(m.hp/m.maxHp*100)};});
rec('10.mythic: first death -> stage 2 at 50% hp',!my.dead&&my.stage===2?'PASS':'FAIL',JSON.stringify(my));
let stg=[]; for(let i=0;i<3;i++){ await E(p,()=>{const m=__g.monsters.find(m=>m.mutation&&m.mutation.id==='mythic'); if(m.dead) return; m.hp=0; m.invuln=false; __g.kill(m);}); await p.waitForTimeout(300); stg.push(await E(p,()=>{const m=__g.monsters.find(m=>m.mutation&&m.mutation.id==='mythic'); return m.stage+(m.dead?'d':'');})); }
console.log(stg);
rec('10.mythic: 3 stages then final death',stg.at(-1).endsWith('d')&&stg[0]==='3'?'PASS':'FAIL',stg.join(','));
// doppelganger via GM tool spawns mirror?
await gm(p,'mon.clearMap'); await gm(p,'mon.spawnEx',{id:'green_slime',count:1,lvl:30,mutation:'doppelganger',rank:'normal'});
console.log(await E(p,()=>{const m=__g.monsters.find(m=>!m.dead); return {doppel:!!m.doppel,name:__g.ui.name(m.def.name),tag:__g.monTag(m)};}));
// ring screenshot of all 17
await gm(p,'mon.clearMap'); await E(p,()=>{__g.testFlags.freezeAI=true;});
const ids=await E(p,()=>__D.MUTATIONS.map(m=>m.id));
for(const id of ids) await gm(p,'mon.spawnEx',{id:'green_slime',count:1,lvl:30,mutation:id,rank:'normal'});
await E(p,()=>{const ms=__g.monsters.filter(m=>!m.dead); ms.forEach((m,i)=>{const row=Math.floor(i/6),col=i%6; m.x=__g.player.x-100+col*40; m.y=__g.player.y-60+row*38; m.home={x:m.x,y:m.y};});});
await p.waitForTimeout(600); await shot(p,'qa5-100-mutation-tags');
await b.close(); console.log(errors);
