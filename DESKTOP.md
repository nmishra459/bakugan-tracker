# Windows desktop application (experimental)

Tauri 2 wraps the existing static frontend, including all published collection data and Wishlist photos. Run `npm install` and `npm run desktop:build` on Windows with Rust and Microsoft C++ build tools installed. The build stages runtime files, generates application icons from favicon.svg, and builds an NSIS installer with the offline WebView2 installer included.

GitHub Actions uploads the executable as bakugan-windows-installer. This initial installer is unsigned and may trigger SmartScreen. Edit → Desktop backups saves a timestamped JSON snapshot to app-local data. Existing ZIP backup functionality is still available in the frontend for imported photographs; desktop webview import/export needs testing. Browser and desktop storage are separate. Native editing, SQLite, automatic backups, synchronization and macOS packaging are not implemented yet.

Development: npm run desktop:dev.
