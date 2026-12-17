import { open, start } from './lib.mjs';
const { b, p, errs } = await open(); await start(p,'archer','envy');
const r = await p.evaluate(()=>{ const g=window.__g, M=g.market; const out={};
 const w={get gold(){return g.char.gold},set gold(v){g.char.gold=v}}; g.char.gold=100000;
 const id=Object.keys(M.base).find(k=>M.base[k]>=20); out.id=id;
 const r=M.list('player',id,5,null,w); out.list=r; out.gold1=g.char.gold;
 // run sim for a while
 let gone=null; for(let i=0;i<40000;i++){ g.sim.tick(20,{playerMap:'town'}); if(!M.listings.some(l=>l.sellerId==='player')){ gone=i; break; } }
 out.goneAt=gone; out.gold2=g.char.gold; out.ledger=JSON.stringify(g.ledger.byReason).slice(0,300); out.ptime=M.time;
 return out; });
console.log(JSON.stringify(r,null,1)); console.log(errs); await b.close();
