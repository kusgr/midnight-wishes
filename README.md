# Midnight Wishes

Use Node 26 and npm ci, then npm run build and npm start. Open http://127.0.0.1:3000. PORT changes the listener. This is a single-host app with a same-origin API. Do not serve the repository as a static site.

The server applies migration.sql on startup. DB_FILE defaults to midnight.sqlite. Use a protected persistent volume and encrypted backups. The database holds phone numbers, bearer share URLs (so owners can copy them again), messages, world choices and any legacy inline media. New wishes use bundled artwork and have no upload or recording controls. Creator codes and session IDs are hashed. The public_wishes view applies the event timestamp in SQLite. Only the server should have database access. Save a published wish as a draft to revoke its token. Publishing again issues a fresh one.

For public use, configure PUBLIC_ORIGIN to the exact HTTPS origin without a trailing slash and reverse proxy to the loopback listener. Use a synchronized system clock. Set proxy upload limits for the 64 KB JSON maximum. Disable URL logging for private links. Configure per-client edge rate limits before proxying, since the application sees the proxy as one address. Provide storage quotas, review local privacy and retention requirements, and validate media codecs and resource use before opening registration to the public. Phone verification and recovery are unavailable. Local links cannot reach recipients on other devices.

Run npm test after building, on Windows with Edge installed and port 3418 available. Tests use fresh test-*.sqlite files and change only their event dates. No production campaign edits are needed.

## Visual comparison

Compared design.png (scaled concept.png) and render.png at a 1586 × 992 source viewport, plus mobile.png at 390 × 844. The header, two-line serif headline, champagne CTA, open countdown and indigo fireworks composition follow the concept. Moved the year higher and reduced mobile wordmark size to keep the access control in view. Live numerals, separate sky illustration and a smaller button differ from the mockup. The supporting lines use the requested copy. No additional above-fold text. Mobile hides the two section anchors and wraps the headline. Recipient tests also use 375 × 750.

