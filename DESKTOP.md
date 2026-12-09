# Windows desktop app

The desktop app is the static site packaged with Tauri 2: the same dashboard, with the published collection data and every Wishlist photo built in, so it works with no connection.

## Install

Every push to `main` builds an installer in GitHub Actions (workflow "Windows desktop installer"). Download the `bakugan-windows-installer` artifact from the latest run and run the `.exe`. It installs for the current user only and includes the WebView2 runtime, so it does not need anything else.

The installer is not code-signed, so Windows SmartScreen will warn before running it ("More info" → "Run anyway").

## What it does

- Everything the public site does, offline: Collection, Wishlist and Edit tabs, search, compact tiers, PNG and CSV downloads.
- Backup and restore through the Backup button: JSON, or ZIP with photos. A restore stays in the app until you return to published data, and survives closing and reopening it.
- **Edit → Desktop backups → Save snapshot** writes a timestamped JSON backup to the app's own folder, `%LOCALAPPDATA%\com.nmishra.bakugan.collection\backups`. It never writes anywhere else.

## Limits

- The app holds the collection as it was when the installer was built. It does not read the Google Sheet; install a newer build to get newer data, or restore a backup.
- Data restored in the app and data restored in a browser are separate.
- Like the public site, it does not add or edit pieces.
- Windows only. There is no macOS or Linux build, no automatic updates and no code signing.

## How it is checked

- `tests/desktop.test.cjs` stages the app's files and runs them in Chromium under the app's own content security policy with all outside network access refused. It checks the staged files, loading with no policy violations or errors, the desktop snapshot command (stubbed), JSON and ZIP backup and restore through the dialog, photos and data surviving a reload, and returning to published data.
- The Windows workflow compiles the app and builds the installer.
- Not automated: running the installer and clicking through the installed app on Windows. Do that by hand after changes to `src-tauri/`, `standalone/` or the backup flow.

## Building locally

On Windows with Node 22, Rust and the Microsoft C++ build tools: `npm install`, then `npm run desktop:build`. The installer lands in `src-tauri/target/release/bundle/nsis/`. `npm run desktop:dev` opens the app without building an installer.
