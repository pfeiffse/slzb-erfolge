-- ============================================================
-- SLZB Voting: Seriencodes und Ersatzkarten
-- ============================================================

alter table public.voting_card_batches
    add column batch_code text;

alter table public.voting_card_batches
    add column active boolean not null default true;

alter table public.voting_card_batches
    add constraint voting_card_batches_batch_code_key
    unique (batch_code);


-- Eine Reservekarte kann dokumentieren, welche alte Karte
-- sie ersetzt. Es besteht weiterhin keinerlei Personenbezug.

alter table public.voting_cards
    add column replacement_for uuid
        references public.voting_cards(id)
        on delete set null;

create index voting_cards_replacement_for_idx
    on public.voting_cards(replacement_for);


comment on column public.voting_card_batches.batch_code is
'Nicht personenbezogener Serien-/Paketcode, z.B. 2627-7A.';

comment on column public.voting_cards.replacement_for is
'Optional: gesperrter Wahlausweis, der durch diese Karte ersetzt wurde. Keine Personenzuordnung.';
