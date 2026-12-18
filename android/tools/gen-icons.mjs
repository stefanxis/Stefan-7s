// Generates launcher icons (legacy PNG mdpi..xxxhdpi + adaptive foreground) for DIVINE SINS.
// Usage: node android/tools/gen-icons.mjs   (needs @napi-rs/canvas from the repo's node_modules)
import { createCanvas } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const res = path.join(here, '..', 'res');
const SIN = ['#ffd84a', '#4ade80', '#ff6ab0', '#3ecf8e', '#c98a3c', '#ff3a2a', '#6a8cff']; // the seven sins (game palette)

// Draws the crown motif into a square canvas of size S. `scale` shrinks the art inside the safe zone.
function crown(ctx, S, scale) {
  const u = S / 100; // unit
  ctx.save();
  ctx.translate(S / 2, S / 2); ctx.scale(scale, scale); ctx.translate(-S / 2, -S / 2);
  // glow
  const g = ctx.createRadialGradient(50 * u, 52 * u, 4 * u, 50 * u, 52 * u, 46 * u);
  g.addColorStop(0, 'rgba(255,200,60,0.30)'); g.addColorStop(1, 'rgba(255,200,60,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  // crown body: 5 points
  const gold = ctx.createLinearGradient(0, 28 * u, 0, 74 * u);
  gold.addColorStop(0, '#fff2a8'); gold.addColorStop(0.45, '#ffd84a'); gold.addColorStop(1, '#b8801a');
  ctx.beginPath();
  ctx.moveTo(18 * u, 70 * u);
  ctx.lineTo(14 * u, 36 * u); ctx.lineTo(32 * u, 52 * u);
  ctx.lineTo(41 * u, 30 * u); ctx.lineTo(50 * u, 50 * u);
  ctx.lineTo(59 * u, 30 * u); ctx.lineTo(68 * u, 52 * u);
  ctx.lineTo(86 * u, 36 * u); ctx.lineTo(82 * u, 70 * u);
  ctx.closePath();
  ctx.fillStyle = gold; ctx.fill();
  ctx.lineWidth = 1.6 * u; ctx.strokeStyle = '#5a3a08'; ctx.lineJoin = 'round'; ctx.stroke();
  // band
  ctx.fillStyle = '#8a5a12'; ctx.fillRect(18 * u, 70 * u, 64 * u, 8 * u);
  ctx.fillStyle = '#ffd84a'; ctx.fillRect(18 * u, 70 * u, 64 * u, 2.2 * u);
  ctx.strokeStyle = '#5a3a08'; ctx.lineWidth = 1.2 * u; ctx.strokeRect(18 * u, 70 * u, 64 * u, 8 * u);
  // seven sin gems on an arc above the crown
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * (1.2 + 0.6 * (i / 6)); // arc over the top
    const cx = 50 * u + Math.cos(a) * 38 * u, cy = 52 * u + Math.sin(a) * 38 * u;
    const r = (i === 3 ? 4.4 : 3.4) * u;
    ctx.beginPath(); ctx.moveTo(cx, cy - r * 1.3); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r * 1.3); ctx.lineTo(cx - r, cy); ctx.closePath();
    ctx.fillStyle = SIN[i]; ctx.fill(); ctx.lineWidth = 0.9 * u; ctx.strokeStyle = '#000'; ctx.stroke();
  }
  // jewels on crown tips + centre
  for (const [x, y, c] of [[14, 36, '#ff3a2a'], [41, 30, '#6a8cff'], [59, 30, '#4ade80'], [86, 36, '#ff6ab0']]) {
    ctx.beginPath(); ctx.arc(x * u, y * u, 2.6 * u, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 0.8 * u; ctx.strokeStyle = '#000'; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(50 * u, 62 * u, 4.2 * u, 0, 7); ctx.fillStyle = '#c0141c'; ctx.fill(); ctx.lineWidth = 1 * u; ctx.strokeStyle = '#000'; ctx.stroke();
  ctx.restore();
}

function write(file, canvas) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, canvas.toBuffer('image/png')); }

const D = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [name, d] of Object.entries(D)) {
  // legacy launcher icon, 48dp, black rounded square
  const S = Math.round(48 * d);
  const c = createCanvas(S, S), x = c.getContext('2d');
  x.fillStyle = '#000'; x.beginPath(); x.roundRect(0, 0, S, S, S * 0.18); x.fill();
  x.strokeStyle = '#7a5a1a'; x.lineWidth = Math.max(1, S * 0.03); x.beginPath(); x.roundRect(S * 0.03, S * 0.03, S * 0.94, S * 0.94, S * 0.15); x.stroke();
  crown(x, S, 0.92);
  write(path.join(res, `mipmap-${name}`, 'ic_launcher.png'), c);
  // round
  const r = createCanvas(S, S), rx = r.getContext('2d');
  rx.fillStyle = '#000'; rx.beginPath(); rx.arc(S / 2, S / 2, S / 2, 0, 7); rx.fill();
  rx.strokeStyle = '#7a5a1a'; rx.lineWidth = Math.max(1, S * 0.03); rx.beginPath(); rx.arc(S / 2, S / 2, S * 0.47, 0, 7); rx.stroke();
  crown(rx, S, 0.8);
  write(path.join(res, `mipmap-${name}`, 'ic_launcher_round.png'), r);
  // adaptive foreground: 108dp canvas, art kept inside the central 66dp safe zone
  const F = Math.round(108 * d);
  const f = createCanvas(F, F), fx = f.getContext('2d');
  crown(fx, F, 0.58);
  write(path.join(res, `drawable-${name}`, 'ic_launcher_foreground.png'), f);
}
// Play-store style 512 preview (not packaged)
const P = createCanvas(512, 512), px = P.getContext('2d'); px.fillStyle = '#000'; px.fillRect(0, 0, 512, 512); crown(px, 512, 0.92);
fs.mkdirSync(path.join(here, '..', 'out'), { recursive: true });
fs.writeFileSync(path.join(here, '..', 'out', 'icon-preview-512.png'), P.toBuffer('image/png'));
console.log('icons written');
