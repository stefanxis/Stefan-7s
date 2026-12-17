import { open, start } from './lib.mjs';
const { b, p, errs } = await open({vp:{width:360,height:640}, touch:true}); await start(p,'swordsman','pride');
await p.evaluate(()=>{ window.__g.char.flags.tutorial=false; window.__ui.closeAll(); window.__g.loadMap(window.__g.mapDef.connections.find(c=>!/colos/.test(c.to)).to,'town'); window.__ui.closeAll(); });
await p.waitForTimeout(1500); await p.evaluate(()=>{window.__ui.closeAll(); window.__g.paused=false;}); await p.waitForTimeout(500); await p.screenshot({path:'mob-touch.png'});
const pos=()=>p.evaluate(()=>[Math.round(window.__g.player.x),Math.round(window.__g.player.y)]);
console.log('start',await pos());
// drag joystick right via CDP touch
const cdp = await p.context().newCDPSession(p);
const r = await p.evaluate(()=>{ const r=document.querySelector('#touch-joy').getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2]; });
await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r[0],y:r[1],id:1}]});
await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:r[0]+45,y:r[1],id:1}]});
await p.waitForTimeout(900); console.log('moved',await pos(), await p.evaluate(()=>[...window.__g.input.down].join(',')));
await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await p.waitForTimeout(300);
const p2=await pos(); await p.waitForTimeout(300); console.log('stopped',p2, await pos());
// ATK button
const a = await p.evaluate(()=>{ const bs=document.querySelector('[data-touch=ATK]').getBoundingClientRect(); return [bs.left+bs.width/2,bs.top+bs.height/2]; });
await p.evaluate(()=>{ const g=window.__g; g.spawnMonsterById(g.mapDef.monsters[0], g.player.x+40, g.player.y); window.__atk=0; const o=g.basicAttack.bind(g); g.basicAttack=(x)=>{window.__atk++; return o(x);}; });
await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:a[0],y:a[1],id:2}]}); await p.waitForTimeout(1200);
await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
console.log('attacks', await p.evaluate(()=>window.__atk)); await p.screenshot({path:'mob-touch2.png'});
console.log(errs); await b.close();
