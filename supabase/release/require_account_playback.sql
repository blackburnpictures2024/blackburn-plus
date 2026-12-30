-- Run AFTER the viewer-account frontend and email verification are live.
alter policy bb_playback_public_free on public.bb_playback to authenticated using (coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true' and exists(select 1 from public.bb_titles t where t.slug=bb_playback.slug and t.status='published' and t.is_free));
revoke select on public.bb_playback from anon;
-- Rollback if needed: grant select on public.bb_playback to anon; alter policy bb_playback_public_free on public.bb_playback to anon,authenticated using (exists(select 1 from public.bb_titles t where t.slug=bb_playback.slug and t.status='published' and t.is_free));
