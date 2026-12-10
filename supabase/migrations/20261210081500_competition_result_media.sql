begin;

create table if not exists public.competition_result_media (
  id uuid primary key default gen_random_uuid(),

  result_id uuid not null
    references public.competition_results(id)
    on delete cascade,

  storage_bucket text not null
    default 'achievement-media',

  storage_path text not null,

  media_type text not null
    default 'image',

  caption text,

  alt_text text,

  sort_order integer not null
    default 0,

  created_by uuid
    default auth.uid()
    references auth.users(id)
    on delete set null,

  created_at timestamptz not null
    default now(),

  updated_at timestamptz not null
    default now(),

  constraint competition_result_media_path_nonempty
    check (length(trim(storage_path)) > 0),

  constraint competition_result_media_bucket_nonempty
    check (length(trim(storage_bucket)) > 0),

  constraint competition_result_media_type_check
    check (
      media_type in (
        'image',
        'video'
      )
    ),

  constraint competition_result_media_sort_order_check
    check (sort_order >= 0),

  constraint competition_result_media_unique_path
    unique (
      result_id,
      storage_bucket,
      storage_path
    )
);

create index if not exists
  competition_result_media_result_id_idx
on public.competition_result_media (
  result_id
);

create index if not exists
  competition_result_media_order_idx
on public.competition_result_media (
  result_id,
  sort_order,
  created_at
);

alter table
  public.competition_result_media
enable row level security;

drop policy if exists
  competition_result_media_select
on public.competition_result_media;

create policy
  competition_result_media_select
on public.competition_result_media
for select
to authenticated
using (
  public.slzb_user_active()
);

drop policy if exists
  competition_result_media_insert
on public.competition_result_media;

create policy
  competition_result_media_insert
on public.competition_result_media
for insert
to authenticated
with check (
  public.slzb_user_active()
  and created_by = auth.uid()
  and public.slzb_has_role(
    array[
      'redaktion'::public.app_role,
      'oea'::public.app_role,
      'admin'::public.app_role
    ]
  )
);

drop policy if exists
  competition_result_media_update
on public.competition_result_media;

create policy
  competition_result_media_update
on public.competition_result_media
for update
to authenticated
using (
  public.slzb_user_active()
  and (
    created_by = auth.uid()
    or public.slzb_has_role(
      array[
        'redaktion'::public.app_role,
        'oea'::public.app_role,
        'admin'::public.app_role
      ]
    )
  )
)
with check (
  public.slzb_user_active()
  and (
    created_by = auth.uid()
    or public.slzb_has_role(
      array[
        'redaktion'::public.app_role,
        'oea'::public.app_role,
        'admin'::public.app_role
      ]
    )
  )
);

drop policy if exists
  competition_result_media_delete
on public.competition_result_media;

create policy
  competition_result_media_delete
on public.competition_result_media
for delete
to authenticated
using (
  public.slzb_user_active()
  and (
    created_by = auth.uid()
    or public.slzb_has_role(
      array[
        'redaktion'::public.app_role,
        'oea'::public.app_role,
        'admin'::public.app_role
      ]
    )
  )
);

grant select, insert, update, delete
on public.competition_result_media
to authenticated;

revoke all
on public.competition_result_media
from anon;

comment on table
  public.competition_result_media
is
  'Medien zu zentral erfassten Wettkampfergebnissen.';

comment on column
  public.competition_result_media.storage_path
is
  'Pfad der Datei im angegebenen Supabase-Storage-Bucket.';

comment on column
  public.competition_result_media.sort_order
is
  'Reihenfolge der Medien; 0 wird bevorzugt im Broadcast verwendet.';

commit;
