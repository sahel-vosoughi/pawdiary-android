#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
api="${ANDROID_JAR:-$ANDROID_HOME/platforms/android-35/android.jar}"
cp="${ANDROID_JSON_JAR:?Set ANDROID_JSON_JAR to an Android-compatible org.json jar}:$api"
bin=$(mktemp -d)
trap 'rm -rf -- "$bin"' EXIT
mkdir -p "$bin/app/pawdiary/mobile"
printf 'package app.pawdiary.mobile; final class R { static final class drawable { static final int notice=1; } }\n' > "$bin/R.java"
args=()
if [ -n "${1:-}" ]; then
  unzip -p "$1" '*/src/Accounts.java' | sed 's/\bAccounts\b/PreviousAccounts/g' > "$bin/PreviousAccounts.java"
  args+=("app.pawdiary.mobile.PreviousAccounts")
fi
if [ -n "${2:-}" ]; then
  for cls in Accounts Throttle;do
    unzip -p "$2" "*/src/$cls.java" | sed 's/\bAccounts\b/V6Accounts/g; s/\bThrottle\b/V6Throttle/g' > "$bin/V6$cls.java"
  done
  args+=("app.pawdiary.mobile.V6Accounts")
fi
java com.sun.tools.javac.Main -encoding UTF-8 -cp "$cp" -d "$bin" src/*.java tests/*.java "$bin"/*.java
for test in AccountTest AlarmTimeTest SecurityTest ReleaseTest SessionIsolationTest StressTest;do
  java -ea -cp "$bin:$cp" app.pawdiary.mobile.$test "${args[@]}"
done
