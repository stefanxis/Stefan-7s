import {boot,newGame,gm,shot,rec,errors,E,goNpc,btns,clickBtn} from './lib.mjs';
const {b,p}=await boot(); await newGame(p);
console.log(await gm(p,'bot.spawn',{count:3,lvl:5}));
await p.waitForTimeout(1500); await E(p,()=>{__ui.closeAll(); __g.char.flags.loginShown=1;});
const bot=await E(p,()=>{const ns=__g.npcs.filter(n=>n.adv); window.__bn=ns; return ns.map(n=>({id:n.adv.id,name:n.adv.name,mode:n.mode,d:Math.round(Math.hypot(n.x-__g.player.x,n.y-__g.player.y))}));});
console.log(JSON.stringify(bot.slice(0,6)));
// put nearest bot next to player and invite
await E(p,()=>{const n=__g.npcs.filter(n=>n.adv).sort((a,b)=>Math.hypot(a.x-__g.player.x,a.y-__g.player.y)-Math.hypot(b.x-__g.player.x,b.y-__g.player.y))[0]; n.x=__g.player.x+40; n.y=__g.player.y; n.mode='plan'; window.__b0=n; __g.botInvite(n,'party');});
await p.waitForTimeout(500); await E(p,()=>__ui.closeAll()); await shot(p,'qa5-30-party-invite');
// answer via chat UI: Enter, type, Enter
await p.keyboard.press('Enter'); await p.waitForTimeout(150); await p.keyboard.type('ได้'); await p.keyboard.press('Enter'); await p.waitForTimeout(4500);
const st=await E(p,()=>({pp:!!__b0.pp,log:__g.msgLog.items?.slice?.(-5)||null}));
console.log(JSON.stringify(st).slice(0,600));
rec('4.invite bot -> accept via chat -> joins party',st.pp?'PASS':'FAIL',JSON.stringify(st.pp));
await shot(p,'qa5-31-party-joined');
// follow check: walk player away
await E(p,()=>{__g.player.x+=250;}); await p.waitForTimeout(4000);
const d=await E(p,()=>Math.round(Math.hypot(__b0.x-__g.player.x,__b0.y-__g.player.y)));
rec('4.party bot follows player',d<200?'PASS':'FAIL','dist '+d);
// party in HUD? search DOM for party panel
const hudParty=await E(p,()=>!!document.querySelector('[class*=party],#party'));
rec('4.party HUD panel exists',hudParty?'PASS':'FAIL (not implemented: only minimap green dot)',String(hudParty));
// leave on timeout
await E(p,()=>{__b0.pp.until=__g.time+1;}); await p.waitForTimeout(2500);
await E(p,()=>__ui.closeAll()); const left=await E(p,()=>!__b0.pp); rec('4.party bot leaves after timeout',left?'PASS':'FAIL');
// decline path
await E(p,()=>{__b0.invited=false; __g.botInvite(__b0,'party');}); await p.keyboard.press('Enter'); await p.keyboard.type('ไม่'); await p.keyboard.press('Enter'); await p.waitForTimeout(4000);
rec('4.decline keeps bot out of party',(await E(p,()=>!__b0.pp))?'PASS':'FAIL');
// trade request via chat
await E(p,()=>{__b0.invited=false; __g.botInvite(__b0,'trade');}); await p.keyboard.press('Enter'); await p.keyboard.type('ตกลง'); await p.keyboard.press('Enter'); await p.waitForTimeout(4500);
const op=await E(p,()=>__ui.open.join()); console.log('open after trade yes:',op);
await shot(p,'qa5-32-trade-window');
console.log(await btns(p));
await b.close(); console.log(errors);
