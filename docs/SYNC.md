# Optional cross-device sync

1. Create a Supabase project in your own account.
2. Run sync/setup.sql in its SQL editor.
3. Create an email/password account in Authentication (or enable email sign-up and create a user there). Confirm the email if required.
4. In Edit → Sync settings, enter the project HTTPS URL, public publishable/anon key, email and password. Never use a service-role or secret key.
5. Click Sync now on the first device, then sign in with the same account on the second device. A first-time divergent collection requires explicit selection. Later syncs compare local and remote content against the last common hash. If both changed, neither is overwritten automatically.
6. Repeat Sync now on either device to transfer changes. Your login is restored after reopening the web app or Windows application. Expiring access tokens are refreshed on demand before collection requests. Sign out to forget the session.

No hosted service is required for local usage. Sync is on demand, not background or realtime. The database enforces per-account reads and atomic compare-and-swap writes. Imported photos are included with SHA-256 verification; bundled published photos and local preferences are not uploaded. Payloads are limited to approximately 19 MB in this first implementation. Export a ZIP backup before resolving conflicts. No revision history is exposed; undo/redo applies to edits made in the current window session, and is cleared on external refresh, restore/reset, or sync download.

`tests/sync-sql.test.cjs` runs `sync/setup.sql` in Postgres (PGlite) with Supabase's roles and `auth.uid()` stood in, and checks per-account isolation, that the table can only be changed through the write function, and that stale writes are refused. `tests/sync-browser.test.cjs` syncs two browser profiles through a stand-in for the Supabase endpoints: upload, a first-time choice, changes in either direction, a conflict resolved by an explicit choice, and a write that loses a race. Neither has been run against a hosted Supabase project; do one round trip with a test account before relying on it.

## Session storage

The web app saves the project URL, public key, account identifier, email and access/refresh tokens in its browser profile (localStorage). These are readable by scripts on the same origin, so use a trusted browser and avoid shared profiles. The Windows app stores the same session in a separate file encrypted with Windows DPAPI for the current Windows user; there is no plaintext desktop fallback. Passwords are never saved. Sessions are not exported in collection backups or uploaded with collection sync.

Tabs coordinate authentication and collection sync via Web Locks to avoid racing refresh-token rotation. If persistent storage or Web Locks are unavailable, sign-in is window-only or reports a storage failure. An offline startup retains the saved account; a network failure during sync does not clear it. A rejected refresh token requires sign-in again. Signing out clears the local session first and attempts server revocation for the current session only; an offline sign-out cannot guarantee server revocation. Other device sessions are not intentionally revoked. Collection sync remains manual.

### G-Power schema compatibility

The G-Power column is appended to B1, B2 and BakuTech snapshots. New clients migrate older snapshots on read. Update every device before synchronizing a collection containing this column; older clients may reject the newer snapshot. The first sync following an upgrade may require explicit conflict resolution because the content hash changes. Export a backup first. Do not use a stale device to overwrite a newer collection.

The Support snapshot also appends a G-Power column. Older support snapshots and legacy Diecast backups migrate by appending a blank marking; sync all clients on the updated release before editing or restoring.
