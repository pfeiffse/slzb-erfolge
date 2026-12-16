begin;

alter table public.competition_result_media
  add column if not exists creator text,
  add column if not exists source text,
  add column if not exists copyright_holder text,
  add column if not exists crop_settings jsonb;

comment on column public.competition_result_media.creator is
  'Fotograf oder Urheber des Mediums.';

comment on column public.competition_result_media.source is
  'Bildquelle, zum Beispiel Agentur oder Archiv.';

comment on column public.competition_result_media.copyright_holder is
  'Optionaler Inhaber der Bildrechte.';

comment on column public.competition_result_media.crop_settings is
  'Validierte Ausschnitte je vorhandenem Ausgabeformat; keine Veröffentlichungsfreigabe.';

commit;
