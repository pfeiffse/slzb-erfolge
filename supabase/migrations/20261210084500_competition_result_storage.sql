begin;

drop policy if exists
  competition_result_images_insert
on storage.objects;

create policy
  competition_result_images_insert
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'achievement-media'
  and (storage.foldername(name))[1] = 'competition-results'
  and public.slzb_user_active()
  and public.slzb_has_role(
    array[
      'redaktion'::public.app_role,
      'oea'::public.app_role,
      'admin'::public.app_role
    ]
  )
);

drop policy if exists
  competition_result_images_update
on storage.objects;

create policy
  competition_result_images_update
on storage.objects
for update
to authenticated
using (
  bucket_id = 'achievement-media'
  and (storage.foldername(name))[1] = 'competition-results'
  and public.slzb_user_active()
  and public.slzb_has_role(
    array[
      'redaktion'::public.app_role,
      'oea'::public.app_role,
      'admin'::public.app_role
    ]
  )
)
with check (
  bucket_id = 'achievement-media'
  and (storage.foldername(name))[1] = 'competition-results'
  and public.slzb_user_active()
  and public.slzb_has_role(
    array[
      'redaktion'::public.app_role,
      'oea'::public.app_role,
      'admin'::public.app_role
    ]
  )
);

drop policy if exists
  competition_result_images_delete
on storage.objects;

create policy
  competition_result_images_delete
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'achievement-media'
  and (storage.foldername(name))[1] = 'competition-results'
  and public.slzb_user_active()
  and public.slzb_has_role(
    array[
      'redaktion'::public.app_role,
      'oea'::public.app_role,
      'admin'::public.app_role
    ]
  )
);

commit;
