import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const id=process.argv[2];
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('console',m=>console.log('C',m.text().slice(0,300))); p.on('pageerror',e=>console.log('E',e.message));
await p.goto('file://' + process.cwd() + '/dist/index.html'); await p.waitForTimeout(800);
await p.evaluate(() => window.__g.startNew({ name: 'T', cls:'swordsman', sin: 'wrath', slot: 0 })); await p.waitForTimeout(300);
const r = await p.evaluate((id) => { const g = window.__g, D = window.__D; g.loadMap('emerald_edge', 'town'); g.testFlags = { freezeAI: true, infinite: true }; g.monsters.length=0; g.aimWorld={x:g.player.x+70,y:g.player.y}; g.player.mp=1e5; g.cds={}; g.char.skills[id]=1; g.char.hotbar[9]={t:'skill',id}; g.player.castLock=0; g.player.atkT=0; g.safe=false; const before=g.fxm.list.length; g.useHotbar(9); const out=[before,g.fxm.list.length,g.fxm.list.map(f=>f.constructor.name).join(',')]; for(let i=0;i<8;i++)g.step(1/60); out.push(g.fxm.list.map(f=>f.constructor.name+':'+f.t.toFixed(2)).join(',')); return out;}, id);
console.log(JSON.stringify(r)); await b.close();
