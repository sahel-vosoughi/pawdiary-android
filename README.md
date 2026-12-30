# PawDiary

![Version](https://img.shields.io/badge/version-0.6.1-blue)
![Platform](https://img.shields.io/badge/platform-Android-brightgreen)
![Language](https://img.shields.io/badge/language-Java-orange)
![Status](https://img.shields.io/badge/status-Beta-yellow)

## Overview

PawDiary is an independently developed, offline-first Android application designed to simplify daily cat care, health monitoring, and pet-related record management.

The application combines native Android functionality with a WebView-based interface, focusing on usability, local data protection, and bilingual accessibility.

## Key Features

- User registration and authentication
- Multiple cat profiles
- Daily food and medication tracking
- Meal planning and nutritional monitoring
- Weight tracking and visualization
- Scheduled reminders and notifications
- Interactive care calendar
- Veterinary records and expense tracking
- Pet shop purchase management
- Encrypted local backup and restoration
- Persian and English language support
- Solar Hijri and Gregorian calendars

## Technology Stack

| Technology | Purpose |
|---|---|
| Java | Native Android functionality |
| HTML5 & CSS3 | User interface |
| JavaScript | Application logic |
| Android WebView | Hybrid application interface |
| SharedPreferences & JSON | Local data persistence |
| Android Keystore | Device-local key protection |
| AES-256-GCM | Authenticated encryption |
| PBKDF2-HMAC-SHA256 | Password-based key derivation |
| Android AlarmManager | Scheduled reminders |
| Python & Playwright | Automated UI testing |
| Bash & Android SDK | Build automation |

## Application Architecture

PawDiary uses a hybrid architecture consisting of three main layers:

- **Presentation Layer:** HTML, CSS, and JavaScript.
- **Native Layer:** Java-based Android services, authentication, notifications, and file management.
- **Data Layer:** Local JSON-based persistence with encryption for sensitive records.

The application operates without Internet permission and does not require an external server.

## Security & Privacy

- AES-256-GCM encryption for account records
- PBKDF2-HMAC-SHA256 key derivation
- Android Keystore-backed session protection
- Password-protected encrypted backups
- Persistent authentication throttling
- Restricted WebView resource access
- Encrypted reminder schedules
- Account-level data isolation
- Backup structure and size validation
- Privacy-conscious notification defaults

Security design, limitations, and validation procedures are documented in [SECURITY.md](SECURITY.md).

## Project Structure

```text
PawDiary/
├── assets/              # Interface and application logic
├── res/                 # Android resources
├── src/                 # Native Java implementation
├── tests/               # Automated tests
├── docs/                # Technical documentation
├── AndroidManifest.xml  # Android configuration
├── build.sh             # Build automation
├── integrity.py         # Integrity-related tooling
├── smoke.py             # UI smoke tests
├── SECURITY.md          # Security documentation
└── README.md
```

## Build & Installation

### Requirements

- Android 8.0 or later
- JDK 17+
- Android SDK Platform 35
- Android Build Tools 35.0.0
- Python 3
- Bash and ZIP utilities

Configure the Android SDK and provide your own signing keystore and signing credentials.

Run:

```bash
bash build.sh
```

The generated application package is `PawDiary.apk` .

## Testing

The project includes automated tests covering:

- Account authentication and isolation
- Encryption and backup validation
- Session management
- Reminder scheduling
- WebView security controls
- User interface functionality
- Data migration and backward compatibility

Automated tests complement, but do not replace, physical Android device testing.

## Development Status

**Current version:** v0.6.1 — Functional Beta

PawDiary is under active development. The current version provides offline functionality with local data storage.

### Roadmap

- [x] Local account management
- [x] Cat profile management
- [x] Health and nutrition tracking
- [x] Scheduled reminders
- [x] Encrypted local backups
- [x] Bilingual interface
- [ ] Cloud synchronization
- [ ] Shared family access
- [ ] Account recovery
- [ ] Comprehensive device compatibility testing
- [ ] Google Play release

## Author

**Sahel Vosoughi**

Computer Engineering Student | Software Development

Independently designed and developed as a personal software engineering project.

[GitHub Profile](https://github.com/sahel-vosoughi)

---

*PawDiary is currently a beta application and is not intended to replace professional veterinary advice.*