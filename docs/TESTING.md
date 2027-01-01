# Verification guide

## Host tests

Use JDK 17 or newer, Android Platform 35, Build Tools 35.0.0, Bash, Node.js and Python. Set ANDROID_HOME to the SDK path. Supply the Android-compatible org.json JAR described in the README and use your own key for a test build.

```sh
bash scripts/check-static.sh
bash build.sh
bash tests/run-java.sh /path/to/PawDiary-0.5.0-clean-source.zip /path/to/PawDiary-0.6.2-source.zip
python3 -m playwright install chromium
python3 tests/web_security.py
python3 tests/shop.py /path/to/PawDiary-0.6.2.apk
python3 tests/upgrade.py /path/to/PawDiary-0.3.0.apk
python3 smoke.py
```

The migration arguments let Java use the actual earlier account classes. Omitting them runs tests with current-format fixtures. Browser tests run the UI from the signed APK behind an Android bridge test double. Android classes supplied by the platform JAR are stubs in the host suite. It does not exercise the Android picker, WebView process management, platform permission prompts or real Keystore and AlarmManager behavior.

StressTest reports rough host timings over three iterations using generated records and JPEGs. It does not report Android startup, memory, battery or UI. For an isolated measurement rerun the Java suite without other workloads. Preserve sample sizes and document the device, Android build, WebView version and elapsed wall time when collecting device evidence.

## Device acceptance

Use a dedicated physical device or an emulator with USB or virtual debugging available. Install same-signer APKs on one test installation. Use synthetic records.

```sh
adb devices -l
adb install -r /path/to/PawDiary-0.6.2.apk
adb shell am start -W -n app.pawdiary.mobile/.Main
# Create synthetic accounts, photos, records and an encrypted backup in the app.
adb install -r /path/to/PawDiary-0.6.3.apk
adb shell am start -W -n app.pawdiary.mobile/.Main
adb shell am force-stop app.pawdiary.mobile
adb shell am start -W -n app.pawdiary.mobile/.Main
adb shell dumpsys meminfo app.pawdiary.mobile
adb reboot
adb wait-for-device
```

After upgrading, compare at least two accounts, their profiles and gallery photos, care history and expenses. Verify remembered login on cold launch and after first unlock following reboot. Test sign-out, manual reauthentication and restoration on a second installation. Exercise a cancelled picker, an expired reminder, a changed timezone, notification settings, a locked device, another active account and low storage. Check that alerts with unverified ownership show only the category. Use a separately signed debug fixture for any deliberate Keystore fault injection. Keep real user data off the test device.

Exercise Android 8 and a current Android with an updated System WebView. Check Persian RTL, English LTR, TalkBack, keyboard focus, small-screen controls, loading and empty states. For startup use am start -W after a force-stop. For memory use dumpsys meminfo after launch and after importing a large synthetic gallery. Record measurements separately from host results. Screen capture and the Recents preview should behave normally.

## Release evidence

Check the certificate against the previous release before distributing an APK. Confirm versionCode increases with the same application ID, min SDK and target SDK.

```sh
apksigner verify --verbose --print-certs PawDiary.apk
zipalign -c 4 PawDiary.apk
aapt dump badging PawDiary.apk
sha256sum PawDiary.apk
```

Rebuild separately from the source archive with the controlled release SDK and compare the decompressed DEX and resources. Signature blocks and archive timestamps may vary. The CI workflow uses read-only permissions and a disposable signing identity. Its APK is for test use.

## Native instrumentation and baseline comparison

Use a clean emulator or a dedicated Android test device. The script declines to run if PawDiary is already installed. Both APKs are copied and given the same disposable test signature. The original signed releases and the user's installation are untouched. Use the 0.6.3 release APK as the historical baseline.

```sh
export ANDROID_HOME=/absolute/path/to/android-sdk
export ANDROID_SERIAL=emulator-5554
export PAW_QA_ALERTS=1
bash scripts/device-check.sh /absolute/path/PawDiary-0.6.3.apk \
  /absolute/path/PawDiary.apk /absolute/path/qa-evidence
```

Keep the device unlocked for the alert check. The script installs the baseline, creates two synthetic accounts with a JPEG and meal history, installs the candidate as an Android update, checks both accounts, force-stops and relaunches, checks the current account, and exercises malformed records, wrong backup passwords, an altered backup and Android Keystore deletion and recovery. The optional alert check waits for both a real AlarmManager delivery for the active account and category-only delivery for the other account. It grants the needed permission and exact-alarm app operation to the disposable copy.

The evidence directory includes phase results, Android API and WebView version, Activity launch timing and process memory samples for baseline and candidate. Compare multiple runs on the same device, with the same dataset and configuration. Activity launch and memory samples are diagnostic. They do not establish an on-device speedup by themselves. The separate host stress fixture uses eight cats, 2,400 history days, 48 JPEGs and 512 reminders. It does not measure Android memory or performance.

A run leaves the synthetic installation on the test device for inspection. Uninstall or reset only that disposable installation when you're done. The workflow Verify on Android emulator runs on demand on GitHub and exercises the current build as both inputs. Use the two different APKs locally for historical migration evidence.

### Follow-up scenarios on dedicated hardware

| Scenario | Expected result | How to record it |
| --- | --- | --- |
| Reboot after scheduling a near-term reminder | Future alarms are rebuilt after the first unlock and arrive according to Android settings. | Note the scheduled and received times, reboot and unlock times, exact-alarm and notification permissions. |
| Change time zone | Future reminders match their local time. An outdated scheduler cutoff does not replay against a different time zone. | Note original and new zones, planned local times and actual delivery. |
| Return from picker after changing account or cat | An old account callback is ignored. A photo for the current account goes to its original cat. | Use two synthetic accounts and cats. Record the origin and result without recording credentials. |
| Leave during export or restore | Another account cannot consume the staged file. A cancelled or rejected operation leaves the old diary intact. | Record the stage, sign-out or cancellation, and verify old history after return. |
| Low storage | The app reports a failed write and preserves prior history. | On a clean test device, document free space, attempt a synthetic change, then restore free space and reopen. |
| Accessibility | The interface is usable with large font sizes and TalkBack in Persian and English. | Check heading and button announcements, navigation order, labels and touch targets on a small display. |
| Optional Recents privacy | Preview is visible by default. Turning the setting on hides the app switcher preview on Android 13 and newer. User screenshots remain available. | Verify both settings and repeat after restarting the app. |
