# Optional cross-device sync

1. Create a Supabase project in your own account.
2. Run sync/setup.sql in its SQL editor.
3. Create an email/password account in Authentication (or enable email sign-up and create a user there). Confirm the email if required.
4. In Edit → Sync settings, enter the project HTTPS URL, public publishable/anon key, email and password. Never use a service-role or secret key.
5. Click Sync now on the first device, then sign in with the same account on the second device. A first-time divergent collection requires explicit selection. Later syncs compare local and remote content against the last common hash. If both changed, neither is overwritten automatically.
6. Repeat Sync now on either device to transfer changes. Sign-in tokens remain in memory, so a reload requires another sign-in.

No hosted service is required for local usage. Sync is on demand, not background or realtime. The database enforces per-account reads and atomic compare-and-swap writes. Imported photos are included with SHA-256 verification; bundled published photos and local preferences are not uploaded. Payloads are limited to approximately 19 MB in this first implementation. Export a ZIP backup before resolving conflicts. No revision history is exposed; undo/redo applies to edits made in the current window session, and is cleared on external refresh, restore/reset, or sync download.

The hosted database has not been provisioned or end-to-end tested. The SQL script and app must be verified against a real Supabase project before relying on it.
