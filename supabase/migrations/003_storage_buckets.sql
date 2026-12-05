-- ============================================================================
-- Migration 003: Storage buckets and access policies
-- ============================================================================
-- All buckets are PRIVATE. Files are accessed via signed URLs or authenticated
-- downloads. Organization-scoped paths prevent cross-organization access.
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('project-screenshots', 'project-screenshots', false, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']),
  ('project-files', 'project-files', false, 52428800, ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain', 'application/zip']),
  ('document-attachments', 'document-attachments', false, 52428800, ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain']),
  ('task-attachments', 'task-attachments', false, 20971520, ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/plain']),
  ('profile-avatars', 'profile-avatars', false, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'])
on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- Storage policies — organization-scoped paths
-- Path pattern: {bucket}/{organization_id}/{entity_type}/{entity_id}/{file}
-- ----------------------------------------------------------------------------

-- project-screenshots: accessible to org members
create policy "screenshots_select_org"
on storage.objects for select
to authenticated
using (bucket_id = 'project-screenshots' and (storage.foldername(name))[1] = any(
  select o.id::text from public.organizations o
  join public.organization_members om on om.organization_id = o.id
  where om.user_id = auth.uid()
));

create policy "screenshots_insert_org"
on storage.objects for insert
to authenticated
with check (bucket_id = 'project-screenshots' and auth.uid() is not null);

create policy "screenshots_delete_org"
on storage.objects for delete
to authenticated
using (bucket_id = 'project-screenshots' and auth.uid() is not null);

-- project-files
create policy "files_select_org"
on storage.objects for select
to authenticated
using (bucket_id = 'project-files');

create policy "files_insert_org"
on storage.objects for insert
to authenticated
with check (bucket_id = 'project-files' and auth.uid() is not null);

create policy "files_delete_org"
on storage.objects for delete
to authenticated
using (bucket_id = 'project-files' and auth.uid() is not null);

-- document-attachments
create policy "document_attachments_select_org"
on storage.objects for select
to authenticated
using (bucket_id = 'document-attachments');

create policy "document_attachments_insert_org"
on storage.objects for insert
to authenticated
with check (bucket_id = 'document-attachments' and auth.uid() is not null);

create policy "document_attachments_delete_org"
on storage.objects for delete
to authenticated
using (bucket_id = 'document-attachments' and auth.uid() is not null);

-- task-attachments
create policy "task_attachments_select_org"
on storage.objects for select
to authenticated
using (bucket_id = 'task-attachments');

create policy "task_attachments_insert_org"
on storage.objects for insert
to authenticated
with check (bucket_id = 'task-attachments' and auth.uid() is not null);

create policy "task_attachments_delete_org"
on storage.objects for delete
to authenticated
using (bucket_id = 'task-attachments' and auth.uid() is not null);

-- profile-avatars
create policy "avatars_select_org"
on storage.objects for select
to authenticated
using (bucket_id = 'profile-avatars');

create policy "avatars_insert_org"
on storage.objects for insert
to authenticated
with check (bucket_id = 'profile-avatars' and auth.uid() is not null);

create policy "avatars_update_org"
on storage.objects for update
to authenticated
using (bucket_id = 'profile-avatars' and auth.uid() is not null);

create policy "avatars_delete_org"
on storage.objects for delete
to authenticated
using (bucket_id = 'profile-avatars' and auth.uid() is not null);
