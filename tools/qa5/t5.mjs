import {boot,newGame,gm,shot,rec,errors,E,goNpc,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=20;__g.recalc();});
await goNpc(p,'arena_master'); await p.keyboard.press('KeyF'); await p.waitForTimeout(400); console.log(await btns(p));
await clickBtn(p,/สนามประลอง|อารีนา|Arena/); await p.waitForTimeout(400); console.log(await E(p,()=>__ui.open.join())); await shot(p,'qa5-40-arena-window');
const S=()=>E(p,()=>({r:__g.arenaRating(),gold:__g.char.gold,tok:__g.wpMeta().wallet.arena,map:__g.mapDef.id,hist:(__g.char.flags.ladder&&__g.char.flags.ladder.hist||[]).length,rec:JSON.stringify(__g.ladderState().rec)}));
const s0=await S(); console.log(s0);
await E(p,()=>{[...document.querySelectorAll('.ds-win button,.ds-window button')].find(b=>/Duel|ดวล/i.test(b.innerText)).click();}); await p.waitForTimeout(2500);
const a=await E(p,()=>({map:__g.mapDef.id,mode:__g.arena&&__g.arena.mode,foes:__g.monsters.filter(m=>!m.dead).length,open:__ui.open.join()}));
rec('5.start duel via arena window',a.mode==='duel'?'PASS':'FAIL',JSON.stringify(a)); await shot(p,'qa5-41-duel');
// win: kill foes
async function killFoes(){ await E(p,()=>{__g.testFlags.god=true; for(const m of __g.monsters.slice()) if(!m.dead&&!m.ally){m.hp=0; __g.kill(m);} }); }
await killFoes(); await p.waitForFunction(()=>__ui.open.includes('arenaResult'),null,{timeout:20000}).catch(()=>{});
let ro=await E(p,()=>({open:__ui.open.join(),over:__g.arena&&__g.arena.over}));
rec('5.duel win shows result window',ro.open.includes('arenaResult')?'PASS':'FAIL',JSON.stringify(ro)); await shot(p,'qa5-42-duel-result');
const s1=await S(); rec('5.duel win: rating up, gold reward',s1.r>s0.r&&s1.gold>s0.gold?'PASS':'FAIL',JSON.stringify({s0,s1}));
// again -> tournament via leave and reopen
await E(p,()=>{__ui.closeAll(); __g.loadMap('town','colosseum_of_sins');}); await p.waitForTimeout(1500);
// loss: duel then die
await E(p,()=>{__g.startArena('duel');}); await p.waitForTimeout(2000);
await E(p,()=>{__g.testFlags.god=false; const p=__g.player; p.hp=1; for(const m of __g.monsters) if(!m.dead&&!m.ally){ __g.hitPlayer&&0;} }); 
await E(p,()=>{__g.player.hp=0; __g.player.dead=true; }); await p.waitForFunction(()=>__ui.open.includes('arenaResult'),null,{timeout:20000}).catch(()=>{});
const s2=await S(); const ro2=await E(p,()=>__ui.open.join()); await shot(p,'qa5-43-duel-loss');
rec('5.duel loss: rating drops, result shown',s2.r<s1.r&&ro2.includes('arenaResult')?'PASS':'FAIL',JSON.stringify({s1,s2,ro2}));
await E(p,()=>{__ui.closeAll(); if(__g.player.dead) __g.respawn('town');}); await p.waitForTimeout(1500);
// tournament
await E(p,()=>{__g.char.flags.arenaRating=1000; __g.testFlags.god=true; __g.startArena('tournament');}); await p.waitForTimeout(2000);
let rounds=[]; for(let i=0;i<5;i++){ if(rounds.length>=4) break; rounds.push(await E(p,()=>({round:__g.arena&&__g.arena.round,foes:__g.monsters.filter(m=>!m.dead).length,open:__ui.open.join()}))); if(rounds.at(-1).open.includes('arenaResult')) break; await killFoes(); await p.waitForFunction(r=>(__g.arena&&__g.arena.round>r)||__ui.open.includes('arenaResult'),rounds.at(-1).round,{timeout:25000}).catch(()=>{}); await p.waitForTimeout(500); }
await p.waitForFunction(()=>__ui.open.includes('arenaResult'),null,{timeout:20000}).catch(()=>{}); rounds.push(await E(p,()=>({round:__g.arena&&__g.arena.round,foes:0,open:__ui.open.join()})));
console.log(JSON.stringify(rounds)); await shot(p,'qa5-44-tournament-result');
const s3=await S(); rec('5.tournament 3 rounds -> result + rating/gold/tokens',rounds.some(r=>r.open.includes('arenaResult'))&&s3.r>1000?'PASS':'FAIL',JSON.stringify({rounds:rounds.map(r=>r.round),s3}));
// ladder window
await E(p,()=>{__ui.closeAll(); __ui.show('ladder');}); await p.waitForTimeout(400); await shot(p,'qa5-45-ladder');
const cl=await E(p,()=>{const b=[...document.querySelectorAll('.ds-win button,.ds-window button')].find(b=>!b.disabled&&/รับ|Claim/.test(b.innerText)); const g0=__g.char.gold; if(b)b.click(); return b?g0:null;}); console.log('claim',cl);
// dummy
await E(p,()=>{__ui.closeAll(); __g.startArena('dummy');}); await p.waitForTimeout(1500); await shot(p,'qa5-46-dummy');
rec('5.dummy mode starts',(await E(p,()=>__g.arena&&__g.arena.mode==='dummy'))?'PASS':'FAIL');
await b.close(); console.log(errors);
