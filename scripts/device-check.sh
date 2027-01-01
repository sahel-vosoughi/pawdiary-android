#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=${ANDROID_HOME:?Set ANDROID_HOME to the SDK}
bin=${BUILD_TOOLS:-$sdk/build-tools/35.0.0}
if [[ -x "$sdk/android-15/apksigner" ]];then bin="$sdk/android-15";fi
adb=${ADB:-$sdk/platform-tools/adb}
serial=${ANDROID_SERIAL:?Set ANDROID_SERIAL to a disposable device}
device=("$adb" -s "$serial")
baseline=${1:?Pass the absolute path to a baseline APK}
candidate=${2:?Pass the absolute path to the candidate APK}
out=${3:?Pass an absolute evidence output directory}
for entry in "$baseline" "$candidate" "$out"; do
  [[ "$entry" = /* ]] || { echo "Use absolute paths" >&2; exit 2; }
done
[[ -f "$baseline" && -f "$candidate" ]]
package=app.pawdiary.mobile
runner=app.pawdiary.checks/.DeviceChecks
"${device[@]}" get-state >/dev/null
for name in "$package" app.pawdiary.checks; do
  existing=$("${device[@]}" shell pm path "$name" 2>/dev/null || true)
  if [[ "$existing" == package:* ]];then
    echo "PawDiary or its test package is already installed. Use a clean disposable device." >&2
    exit 2
  fi
done
mkdir -p "$out"
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
# Both test copies share a short-lived signing key. Never request the release key.
export KEYSTORE="$tmp/disposable.p12" STOREPASS=only-for-this-device-test
keytool -genkeypair -keystore "$KEYSTORE" -storetype PKCS12 -storepass:env STOREPASS \
  -keyalg RSA -keysize 2048 -alias pawqa -validity 5 -dname "CN=PawDiary temporary verification" > "$out/test-key.log" 2>&1
"$bin/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --out "$tmp/baseline.apk" "$baseline"
"$bin/apksigner" sign --ks "$KEYSTORE" --ks-pass env:STOREPASS --out "$tmp/candidate.apk" "$candidate"
bash scripts/build-device-tests.sh "$tmp/instrumentation"
run(){
    local phase=$1

    echo "Running instrumentation phase: $phase"

    if ! "${device[@]}" shell am instrument -w \
        -e phase "$phase" "$runner" 2>&1 | tee "$out/$phase.log"; then
        echo "ERROR: Instrumentation execution failed: $phase" >&2
        return 1
    fi

    if ! grep -q "PASS $phase " "$out/$phase.log"; then
        echo "ERROR: PASS marker missing for phase: $phase" >&2
        return 1
    fi

    echo "PASS: Instrumentation phase $phase completed."
}
record(){
    local stage=$1
    "${device[@]}" shell am force-stop "$package"
    "${device[@]}" shell am start -W -n "$package/.Main" > "$out/$stage-start.log"
    "${device[@]}" shell dumpsys meminfo "$package" > "$out/$stage-memory.log"
}
"${device[@]}" shell getprop ro.build.version.sdk > "$out/api.txt"
"${device[@]}" shell getprop ro.kernel.qemu > "$out/emulator.txt"
"${device[@]}" shell dumpsys webviewupdate > "$out/webview.log"
"${device[@]}" install "$tmp/baseline.apk"
"${device[@]}" install -t "$tmp/instrumentation/PawDiaryChecks.apk"
run seed
record baseline
"${device[@]}" shell am force-stop "$package"
"${device[@]}" install -r "$tmp/candidate.apk"
run verify
record candidate
"${device[@]}" shell am force-stop "$package"
run relaunch
if [[ "${PAW_QA_ALERTS:-0}" == 1 ]];then
  api=$(tr -d '\r\n' < "$out/api.txt")
  if ((api>=33));then "${device[@]}" shell pm grant "$package" android.permission.POST_NOTIFICATIONS;fi
  if ((api>=31));then "${device[@]}" shell appops set "$package" SCHEDULE_EXACT_ALARM allow;fi
  run alerts
fi
run security
echo "Device evidence written to $out"
