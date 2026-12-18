import {boot,newGame,gm,shot,rec,errors,E,goNpc,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=12;__g.recalc();});
const st=await E(p,()=>({raid:!!__g.sim.raid, r1:__g.sim.startRaid('town'), r2:__g.sim.startRaid('root_warren'), raid:JSON.stringify(__g.sim.raid).slice(0,200)}));
console.log(st);
rec('6.startRaid in town refuses (no boss) / dungeon map starts',st.r1===false&&st.r2===true?'PASS':'FAIL',JSON.stringify(st));
await gm(p,'world.teleportTo',{where:'map',id:'root_warren'}); await p.waitForTimeout(1500); await E(p,()=>__ui.closeAll());
let s=await E(p,()=>({map:__g.mapDef.id,boss:!!__g.boss,raidBoss:!!__g.raidBoss,bossHp:__g.boss&&__g.boss.hp}));
console.log(s);
if(!s.boss){ await gm(p,'boss.spawn',{id:'verdant_warden'}); await p.waitForTimeout(800); s=await E(p,()=>({boss:!!__g.boss,raidBoss:!!__g.raidBoss})); console.log('after spawn',s);}
rec('6.raid boss flagged in field/dungeon map',s.raidBoss?'PASS':'FAIL',JSON.stringify(s)); await shot(p,'qa5-50-raid-boss');
// fight: damage boss by player attacks for real: place player near boss, enable oneHit? use ability: spam attack
await E(p,()=>{__g.testFlags.god=true; const b=__g.boss; __g.player.x=b.x-30; __g.player.y=b.y;});
const h0=await E(p,()=>__g.boss.hp);
for(let i=0;i<10;i++){ await p.keyboard.press('Period'); await p.waitForTimeout(250); await E(p,()=>{const b=__g.boss; __g.player.x=b.x-26; __g.player.y=b.y; __g.setFacing&&__g.setFacing(0);}); }
const h1=await E(p,()=>({hp:__g.boss.hp, ai:__g.sim.raid&&__g.sim.raid.aiDmg, pl:__g.sim.raid&&__g.sim.raid.playerDmg}));
rec('6.player attacks damage raid boss',h1.hp<h0?'PASS':'FAIL',JSON.stringify({h0,h1})); await shot(p,'qa5-51-raid-fight');
const g0=await E(p,()=>({gold:__g.char.gold,exp:__g.char.exp,clears:__g.char.flags.raid_clears||0,drops:__g.drops.length}));
await E(p,()=>{const b=__g.boss; b.hp=0; __g.kill(b);}); await p.waitForTimeout(3000);
const g1=await E(p,()=>({gold:__g.char.gold,exp:__g.char.exp,clears:__g.char.flags.raid_clears||0,drops:__g.drops.length,res:JSON.stringify(__g.raidResult&&{g:__g.raidResult.grade,gold:__g.raidResult.gold,items:__g.raidResult.items,share:__g.raidResult.playerShare}),raid:!!__g.sim.raid,ui:__ui.open.join()}));
console.log(g0,g1); await shot(p,'qa5-52-raid-reward');
rec('6.kill raid boss -> raid cleared, gold/exp/drops/grade',g1.clears===g0.clears+1&&g1.gold>g0.gold&&g1.drops>g0.drops&&!g1.raid?'PASS':'FAIL',JSON.stringify(g1));
// arena raid via window
await E(p,()=>{__ui.closeAll(); __g.loadMap('town'); __g.sim.raid=null; __g.sim.startRaid('root_warren');}); await p.waitForTimeout(1500);
await goNpc(p,'arena_master'); await p.keyboard.press('KeyF'); await p.waitForTimeout(400); await clickBtn(p,/สนามประลอง/); await p.waitForTimeout(400);
const en=await E(p,()=>{const b=document.querySelector('#am-raid'); return b&&!b.disabled;}); await shot(p,'qa5-53-arena-raid-btn');
rec('6.arena window raid button enabled when raid live',en?'PASS':'FAIL');
if(en){ await E(p,()=>document.querySelector('#am-raid').click()); await p.waitForTimeout(3000); const a=await E(p,()=>({m:__g.mapDef.id,mode:__g.arena&&__g.arena.mode,boss:!!__g.boss&&__g.boss.hp})); console.log(a);
 rec('6.start raid arena via UI',a.mode==='raid'?'PASS':'FAIL',JSON.stringify(a)); await shot(p,'qa5-54-raid-arena');
 await E(p,()=>{__g.testFlags.god=true; const b=__g.boss; b.hp=0; __g.kill(b);}); await p.waitForFunction(()=>__ui.open.includes('arenaResult'),null,{timeout:25000}).catch(()=>{}); await shot(p,'qa5-55-raid-arena-result'); console.log(await E(p,()=>__ui.open.join()+' '+JSON.stringify(__g.arena&&{won:__g.arena.won,reward:__g.arena.reward,sum:__g.arena.summary})));}
await b.close(); console.log(errors);
