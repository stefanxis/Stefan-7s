# DIVINE SINS – Android APK / แอป Android

Package `com.divinesins.game` · app name **DIVINE SINS** · minSdk 24 (Android 7.0) · targetSdk 34 · landscape · fully offline (no permissions at all).

## ติดตั้ง / Install

**ไทย**
1. คัดลอก `android/out/DivineSins.apk` ไปที่โทรศัพท์ (USB, Google Drive, LINE Keep ฯลฯ)
2. เปิดไฟล์ — ถ้าเครื่องถาม ให้อนุญาต **"ติดตั้งแอปที่ไม่รู้จัก" (Install unknown apps)** สำหรับแอปที่ใช้เปิดไฟล์ (Files / Chrome)
3. กด ติดตั้ง แล้วเปิดแอป **DIVINE SINS** — เกมเต็มจอแนวนอน เซฟเก็บในเครื่อง ไม่ต้องใช้เน็ต
4. ปุ่ม Back ของเครื่อง = ปุ่ม Esc ของเกม (เปิดเมนู/ปิดหน้าต่าง); ที่หน้าชื่อเกมจะถามยืนยันก่อนออก
5. ถ้าติดตั้งทับเวอร์ชันเก่าไม่ได้ ให้ถอนการติดตั้งก่อน (เซฟจะหาย) เพราะคีย์ลงชื่อต่างกัน

**English**
1. Copy `android/out/DivineSins.apk` to the phone.
2. Open it and allow *Install unknown apps* for the app you opened it from.
3. Install and launch **DIVINE SINS**. It runs fullscreen in landscape, offline; saves live in the app's WebView storage (IndexedDB / localStorage).
4. Hardware Back = the game's Escape key (menu / close top window); on the title screen it asks to confirm exit.
5. Updates must be signed with the same key (`android/keystore/`), otherwise uninstall first (this deletes saves).

## Rebuild / สร้างใหม่

```
sudo apt-get install -y aapt apksigner zipalign dalvik-exchange default-jdk-headless
android/build-apk.sh              # game built from committed HEAD (reproducible)
android/build-apk.sh --worktree   # game built from the working tree (uncommitted edits included)
node android/tools/verify-web.mjs # emulator-free smoke test (Playwright, needs the APK)
```
Output: `android/out/DivineSins.apk` (+ `.sha256`, `BUILD_COMMIT.txt` = git commit the embedded game was built from). `versionName` comes from `package.json`; `versionCode = major*10000 + minor*100 + patch` (override with `VERSION_CODE=n`).

No Android SDK / Gradle is required (the sandbox this was made in cannot reach `dl.google.com`). The script uses: `aapt2`, `dx`, `zipalign`, `apksigner` from Debian/Ubuntu packages, and `android.jar` (API 34 stubs, `org.robolectric:android-all`) downloaded once from Maven Central into `android/.cache/`. The Java is Java-8-level with no lambdas so plain `dx` works. You can also open `android/` as the source for a normal Gradle project (`AndroidManifest.xml`, `java/`, `res/`) if you prefer Android Studio.

## How the game is embedded / การฝังเกม

* `tools/build.mjs --prod` produces the single-file `index.html` (~6.4 MB). `build-apk.sh` builds it from a clean `git archive HEAD` copy (never touches `dist/`) and stores it as `assets/index.html` inside the APK.
* `MainActivity` hosts a `WebView` and serves `https://appassets.androidplatform.net/assets/<file>` from `AssetManager` through `shouldInterceptRequest` (same idea as androidx `WebViewAssetLoader`, no dependency). Thanks to the https origin the page is a secure context and localStorage / IndexedDB persist across launches. Any other host is answered with 403 (offline by design), navigation away from the game is blocked.
* JavaScript, DOM storage, autoplay audio enabled; zoom, text selection, long-press menu, overscroll glow, WebView remote debugging disabled; immersive sticky fullscreen, display-cutout short-edges, keep-screen-on, `sensorLandscape`.
* `onPause` dispatches `blur`, calls `__g.saveGame(true)` and `WebView.onPause()`; the game's own `visibilitychange` handler opens the pause menu. If the renderer process dies (low memory) the WebView is recreated instead of the app crashing.
* JS bridge: `window.AndroidApp.exit()` closes the app.
* Icon: `tools/gen-icons.mjs` draws a gold crown with the seven sin gems on black (legacy PNG mdpi–xxxhdpi, round, adaptive foreground) with `@napi-rs/canvas`.

## Signing / ลายเซ็น

`android/keystore/divinesins.p12` is a freshly generated self-signed key (password in `android/keystore/README`), APK signature schemes v2+v3. It is fine for side-loading. **For Google Play create your own upload key and AAB** – replace the keystore (or edit the `apksigner` lines) before publishing. Keep the key: it is needed to update installs in place.

## Known limits / ข้อจำกัด

* **Not run on a real device or emulator** (none available in the build sandbox). Verified structurally (`aapt2 dump badging`, `apksigner verify`, `zipalign -c`) and by loading the *same assets extracted from the APK* in headless Chromium with a phone viewport (914x411 CSS px @2.625 dpr, touch, coarse pointer) under the same https origin: boot, character creation by tap, Escape/back handling, persistence across reload. Native-side behaviour (immersive mode, back button, renderer-gone recovery, cutouts) is untested on hardware.
* Performance depends on the phone's WebView (Android System WebView / Chrome must be up to date; Android 7 devices may be slow). The game's Standard graphics setting is recommended on weak phones.
* The mobile touch HUD is whatever the web game provides (`src/ui/touch.js`); this APK does not add its own controls.
* Portrait is not supported (landscape only). No Play Store signing, no auto-update, no in-app purchases.
