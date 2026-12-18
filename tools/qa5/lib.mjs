import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
export const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
export const OUT='/home/user/Game-ARph/reports/qa5-'; 
export const DEV='file:///tmp/claude-0/s/568070570587/scratchpad/dev6/index.html', PROD='file:///home/user/Game-ARph/dist/index.html';
export const res=[]; export const errors=[];
export const rec=(id,st,ev)=>{res.push({id,st,ev});console.log(st,id,ev??'');};
export async function boot(o={}){ const b=await chromium.launch(); const c=await b.newContext({viewport:o.vp||{width:1280,height:720}}); const p=await c.newPage();
 p.on('pageerror',e=>errors.push('pageerror: '+e.message.slice(0,300))); p.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,300));});
 await p.goto(o.url||DEV); await p.waitForTimeout(1200); return {b,c,p}; }
export async function newGame(p,{cls=1,sin=1}={}){
 await p.click('text=/Play|เริ่มเล่น/'); await p.waitForTimeout(300); await p.click('text=/New Character|ตัวละครใหม่/'); await p.waitForTimeout(300);
 await p.click(`.cc-classes button:nth-child(${cls})`); await p.click(`.cc-sins button:nth-child(${sin})`); await p.click('#create-go'); await p.waitForTimeout(1500);
 await p.keyboard.press('Escape'); await p.waitForTimeout(1500);
 await p.evaluate(()=>{__ui.closeAll(); __g.char.flags.tutorial='done'; __g.testFlags.god=true;}); await p.waitForTimeout(300); }
export const shot=async(p,n)=>{const f=OUT+n+'.png'; await p.screenshot({path:f}); return f;};
export const gm=(p,id,args={})=>p.evaluate(([id,args])=>__g.admin.run(id,args,__g.adminSession,{confirmed:true}),[id,args]);
export const E=(p,f,a)=>p.evaluate(f,a);
export const shopOpen=(p,id,arg)=>p.evaluate(([id,arg])=>{__ui.closeAll(); __ui.show(id,arg);},[id,arg]);
export async function goNpc(p,id){
  const n=await p.evaluate(id=>{const q=__g.npcs.find(n=>n.id===id);return [q.x,q.y]},id);
  for(const [dx,dy] of [[0,20],[0,-20],[22,4],[-22,4],[0,14],[14,14],[-14,14]]){
    await p.evaluate(([x,y])=>{const g=__g; __ui.closeAll(); g.npcs.filter(n=>n.adv).forEach(n=>{n.x=50;n.y=50;n.tx=50;n.ty=50}); g.player.x=x; g.player.y=y; g.cam.x=x-g.W/2; g.cam.y=y-g.H/2;},[n[0]+dx,n[1]+dy]); await p.waitForTimeout(400);
    const ni=await p.evaluate(()=>__g.nearInteract&&__g.nearInteract.npc?.id); if(ni===id) return true; }
  return false; }
export const btns=p=>p.evaluate(()=>[...document.querySelectorAll('.ds-window button, .ds-win button')].map(b=>b.innerText.trim()).filter(Boolean));
export const clickBtn=async(p,re)=>{ const ok=await p.evaluate(src=>{const r=new RegExp(src); const b=[...document.querySelectorAll('.ds-window button, .ds-win button')].filter(b=>!b.disabled&&r.test(b.innerText.trim()))[0]; if(!b) return false; b.click(); return true;},re.source||re); await p.waitForTimeout(250); return ok; };
