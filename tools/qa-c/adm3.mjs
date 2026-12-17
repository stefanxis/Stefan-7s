import { open, start } from './lib.mjs';
const { b, p, errs } = await open(); await start(p,'mage','lust');
await p.waitForTimeout(2500); await p.evaluate(()=>{window.__ui.closeAll(); window.__g.paused=false;}); await p.waitForTimeout(300);
console.log(await p.evaluate(()=>({open:Object.keys(window.__ui.windows).filter(k=>window.__ui.isOpen(k)), en:window.__g.input.enabled, state:window.__g.state, paused:window.__g.paused, focus:document.activeElement.tagName})));
await p.keyboard.press('Enter'); await p.waitForTimeout(300);
console.log(await p.evaluate(()=>({focus:document.activeElement.tagName+'#'+document.activeElement.id+'.'+document.activeElement.className, inputs:[...document.querySelectorAll('input')].map(i=>i.id+'.'+i.className+':'+getComputedStyle(i).display)})));
await p.keyboard.type('/gm0123'); console.log('val',await p.evaluate(()=>document.querySelector('.hud-console').value)); await p.evaluate(()=>{ const oc=window.__ui.onCommand; window.__ui.onCommand=l=>{ console.log('CMD '+l); return oc(l); }; const sh=window.__ui.show.bind(window.__ui); window.__ui.show=(id,a)=>{ console.log('SHOW '+id); return sh(id,a); }; const cl=window.__ui.close.bind(window.__ui); window.__ui.close=(id)=>{ console.log('CLOSE '+id+' '+new Error().stack.split('\n').slice(2,4).join(';')); return cl(id); }; }); p.on('console',m=>console.log('PAGE',m.text().slice(0,200))); await p.keyboard.press('Enter'); await p.waitForTimeout(800); console.log(await p.evaluate(()=>[...document.querySelectorAll('#ds-toasts *')].map(x=>x.textContent).join('|')), await p.evaluate(()=>JSON.stringify(window.__ui.open.map(w=>w.id||w))));
console.log('admin open', await p.evaluate(()=>window.__ui.isOpen('admin')));
await b.close();
