import { Spear } from './src/vfx/skills/swordsman/fx.js';
let n=0; const ctx={fillRect(x,y,w,h){n++; if(n<4)console.log('rect',x,y,w,h,this.fillStyle)},set fillStyle(v){this._f=v},get fillStyle(){return this._f},globalAlpha:1};
const m={emit(){},R:()=>.5};
const s=new Spear(m,{x:100,y:100,angle:0,len:56,w:5,el:'physical',ramp:['#111','#222','#333','#444','#fff'],dur:.26});
s.t=.13; s.draw(ctx,0,0); console.log(n);
