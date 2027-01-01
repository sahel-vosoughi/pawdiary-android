# Changelog

## 0.7.0-rc.1

- Add opt-in protection for the Recents preview on Android 13 and newer. Screenshots and the normal preview are available by default.
- Separately configure the packaged WebView and bounded photo decoding.
- Tie alarm delivery cutoffs to their scheduling zone and reject stale cutoffs after failed scheduling. Redact notifications while the lock screen is showing.
- Add native Android instrumentation using a disposable certificate and a real APK upgrade test harness.
- Preserve the existing diary and backup formats, package name and release signer.

## 0.6.3

- Verify the saved account and its diary before showing private reminder details. Remove the legacy owner marker.
- Bind document and photo results to their originating request, account and cat. Clear pending buffers on cancellation or transition.
- Finish the affected activity safely after a WebView renderer exit. Keep the local diary and remembered login available for reopening.
- Read the reminder store once on startup refresh. Add fault, stress, static and release integrity checks.
- Preserve the existing APK signing identity, diary format and backup reader.

## 0.6.2

- Reorganized the profile around a portrait, nickname, exact age, hamburger menu and expandable cat details.
- Added a per-cat photo gallery with captions. The gallery uses the encrypted diary and is included in encrypted local backups.
- Made reminders identify the action. Detailed notifications are enabled for the active account on an unlocked device, with a setting to show only the category.
- Restored the normal Android task preview while keeping regular screenshots available.
- Added gallery, notification, upgrade and backup regression checks and a read-only CI workflow.
- Kept the Android application ID, release signing certificate, account format and supported backup inputs. Install over the current release using Android Update.
