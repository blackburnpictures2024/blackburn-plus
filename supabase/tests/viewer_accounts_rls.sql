begin;
select set_config('request.jwt.claims',json_build_object('sub',(select user_id from public.bb_admins limit 1),'role','authenticated','is_anonymous',false)::text,true);
select set_config('bb.test_owner',(select user_id::text from public.bb_admins limit 1),true);
set local role authenticated;
do $test$ declare u uuid:=auth.uid(); s text:='izizwe-and-the-odd-spirit'; n int; begin
insert into public.bb_viewer_profiles(user_id,display_name) values(u,'Rollback test') on conflict(user_id) do update set display_name=excluded.display_name;
insert into public.bb_watchlist(user_id,slug) values(u,s) on conflict do nothing;
insert into public.bb_view_progress(user_id,slug,position_seconds,duration_seconds) values(u,s,120,4000) on conflict(user_id,slug) do update set position_seconds=120,duration_seconds=4000;
if not exists(select 1 from public.bb_viewer_profiles where user_id=u and display_name='Rollback test') then raise exception 'owner profile test failed'; end if;
if not exists(select 1 from public.bb_watchlist where user_id=u and slug=s) then raise exception 'owner list test failed'; end if;
if not exists(select 1 from public.bb_view_progress where user_id=u and slug=s and position_seconds=120) then raise exception 'owner progress test failed'; end if;
update public.bb_view_progress set position_seconds=240 where user_id=u and slug=s;
if not exists(select 1 from public.bb_view_progress where user_id=u and slug=s and position_seconds=240) then raise exception 'owner update failed'; end if;
end $test$;
select set_config('request.jwt.claims',json_build_object('sub',gen_random_uuid(),'role','authenticated','is_anonymous',false)::text,true);
do $test$ begin
if exists(select 1 from public.bb_viewer_profiles) or exists(select 1 from public.bb_watchlist) or exists(select 1 from public.bb_view_progress) then raise exception 'cross-account data leak'; end if;
update public.bb_view_progress set position_seconds=1;
if found then raise exception 'cross-account update'; end if;
delete from public.bb_watchlist;
if found then raise exception 'cross-account delete'; end if;
begin insert into public.bb_watchlist(user_id,slug) values(current_setting('bb.test_owner')::uuid,'the-graduate'); raise exception 'cross-account insert'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
set local role anon;
do $test$ begin
begin perform 1 from public.bb_viewer_profiles; raise exception 'anonymous profile access'; exception when insufficient_privilege then null; end;
begin perform 1 from public.bb_watchlist; raise exception 'anonymous watchlist access'; exception when insufficient_privilege then null; end;
begin perform 1 from public.bb_view_progress; raise exception 'anonymous progress access'; exception when insufficient_privilege then null; end;
end $test$;
reset role;
select 'owner read/write/update; cross-account read/write/delete denied; anonymous access denied' as result;
rollback;