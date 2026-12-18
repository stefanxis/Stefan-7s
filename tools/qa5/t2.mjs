import {boot,newGame,gm,shot,rec,errors,E,goNpc,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p,{cls:1,sin:1});
const info=await E(p,()=>({mons:__D.MONSTERS.slice(0,5).map(m=>m.id+':'+m.lvl),skills:(__D.SIN_SKILLS[__g.char.sin]||[]).slice(0,4).map(s=>s.id+' lvReq'+s.lvlReq+' '+s.type+' mp'+s.mp+' req'+JSON.stringify(s.tree.requires)), hot:__g.char.hotbar.map(h=>h&&h.id)}));
console.log(JSON.stringify(info));
const s0=await E(p,()=>({sinLvl:__g.char.sinLvl,pts:__g.char.sinPoints||0,exp:__g.char.sinExp}));
// earn sin xp via real kills of high level monsters
await E(p,()=>{__g.char.lvl=20; __g.recalc();});
let tries=0; while(((await E(p,()=>__g.char.sinLvl))<5) && tries<30){ tries++; await gm(p,'mon.spawnEx',{id:info.mons[0].split(':')[0],count:15,lvl:40}); await p.waitForTimeout(200); await gm(p,'mon.killAll'); await p.waitForTimeout(200);} 
const s1=await E(p,()=>({sinLvl:__g.char.sinLvl,pts:__g.char.sinPoints||0,exp:__g.char.sinExp}));
rec('2.earn sin points from kills',s1.pts>=4&&s1.sinLvl>s0.sinLvl?'PASS':'FAIL',JSON.stringify({s0,s1,tries}));
await goNpc(p,'sin_priest'); await p.keyboard.press('KeyF'); await p.waitForTimeout(400); console.log(await btns(p)); await clickBtn(p,/บาป|Sin/); await p.waitForTimeout(400);
console.log(await E(p,()=>__ui.open.join()));
await shot(p,'qa5-10-sin-window');
// learn first enabled
const learned=await E(p,()=>{const cells=[...document.querySelectorAll('.sk-cell')]; const c=cells.find(c=>{const b=c.querySelector('.sk-act button'); return b&&!b.disabled&&b.innerText.trim()==='เรียนรู้'}); if(!c) return null; const name=c.querySelector('b').innerText; c.querySelector('.sk-act button').click(); return name;});
await p.waitForTimeout(300);
const s2=await E(p,()=>({pts:__g.char.sinPoints,sk:Object.keys(__g.char.sinSkills)}));
rec('2.learn sin skill via window',learned&&s2.sk.length===1&&s2.pts===s1.pts-1?'PASS':'FAIL',JSON.stringify({learned,s2}));
await shot(p,'qa5-11-sin-learned');
// equip (button text สวมใส่)
const eq=await E(p,()=>{const cells=[...document.querySelectorAll('.sk-cell.learned')]; const bt=[...cells[0].querySelectorAll('.sk-act button')].find(b=>b.innerText.trim()==='สวมใส่'); if(!bt) return 'nobtn:'+[...cells[0].querySelectorAll('button')].map(b=>b.innerText); bt.click(); return 'ok';});
const hb=await E(p,()=>__g.char.hotbar.map((h,i)=>h&&i+':'+h.t+':'+h.id).filter(Boolean));
rec('2.equip sin skill on hotbar',eq==='ok'&&hb.length>=1?'PASS':'FAIL',JSON.stringify({eq,hb}));
await p.evaluate(()=>__ui.closeAll());
// cast
const sid=await E(p,()=>Object.keys(__g.char.sinSkills)[0]); const sk=await E(p,id=>{const s=__D.SKILL_BY_ID[id]; return {type:s.type,kind:s.kind,mp:s.mp,cd:s.cd,name:s.name.en};},sid); console.log(sid,sk);
await gm(p,'world.teleportTo',{where:'map',id:'emerald_edge'}); await p.waitForTimeout(800); await E(p,()=>{__ui.closeAll(); __g.testFlags.god=true;}); await gm(p,'mon.spawnEx',{id:'green_slime',count:3,lvl:10});
await E(p,()=>{__g.player.mp=__g.player.maxMp; const m=__g.monsters.find(m=>!m.dead); __g.player.x=m.x-30; __g.player.y=m.y; });
const slot=await E(p,sid=>__g.char.hotbar.findIndex(h=>h&&h.id===sid),sid);
const pre=await E(p,sid=>({mp:__g.player.mp,cd:(__g.cds[sid])||0,hp:__g.monsters.filter(m=>!m.dead).map(m=>m.hp).join(',')}),sid);
await p.keyboard.press('Digit'+((slot+1)%10)); await p.waitForTimeout(600);
const post=await E(p,sid=>({mp:__g.player.mp,cd:(__g.cds[sid])||0,hp:__g.monsters.filter(m=>!m.dead).map(m=>m.hp).join(','),fx:__g.sinChain||null}),sid);
await p.keyboard.press('Digit'+((slot+1)%10)); await p.waitForTimeout(150); await shot(p,'qa5-12-sin-cast');
rec('2.cast sin skill from hotbar',(post.mp<pre.mp||post.cd>0||post.hp!==pre.hp)?'PASS':'FAIL',JSON.stringify({slot,pre,post}));
await b.close(); console.log(errors);
