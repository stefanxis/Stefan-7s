// Emulator-free check: serve the game's assets *extracted from the built APK* under the same virtual
// https origin the WebView shell uses, with an Android-like phone viewport + touch, and verify that the
// game boots, creates a character, persists data across reloads, and reacts to the Escape "back" event.
// Usage: node android/tools/verify-web.mjs [path/to/DivineSins.apk] [out-dir]
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require(execFileSync('npm', ['root', '-g']).toString().trim() + '/playwright')); }
const apk = path.resolve(process.argv[2] || new URL('../out/DivineSins.apk', import.meta.url).pathname);
const outDir = path.resolve(process.argv[3] || new URL('../out/verify', import.meta.url).pathname);
fs.mkdirSync(outDir, { recursive: true });
const html = execFileSync('unzip', ['-p', apk, 'assets/index.html'], { maxBuffer: 1 << 28 });
const ORIGIN = 'https://appassets.androidplatform.net';
const results = []; const ok = (n, c, d = '') => { results.push({ n, pass: !!c, d }); console.log((c ? 'PASS ' : 'FAIL ') + n + (d ? '  ' + d : '')); };

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 914, height: 411 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36' });
const external = [];
await ctx.route('**/*', r => {
  const u = new URL(r.request().url());
  if (u.origin === ORIGIN && (u.pathname === '/assets/index.html' || u.pathname === '/')) return r.fulfill({ status: 200, contentType: 'text/html', body: html });
  if (u.origin === ORIGIN) return r.fulfill({ status: 404, body: '' });
  external.push(u.href); return r.fulfill({ status: 403, body: '' });
});
const page = await ctx.newPage();
const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(ORIGIN + '/assets/index.html'); await page.waitForFunction(() => window.__g && window.__ui, null, { timeout: 30000 }); await page.waitForTimeout(1500);
ok('game boots at virtual https origin', await page.evaluate(() => location.origin) === ORIGIN);
ok('secure context + localStorage + indexedDB', await page.evaluate(() => isSecureContext && !!localStorage && !!indexedDB));
ok('touch controls requested (coarse pointer)', await page.evaluate(() => matchMedia('(pointer: coarse)').matches));
await page.screenshot({ path: path.join(outDir, '01-title.png') });
const backJs = "(function(){try{var g=window.__g;if(g&&g.state==='play'){var o={code:'Escape',key:'Escape',keyCode:27,which:27,bubbles:true,cancelable:true};window.dispatchEvent(new KeyboardEvent('keydown',o));window.dispatchEvent(new KeyboardEvent('keyup',o));return 'sent';}}catch(e){}return 'exit';})()";
ok('back at title -> exit-confirm path', await page.evaluate(backJs) === 'exit');
// create a character through the real UI (tap)
await page.tap('text=/Play|เริ่มเล่น/'); await page.waitForTimeout(500);
await page.tap('text=/New Character|ตัวละครใหม่/'); await page.waitForTimeout(500);
await page.tap('.cc-classes button:nth-child(1)'); await page.tap('.cc-sins button:nth-child(1)'); await page.screenshot({ path: path.join(outDir, '02-create.png') });
await page.tap('#create-go'); await page.waitForTimeout(2500);
ok('character created, in play state', await page.evaluate(() => window.__g.state === 'play' && !!window.__g.char));
await page.screenshot({ path: path.join(outDir, '03-play.png') });
await page.evaluate(() => window.__ui.closeAll && window.__ui.closeAll()); await page.waitForTimeout(300);
const nOpen = () => page.evaluate(() => window.__ui.open.length + (window.__ui.modalHost ? window.__ui.modalHost.children.length : 0));
const before = await nOpen();
ok('back in play -> Escape handled (menu opens)', await page.evaluate(backJs) === 'sent'); await page.waitForTimeout(400);
const after = await nOpen(); ok('Escape opened the in-game menu', after > before, `windows ${before} -> ${after}`);
await page.screenshot({ path: path.join(outDir, '04-back-menu.png') });
await page.evaluate(() => { window.__ui.closeAll && window.__ui.closeAll(); localStorage.setItem('__apk_probe', 'persist-' + 42); window.__g.saveGame && window.__g.saveGame(true); });
await page.waitForTimeout(500);
const keysBefore = await page.evaluate(() => Object.keys(localStorage).length);
// reload (simulates app restart within same origin storage)
await page.reload(); await page.waitForFunction(() => window.__g && window.__ui, null, { timeout: 30000 }); await page.waitForTimeout(1500);
ok('localStorage persists across reload', await page.evaluate(() => localStorage.getItem('__apk_probe')) === 'persist-42', `keys=${keysBefore}`);
await page.tap('text=/Play|เริ่มเล่น/'); await page.waitForTimeout(600);
ok('saved character is listed after reload', await page.evaluate(() => /Lv|LV|เลเวล|ระดับ/i.test(document.body.innerText) ), '');
await page.screenshot({ path: path.join(outDir, '05-after-reload-slots.png') });
ok('no external network requests attempted', external.length === 0, external.slice(0, 3).join(' '));
ok('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(results, null, 1));
process.exit(results.every(r => r.pass) ? 0 : 1);
