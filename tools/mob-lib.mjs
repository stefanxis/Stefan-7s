// Shared Playwright harness for the mobile UI playtests (touch emulation, real touch events, tap-target audit).
import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright')); }
export const VIEWS = { phone: { w: 914, h: 411, dpr: 2.625 }, small: { w: 740, h: 360, dpr: 3 }, tablet: { w: 1280, h: 800, dpr: 2 }, portrait: { w: 360, h: 640, dpr: 3 } };
export const URL = process.env.DS_URL || 'file://' + process.cwd() + '/dist/index.html';
export async function launch(view = 'phone') {
  const v = VIEWS[view]; const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, deviceScaleFactor: v.dpr, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', e => errors.push('pageerror: ' + e.message + ' ' + String(e.stack).split('\n').slice(1,3).join('|'))); page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const cdp = await ctx.newCDPSession(page); const tp = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
  return { browser, ctx, page, errors, cdp, tp, v };
}
export async function startGame(page, { cls = 3, sin = 2 } = {}) {
  await page.goto(URL); await page.waitForTimeout(900);
  await page.tap('text=/Play|เริ่มเล่น/'); await page.waitForTimeout(300); await page.tap('text=/New Character|ตัวละครใหม่/'); await page.waitForTimeout(300);
  await page.tap(`.cc-classes button:nth-child(${cls})`); await page.tap(`.cc-sins button:nth-child(${sin})`); await page.tap('#create-go'); await page.waitForTimeout(1500);
}
// every visible interactive element smaller than min css px in either axis
export const audit = (page, min = 44) => page.evaluate(min => {
  const sel = 'button,a,input,select,textarea,[role=button],[tabindex]:not([tabindex="-1"]),.ds-slot,.ds-btn,[data-touch],canvas[role=button]'; const out = [];
  for (const e of document.querySelectorAll(sel)) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || cs.pointerEvents === 'none') continue; if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) continue; if (r.width < min || r.height < min) out.push({ c: (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ').slice(0, 2).join('.'), w: Math.round(r.width), h: Math.round(r.height), t: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 16) }); }
  return out; }, min);
