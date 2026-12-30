-- Public delivery of original poster/still artwork; only approved staff may upload.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('blackburn-artwork','blackburn-artwork',true,10485760,array['image/jpeg','image/png','image/webp','image/avif']);
create policy bb_staff_upload_artwork on storage.objects for insert to authenticated
with check (bucket_id='blackburn-artwork' and exists(select 1 from public.bb_admins a where a.user_id=(select auth.uid())));

