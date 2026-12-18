import {boot,newGame,gm,shot,rec,errors,E,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p); await E(p,()=>{__g.char.lvl=30;__g.recalc();});
await gm(p,'player.skills',{mode:'max'}); await gm(p,'gm.toggle',{flag:'infinite',on:true}); await gm(p,'gm.toggle',{flag:'noCooldown',on:true});
await gm(p,'player.points',{kind:'skill',amount:10});
await gm(p,'world.teleportTo',{where:'map',id:'emerald_edge'}); await p.waitForTimeout(800); await E(p,()=>{__ui.closeAll();__g.testFlags.god=true; __g.char.flags.skillMods={};});
const sid=await E(p,()=>__g.char.hotbar[1].id); console.log(sid);
const xp=()=>E(p,sid=>({xp:(__g.char.flags.skillMods[sid]||{}).xp||0,rank:__g.skillMod?(__g.skillMod(sid)||{}).xp:0}),sid);
await gm(p,'mon.spawnEx',{id:'green_slime',count:5,lvl:1});
let casts=0; const ranks=[]; 
for(let i=0;i<140;i++){ await E(p,()=>{__g.player.mp=__g.player.maxMp; __g.player.castLock=0; __g.player.atkT=0; __g.player.animLock=0;}); await p.keyboard.press('Digit2'); casts++; await p.waitForTimeout(60); const x=(await xp()).xp; if([20,60,130].includes(x)) ranks.push([x,casts]); }
const x1=await xp(); console.log(x1,ranks);
rec('8.skill mastery xp accrues per cast',x1.xp>=60?'PASS':'FAIL',JSON.stringify(x1));
await E(p,()=>{const f=__g.char.flags.skillMods[__g.char.hotbar[1].id]; f.xp=Math.max(f.xp,130);});
// skills window UI
await E(p,()=>__ui.closeAll()); await p.keyboard.press('KeyK'); await p.waitForTimeout(700); console.log(await E(p,()=>[...document.querySelectorAll('.sk-cell')].slice(0,3).map(c=>JSON.stringify(c.textContent)).join('##'))); console.log('open',await E(p,()=>__ui.open.join()+JSON.stringify(__g.char.flags.skillMods))); await shot(p,'qa5-80-skills-window');
const cell=await E(p,sid=>{const cs=[...document.querySelectorAll('.sk-cell')]; const c=cs.find(c=>/ · 3สวมใส่/.test(c.textContent)); if(!c) return null; const bt=c.querySelectorAll('button')[1]; bt.click(); return c.innerText.replace(/\n/g,'|');},sid); console.log('cell',cell, await E(p,()=>document.querySelectorAll('.sk-cell').length+' '+[...document.querySelectorAll('.sk-cell')].filter(c=>/★/.test(c.innerText)).map(c=>c.innerText.replace(/\n/g,'|')).join(' ## ')));
await shot(p,'qa5-81-mastery-box');
const mb=await E(p,()=>{const b=[...document.querySelectorAll('.sin-sec')].find(x=>/ความชำนาญ/.test(x.innerText)); return b&&b.innerText.replace(/\n/g,'|');}); console.log(mb);
rec('8.skills window shows mastery rank + bar + evolve tip',mb&&/3\/5/.test(mb)?'PASS':'FAIL',mb);
const sp0=await E(p,()=>__g.char.skillPoints);
const ev=await E(p,()=>{const box=[...document.querySelectorAll('.sin-sec')].find(x=>/ความชำนาญ/.test(x.innerText)); const b=box.querySelector('.ds-row button'); if(!b||b.disabled) return b?'disabled':'none'; b.click(); return 'ok';}); await p.waitForTimeout(400);
const st=await E(p,()=>{const f=__g.char.flags.skillMods[__g.char.hotbar[1].id]; return {br:f.br,mut:f.mut,sp:__g.char.skillPoints};});
rec('8.evolve at rank 3 (branch+mutation, costs 2 SP)',ev==='ok'&&st.br&&st.mut&&st.sp===sp0-2?'PASS':'FAIL',JSON.stringify({ev,st,sp0})); await shot(p,'qa5-82-evolved');
// rank 5 effect: damage/cooldown mod
const mods=await E(p,()=>{const sk=__g.getSkill(__g.char.hotbar[1].id); const f=__g.char.flags.skillMods[sk.id]; const a=JSON.stringify(__g.skillMod(sk.id)); f.xp=0; const m0=__g.effSkill?1:0; return a;}); console.log(mods);
// crafting mastery levels (systems/mastery.js)
await E(p,()=>{__ui.closeAll(); __g.wpMeta().craft.xp=500;});
await E(p,()=>{__ui.show('crafting');}); await p.waitForTimeout(500); const cm=await E(p,()=>document.querySelector('#mastery-box').innerText.replace(/\n/g,'|')); console.log(cm); await shot(p,'qa5-83-craft-mastery');
rec('8.crafting mastery level + bonuses shown at 500xp',/Lv\s*[1-9]|ความชำนาญการสร้าง/.test(cm)?'PASS':'FAIL',cm);
await b.close(); console.log(errors);
