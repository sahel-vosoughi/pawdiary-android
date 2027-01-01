# PawDiary 0.7.0

![Android Emulator Verification](https://github.com/sahel-vosoughi/pawdiary-android/actions/workflows/device-check.yml/badge.svg)

Source distribution with generic examples and synthetic test data. The release signing key, APK, SDK, user records, photos and backups are excluded. Use a separate test device or emulator for a build signed with your own key. It cannot update the installed beta in place.

This Android application runs offline. It has no Internet permission. Use Android 8 or later and an up-to-date Android System WebView. This distribution uses Java, Android SDK and WebView with HTML, CSS and JavaScript. The data store is local to this installation. Exports include photos and use a separate password. Old plaintext JSON exports remain readable after explicit confirmation. Restoring replaces the current data. Do not rely on notifications as the sole medication alarm. Android 12 and newer can defer inexact reminders. Each medication supports one optional daily reminder and multiple manual log entries. Multi-device sync is not included.

Screenshots and the Android Recents thumbnail behave normally by default. On Android 13 and later, Profile → Menu → Hide preview in Recents lets you hide only the task-switcher thumbnail. The profile has a hamburger menu, photo card, gallery and expandable cat details. Each gallery holds up to 24 pictures and shares the per-account storage limit. Photos are resized locally and included in encrypted backups.

See [changes](CHANGELOG.md), [architecture](docs/ARCHITECTURE.md), [security and device checks](SECURITY.md), [test guide](docs/TESTING.md), [backup format](docs/BACKUP.md) and the [release audit](docs/RELEASE-0.7.0-rc.1.md).

## Account and upgrade behavior

The first registration on an upgrade takes ownership of all 0.1.0 records. Each username has an independent encrypted diary, unlocked with PBKDF2-HMAC-SHA256 and AES-256-GCM. A valid remembered 0.6.x session can carry over. If Android Keystore cannot reopen the session, sign in with the same account password. A device-local Android Keystore key wraps the session. Explicit sign-out revokes it. If the device key becomes unavailable, use your original password. Recovery by email and multi-device login are unavailable. Account identifiers in legacy preference keys, the next alarm timestamp and old JSON files remain sensitive. The reminder schedule uses separate Keystore protection. Anyone with access to the unlocked phone can access a remembered session. Restore only trusted backups while signed into the intended account.

## Rebuild

Use a JDK 17 or newer with javac, Android Platform 35, Android Build Tools 35.0.0, Bash, Python 3 and zip. Point ANDROID_HOME at the SDK. Supply your own KEYSTORE path and its STOREPASS environment variable. The script expects a single key with the same store and key password. The beta signing key is not included. Do not uninstall the existing app to test a different signature. Back up first and use a separate device or emulator.

Run `bash build.sh` . The output is PawDiary.apk. App resources are local under assets/. The Android Activity serves a fixed set of resources from the APK and exposes a narrow WebView interface. The receiver reschedules the next alert on boot, clock changes and timezone changes.

## Checks

### Automated Android device verification

GitHub Actions provides an isolated Android emulator verification workflow.

The workflow:

- Configures Android SDK and Android API 33 system images.
- Creates a temporary Android emulator.
- Builds and signs the APK with a disposable CI-only key.
- Installs a separate instrumentation test package.
- Runs five device verification phases:

  - `seed` : Creates synthetic accounts and test records.
  - `verify` : Checks saved login, diary integrity, account separation and privacy settings.
  - `relaunch` : Verifies session and record persistence after restarting the app.
  - `alerts` : Tests Android alarm delivery and notification privacy.
  - `security` : Checks Keystore deletion, password recovery, authenticated backups and malformed document rejection.

- Uploads device verification evidence as a GitHub Actions artifact.

To run manually:

1. Open the repository's Actions tab.
2. Select Verify on Android emulator.
3. Click Run workflow.
4. Open the completed run to inspect logs and download the evidence artifact.

The CI signing key is temporary and is never used for production releases.

The emulator tests use synthetic data and do not access personal records.

A successful workflow confirms the tested scenarios on the configured emulator. Physical-device compatibility should still be verified separately.

### Browser smoke tests

Run `python smoke.py` with Python Playwright and Chromium at /usr/bin/chromium. This tests UI assets extracted directly from the signed APK with a simulated Android storage and reminder interface. A real device is required to verify Android permissions, persistence, alarms, file selection and printing.

### Web security tests

Run `python3 tests/web_security.py` against the built APK. To test previous versions, pass the old APK path to tests/shop.py (0.5) and tests/upgrade.py (0.3). The tests use synthetic records. Screenshots are opt-in with PAW_TEST_SCREENSHOTS=1.

### Host Java tests

For the host Java tests set ANDROID_HOME as above, or set ANDROID_JAR to an Android 35 platform jar. Set ANDROID_JSON_JAR to a local copy of Maven Central artifact com.vaadin.external.google:android-json:0.0.20131108.vaadin1.

Run `bash tests/run-java.sh` .

Optional argument 1 is the 0.5 clean source ZIP containing PawDiary/src/Accounts.java. Optional argument 2 is the 0.6.0 through 0.6.3 source ZIP. The fixtures exercise upgrading older data and reusing a remembered session. See SECURITY.md for scope and device checks.

## Nutrition

AAHA 2021 guidelines, Box 1, DOI 10.5326/JAAHA-MS-7232. Ranges apply only to healthy adults at an ideal body condition and typical activity. There is no automatic prescription for kittens or sick cats. A label-based split needs an explicit target and product-specific energy densities. Body condition uses a clinician-supplied BCS score. No medication dose advice is provided.

Vazirmatn is bundled under the SIL OFL in assets/LICENSE.

## Daily meal schedules

Open Food → Meal schedule to set up daily portions per cat. The count controls add and remove meal rows. Each row has a time, type, optional product or recipe, planned grams, and an independent alert switch. Saving a schedule does not modify the nutrition target or consumption history. Notifications use the device timezone. Open the alert or tap Log meal on the schedule, then confirm the portion eaten. Reopening the same scheduled meal edits its current log. Ordinary manual food entries are not linked to a scheduled meal.

Notifications require user permission. On Android 12+ the optional Alarms & reminders access improves timing. The app falls back to inexact alarms if access is unavailable. Android can delay alarms in idle mode. An encrypted schedule uses a pseudonymous owner identifier. An unlocked device shows details when PawDiary can authenticate the matching remembered account and diary. Turn off details under Profile → Menu → Reminders to display the reminder type only. With a locked device, a different account or an unverifiable session, PawDiary supplies only the reminder type. Signing out does not turn off reminders. Disable the alert for individual meals to stop their notifications.

Run the additional scheduling tests with the JDK.

```sh
javac -d tmp-tests src/AlarmTime.java tests/AlarmTimeTest.java
java -ea -cp tmp-tests app.pawdiary.mobile.AlarmTimeTest
```

The smoke suite simulates the notification payload reaching the form. It does not exercise Android permission dialogs or OS notification delivery. To check on a device, schedule a meal several minutes ahead, enable the notification permission and optional exact timing access, then leave the app. Confirm that tapping the alert routes to the correct cat after sign-in. Test again with permission off and after a reboot.

## Care calendar and vet history in 0.4.0

Open Health to view the care calendar or vet visits for the selected cat. Dates are entered in Solar Hijri. The view can also show Gregorian months. Only logged doses produce medicine bars. Each medicine keeps a fixed lane across the month. Bars connect adjacent days within a week, break on days without records and wrap at week boundaries. Planned events use dashed bars. Multiple doses for the same medicine are grouped on the grid and remain separate in the day list. Tapping a color beside a medicine changes that medicine's color across the whole history. A used color swaps the two colors. Archived medicines keep their history.

Completed visits count toward the total in toman. Planned visits can carry estimated costs and optional one-time alerts. Old veterinary journal entries with explicit toman or rial units count in the total, with 10 rials per toman. Entries with unspecified units and general expenses are excluded. Recording the same expense twice will count twice.

The paw1 format keeps the existing fields. Optional per-cat activities and medColors are saved alongside them. Previous vaccine, deworming, grooming, visit and medication records are read directly. Back up using Profile > Local backup > Export file before any update. Keep the old installation and sign in to the same account. Never restore a stale backup over newer entries.

Run `python tests/upgrade.py /path/to/PawDiary-0.3.0.apk` after building to simulate data continuity in Chromium. This compares the packaged UI before and after the update with the same simulated storage, including the first calendar save and restoration of both backup formats.

## Pet shop and journal in 0.5.0

Open Health > Pet shop and choose Add purchase. A purchase records a single line item, quantity, unit, total cost in whole toman and Solar Hijri date. Enter the full amount paid for that quantity. All dates are included in each cat's spending total. Editing or deleting a line updates that total. The optional purchases array is included in local backups.

Health > Journal shows the selected day's notes. A separate expandable list shows all Expense notes. Its total includes recognized toman and rial units only. A new Expense entry with a value defaults to toman if its unit is left empty. Prior entries remain as entered. Pet shop purchases and vet visits have independent totals. There is no automatic reclassification of old notes.

Run `python tests/shop.py /path/to/PawDiary-0.4.0.apk` after building to exercise the update, failed writes, localized amounts, totals and backup restoration in Chromium using a simulated Android bridge.
