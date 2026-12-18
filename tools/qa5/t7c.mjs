import {boot,newGame,gm,shot,rec,errors,E,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=60;__g.recalc();});
await E(p,()=>{const f=__g.char.flags; f.bossRecords=f.bossRecords||{}; for(const id of ['verdant_warden','kraken','matriarch','pharaoh']) f.bossRecords[id]={kills:3,bestGrade:'A',bestTime:60,noHit:false};});
const clk=sel=>E(p,sel=>{const b=document.querySelector(sel); if(!b||b.disabled) return false; b.click(); return true;},sel);
const stt=()=>E(p,()=>({map:__g.mapDef.id,mode:__g.arena&&__g.arena.mode,ch:__g.challenge&&{mode:__g.challenge.mode,queue:__g.challenge.queue,idx:__g.challenge.idx,failed:__g.challenge.failed,done:__g.challenge.done},boss:__g.boss&&__g.boss.def&&__g.boss.def.id,ui:__ui.open.join()}));
// NOHIT
await E(p,()=>{__ui.closeAll(); __ui.show('bossChallenge');}); await p.waitForTimeout(500); await shot(p,'qa5-70-bosschallenge');
await clk('#bc-verdant_warden'); await clk('#bcm-nohit'); await p.waitForTimeout(200); await shot(p,'qa5-71-nohit-selected');
rec('7.bossChallenge: nohit selectable + start enabled',(await clk('#bc-start'))?'PASS':'FAIL'); await p.waitForTimeout(3500);
let s=await stt(); console.log(s); rec('7.nohit arena starts',s.ch&&s.ch.mode==='nohit'?'PASS':'FAIL',JSON.stringify(s)); await shot(p,'qa5-72-nohit-fight');
// get hit: real damage via hitPlayer-ish: use dealRaw path? call g.onPlayerHit... use boss attack: set god false and damage
await E(p,()=>{__g.testFlags.god=false; __g.player.iframes=0; const b=__g.boss; __g.player.x=b.x; __g.player.y=b.y+20; __g.player.hp=__g.player.maxHp;});
await p.waitForFunction(()=>__g.challenge&&__g.challenge.failed,null,{timeout:60000}).catch(()=>{});
s=await stt(); await shot(p,'qa5-73-nohit-failed'); console.log(s);
rec('7.nohit: first hit fails the attempt',s.ch&&s.ch.failed==='hit'?'PASS':'FAIL',JSON.stringify(s.ch));
await E(p,()=>{const b=__g.boss; if(b&&!b.dead){__g.testFlags.god=true; b.hp=0; __g.kill(b);} });
await p.waitForFunction(()=>__ui.open.includes('arenaResult')||__ui.open.includes('bossResult'),null,{timeout:30000}).catch(()=>{}); console.log('after nohit',await stt()); await shot(p,'qa5-74-nohit-result');
const w=await E(p,()=>JSON.stringify(__g.char.flags.challengeRecords||{}));
rec('7.nohit failure recorded, no win',!/"nohit:verdant_warden":\{"wins":[1-9]/.test(w)?'PASS':'FAIL',w);
// GAUNTLET
await E(p,()=>{__ui.closeAll(); __g.loadMap('town','colosseum_of_sins'); __ui.show('bossChallenge');}); await p.waitForTimeout(800);
await clk('#bc-verdant_warden'); await clk('#bcm-gauntlet'); await shot(p,'qa5-75-gauntlet-selected'); await clk('#bc-start'); await p.waitForTimeout(3500);
s=await stt(); console.log(s); rec('7.gauntlet starts with 3-boss queue',s.ch&&s.ch.mode==='gauntlet'&&s.ch.queue.length===3?'PASS':'FAIL',JSON.stringify(s.ch)); await shot(p,'qa5-76-gauntlet-boss1');
const seen=[];
for(let i=0;i<3;i++){ await p.waitForFunction(i0=>__g.boss&&!__g.boss.dead&&__g.challenge&&__g.challenge.idx===i0&&__g.time>0,i,{timeout:30000}).catch(()=>{}); await p.waitForTimeout(1500);
  const cur=await E(p,()=>({id:__g.boss&&__g.boss.def&&__g.boss.def.id,idx:__g.challenge&&__g.challenge.idx,hp:__g.player.hp})); seen.push(cur); await E(p,()=>{__g.testFlags.god=true; const b=__g.boss; if(b&&!b.dead){b.hp=0; __g.kill(b);} }); await p.waitForTimeout(2500); if(i===0) await shot(p,'qa5-77-gauntlet-boss1-dead'); }
console.log(seen);
await p.waitForFunction(()=>__ui.open.includes('arenaResult'),null,{timeout:30000}).catch(()=>{}); await shot(p,'qa5-78-gauntlet-result'); console.log(await stt());
const w2=await E(p,()=>JSON.stringify(__g.char.flags.challengeRecords||{}));
rec('7.gauntlet: 3 bosses killed in order, result + record',new Set(seen.map(x=>x.id)).size===3&&/gauntlet/.test(w2)?'PASS':'FAIL',JSON.stringify(seen.map(x=>x.id))+w2);
await b.close(); console.log(errors);
