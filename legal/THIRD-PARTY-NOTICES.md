# Third-party notices

The proprietary [personal use license](../LICENSE) applies only to original, copyrightable software and other covered contributions owned by the developer. All bundled and user-uploaded photographs, including Wishlist and card photographs, are explicitly excluded. Third-party rights and licenses are not restricted by it.

## Bundled web assets

| Component | License | Included notice |
| --- | --- | --- |
| D3.js 7.9.0 | ISC | [vendor/LICENSE-d3.txt](https://github.com/nmishra459/bakugan-tracker/blob/main/web/vendor/LICENSE-d3.txt) |
| html-to-image | MIT | [dashboard/LICENSE-html-to-image.txt](https://github.com/nmishra459/bakugan-tracker/blob/main/web/dashboard/LICENSE-html-to-image.txt) |
| Chakra Petch | SIL Open Font License 1.1 | [dashboard/fonts/OFL-ChakraPetch.txt](https://github.com/nmishra459/bakugan-tracker/blob/main/web/dashboard/fonts/OFL-ChakraPetch.txt) |
| Russo One | SIL Open Font License 1.1 | [dashboard/fonts/OFL-RussoOne.txt](https://github.com/nmishra459/bakugan-tracker/blob/main/web/dashboard/fonts/OFL-RussoOne.txt) |

## Native Windows application

Direct native dependencies declared in the Cargo manifests include [Tauri](https://github.com/tauri-apps/tauri), its updater and build tooling, [serde_json](https://github.com/serde-rs/json), [rusqlite](https://github.com/rusqlite/rusqlite), [SQLite](https://www.sqlite.org/copyright.html) and [sha2](https://github.com/RustCrypto/hashes). Tauri, serde_json and sha2 are generally offered under MIT or Apache-2.0; rusqlite is MIT; SQLite is dedicated to the public domain. Their respective upstream terms apply.

Windows builds generate `native-notices.txt` from Cargo's resolved target dependency graph and include it in the application and release artifacts. The report lists package versions, declared licenses, and available upstream license/notice texts, with explicit review flags for missing metadata or texts. The desktop License dialog exposes the report. This is an automated inventory, not legal clearance: review flagged dependencies, upstream obligations, vendored native code, installer components and WebView2 terms before broader distribution.

Development-only dependencies and tools are governed by their own licenses; they are not covered by the proprietary terms.

## Franchise and user content

Bakugan and related names, marks and designs belong to their respective rights holders. Bakugan Tracker is an unofficial fan project and is not affiliated with, sponsored by or endorsed by those rights holders. Bundled photos and other third-party content are not relicensed by this project. Users retain their rights in their own content. The provenance and distribution rights of bundled third-party images must be reviewed before public distribution.

The current photo inventory is recorded in [PHOTO-RIGHTS.csv](PHOTO-RIGHTS.csv). Each row starts as unverified unless documentary evidence is supplied. Image provenance and distribution permissions are separate from the core software license; this inventory does not grant permission to redistribute any photograph. Resolve rights for public distribution independently, obtaining permission or replacing/removing images where necessary. Review any franchise rights separately.
