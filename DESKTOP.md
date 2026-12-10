# Windows desktop app

The desktop app is the static site packaged with Tauri 2: the same dashboard, with the published collection data and every Wishlist photo built in, so it works with no connection.

## Install

Every push to `main` builds an installer in GitHub Actions (workflow "Windows desktop installer"). Download the `bakugan-windows-installer` artifact from the latest run and run the `.exe`. It installs for the current user only and includes the WebView2 runtime, so it does not need anything else.

The installer is not code-signed, so Windows SmartScreen will warn before running it ("More info" → "Run anyway").

## What it does

- Everything the public site does, offline: Collection, Wishlist and Edit tabs, search, compact tiers, PNG and CSV downloads.
- Backup and restore through the Backup button: JSON, or ZIP with photos. A restore stays in the app until you return to published data, and survives closing and reopening it.

## Limits

- The app holds the collection as it was when the installer was built. It does not read the Google Sheet; install a newer build to get newer data, or restore a backup.
- Data restored in the app and data restored in a browser are separate.
- Like the public site, it does not add or edit pieces.
- Windows only. There is no macOS or Linux build, no automatic updates and no code signing.

## How it is checked

- `tests/desktop.test.cjs` stages the app's files and runs them in Chromium under the app's own content security policy with all outside network access refused. It checks the staged files, loading with no policy violations or errors, JSON and ZIP backup and restore through the dialog, photos and data surviving a reload, and returning to published data.
- The Windows workflow compiles the app and builds the installer.
- Not automated: running the installer and clicking through the installed app on Windows. Do that by hand after changes to `src-tauri/`, `standalone/` or the backup flow.

## Building locally

On Windows with Node 22, Rust and the Microsoft C++ build tools: `npm install`, then `npm run desktop:build`. The installer lands in `src-tauri/target/release/bundle/nsis/`. `npm run desktop:dev` opens the app without building an installer.

## Signed preview (experimental)

The separate Signed Windows preview workflow (on `desktop-signing`) uses native Windows PowerShell with bounded job and signing-step timeouts and explicit progress logs. It creates a non-exportable self-signed code-signing certificate on a disposable Windows runner, signs the app and NSIS installer through Tauri, verifies both signatures, and uploads the installer, public CER and signature report. It never uploads or commits a private key. The regular Windows workflow remains unchanged.

For personal testing only: download the artifact from the successful run, compare the public certificate thumbprint and installer hash with SIGNATURES.txt and the workflow log, and inspect the installer's Digital Signatures tab. If you choose to trust this exact certificate on your PC, import the public CER into Current User Trusted Root Certification Authorities and Trusted Publishers. Do not trust arbitrary certificates from other sources. Self-signing does not establish public publisher trust or guarantee SmartScreen reputation. The private key is discarded; each preview build has a different certificate, so trust does not carry over to subsequent builds. A persistent signing identity requires a separately controlled key; do not use preview certificates as production signing keys.

The preview uses the display name **Bakugan Tracker** and retains the existing application identifier `com.nmishra.bakugan.collection` to preserve application data. The executable and NSIS installer must both pass signature validation before artifacts are published. The original unsigned workflow remains separate.

Signed preview verification checks the installer before executing it, then silently installs it into a temporary directory on the disposable Windows runner and verifies the installed executable against the same certificate. The unbundled executable in the build directory is reported separately because it may be restored by the bundler. A short startup process check is not a substitute for manually inspecting the WebView on Windows.

## Installer editions

Signed preview builds now offer two separate artifacts. Standard downloads the Microsoft WebView2 bootstrapper only if needed; offline includes the runtime installer. Both contain the same collection and work offline after installation. Each runner has its own ephemeral certificate: use the CER and signature report belonging to the exact edition downloaded. The NSIS installer uses the generated Pyrus icon. The wizard still uses the standard NSIS layout.

The Windows signed workflow also reinstalls the same version in place and verifies a unique sentinel in the existing application data directory survives, then rechecks the installed signature. This is an installer-level retention smoke test, not a cross-version migration or a real collection restore test; the browser-based backup tests cover the latter storage flows separately.

## Branded installer and persistent identity

The installer uses generated Pyrus artwork in the native NSIS welcome, finish and header panels. It retains the standard native NSIS controls and installation behavior; it is not a custom installer engine.

For a reusable self-signed identity, run `powershell -NoProfile -File tools/new-signing-identity.ps1` locally on Windows. Back up the encrypted PFX outside the repository. In GitHub Settings > Environments, create `desktop-signing-key`, restrict deployment branches to the reviewed signing branch (or main after approval), and require an approval gate where available. Set environment secrets `BAKUGAN_SIGNING_PFX` (base64 of the encrypted PFX) and `BAKUGAN_SIGNING_PASSWORD` (its password), plus environment variable `BAKUGAN_SIGNING_THUMBPRINT` (the public thumbprint). To copy the encoded PFX locally without printing it, run `[Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $env:USERPROFILE 'BakuganSigning\Bakugan-Tracker.pfx'))) | Set-Clipboard` and paste only into the GitHub secret field; clear the clipboard afterward. Never paste private key material into a chat or commit it. Manually dispatch Signed Windows preview with `persistent` checked. Missing credentials fail closed; normal pushes still use disposable identities. Persistent builds reuse the same certificate across editions and releases, but do not confer public Windows trust. Trust the verified public certificate only on your own test PC if desired. Do not configure credentials for unreviewed branches.

## Automatic updates (development branch)

The packaged application includes a desktop-only update control and native Tauri updater commands. Release builds must explicitly enable the updater at compile time and embed a separately managed Tauri updater public key and fixed HTTPS endpoint. Ordinary preview builds do not fetch or install updates. The updater uses Tauri's signature verification and requires explicit user consent before installing. The Windows signing certificate is separate from the updater signing key. Do not publish update manifests or enable the updater until release signing and upgrade testing are complete.

The Desktop release candidate workflow builds an isolated standard installer on the development branch, without publishing a release. Protected manually dispatched candidates additionally require `TAURI_SIGNING_PRIVATE_KEY`, `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` and public variable `BK_UPDATER_PUBLIC_KEY`, all configured in the protected signing environment. Generate the separate updater key locally with the Tauri CLI signer. Never commit or upload its private key. The candidate build emits the signed EXE, its updater signature and a GitHub Releases manifest. Release publication is intentionally not enabled yet; the version scheme and upgrade tests must be validated before using it for production.

The production Desktop release workflow is gated on successful Collection checks for the exact current main commit. It builds on a protected Windows environment and publishes only verified artifacts, using a draft release before making it public. Set repository variable `BK_ENABLE_DESKTOP_RELEASES` to `true` only after end-to-end testing and key provisioning. Until then publication is disabled. Production versions use a separate monotonically increasing patch range starting above 1000; do not reset the workflow run counter or publish higher test versions to the production feed.
