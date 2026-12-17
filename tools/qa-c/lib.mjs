import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
export const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
export async function open(opts={}) {
  const b = await chromium.launch({args:['--no-sandbox']}); const ctx = await b.newContext({ viewport: opts.vp||{ width: 1280, height: 720 }, hasTouch: !!opts.touch, isMobile: !!opts.touch }); const p = await ctx.newPage();
  const errs=[]; p.on('pageerror', e => errs.push('PE '+e.message.slice(0, 300))); p.on('console', m => { if (m.type()==='error'||(m.type()==='warning'&&/sim|NaN|undefined/.test(m.text()))) errs.push('CE '+m.text().slice(0,200)); });
  await p.goto('file:///home/user/Game-ARph/dist/index.html'); await p.waitForFunction(() => window.__g && window.__ui, null, {timeout:30000}); await p.waitForTimeout(600);
  return { b, p, errs, ctx };
}
export async function start(p, cls='swordsman', sin='wrath') { await p.evaluate(([c,s])=>window.__g.startNew({name:'QA',cls:c,sin:s,slot:0}), [cls,sin]); await p.waitForTimeout(500); await p.evaluate(()=>{window.__ui.closeAll(); window.__g.paused=false;}); }
