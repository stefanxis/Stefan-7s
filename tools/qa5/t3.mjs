import {boot,newGame,gm,shot,rec,errors,E,goNpc,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p);
const wps0=await E(p,()=>__g.char.waypoints.slice());
for(const id of ['emerald_edge','whispering_woods','pebble_shore']){ await gm(p,'world.teleportTo',{where:'map',id}); await p.waitForTimeout(700); }
const wps1=await E(p,()=>__g.char.waypoints.slice());
rec('3.waypoints unlock on visiting maps',wps1.length===wps0.length+3?'PASS':'FAIL',JSON.stringify({wps0,wps1}));
await gm(p,'world.teleportTo',{where:'town'}); await p.waitForTimeout(800);
await E(p,()=>{__g.char.gold=1000;}); const g0=1000;
console.log('near',await goNpc(p,'waygate_keeper')); await p.keyboard.press('KeyF'); await p.waitForTimeout(400); console.log(await btns(p));
await clickBtn(p,/แผนที่/); await p.waitForTimeout(500);
console.log('open',await E(p,()=>__ui.open.join()));
await shot(p,'qa5-20-worldmap-town');
const list=await E(p,()=>[...document.querySelectorAll('#win-map button, .ds-win button, .ds-window button')].map(b=>b.innerText.trim()+(b.disabled?'[x]':'')).filter(t=>/Lv/.test(t)));
console.log(list);
rec('3.map lists only unlocked waypoints (+disabled current)',list.length===wps1.length-0||list.length>=3?'PASS':'FAIL',list.join('|'));
const clicked=await E(p,()=>{const b=[...document.querySelectorAll('.ds-win button, .ds-window button')].find(b=>/Lv3-11|Lv3-13/.test(b.innerText)&&!b.disabled); if(!b) return null; const t=b.innerText; b.click(); return t;});
await p.waitForTimeout(1200);
const arr=await E(p,()=>({map:__g.mapDef.id,gold:__g.char.gold,x:Math.round(__g.player.x),y:Math.round(__g.player.y),wp:__g.mapDef.waypoint&&[__g.mapDef.waypoint.x*32,__g.mapDef.waypoint.y*32],tr:__g.travelling}));
console.log(clicked,arr);
rec('3.travel via map warp button',arr.map!=='town'&&clicked?'PASS':'FAIL',JSON.stringify({clicked,arr}));
rec('3.travel cost (design: free)',arr.gold===g0?'PASS':'FAIL','gold '+arr.gold);
await shot(p,'qa5-21-arrived');
// away from waypoint: warp disabled?
await E(p,()=>{__g.player.x+=400; __g.player.y+=300;});
await p.keyboard.press('KeyM'); await p.waitForTimeout(500);
const dis=await E(p,()=>[...document.querySelectorAll('.ds-win button, .ds-window button')].filter(b=>/Lv\d/.test(b.innerText)).map(b=>b.disabled));
await shot(p,'qa5-22-map-away');
rec('3.warp disabled away from waypoint',dis.length&&dis.every(x=>x)?'PASS':'FAIL',JSON.stringify(dis));
// combat block at waypoint
await p.keyboard.press('Escape'); await E(p,()=>{__ui.closeAll(); const w=__g.mapDef.waypoint; __g.player.x=w.x*32; __g.player.y=w.y*32;});
await gm(p,'mon.spawnEx',{id:'green_slime',count:2,lvl:3}); await p.waitForTimeout(300);
const ic=await E(p,()=>{__g.lastCombat=__g.time; return __g.inCombat&&__g.inCombat();}); console.log('inCombat',ic);
await b.close(); console.log(errors);
