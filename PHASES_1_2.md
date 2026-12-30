# BLACKBURN PLUS — catalogue and staff administration

## Public experience
- Existing, licensed artwork, logo and platform trailer are used. No generated images or invented cast/crew information.
- Film pages use stable /film/[slug] routes, with metadata, playback and trailers where supplied. Search and category views share the same Supabase-backed catalogue.
- The seven existing titles and original Cloudflare Stream iframe URLs are imported unchanged. The earlier in-site playback fix remains.
- The R49 membership information is preserved, but simulated trial activation is removed. Payments and new viewer account registration are not implemented here.

## Database
The existing Films, subscriptions and watch_history tables remain untouched. Two migration files record the additive catalogue schema and public-artwork storage bucket already applied to the BLACKBUN PLUS project.
- bb_titles: public metadata, publishing status, detail fields and catalogue order.
- bb_playback: separate playback location. Public readers only see free, published sources. Staff can see all sources.
- bb_admins: approval by a trusted database administrator, keyed by the Supabase Auth user UUID. No self-promotion or role creation from the browser.
- bb_save_title: atomic save function with SECURITY INVOKER and RLS.
- blackburn-artwork: public poster/still delivery, approved staff-only insert, JPG/PNG/WebP/AVIF, limit 10 MB; no public listing or deletion granted here.
- Browser client uses the verified modern publishable API key only. A paired NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY can override the public project configuration for another environment.

## Staff access
Invite the approved account through Supabase Authentication. After the user has confirmed the email, verify the account UUID and insert only that UUID into bb_admins from an authorised database administration session. Do not grant membership based solely on client input or editable user metadata. Staff can then use /admin to sign in, add/edit a record, upload public artwork, configure Cloudflare movie/trailer IDs, and save/publish/archive records. Confirm the site's /admin redirect is on the Supabase Auth redirect allowlist before using email login links.

## Verification
- SQL policy checks in supabase/tests/catalogue_rls.sql execute in a rollback-only database transaction. They test grants, public metadata visibility, hidden paid/draft streams and denial of an unapproved authenticated save.
- Production must not be merged until the preview builds and the owner has reviewed the new experience. Test approved staff sign-in and a draft save before publishing new material.
- New viewer registration, payment activation, episode-specific records, entitlement verification, signed Cloudflare playback, watch history and analytics remain later phases. Existing public Cloudflare links are not made private by marking a title PLUS or archived; configure signed playback before monetisation.
