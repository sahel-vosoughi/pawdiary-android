# PawDiary 0.6.3 engineering review

## Executive summary

This maintenance beta is based on the signed 0.6.2 source distribution. It fixes stale notification ownership and binds incomplete file operations to their originating account. The package name, Android 8 minimum, target API, release certificate, account ciphertext and backup format are unchanged. No database migration or runtime dependency was added. The separately checked public Git mirror was at 5a09456. No remote branch or release was changed.

## Findings and implemented fixes

| Finding | Severity or impact | Resolution |
| --- | --- | --- |
| Notifications trusted a standalone session.owner preference that could outlive a failed restore or Keystore operation. | High privacy impact confirmed in the old control flow | Retire the marker. Private alerts require an authenticated saved login and a matching authenticated diary. Revoke the previous login before replacing it. Recheck the verified envelope when posting. Clear older notifications on account transitions. |
| A pending export or staged restore lived in shared Activity fields. File results lacked the identity of their originating operation. | High potential data-integrity or privacy impact | Bind picker results and staged restore to their request and account generation. Make results single-use. Clear pending export and password buffers when finished or cancelled. |
| A profile photo used the selected cat when decoding finished. | Medium data-integrity impact | Capture the cat that opened the picker, as with the gallery. Discard the result if its cat is no longer in the loaded diary. |
| Renderer loss used WebView's default unhandled behavior. | Reliability | Finish the affected Activity and invalidate its bridge. Reopening can use the existing saved diary and login. |
| Startup could decrypt the reminder cache twice when catching up a due alarm. | Performance | Use one dispatch path and one cache read per refresh. Verify session ownership once per eligible batch. |
| Static and release-integrity validation were absent from CI. | Verification | Validate code syntax, XML and script hashes. Verify APK signature and alignment. Hosted workflow execution remains pending. |

## Security and architecture

The review covered account and session transitions, backup and photo handlers, native bridge and CSP, permissions, alarm delivery and deep links, JSON storage and build inputs. The platform AES-GCM providers, nonce generation, authenticated backup layout and password derivation are unchanged. Functional tests reject damaged files and wrong credentials and verify compatibility with earlier ciphertext. The packaged scripts remain trusted application code. The app has no Internet permission. Screen capture and system task previews remain available.

SavedLogin owns persisted session credentials. DocumentSession owns pending file requests. The Activity still adapts Android lifecycle, WebView, document providers and workers. The UI retains the existing modules and visual identity. SharedPreferences and portable file providers can report unavailable storage. If durable logout and independent key revocation both fail, PawDiary closes the local login, reports the failure and refuses switching while revocation fails. The host preference tests simulate storage faults. Disk durability on Android has yet to be measured.

## Test outcomes

| Check | Status and evidence |
| --- | --- |
| Source validation | Pass. Bash, JavaScript and Python syntax, Android XML and packaged script hashes. |
| Host Java | Pass. Old account and backup cases, 0.5.0 and 0.6.2 source migrations, date and alarm logic, Keystore and commit fault doubles, stale owner, account switching, cancelled and stale document requests. |
| Packaged UI | Pass. Chromium smoke and security checks, Persian and English flows, old APK fixtures, gallery and profile selection, rejected backup inputs, cancelled and failed writes. A profile regression switches cats before a picker result. The native bridge is simulated. |
| Signed Android APK | Pass. 0.6.3 with versionCode 9, same signing certificate as 0.6.2, verified signature and alignment. The second build from the source archive produced the same decompressed DEX and resources. |
| Hosted CI | Configuration reviewed locally. GitHub Actions has not run during this task. |
| Real Android | Pending. No attached device or configured emulator was available. See the commands and acceptance checklist in [TESTING.md](TESTING.md). |

## Host performance sample

Three runs processed a 7,196,796-byte synthetic diary with eight cats, 2,400 diary days, 48 generated JPEGs and 512 alerts. The JDK used in-memory test storage. These are neither Android rendering nor Android I/O measurements.

| Operation | Observed host range |
| --- | --- |
| Encrypt and write the large diary | 219–341 ms |
| Restore the saved session with the large diary | 152–273 ms |
| Verify the reminder owner and authenticate the diary | 139–200 ms |
| Encrypt and decrypt a separate backup | 862–993 ms |
| Validate the alert projection and calculate 512 next times | 23–124 ms |

Owner verification adds work to due reminders. It runs once per eligible batch in a worker. Whole-diary JSON replacement remains a scale trade-off. Measure cold startup, memory and alarm delivery on Android before setting thresholds or proposing another datastore. No code coverage percentage was measured.

## Changed files

| Files | Reason |
| --- | --- |
| AndroidManifest.xml | Increase versionName and versionCode. |
| src/Accounts.java, src/SavedLogin.java, src/Reminder.java | Verify ownership, revoke old logins and share the dispatch path. |
| src/Main.java, src/DocumentSession.java, src/Guard.java | Bind file callbacks to account and request, handle renderer exit and clear temporary buffers. |
| assets/profile.js, assets/app.js, assets/index.html | Capture the originating cat and update pinned script hashes. |
| tests/SessionIsolationTest.java, tests/StressTest.java, tests/SecurityTest.java, tests/run-java.sh | Add fault and stress checks and clean the Java test build directory. |
| smoke.py, tests/web_security.py, tests/shop.py | Picker and profile regressions and runner timeout adjustments. |
| integrity.py, scripts/check-static.sh, .github/workflows/verify.yml | Check-only hashing, source validation and build integrity. |
| README.md, SECURITY.md, CHANGELOG.md, docs/ | Versioned installation, architecture, backup, test and release documentation. |

## Engineering score

This estimate uses the supplied rubric. Device and hosted checks have no passing credit.

| Area | Weight | Score out of 10 |
| --- | ---: | ---: |
| Security | 20% | 8.5 |
| Architecture | 15% | 8.0 |
| Reliability and data integrity | 15% | 8.5 |
| Android engineering | 10% | 7.0 |
| Testing and QA | 15% | 8.0 |
| Performance | 10% | 6.5 |
| UX and accessibility | 5% | 7.5 |
| Documentation and release quality | 10% | 9.0 |
| **Weighted result** | **100%** | **8.0** |

Keep 0.6.3 as a signed beta. Test a real in-place update, protected notifications, provider interruption, TalkBack and gallery recovery on a test installation before public release. Export an encrypted backup before updating with Android Update and keep the existing installation and data.
