import {boot,newGame,gm,shot,rec,errors,E} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=60;__g.recalc();__ui.closeAll(); __g.enterDungeon('root_warren',{mode:'challenge',diff:'normal',mods:[]});});
await p.waitForFunction(()=>__g.run&&!__g.travelling&&__g.time>3,null,{timeout:30000}); await p.waitForTimeout(1500); await E(p,()=>{__ui.closeAll();__g.testFlags.god=true;});
const info=await E(p,()=>({cps:__g.dg.checkpoints.length,revives:__g.run.revives,mode:__g.run.mode}));
console.log(info);
await E(p,()=>{const cp=__g.dg.checkpoints[0]; __g.player.x=cp.x; __g.player.y=cp.y;}); await p.waitForTimeout(1200);
const reached=await E(p,()=>({r:__g.dg.checkpoints[0].reached,cp:!!__g.run.checkpoint}));
rec('7.dungeon checkpoint reached by walking into room',reached.r&&reached.cp?'PASS':'FAIL',JSON.stringify(reached));
await E(p,()=>{__g.player.x=__g.map.start.x; __g.player.y=__g.map.start.y; __g.testFlags.god=false; __g.player.hp=-1000;});
await p.waitForFunction(()=>__g.player.dead,null,{timeout:15000}).catch(()=>{});
await p.waitForTimeout(800); await shot(p,'qa5-66-dungeon-death');
console.log(await E(p,()=>({ui:__ui.open.join()})));
await E(p,()=>{const b=[...document.querySelectorAll('.ds-win button,.ds-window button')].find(b=>!b.disabled&&b.innerText.trim()&&!/ปิด/.test(b.innerText)); console.log; window.__bt=b&&b.innerText; b&&b.click();}); await p.waitForTimeout(2500);
const after=await E(p,()=>({bt:window.__bt,map:__g.mapDef.id,dead:__g.player.dead,revives:__g.run&&__g.run.revives,near:Math.round(Math.hypot(__g.player.x-__g.run.checkpoint.x,__g.player.y-__g.run.checkpoint.y))}));
rec('7.dungeon death -> respawn at checkpoint (challenge mode, 1 revive)',after.map==='root_warren'&&!after.dead&&after.near<80?'PASS':'FAIL',JSON.stringify(after)); await shot(p,'qa5-67-checkpoint-respawn');

for(let k=0;k<3;k++){ await E(p,()=>{__g.testFlags.god=false; __g.player.iframes=0; __g.player.hp=-1000;}); await p.waitForFunction(()=>__g.player.dead,null,{timeout:15000}).catch(()=>{}); await p.waitForTimeout(600);
 const lab=await E(p,()=>{const b=[...document.querySelectorAll('.ds-win button,.ds-window button')].find(b=>!b.disabled&&b.innerText.trim()&&!/ปิด/.test(b.innerText)); const t=b&&b.innerText; b&&b.click(); return t;}); await p.waitForTimeout(2200);
 console.log('death',k+1,lab,await E(p,()=>({map:__g.mapDef.id,revives:__g.run&&__g.run.revives}))); }
await b.close(); console.log(errors);
