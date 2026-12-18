#!/usr/bin/env bash
# Builds out/DivineSins.apk without the Android SDK/Gradle:
#   aapt2 (resources) + javac + dx (dex) + zipalign + apksigner (all from apt) and
#   android.jar (API 34 framework stubs from Maven Central: org.robolectric:android-all).
# Usage: android/build-apk.sh [--worktree]
#   default     : game is built from the committed HEAD (git archive) -> reproducible, reports commit
#   --worktree  : game is built from the current working tree (src/ + tools/), may include uncommitted edits
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$PATH:/usr/lib/android-sdk/build-tools/debian"
A=$(pwd); REPO=$(cd .. && pwd)
B="$A/build"                      # scratch (gitignored)
CACHE="$A/.cache"
ANDROID_JAR_VER="14-robolectric-10818077"
ANDROID_JAR="$CACHE/android-all-$ANDROID_JAR_VER.jar"
PKG=com.divinesins.game
VERSION_NAME=$(node -p "require('$REPO/package.json').version")
IFS=. read -r MA MI PA <<<"$VERSION_NAME"
VERSION_CODE=${VERSION_CODE:-$((MA*10000 + MI*100 + ${PA%%[^0-9]*}))}
KS="$A/keystore/divinesins.p12"
OUT="$A/out"

for t in aapt2 dx zipalign apksigner javac keytool node; do
  command -v "$t" >/dev/null || { echo "missing tool: $t  (apt-get install aapt apksigner zipalign dalvik-exchange default-jdk-headless)"; exit 1; }
done
rm -rf "$B"; mkdir -p "$B"/{game,classes,gen,compiled} "$CACHE" "$OUT"

# 1. android.jar (framework stubs + resources.arsc, needed by aapt2 and javac)
if [ ! -s "$ANDROID_JAR" ]; then
  echo ">> downloading android.jar ($ANDROID_JAR_VER)"
  curl -fL --retry 3 -o "$ANDROID_JAR.part" "https://repo1.maven.org/maven2/org/robolectric/android-all/$ANDROID_JAR_VER/android-all-$ANDROID_JAR_VER.jar"
  mv "$ANDROID_JAR.part" "$ANDROID_JAR"
fi

# 2. launcher icons
[ -f res/mipmap-xxxhdpi/ic_launcher.png ] || node tools/gen-icons.mjs

# 3. build the game (single-file html)
GAME_COMMIT=$(git -C "$REPO" rev-parse --short HEAD)
if [ "${1:-}" = "--worktree" ]; then
  SRCDIR="$B/game-src"; mkdir -p "$SRCDIR"
  (cd "$REPO" && tar cf - --exclude=./android --exclude=./dist --exclude=./node_modules --exclude=./.git .) | tar xf - -C "$SRCDIR"
  GAME_COMMIT="$GAME_COMMIT+worktree"
else
  SRCDIR="$B/game-src"; mkdir -p "$SRCDIR"
  git -C "$REPO" archive HEAD | tar xf - -C "$SRCDIR"
fi
ln -s "$REPO/node_modules" "$SRCDIR/node_modules"
(cd "$SRCDIR" && node tools/build.mjs --prod)
mkdir -p "$B/assets"; cp "$SRCDIR/dist/index.html" "$B/assets/index.html"
echo "$GAME_COMMIT" > "$B/assets/BUILD_COMMIT.txt"
echo ">> game html: $(du -h "$B/assets/index.html" | cut -f1) from commit $GAME_COMMIT"

# 4. resources + manifest -> unaligned apk (+ R.java)
aapt2 compile --dir res -o "$B/compiled/res.zip"
aapt2 link -o "$B/base.apk" -I "$ANDROID_JAR" --manifest AndroidManifest.xml \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  --java "$B/gen" -A "$B/assets" "$B/compiled/res.zip" --auto-add-overlay

# 5. java -> dex (Java 8 bytecode, no lambdas, so plain dx works)
javac -nowarn -source 8 -target 8 -classpath "$ANDROID_JAR" -d "$B/classes" $(find java "$B/gen" -name '*.java') 2>&1 | grep -v "^Note:\|warning: \[options\]\|^1 warning\|^3 warnings" || true
dx --dex --min-sdk-version=24 --output="$B/classes.dex" "$B/classes"
(cd "$B" && zip -q -j base.apk classes.dex)

# 6. align (resources.arsc must be stored + 4-byte aligned for targetSdk 30+) and sign (v1+v2+v3)
zipalign -f -p 4 "$B/base.apk" "$B/aligned.apk"
if [ ! -f "$KS" ]; then
  PW=$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 20)
  keytool -genkeypair -keystore "$KS" -storetype PKCS12 -storepass "$PW" -keypass "$PW" -alias divinesins \
    -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=DIVINE SINS, O=DIVINE SINS, C=TH"
  printf 'keystore: divinesins.p12\nalias: divinesins\npassword: %s\n\nSelf-signed key for side-loaded builds. Keep it: an update APK must be signed with the same key\nor Android refuses to install it over the old one. For Google Play, create your own upload key.\n' "$PW" > "$A/keystore/README"
fi
PW=$(sed -n 's/^password: //p' "$A/keystore/README")
apksigner sign --ks "$KS" --ks-key-alias divinesins --ks-pass "pass:$PW" --key-pass "pass:$PW" \
  --min-sdk-version 24 --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$OUT/DivineSins.apk" "$B/aligned.apk"
rm -f "$OUT/DivineSins.apk.idsig"
apksigner verify --verbose --print-certs "$OUT/DivineSins.apk" | head -12
zipalign -c -p 4 "$OUT/DivineSins.apk" && echo "zipalign OK"
echo "$GAME_COMMIT" > "$OUT/BUILD_COMMIT.txt"
sha256sum "$OUT/DivineSins.apk" | tee "$OUT/DivineSins.apk.sha256"
ls -l "$OUT/DivineSins.apk"
