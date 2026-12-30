-- Additive BLACKBURN+ catalogue v1. Existing Films, subscriptions and watch_history are untouched.
create table public.bb_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table public.bb_titles (
  slug text primary key check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 100),
  title text not null check(char_length(btrim(title)) between 1 and 250),
  collection text not null check(collection in ('original','festival','independent')),
  kind text not null check(kind in ('film','feature','short','series','documentary','podcast','reality','animation')),
  year integer check(year between 1888 and 2100),
  synopsis text not null default '',
  thumbnail text not null default '',
  backdrop text not null default '',
  director text not null default '',
  "cast" text not null default '',
  runtime_minutes integer check(runtime_minutes between 1 and 1440),
  age_rating text not null default '',
  language text not null default '',
  subtitle_languages text not null default '',
  trailer_url text not null default '' check(trailer_url = '' or trailer_url ~ '^https://customer-[a-z0-9]+[.]cloudflarestream[.]com/[a-f0-9]{32}/iframe$'),
  is_free boolean not null default true,
  status text not null default 'draft' check(status in ('draft','published','coming_soon','archived')),
  featured boolean not null default false,
  display_order integer not null default 100 check(display_order between 0 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bb_titles_public_art check(status not in ('published','coming_soon') or thumbnail <> '')
);
create index bb_titles_public_order_idx on public.bb_titles (status,display_order,title);
create table public.bb_playback (
  slug text primary key references public.bb_titles(slug) on delete cascade,
  stream_url text not null default '' check(stream_url = '' or stream_url ~ '^https://customer-[a-z0-9]+[.]cloudflarestream[.]com/[a-f0-9]{32}/iframe$')
);

alter table public.bb_admins enable row level security;
alter table public.bb_titles enable row level security;
alter table public.bb_playback enable row level security;
revoke all on table public.bb_admins,public.bb_titles,public.bb_playback from public, anon, authenticated;
grant select on public.bb_admins to authenticated;
grant select on public.bb_titles,public.bb_playback to anon,authenticated;
grant insert,update on public.bb_titles,public.bb_playback to authenticated;
-- Only a trusted database administrator can create a membership in bb_admins.
create policy bb_admin_own_membership on public.bb_admins for select to authenticated using ((select auth.uid())=user_id);
create policy bb_titles_public_read on public.bb_titles for select to anon,authenticated using (status in ('published','coming_soon'));
create policy bb_titles_staff_read on public.bb_titles for select to authenticated using (exists (select 1 from public.bb_admins a where a.user_id=(select auth.uid())));
create policy bb_titles_staff_insert on public.bb_titles for insert to authenticated with check (exists (select 1 from public.bb_admins a where a.user_id=(select auth.uid())));
create policy bb_titles_staff_update on public.bb_titles for update to authenticated using (exists (select 1 from public.bb_admins a where a.user_id=(select auth.uid()))) with check (exists (select 1 from public.bb_admins a where a.user_id=(select auth.uid())));
create policy bb_playback_public_free on public.bb_playback for select to anon,authenticated using (exists (select 1 from public.bb_titles t where t.slug=bb_playback.slug and t.status='published' and t.is_free));
create policy bb_playback_staff_read on public.bb_playback for select to authenticated using (exists (select 1 from public.bb_admins a where a.user_id=(select auth.uid())));
create policy bb_playback_staff_insert on public.bb_playback for insert to authenticated with check (exists (select 1 from public.bb_admins a where a.user_id=(select auth.uid())));
create policy bb_playback_staff_update on public.bb_playback for update to authenticated using (exists (select 1 from public.bb_admins a where a.user_id=(select auth.uid()))) with check (exists (select 1 from public.bb_admins a where a.user_id=(select auth.uid())));

-- SECURITY INVOKER: role grants and RLS continue to apply inside the function.
-- Saving both rows is atomic. Archiving keeps records instead of deleting them.
create function public.bb_save_title(p_title jsonb,p_stream_url text) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  s text := p_title->>'slug';
  v_status text := p_title->>'status';
  v_free boolean := coalesce((p_title->>'is_free')::boolean,true);
