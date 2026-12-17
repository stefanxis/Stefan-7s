import { open, start } from './lib.mjs';
const { b, p, errs } = await open(); await start(p,'paladin','pride');
const S='/tmp/claude-0/s/568070570587/scratchpad/';
const st=()=>p.evaluate(()=>{const g=window.__g,G=g.guilds,pg=G.guilds[G.playerGuildId]; return {gold:g.char.gold, pg:pg&&{lvl:pg.level,funds:pg.funds,rep:pg.rep,w:pg.wins,l:pg.losses,weekly:(pg.weekly||[]).map(x=>x.kind+':'+x.progress+'/'+x.target+(x.done?'D':'')+(x.claimed?'C':''))}, terr:Object.entries(G.territory).filter(([k,v])=>v==='gp').map(x=>x[0]), map:g.mapDef.id, arena:g.arena&&g.arena.mode, open:Object.keys(window.__ui.windows).filter(k=>window.__ui.isOpen(k))}});
await p.evaluate(()=>{ const g=window.__g; g.char.gold=50000; g.char.lvl=20; window.__ui.show('guild'); });
await p.click('text=/ก่อตั้งกิลด์/'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
console.log(await st());
const click=async(re,n=0)=>{ const bs=await p.$$('.ds-window button'); const m=[]; for(const x of bs){ const t=(await x.textContent()).trim(); if(re.test(t) && await x.isEnabled()) m.push(x);} if(!m[n]) { console.log('no btn',re); return false;} await m[n].click(); await p.waitForTimeout(300); return true; };
await click(/ฝากเงิน/); console.log('dep', JSON.stringify(await st()));
await click(/ฝากเงิน/); await click(/ฝากเงิน/); await click(/ฝากเงิน/); await click(/ฝากเงิน/); await click(/ฝากเงิน/); console.log('dep6', JSON.stringify(await st()));
await click(/ซ้อมรบ/); console.log('train', JSON.stringify(await st()));
await click(/ยึด/); console.log('claim terr', JSON.stringify(await st()));
await p.screenshot({path:S+'guild5.png'});
await click(/รับ/); console.log('goal claim', JSON.stringify(await st()));
await click(/สงครามกิลด์/); await p.waitForTimeout(1000); console.log('war', JSON.stringify(await st()));
await p.screenshot({path:S+'guild6.png'});

console.log(await p.evaluate(()=>document.querySelector('#ds-modals')?.innerText));
await p.evaluate(()=>{ const m=document.querySelector('#ds-modals'); m.querySelector('.ds-btn').click(); }); await p.waitForTimeout(600);
console.log('after war', JSON.stringify(await st()));
await p.screenshot({path:S+'guild7.png'});
// leave guild
await click(/^ออก$/); await p.evaluate(()=>{ const m=document.querySelector('#ds-modals'); m&&m.querySelector('.ds-btn')?.click(); }); await p.waitForTimeout(300);
console.log('left', JSON.stringify(await st()));
// re-join AI guild
await click(/เข้าร่วม/); console.log('joined', JSON.stringify(await st()), await p.evaluate(()=>window.__g.char.guild));
await p.screenshot({path:S+'guild8.png'});
console.log(errs); await b.close();
