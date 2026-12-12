# Windows desktop app

Bakugan Tracker packages the static dashboard with Tauri 2 and NSIS for Windows x64. Collection data, procedural artwork, fonts and Wishlist photos are included in the installation. The app does not need an internet connection for ordinary collection browsing.

## Install and update

**[Download Bakugan Tracker (.exe)](https://github.com/nmishra459/bakugan-tracker/releases/latest/download/Bakugan-Tracker-standard-x64-setup.exe)**

Use [GitHub Releases](https://github.com/nmishra459/bakugan-tracker/releases/latest), not temporary GitHub Actions artifacts, for the public installer. The standard installer installs for the current user and downloads WebView2 if required. The setup wizard uses the app's Pyrus artwork and matching icon.

The desktop footer shows the application name, version and **Check for updates**. Production builds check for updates after startup. When a newer version is found, choose **Update** or **Later**. The Update button is the consent to install; the signed update is downloaded and verified before Tauri launches the quiet per-user Windows installer, which restarts the application. The normal first-install wizard remains unchanged. Older installed versions still use their original updater mode for the upgrade that introduces this change. Offline checks fail gracefully; browsing still works. There is no background installation without the user's consent.

The latest EXE and update manifest are published together. A user of a legacy build without the updater must install a current release once to receive automatic updates.

### Windows trust and verification

Production installers and the installed executable are Authenticode-signed with a persistent self-signed certificate. This is not a publicly trusted code-signing identity. SmartScreen and publisher warnings can still appear, including on machines where the certificate has been locally trusted.

The release includes the public certificate (currently named `Bakugan-Tracker-Preview.cer`) and `SIGNATURES.txt`, which records the built commit, certificate thumbprint, certificate hash and installer SHA-256. Verify these against the corresponding release workflow and inspect the installer's Digital Signatures properties. Never install an arbitrary certificate or disable SmartScreen to circumvent trust checks. Owners who explicitly choose to trust their own verified certificate can use the Current User Root and Trusted Publishers stores; this is optional and affects that computer only.

Tauri updater signing is separate from Authenticode. The production application embeds the updater public key and verifies the signature of the downloaded installer. The updater private key is never distributed.

## Data and limitations

- Collection, Wishlist and Edit, universal search, filters, compact tiers, CSV export and PNG capture work offline.
- **Backup** exports JSON or ZIP with photos. Imported collection snapshots and preferences persist in the app's profile, separately from browser storage.
- Returning to published data restores the bundled snapshot and keeps preferences. An imported snapshot can hide later bundled updates until it is reset or replaced.
- Installation and updates retain the application identifier `com.nmishra.bakugan.collection`. Back up valuable local data before upgrading.
- Local collection and Wishlist editing are supported. Direct Google Sheets synchronization is unavailable; optional cross-device sync is documented in [SYNC.md](SYNC.md).
- Windows x64 is the supported distribution target; there are no published macOS or Linux packages.
- Only the standard EXE is published to the automatic release feed. The offline edition is available through the signed preview workflow and includes the WebView2 runtime.

## Development

On Windows, install Node.js 22, Rust, the Microsoft C++ build tools and WebView2. From the repository root:

```powershell
npm ci
npm run desktop:dev
npm run desktop:build
```

The installer is written to `src-tauri/target/release/bundle/nsis/`. Local development builds are not production-signed and do not enable the release updater.

`npm run desktop:prepare` stages the runtime and bundled data in `desktop-dist/`, including externally scoped dashboard scripts for desktop startup. `npm run desktop:icons` generates platform icons and native installer header/sidebar artwork from `src-tauri/app-icon.svg`. Neither command changes the web deployment.

## Release pipeline

| Workflow | Purpose |
|---|---|
| Collection checks | Unit and browser tests, dataset validation, performance measurements and pinned visual comparisons |
| Windows desktop installer | Ordinary Windows compilation and installer artifact; not the public distribution path |
| Signed Windows preview | Standard and offline installers using disposable certificates by default, or the protected persistent identity when explicitly requested |
| Desktop release candidate | Manual protected candidate with both signatures, or an ordinary isolated preview; never publishes |
| Desktop release | Tested main commit, persistent signing, verified installer and public GitHub Release |

The production workflow runs after successful Collection checks on a push to `main` (or a manual dispatch on main). It checks that the tested commit is still the current main tip and that a successful test run exists for that exact commit. Production builds and publication require the repository variable `BK_ENABLE_DESKTOP_RELEASES=true`.

The Windows job signs and verifies the installer and installed executable, performs a silent installation and in-place reinstall with a profile sentinel, and checks that the installed process survives startup. The release job verifies the manifest version, built commit and installer checksum before uploading the assets to a draft release and publishing it.

Production versions use semantic versioning from `package.json`. Run `node tools/version.cjs patch` (or `minor`, `major`) when preparing a release, then regenerate the offline manifest. The public `web/version.json` is generated from that value and checked by tests. Include the version bump and changelog entry in any change intended to ship as a desktop release. The release gate reports when a version is already published, skips it and rejects a downgrade; candidates use the same source version but are never published automatically. Keep the updater signing identity unchanged. The retrospective milestone history is in [CHANGELOG.md](../CHANGELOG.md).

Public release assets:

- `Bakugan-Tracker-standard-x64-setup.exe`
- `Bakugan-Tracker-standard-x64-setup.exe.sig`
- `latest.json`
- `SIGNATURES.txt`
- `Bakugan-Tracker-Preview.cer` (public certificate only)

The updater endpoint is `https://github.com/nmishra459/bakugan-tracker/releases/latest/download/latest.json`.

## Maintainer signing setup

These settings are already required by the production release workflow. Do not regenerate working signing identities for ordinary releases.

Keep GitHub environments `desktop-preview` (unprivileged preview builds), `desktop-signing-key` (protected release credentials) and `github-pages` (web deployment). Restrict the signing environment to reviewed branches, preferably main, and configure approval protection as appropriate.

| Environment secret | Purpose |
|---|---|
| `BAKUGAN_SIGNING_PFX` | Base64 of the encrypted Windows private-key PFX |
| `BAKUGAN_SIGNING_PASSWORD` | PFX password |
| `TAURI_SIGNING_PRIVATE_KEY` | Tauri updater private key contents |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | Updater key password |

| Environment variable | Purpose |
|---|---|
| `BAKUGAN_SIGNING_THUMBPRINT` | Expected public Windows certificate thumbprint |
| `BK_UPDATER_PUBLIC_KEY` | Tauri updater public key contents |

For initial provisioning only, generate a Windows signing identity locally using `powershell -NoProfile -File tools/new-signing-identity.ps1`. Generate the separate updater key with `npx.cmd --yes --package @tauri-apps/cli@2 tauri signer generate -w "$env:USERPROFILE\BakuganSigning\updater.key"`. Keep secure offline backups of both encrypted private keys and their passwords. Copy their contents directly into the protected environment secrets; never commit, publish or log private keys. Losing the updater key prevents existing installations from verifying releases signed by a replacement key.

To validate credential configuration without publishing, manually dispatch **Desktop release candidate** on a reviewed branch with `signed_candidate` checked. A normal preview uses a disposable Windows identity and no enabled updater. The signed candidate is a test artifact, not a public release.

## Verification

Run `node --test tests/*.test.cjs` and `python3 tools/update_data.py --check` before release. Browser tests require Playwright and Chromium. `tests/desktop.test.cjs` checks staged assets under the desktop content security policy, startup without external network access, and backup/restore flows. Visual and performance checks run in Collection checks. Pixel differences are advisory; capture failures, missing required UI, horizontal overflow, functional tests and data integrity failures remain blocking. Set `BK_VISUAL_STRICT=1` for a strict visual audit.

The Windows installer smoke test checks same-version reinstall retention using a profile sentinel, not the complete contents of IndexedDB or every possible cross-version migration. The initial production automatic upgrade has been tested manually. For significant updater, installer or storage changes, repeat an actual upgrade from a previous published build, check collection and preferences, and verify the app launches after updating.

## Windows desktop manual test checklist

Run on Windows with the installed app, not the browser version. Record the installer build/commit, Windows version, WebView2 version (if known), date and pass/fail for each step. Keep screenshots and exact error messages for failures.

- [ ] **Install.** Download the `bakugan-windows-installer` artifact from a successful Windows desktop installer run on `main`. Run the trusted downloaded .exe; note any SmartScreen or publisher warning and verify the installer according to the signing guidance above. Check that installation completes for the current user and the app launches from Start.
- [ ] **Offline launch.** Close the app, disconnect Wi-Fi/Ethernet, then open it again. Check Collection totals, Inventory and compact tiers, Wishlist photos and Cards, and Edit. Switch themes and views; verify the dashboard loads without a network connection.
- [ ] **JSON backup and restore.** Open Backup → JSON, locate the downloaded file and keep an untouched copy outside the app. In a separate copy, change one existing B2 value (dataset `priced`, column index 5) to a different valid price. Use Backup → Import to select the test JSON. Verify the preview shows one changed priced row and no additions/removals. Select Restore backup; check the changed value and totals, and that Backup reports local restored data. Confirm an invalid JSON file is rejected without changing the collection.
- [ ] **ZIP backup and restore.** With the test data still restored, select Backup → ZIP (+ photos). Locate the archive and confirm it contains `backup.json`, `photos.json` and photo files. Return to published data, then import the ZIP. Check the preview and photo count, restore it, and verify the changed value and Wishlist photos offline. Note any reported missing photos.
- [ ] **Close and reopen.** Close the app completely and reopen while offline. Confirm the restored value and photos persist. Use Backup → Return to published data and confirm the prompt. Check the original value and photos return; close and reopen again to verify the reset persists.
- [ ] **Uninstall.** Copy any backups you want to retain to a separate folder first. Uninstall using Windows Settings → Apps → Installed apps. Check the app no longer launches from Start, and record whether app data or backup files remain. Do not delete retained files unless you intend to.

Reconnect the network afterward. The test only changes a disposable local backup; the Google Sheet and public site must remain unchanged. A passing Chromium test or successful installer build does not count as a pass for this checklist.
