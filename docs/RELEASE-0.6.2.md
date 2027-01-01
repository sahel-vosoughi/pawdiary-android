# PawDiary 0.6.2 release audit

## Baseline and scope

The public repository at commit 5a09456 was inspected locally. Its prior release source matches the distributed 0.6.1 source except for the repository README and ignore file. The baseline Java account, alarm and security checks and packaged browser security checks passed. The work was prepared locally. Repository settings, branches and published releases were left untouched.

The release addresses the profile, gallery, reminder text and Android task previews. The existing offline datastore, Java/WebView architecture, package ID and signing certificate remain suitable for an in-place beta. Assets and record validation stay modular. The gallery extends the existing bounded account format with optional fields. The first launch leaves older diary bytes alone. Future edits use the same save and rollback path. The new gallery fields require 0.6.2 when restoring the resulting backups.

## Findings and changes

| Issue or trade-off | Resolution and remaining risk |
| --- | --- |
| Generic alerts hid the action | Use the reminder category even with details disabled. The locked or different-account notification uses category-only text. An unlocked session defaults to detail. Android permission, notification and alarm policies still apply. |
| Recents preview blank | Removed the request to suppress the task preview. An unlocked device can show the last app screen in Recents. |
| Profile had little space for the cat | A dedicated profile module supplies the portrait, age, menu, gallery and expandable details. Both orientations of language layout were exercised in the host UI. TalkBack remains a device check. |
| Photos enlarge the local diary and backups | Reuse the bounded JPEG decoder and native import checks. Constrain the gallery to 24 photos per cat and fit within the existing 12,000,000-byte diary budget. Reject failed writes and preserve the last saved diary. Profile and gallery photos are separate. File removal and restore ask for confirmation. |
| Async gallery picker during account changes | Ignore stale accounts and bind the result to the cat that opened the picker. A cancellation leaves the gallery unchanged. Actual Android document providers and low-memory devices still need validation. |
| No automated remote check configuration | Included a read-only GitHub Actions workflow using a disposable signing key. The YAML and local commands were checked. Hosted runner execution and external dependency availability remain unverified. |

The checked configuration keeps Android 8 as the minimum and declares no Internet permission. The Activity serves an exact local asset list and requires the bridge capability. The release includes compatibility and authenticated round-trip tests for the existing encryption and backup formats. Full key lifecycle and memory behavior require Android device evidence. This review provides beta evidence and does not certify production security.

## Functional and build evidence

- Host Java suites cover old account records, remembered sessions, rollback, cancelled or damaged imports, reminder schedule reconstruction, timezone arithmetic and redacted text.
- Chromium loads the assets from the signed APK and exercises the native interface with test doubles. Coverage includes Persian and English profile flows, photo addition and cancellation, captions, backup restore and rejection, storage errors and alarm content. Older fixture APKs cover care calendar continuity from 0.3, purchases and totals from 0.5 and 0.6.1, and retention of old diary fields.
- Release validation uses apksigner, zipalign, package metadata and a second build from the distributed source with a byte comparison of DEX and resources. Source packaging excludes user records, credentials, SDK files, release keys and the signed APK.
- No code coverage percentage, live Android performance or physical-device result is claimed. Automated UI tests omit screenshot capture by default.

## Engineering scorecard

These are estimates against the supplied rubric. They measure the evidence in this review and should not be used as external certification.

| Area | Baseline | 0.6.2 | Basis and next evidence |
| --- | ---: | ---: | --- |
| Functionality and reliability | 8/10 | 9/10 | Host regressions and compatible update. Android delivery and real upgrade outstanding. |
| Maintainability | 7/10 | 8/10 | A profile module and existing save pathway. Main Activity and diary controller still have several responsibilities. |
| Architecture | 7/10 | 7/10 | Clear offline split with bounded JSON. Large diary performance needs measurement. |
| Security and privacy | 11/15 | 12/15 | Bounded photo handling, deliberate notification redaction and original guards. A full device review is pending. |
| Automated testing | 10/15 | 12/15 | New gallery and reminder cases plus upgrade fixtures. Android instrumentation and measured coverage remain open. |
| Build and dependencies | 8/10 | 9/10 | Same signing identity and source rebuild checks. Toolchain remains manually provisioned. |
| CI and repository | 3/10 | 5/10 | Read-only workflow prepared with disposable signing. No hosted run credited. |
| Documentation | 7/10 | 9/10 | Build, security, architecture and release records. |
| Accessibility, platform and performance | 2/5 | 3/5 | Localized controls and viewport checks. Physical hardware and assistive technology are pending. |
| Portfolio presentation | 3/5 | 4/5 | Evidence and release notes supplied. Public release and genuine device images remain pending. |
| **Total** | **66/100** | **78/100** | Host evidence supports this beta. Confidence is moderate for the local tests and limited for device behavior. |

## Android acceptance checks

1. On a test phone with 0.6.1, create or use a synthetic diary across two cats. Export a password-protected backup. Install 0.6.2 using Update. Verify the old account, remembered session, profile photo, dates, logs, expenses and external backup.
2. Add an Android picker image to the gallery, edit the caption, cancel a second picker and confirm another cat's gallery stays separate. Export and restore to a separate test installation. Confirm both the profile photo and gallery read back. Try a truncated backup and a write with low storage. Keep the original diary intact.
3. Schedule a meal, weight and medication alert. Verify text and target screens while unlocked. Check redaction when locked and when a different account is active. Test exact-alarm permissions, force-stop followed by a normal launch, reboot, timezone change and denied notifications.
4. In Arabic-script and English layouts, check clipping, image-picker handling, screen capture, Recents and TalkBack. Check on both an older supported Android device and a current one with its System WebView updated.

## Suggested commit sequence

- `feat(profile): add profile menu, gallery and cat details`
- `fix(android): show actionable reminders and system task previews`
- `test(release): verify gallery backup and upgrade paths`
- `ci(android): verify builds with a disposable signing key`

Release recommendation is a signed 0.6.2 beta for in-place upgrade. Before public distribution, run the device checklist, run CI on the authorized repository and verify licensing and distribution settings with the owner.
