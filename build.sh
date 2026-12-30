#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
python3 integrity.py
sdk="${ANDROID_HOME:-../sdk}"
bin="${BUILD_TOOLS:-$sdk/build-tools/35.0.0}"
api="${ANDROID_JAR:-$sdk/platforms/android-35/android.jar}"
if [ -e "$sdk/android-15/aapt2" ]; then bin="$sdk/android-15"; api="$sdk/android-35/android.jar"; fi
out=$(mktemp -d ./build.XXXXXXXX)
mkdir -p "$out/java" "$out/classes"
"$bin/aapt2" compile --dir res -o "$out/res.zip"
"$bin/aapt2" link -I "$api" --manifest AndroidManifest.xml -A assets --java "$out/java" -o "$out/base.apk" "$out/res.zip"
java com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -bootclasspath "$api:$bin/core-lambda-stubs.jar" -d "$out/classes" "$out/java/app/pawdiary/mobile/R.java" src/*.java
"$bin/d8" --min-api 26 --lib "$api" --output "$out" "$out"/classes/app/pawdiary/mobile/*.class
(cd "$out"; zip -q base.apk classes.dex)
"$bin/zipalign" -f -p 4 "$out/base.apk" "$out/aligned.apk"
: "${KEYSTORE:?Provide KEYSTORE and STOREPASS for signing}"
"$bin/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --out "$out/PawDiary.apk" "$out/aligned.apk"
"$bin/apksigner" verify --verbose "$out/PawDiary.apk"
cp "$out/PawDiary.apk" PawDiary.apk
