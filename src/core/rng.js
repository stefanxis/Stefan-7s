// Deterministic seeded RNG (mulberry32) + helpers. Every procedural system must use this, never Math.random.
export function hashStr(s){let h=2166136261>>>0;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
export function rng(seed){
  let a=(typeof seed==='string'?hashStr(seed):seed>>>0)||1;
  const f=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  f.int=(lo,hi)=>lo+Math.floor(f()*(hi-lo+1));
  f.range=(lo,hi)=>lo+f()*(hi-lo);
  f.pick=a=>a[Math.floor(f()*a.length)];
  f.chance=p=>f()<p;
  f.shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(f()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  f.weighted=(items,w)=>{let t=0;for(const x of items)t+=w(x);let r=f()*t;for(const x of items){r-=w(x);if(r<=0)return x}return items[items.length-1]};
  return f}
