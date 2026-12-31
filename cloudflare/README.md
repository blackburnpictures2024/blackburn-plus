# BLACKBURN+ signed playback
The Cloudflare Worker `blackburn-plus-playback` is deployed from the dashboard and its source is tracked in this directory. It has one production Stream binding named `STREAM`, no API token, and no secret Supabase key. The publishable Supabase key is intentionally public; the Worker forwards the viewer bearer to the account's Auth and REST APIs and relies on viewer RLS for catalogue entries.

- `GET /health` returns binding readiness only.
- `POST /playback` accepts an authenticated viewer and catalogue slug, verifies email confirmation, published/free status and the account's Stream host, then signs a four-hour non-download token. Retries issue a new token. No raw media URL fallback or response caching.
- The web app calls its same-origin `/api/playback` bridge, never places the viewer bearer in a URL, and accepts signed iframes only from the configured Stream host.
- Test locally with `node --test cloudflare/playback-worker.test.mjs` (mocked Auth, database and Stream). These are unit tests, not proof of real signed playback.

## Rollout and operating procedure
- The live pilot YOUR NEIGHBOURHOOD passed viewer playback before and after Require Signed URLs was enabled; its original watch and iframe URLs both returned HTTP 401.
- This release enables `REQUIRE_SIGNED_STREAM_FOR_ALL` in the web app. Deploy it before enabling Require Signed URLs on the other six existing published films. Verify every film's Cloudflare setting and representative raw URLs; test signed viewing once deployed.
- For every future full film: upload to BLACKBURN+'s Cloudflare Stream account, enable Require Signed URLs for the film in its Cloudflare settings, save, verify the old unsigned URL no longer works, then publish the title in BLACKBURN+'s admin catalogue. Keep trailers separate and public. Never use a full film as a public trailer.
- The Worker accepts only the configured customer Stream account and published free titles. A failure must not fall back to an unsigned link. Tokens can still be shared until they expire, and this is not DRM.
- Do not expose valid short-lived tokens in logs or screenshots. Keep the current viewer RLS policies and staff catalogue access in place. If signing fails, inspect Worker readiness, viewer authorization and the title's stored Stream ID before considering any rollback.