begin
  if not exists(select 1 from public.bb_admins a where a.user_id=(select auth.uid())) then
    raise exception 'Catalogue administrator access required' using errcode='42501';
  end if;
  if v_status='published' and v_free and coalesce(p_stream_url,'')='' then
    raise exception 'A published free film requires a Cloudflare Stream source';
  end if;
  insert into public.bb_titles(slug,title,collection,kind,year,synopsis,thumbnail,backdrop,director,"cast",runtime_minutes,age_rating,language,subtitle_languages,trailer_url,is_free,status,featured,display_order,updated_at)
  values(s,btrim(p_title->>'title'),p_title->>'collection',p_title->>'kind',(p_title->>'year')::integer,coalesce(p_title->>'synopsis',''),coalesce(p_title->>'thumbnail',''),coalesce(p_title->>'backdrop',''),coalesce(p_title->>'director',''),coalesce(p_title->>'cast',''),(p_title->>'runtime_minutes')::integer,coalesce(p_title->>'age_rating',''),coalesce(p_title->>'language',''),coalesce(p_title->>'subtitle_languages',''),coalesce(p_title->>'trailer_url',''),v_free,v_status,coalesce((p_title->>'featured')::boolean,false),coalesce((p_title->>'display_order')::integer,100),now())
  on conflict(slug) do update set title=excluded.title,collection=excluded.collection,kind=excluded.kind,year=excluded.year,synopsis=excluded.synopsis,thumbnail=excluded.thumbnail,backdrop=excluded.backdrop,director=excluded.director,"cast"=excluded."cast",runtime_minutes=excluded.runtime_minutes,age_rating=excluded.age_rating,language=excluded.language,subtitle_languages=excluded.subtitle_languages,trailer_url=excluded.trailer_url,is_free=excluded.is_free,status=excluded.status,featured=excluded.featured,display_order=excluded.display_order,updated_at=now();
  insert into public.bb_playback(slug,stream_url) values(s,coalesce(p_stream_url,'')) on conflict(slug) do update set stream_url=excluded.stream_url;
  return s;
end;
$$;
revoke all on function public.bb_save_title(jsonb,text) from public,anon,authenticated;
grant execute on function public.bb_save_title(jsonb,text) to authenticated;


-- Original seven published titles and their exact existing Cloudflare Stream URLs.
insert into public.bb_titles ("slug","title","collection","kind","year","synopsis","thumbnail","backdrop","director","cast","runtime_minutes","age_rating","language","subtitle_languages","trailer_url","is_free","status","featured","display_order") values
('izizwe-and-the-odd-spirit','Izizwe and the Odd Spirit','original','feature',2025,'A young man from Ndwedwe summons an evil spirit to avenge his father’s murder, drawing him into a dangerous conflict with the witch’s son.','/izizwe.jpg','/izizwe-hero.jpg','','',null,'','IsiZulu','','',true,'published',true,1),
('your-neighbourhood','YOUR NEIGHBOURHOOD','festival','film',null,'','/Your-neighbourhood.jpg','','','',null,'','','','',true,'published',false,2),
('the-graduate','THE GRADUATE','festival','film',null,'','/the-graduate.jpg','','','',null,'','','','',true,'published',false,3),
('the-second','THE SECOND','original','feature',null,'','/THE-SECOND.jpg','','','',null,'','','','',true,'published',false,4),
('amafunakonke','AMAFUNAKONKE','festival','feature',null,'','/amafunakonke.jpg','','','',null,'','','','',true,'published',false,5),
('one-time-pin','ONE TIME PIN','original','short',null,'','/one-time-pin.jpeg','','','',null,'','','','',true,'published',false,6),
('ngikhona','NGIKHONA','festival','short',null,'','/ngikhona.jpeg','','','',null,'','','','',true,'published',false,7);
insert into public.bb_playback (slug,stream_url) values
('izizwe-and-the-odd-spirit','https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com/263cec5098ad4ff3ce0b60eb0eef35c9/iframe'),
('your-neighbourhood','https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com/b988d4fa48be8de4c813aff623500415/iframe'),
('the-graduate','https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com/5cca5934e039de74b29a7f40e74a6a77/iframe'),
('the-second','https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com/67e8ee025cca8d5d3e6ca0ec1df26fc5/iframe'),
('amafunakonke','https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com/06164e6314a6cc9ee01ec2cfc8f36311/iframe'),
('one-time-pin','https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com/fdb1c87cbc71965afb6a3d505f6191a7/iframe'),
('ngikhona','https://customer-3i7s1ri7gs1vb7n1.cloudflarestream.com/4110c63c3018a5720a5951f4fa9e8ece/iframe');

