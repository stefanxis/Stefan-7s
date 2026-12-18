import {boot,newGame,gm,shot,rec,errors,E,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p);
await gm(p,'bot.spawn',{count:3,lvl:5}); await p.waitForTimeout(1000); await E(p,()=>{__ui.closeAll();});
await gm(p,'item.spawn',{id:'w_sword_0_2',qty:1,rarity:3}); await gm(p,'item.spawn',{id:'pot_hp_2',qty:5});
await E(p,()=>{const n=__g.npcs.filter(n=>n.adv).sort((a,b)=>Math.hypot(a.x-__g.player.x,a.y-__g.player.y)-Math.hypot(b.x-__g.player.x,b.y-__g.player.y))[0]; n.x=__g.player.x+40; n.y=__g.player.y; n.mode='plan'; window.__b0=n; __g.botInvite(n,'trade'); __g.sim.adventurers.find(a=>a.id===n.adv.id).gold=5000;});
await p.waitForTimeout(300);
await p.keyboard.press('Enter'); await p.keyboard.type('ตกลง'); await p.keyboard.press('Enter'); await p.waitForTimeout(5000);
rec('4.trade request via chat opens trade window',(await E(p,()=>__ui.open.includes('trade')))?'PASS':'FAIL');
await shot(p,'qa5-32-trade-window');
const S=()=>E(p,()=>({gold:__g.char.gold,pot:__g.char.inv.count('pot_hp_2'),sw:__g.char.inv.count('w_sword_0_2'),bot:__g.sim.adventurers.find(a=>a.id===__b0.adv.id).gold}));
const s0=await S();
const clk=(sel)=>E(p,sel=>{const b=document.querySelector(sel); if(!b||b.disabled) return false; b.click(); return true;},sel);
// offer all potion + sword
await E(p,()=>{for(const r of document.querySelectorAll('#trade-list .shop-row')){const i=+r.dataset.slot; const it=__g.char.inv.slots[i]; if(it&&(it.id==='pot_hp_2'||it.id==='w_sword_0_2')) r.querySelector('button').click();}});
await p.waitForTimeout(200); await shot(p,'qa5-33-trade-offered');
console.log(await E(p,()=>document.querySelector('#trade-total').innerText));
// cancel first
await clk('#trade-cancel'); await p.waitForTimeout(200); const s1=await S();
rec('4.trade cancel leaves items/gold untouched',s1.gold===s0.gold&&s1.pot===s0.pot&&s1.sw===s0.sw&&!(await E(p,()=>__ui.open.includes('trade')))?'PASS':'FAIL',JSON.stringify({s0,s1}));
// reopen via adventurer profile Trade button (real UI)
await E(p,()=>__ui.show('adventurer',__b0.adv.id)); await p.waitForTimeout(300);
await clickBtn(p,/แลกเปลี่ยนไอเทม/); await p.waitForTimeout(300);
await E(p,()=>{for(const r of document.querySelectorAll('#trade-list .shop-row')){const i=+r.dataset.slot; const it=__g.char.inv.slots[i]; if(it&&(it.id==='pot_hp_2'||it.id==='w_sword_0_2')) r.querySelector('button').click();}});
await p.waitForTimeout(200);
await clk('#trade-confirm'); await p.waitForTimeout(300); const s2=await S(); console.log(s0,s2);
rec('4.trade offer+confirm moves items/gold',s2.gold>s0.gold&&s2.pot===0&&s2.sw===0&&s2.bot<s0.bot?'PASS':'FAIL',JSON.stringify({s0,s2}));
await shot(p,'qa5-34-trade-done');
await b.close(); console.log(errors);
