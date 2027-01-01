# PawDiary 0.7.0-rc.1 engineering verification

## Release candidate

The baseline is the signed 0.6.3 release. This candidate preserves the application ID, minimum SDK, release certificate, encrypted account format and encrypted backup format. It adds no runtime dependency or commercial service. The existing app and diary remain in place during a same-signer upgrade.

## Changes

| Area | Change |
| --- | --- |
| Android privacy | Added a device-level switch in Profile Menu for hiding the Recents preview on Android 13 and later. The normal preview is the default. User screenshots remain available. |
| Reminder delivery | Store the schedule's time zone with its cutoff and rearm when the cutoff is stale. Mark failed scheduling transitions for retry. Treat a visible keyguard as locked even without a PIN. Skip notification work when permission is denied while continuing to schedule future events. |
| Architecture | Extracted packaged WebView configuration and bounded image decoding into DiaryWebView and DocumentImages. Main still coordinates Activity and file-flow state. The prior release already extracted SavedLogin and DocumentSession. |
| Android QA | Added native instrumentation, disposable re-signing for a historical APK upgrade, separate startup and memory evidence files, and a workflow that can exercise an Android emulator on GitHub. |
| Documentation | Added Android commands, a hardware checklist and a main-path diagram. Kept backup format and installation documentation aligned. |

## Verification record

| Check | Result |
| --- | --- |
| Static analysis | Passed locally. JavaScript, Python, Bash, Android XML and packaged script hashes. GitHub workflow YAML parsed locally. |
| Java host tests | Passed. Prior 0.5.0 account and 0.6.3 remembered-session fixtures, encryption and backup failures, logout, account separation, late file results, calendar timing, stale alarm epochs and rollback. |
| Packaged UI | Passed in Chromium with a test bridge. Persian and English flows, the preview toggle and its save failure, 0.6.3 upgrade fixtures and earlier calendar fixtures, nutrition, reminders, profile and gallery. |
| Stress | Passed in both versions with a 7,196,796-byte synthetic diary, eight cats, 2,400 history days, 48 JPEGs and 512 reminders. See the controlled host sample below. |
| APK | Signed with the existing release certificate. Version code 10. Binary signature, alignment and independently rebuilt DEX and resources were checked. |
| Native instrumentation | The Android test APK compiled and its test signature verified. The Android 13 software emulator did not establish an ADB connection before the timeout. No on-device app installation or test result was recorded. |
| Physical hardware | Pending. No attached Android phone. Restart, timezone changes, TalkBack, low storage, file providers, wake-up and alarm behavior still need a device report. |
| GitHub Actions | Pending hosted execution. The current GitHub credentials failed validation. No remote push or release was performed. |
| Independent review | Pending second reviewer. See SECURITY.md and the tests for the available local evidence. |

## Controlled host comparison

The same generated fixture ran three times per build on the same host and JDK, using an in-memory preference double and a fixed 128–512 MB heap, after stopping the emulator. Values are medians in milliseconds. The small sample shows variation and does not establish a performance gain or loss on Android.

| Host operation | 0.6.3 | 0.7.0-rc.1 |
| --- | ---: | ---: |
| Encrypt and save diary | 334 | 239 |
| Resume with saved session | 235 | 210 |
| Verify reminder owner | 272 | 238 |
| Encrypt and decrypt backup | 859 | 967 |
| Validate and calculate 512 reminders | 40 | 34 |

The documented hardware checklist is the evidence gate for a final release. Same-signer installation and prior-format tests support an in-place update. Take an encrypted backup from the current version first. Use Android Update and keep the existing installation and its data. The prior score of 8/10 on 0.6.3 is retained as a reference, without assigning a final 0.7.0 score before the device and hosted evidence.

See [the test guide](TESTING.md), [architecture](ARCHITECTURE.md) and [backup format](BACKUP.md).
