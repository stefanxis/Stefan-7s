import {boot,newGame,gm,shot,rec,errors,E,goNpc,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p);
await gm(p,'player.currency',{kind:'gold',amount:500000});
await E(p,()=>{ __g.char.lvl=30; });
const give=async(rid,times=1)=>{ const m=await E(p,rid=>__D.ITEM_BY_ID['recipe_'+rid].recipe.mats,rid); for(const x of m) await gm(p,'item.spawn',{id:x.id,qty:x.qty*times}); };
await give('w_sword_0_2',2); await give('pot_hp_2',3);
await goNpc(p,'blacksmith'); await p.keyboard.press('KeyF'); await p.waitForTimeout(400);
await clickBtn(p,/คราฟต์/); await p.waitForTimeout(400);
rec('1.craft window opens via NPC', (await E(p,()=>__ui.open.includes('crafting')))?'PASS':'FAIL');
await shot(p,'qa5-01-craft-window');
const st=()=>E(p,()=>({n:__g.char.inv.count('w_sword_0_2'),gold:__g.char.gold,ore:__g.char.inv.count('mat_ore_2'),xp:__g.wpMeta().craft.xp,cnt:__g.wpMeta().craft.count,pot:__g.char.inv.count('pot_hp_2')}));
const before=await st();
const clicked=await E(p,()=>{const row=document.querySelector('[data-rec="w_sword_0_2"]'); if(!row) return 'norow'; const bt=row.querySelector('button'); if(bt.disabled) return 'disabled'; bt.click(); return 'ok';});
await p.waitForTimeout(400); const after=await st();
rec('1.craft sword via UI row', clicked==='ok'&&after.n===before.n+1&&after.gold<before.gold&&after.ore<before.ore&&after.cnt===before.cnt+1?'PASS':'FAIL',JSON.stringify({clicked,before,after}));
await shot(p,'qa5-02-crafted-sword');
await clickBtn(p,/ยา|Potion/);
const c2=await E(p,()=>{const row=document.querySelector('[data-rec="pot_hp_2"]'); if(!row) return 'norow'; const bt=row.querySelector('button'); if(bt.disabled) return 'disabled'; bt.click(); return 'ok';}); await p.waitForTimeout(300);
const a2=await st(); rec('1.craft potion via UI (potion tab)', c2==='ok'&&a2.pot>after.pot?'PASS':'FAIL',JSON.stringify({c2,a2}));
rec('1.mastery xp grows after crafts', a2.xp>0&&a2.cnt===2?'PASS':'FAIL',JSON.stringify(a2));
await shot(p,'qa5-03-craft-potion');
// disabled when missing mats
const c3=await E(p,()=>{const row=document.querySelector('[data-rec="pot_hp_3"]'); if(!row) return 'norow'; const bt=row.querySelector('button'); return bt.disabled?'disabled':'enabled';}); 
rec('1.craft disabled without mats', c3==='disabled'?'PASS':'FAIL',c3);
await p.evaluate(()=>__ui.closeAll());
// smith
await gm(p,'item.spawn',{id:'w_sword_0_2',qty:1,rarity:3,enh:0,sockets:0,dest:'bag'});
await gm(p,'item.spawn',{id:'rune_ash_1',qty:3});
await goNpc(p,'blacksmith'); await p.keyboard.press('KeyF'); await p.waitForTimeout(400); await clickBtn(p,/ตีบวก/); await p.waitForTimeout(400);
const idx=await E(p,()=>__g.char.inv.slots.findIndex(s=>s&&s.gm&&s.id==='w_sword_0_2'));
await E(p,()=>{ const bs=[...document.querySelectorAll('.shop-list.sm .shop-row')]; const k=bs.length-1; bs.at(-1).querySelector('button').click(); }); await p.waitForTimeout(300);
const getIt=()=>E(p,()=>{const it=__g.char.inv.slots.find(s=>s&&s.gm&&s.id==='w_sword_0_2'); return it&&{enh:it.enh,sock:it.sockets.length,filled:it.sockets.filter(Boolean).length,aff:JSON.stringify(it.affixes.map(a=>a.id+':'+a.value)),uid:it.uid};});
const clickText=async re=>{const r=await E(p,src=>{const x=new RegExp(src); const bt=[...document.querySelectorAll('.smith-pane button')].find(b=>!b.disabled&&x.test(b.innerText)); if(!bt) return false; bt.click(); return true;},re.source); await p.waitForTimeout(300); return r;};
const i0=await getIt(); await shot(p,'qa5-04-smith-selected');
let nTry=0, i1=i0; for(;nTry<10;nTry++){ await clickText(/^ตีบวก$/); i1=await getIt(); if(i1.enh>0)break; }
rec('1.enhance via smith UI', i1.enh>i0.enh?'PASS':'FAIL',JSON.stringify({i0,i1,nTry}));
await shot(p,'qa5-05-enhanced');
const g0=await E(p,()=>__g.char.gold); const rfOk=await clickText(/^รีฟอร์จ/); const i2=await getIt();
rec('1.reforge via smith UI', rfOk&&i2.aff!==i1.aff&&(await E(p,()=>__g.char.gold))<g0?'PASS':'FAIL',JSON.stringify({rfOk,before:i1.aff,after:i2.aff}));
let skOk=false,i3; for(let k=0;k<8;k++){ skOk=await clickText(/^เพิ่มช่องเจาะ/); i3=await getIt(); if(i3.sock>i2.sock)break; }
rec('1.add socket via smith UI', skOk&&i3.sock===i2.sock+1?'PASS':'FAIL',JSON.stringify({skOk,i3}));
const sgOk=await clickText(/^ใส่อัญมณี/); const i4=await getIt(); const runes=await E(p,()=>__g.char.inv.count('rune_ash_1'));
rec('1.socket rune via smith UI', sgOk&&i4.filled===1&&runes===2?'PASS':'FAIL',JSON.stringify({sgOk,i4,runes}));
await shot(p,'qa5-06-socketed');
const st1=await E(p,()=>{__g.recalc(); return 0}); 
console.log(await E(p,()=>document.querySelector('.smith-pane').innerText));
await b.close(); console.log(errors);
