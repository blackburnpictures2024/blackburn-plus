# BLACKBURN+ signed playback
The Cloudflare Worker `blackburn-plus-playback` is deployed from the dashboard and its source is tracked in this directory. It has one production Stream binding named `STREAM`, no API token, and no secret Supabase key. The publishable Supabase key is intentionally public; the Worker forwards the viewer bearer to the account's Auth and REST APIs and relies on viewer RLS for catalogue entries.

- `GET /health` returns binding readiness only.
- `POST /playback` accepts an authenticated viewer and catalogue slug, verifies email confirmation, published/free status and the account's Stream host, then signs a four-hour non-download token. Retries issue a new token. No raw media URL fallback or response caching.
- The web app calls its same-origin `/api/playback` bridge, never places the viewer bearer in a URL, and accepts signed iframes only from the configured Stream host.
- Test locally with `node --test cloudflare/playback-worker.test.mjs` (mocked Auth, database and Stream). These are unit tests, not proof of real signed playback.

## Rollout
1. Deploy the Worker with the Stream binding in production. Confirm health HTTP 200 and unauthenticated POST HTTP 401.
2. Website is configured for pilot title YOUR NEIGHBOURHOOD only via `requiresSignedPlayback` in `app/lib/release.ts`. Test signed viewer playback on the deployed site BEFORE making the pilot private. Raw URLs remain accessible during the pilot.
3. Turn on Require Signed URLs only for that specific Cloudflare film; verify signed viewer playback and failure of the old raw link. Roll back the privacy checkbox if signed viewing fails.
4. After a successful live pilot, switch `REQUIRE_SIGNED_STREAM_FOR_ALL` on, verify playback on the website, then turn on Require Signed URLs for the other six published full films. Keep public trailers separate. For every future full film, enable Require Signed URLs at Cloudflare before publishing.
5. No direct video IDs should be usable after Cloudflare privacy is enabled. Tokens can still be shared until expiry, and this is not DRM. Do not expose valid tokens in logs or screenshots. Keep the current RLS policies and the admin catalogue access unchanged.
