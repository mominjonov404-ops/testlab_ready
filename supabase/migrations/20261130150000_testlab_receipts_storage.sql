-- TestLab receipts storage setup. Safe to re-apply; does not alter existing rows.
-- Private bucket, maximum 5 MiB; accepted types are validated both here and in the UI.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg','image/png','application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Policies are created only when absent so reruns do not fail.
do $$
begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='testlab_receipts_owner_insert') then
    create policy "testlab_receipts_owner_insert" on storage.objects for insert to authenticated
    with check (bucket_id='receipts' and (storage.foldername(name))[1]=(select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='testlab_receipts_owner_select') then
    create policy "testlab_receipts_owner_select" on storage.objects for select to authenticated
    using (bucket_id='receipts' and (storage.foldername(name))[1]=(select auth.uid())::text);
  end if;
  -- Admin access is determined by the protected database allowlist function, not client data.
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='testlab_receipts_admin_select') then
    create policy "testlab_receipts_admin_select" on storage.objects for select to authenticated
    using (bucket_id='receipts' and testlab_private.is_admin());
  end if;
end $$;
