# BLACKBURN+ viewer accounts — release checklist

Implemented: free email/password accounts with verification, reset flow, one editable named profile per account, My List, Continue Watching synced to Supabase, original welcome ident after password sign-in, prepared free-account requirement on full films (initial production rollout: optional accounts until live recovery testing passes). No payment processing. Public catalogue and promotional trailers remain visible. The staff role remains separate.

## Before publishing

- Stage 1: publish account pages on `blackburnplus.com` with `REQUIRE_VIEWER_ACCOUNT_FOR_PLAYBACK = false` in `app/lib/release.ts`. This retains guest playback while testing branded email callbacks on the real domain, not the private Vercel preview.
- Stage 2: after live recovery and signed-in playback are verified, set `REQUIRE_VIEWER_ACCOUNT_FOR_PLAYBACK = true`, deploy, and verify guest CTA and authenticated playback; only then apply the separate playback API migration.
- Supabase Authentication: enable email/password and public signups, require email confirmation, set minimum password length to at least eight; enable compromised-password checks if supported by your plan. Enable a production SMTP service with verified sender domain, sufficient email rate limit, and working confirmation/reset messages.
- Site URL `https://blackburnplus.com`. Exact redirect URLs `https://blackburnplus.com/account`, `https://blackburnplus.com/account?mode=reset`, and existing `https://blackburnplus.com/admin`. Temporary preview redirects only if needed; remove later.
- Test real non-team registration and verification; test login, save/remove list, play and seek film, close player, resume, password reset and logout. Test desktop/mobile Safari. Verify normal viewer cannot access staff data. No credentials should be shared in chat or committed.
- Apply `supabase/release/require_account_playback.sql` only immediately after Stage 2 (compulsory sign-in) is deployed and verified. Do not apply during Stage 1. Until then existing anonymous public film playback has to stay functional. The script must be applied as a new named migration; its file is not in the automatic migration directory because applying it early would interrupt the live site.
- Verify guest catalogue shows sign-in to watch; anonymous API cannot retrieve playback URLs. Verify signed-in free viewer can retrieve published/free streams. Existing Cloudflare video URLs may already be known or public; an application sign-in gate is not signed/CDN-protected playback. Configure Cloudflare signed playback before paid subscriptions.

## Database

The viewer migration is already applied. RLS tests ran in a transaction and were rolled back: own profile, watchlist, progress read/write, cross-account read/update/delete/insert refusal, and unauthenticated refusal. All seven original titles remain. Existing legacy tables are unchanged.

The new UI uses the Cloudflare Stream iframe SDK for throttled position writes, pause/close save, completion and startTime. Each viewer has one profile; household profiles, age gates, payments and signed stream access are future work.
