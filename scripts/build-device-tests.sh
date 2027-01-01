#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}
bin=${BUILD_TOOLS:-$sdk/build-tools/35.0.0}
platform=${ANDROID_JAR:-$sdk/platforms/android-35/android.jar}
if [[ -x "$sdk/android-15/aapt2" ]];then bin="$sdk/android-15";platform="$sdk/android-35/android.jar";fi
: "${KEYSTORE:?Set KEYSTORE to the disposable device-test key}"
: "${STOREPASS:?Set STOREPASS to the device-test key password}"
out=${1:?Pass an absolute output directory}
mkdir -p "$out/classes"
"$bin/aapt2" link -I "$platform" --manifest tests/device/AndroidManifest.xml -o "$out/base.apk"
java com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 \
  -bootclasspath "$platform:$bin/core-lambda-stubs.jar" -d "$out/classes" tests/device/*.java
mapfile -t classes < <(find "$out/classes" -type f -name '*.class' | sort)
"$bin/d8" --min-api 26 --lib "$platform" --output "$out" "${classes[@]}"
(cd "$out"; zip -q base.apk classes.dex)
"$bin/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
"$bin/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --out "$out/PawDiaryChecks.apk" "$out/aligned.apk"
"$bin/apksigner" verify "$out/PawDiaryChecks.apk"
