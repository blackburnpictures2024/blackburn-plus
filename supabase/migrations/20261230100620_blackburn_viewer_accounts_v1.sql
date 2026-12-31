-- Add private viewer data without changing the existing catalogue or staff roles.
create table public.bb_viewer_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
 display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table public.bb_watchlist (
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 slug text not null references public.bb_titles(slug) on delete cascade,
 added_at timestamptz not null default now(),
 primary key(user_id,slug)
);
create index bb_watchlist_user_added_idx on public.bb_watchlist(user_id,added_at desc);
create index bb_watchlist_slug_idx on public.bb_watchlist(slug);
create table public.bb_view_progress (
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 slug text not null references public.bb_titles(slug) on delete cascade,
 position_seconds integer not null check (position_seconds >= 0),
 duration_seconds integer not null check (duration_seconds between 1 and 86400 and position_seconds <= duration_seconds),
 completed boolean not null default false,
 updated_at timestamptz not null default now(),
 primary key(user_id,slug)
);
create index bb_progress_user_recent_idx on public.bb_view_progress(user_id,updated_at desc) where not completed;
create index bb_progress_slug_idx on public.bb_view_progress(slug);
alter table public.bb_viewer_profiles enable row level security;
alter table public.bb_watchlist enable row level security;
alter table public.bb_view_progress enable row level security;
revoke all on public.bb_viewer_profiles,public.bb_watchlist,public.bb_view_progress from public,anon,authenticated;
grant select,insert,update on public.bb_viewer_profiles to authenticated;
grant select,insert,delete on public.bb_watchlist to authenticated;
grant select,insert,update,delete on public.bb_view_progress to authenticated;
create policy bb_profile_select on public.bb_viewer_profiles for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy bb_profile_insert on public.bb_viewer_profiles for insert to authenticated with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy bb_profile_update on public.bb_viewer_profiles for update to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true') with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy bb_list_select on public.bb_watchlist for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy bb_list_insert on public.bb_watchlist for insert to authenticated with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true' and exists(select 1 from public.bb_titles t where t.slug=bb_watchlist.slug and t.status in ('published','coming_soon')));
create policy bb_list_delete on public.bb_watchlist for delete to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy bb_progress_select on public.bb_view_progress for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy bb_progress_insert on public.bb_view_progress for insert to authenticated with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true' and exists(select 1 from public.bb_titles t where t.slug=bb_view_progress.slug and t.status='published' and t.is_free));
create policy bb_progress_update on public.bb_view_progress for update to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true') with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true' and exists(select 1 from public.bb_titles t where t.slug=bb_view_progress.slug and t.status='published' and t.is_free));
create policy bb_progress_delete on public.bb_view_progress for delete to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
