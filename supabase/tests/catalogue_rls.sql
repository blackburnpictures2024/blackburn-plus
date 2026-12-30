-- Run as database owner (or via a privileged test harness), not from the browser.
begin;
do $$ begin
  if has_table_privilege('anon','public.bb_titles','INSERT') or has_table_privilege('anon','public.bb_titles','UPDATE') or has_table_privilege('anon','public.bb_titles','DELETE') then raise exception 'Anonymous write grant'; end if;
  if has_table_privilege('authenticated','public.bb_admins','INSERT') or has_table_privilege('authenticated','public.bb_admins','UPDATE') or has_table_privilege('authenticated','public.bb_admins','DELETE') then raise exception 'Staff self-promotion grant'; end if;
  if has_function_privilege('anon','public.bb_save_title(jsonb,text)','EXECUTE') then raise exception 'Anonymous save grant'; end if;
end $$;
insert into public.bb_titles(slug,title,collection,kind,status,thumbnail,is_free) values
 ('bb-rls-draft-test','Draft test','independent','film','draft','',true),
 ('bb-rls-paid-test','Paid test','independent','film','published','/logo.png',false);
insert into public.bb_playback(slug,stream_url) values ('bb-rls-draft-test',''),('bb-rls-paid-test','');
set local role anon;
do $$ begin
  if exists(select 1 from public.bb_titles where slug='bb-rls-draft-test') then raise exception 'Draft visible to public'; end if;
  if exists(select 1 from public.bb_playback where slug in ('bb-rls-draft-test','bb-rls-paid-test')) then raise exception 'Hidden playback exposed'; end if;
  if not exists(select 1 from public.bb_titles where slug='bb-rls-paid-test') then raise exception 'Published metadata hidden'; end if;
end $$;
reset role;
select set_config('request.jwt.claims','{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',true);
set local role authenticated;
do $$ begin
  if exists(select 1 from public.bb_admins) then raise exception 'Unapproved membership visible'; end if;
  if exists(select 1 from public.bb_titles where slug='bb-rls-draft-test') then raise exception 'Draft visible to regular user'; end if;
  begin
    perform public.bb_save_title('{"slug":"bb-rls-unauthorised","title":"Unauthorized"}'::jsonb,'');
    raise exception 'Unauthorized save unexpectedly allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
