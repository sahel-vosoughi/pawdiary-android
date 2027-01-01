# Android architecture

PawDiary is an offline Android beta. Main coordinates Activity state, the native document picker and the bridge. DiaryWebView configures packaged resource loading, navigation and renderer callbacks. DocumentImages owns bounded photo decoding and JPEG output. The WebView loads only packaged files through the local HTTPS origin. Guard checks native requests and bounded JSON. The HTML pins its JavaScript by content hash. The JavaScript modules own the interface, calendar, purchases, meal schedule and profile. Profile uses the same account save operation as the rest of the diary.

Accounts encrypts each diary under the original account format. AndroidVault uses separate Keystore aliases for the remembered login and reminder cache. Reminder derives schedules from saved diary data and delegates delivery to AlarmManager. Backup authenticates a portable file with a separate password. Preferences and the diary remain local and have no server recovery.

Version 0.6.2 adds optional gallery, microchip and alert display fields to paw1. It reads old records and writes no gallery migration on launch. Gallery photos share the account and backup limits. Retaining the existing format keeps installed accounts and old exports readable and avoids a database migration. The practical trade-off is rewriting the bounded document when records change, including when a photo is added. Measure device performance with a large synthetic diary before increasing the limit or choosing a separate image store.

DocumentSession associates each picker result and staged restore with the account generation and request identity. Profile stores the cat that started an image pick. Only the Android UI thread receives picker results and launches UI work. Image decoding and backup operations run in background workers. The native bridge restricts its own calls to the packaged page and checks the current account generation for asynchronous results. Template validation, CSP and bounded inputs reduce WebView exposure. The packaged main script remains trusted application code.

SavedLogin preserves the existing authenticated session envelope. It revokes an old login before replacing it and ignores the legacy plaintext owner marker. Reminder verifies the saved session against the encrypted account once per unlocked delivery batch, then checks the same envelope again under the session lock before posting each notification. Missing proof, a locked device or a different account receives category-level text. Android user settings determine lock-screen notification visibility. The app uses normal Android screenshots and task previews.


## Main paths

```mermaid
flowchart LR
  UI["Packaged UI"] -->|Validated bridge calls| A["Main Activity"]
  W["DiaryWebView"] -->|Local asset responses| UI
  A -->|Authenticate and persist| S["Accounts and SavedLogin"]
  A -->|Pick and validate| D["DocumentSession and DocumentImages"]
  A -->|Project saved alerts| R["Reminder and AlarmTime"]
  S -->|Encrypted records and remembered session| P["Local preferences and Android Keystore"]
  D -->|Separate password and authentication| B["Portable backup"]
  R -->|The next valid due time| M["Android AlarmManager"]
```

The optional preview protection is stored on the device, outside the portable diary. Reminder stores the time zone alongside its next cutoff. A broadcast from an outdated zone or a scheduling transition can rearm alarms without treating the old cutoff as a valid delivery window.
