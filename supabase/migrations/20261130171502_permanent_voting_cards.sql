-- ============================================================
-- SLZB Voting: Permanente anonyme Wahlausweise
-- Phase 1: neues Datenmodell parallel zum bisherigen Voting
-- ============================================================

-- ------------------------------------------------------------
-- 1. Ausgabeserien / Pakete
-- Beispiel: "Schuljahr 2026/27 - Klasse 7a"
-- Keine personenbezogenen Daten.
-- ------------------------------------------------------------

create table public.voting_card_batches (
    id uuid primary key default gen_random_uuid(),

    name text not null,
    beschreibung text,

    anzahl_regulaer integer not null default 0
        check (anzahl_regulaer >= 0),

    anzahl_reserve integer not null default 0
        check (anzahl_reserve >= 0),

    created_at timestamptz not null default now(),
    created_by uuid default auth.uid()
);

alter table public.voting_card_batches
    enable row level security;


-- ------------------------------------------------------------
-- 2. Permanente Wahlausweise
--
-- card_number:
-- sichtbare, nicht geheime Nummer auf der Karte
-- z.B. W-004821
--
-- code_hash:
-- nur Hash des geheimen QR-Codes
-- der Klartextcode wird NICHT dauerhaft gespeichert.
-- ------------------------------------------------------------

create table public.voting_cards (
    id uuid primary key default gen_random_uuid(),

    batch_id uuid references public.voting_card_batches(id)
        on delete set null,

    card_number text not null unique,

    code_hash text not null unique,

    active boolean not null default true,

    is_reserve boolean not null default false,

    created_at timestamptz not null default now(),

    revoked_at timestamptz,

    constraint voting_cards_revoked_check
        check (
            (active = true and revoked_at is null)
            or
            (active = false)
        )
);

create index voting_cards_batch_idx
    on public.voting_cards(batch_id);

alter table public.voting_cards
    enable row level security;


-- ------------------------------------------------------------
-- 3. Teilnahme an einer Abstimmung
--
-- Hier wird NUR gespeichert:
-- Wahlausweis X hat an Kampagne Y teilgenommen.
--
-- NICHT gespeichert wird, für wen gestimmt wurde.
-- ------------------------------------------------------------

create table public.voting_participation (
    id uuid primary key default gen_random_uuid(),

    campaign_id uuid not null
        references public.voting_campaigns(id)
        on delete cascade,

    card_id uuid not null
        references public.voting_cards(id)
        on delete restrict,

    voted_at timestamptz not null default now(),

    constraint voting_participation_once
        unique (campaign_id, card_id)
);

create index voting_participation_campaign_idx
    on public.voting_participation(campaign_id);

create index voting_participation_card_idx
    on public.voting_participation(card_id);

alter table public.voting_participation
    enable row level security;


-- ------------------------------------------------------------
-- 4. Verwaltung der Serien
-- Nur Redaktion, ÖA und Admin.
-- ------------------------------------------------------------

create policy "voting_card_batches_select"
on public.voting_card_batches
for select
to authenticated
using (
    public.slzb_has_role(
        array[
            'redaktion'::public.app_role,
            'oea'::public.app_role,
            'admin'::public.app_role
        ]
    )
);

create policy "voting_card_batches_insert"
on public.voting_card_batches
for insert
to authenticated
with check (
    public.slzb_has_role(
        array[
            'redaktion'::public.app_role,
            'oea'::public.app_role,
            'admin'::public.app_role
        ]
    )
);

create policy "voting_card_batches_update"
on public.voting_card_batches
for update
to authenticated
using (
    public.slzb_has_role(
        array[
            'redaktion'::public.app_role,
            'oea'::public.app_role,
            'admin'::public.app_role
        ]
    )
)
with check (
    public.slzb_has_role(
        array[
            'redaktion'::public.app_role,
            'oea'::public.app_role,
            'admin'::public.app_role
        ]
    )
);


-- ------------------------------------------------------------
-- 5. Verwaltung der Wahlausweise
-- Keine öffentliche SELECT-Policy.
-- ------------------------------------------------------------

create policy "voting_cards_select"
on public.voting_cards
for select
to authenticated
using (
    public.slzb_has_role(
        array[
            'redaktion'::public.app_role,
            'oea'::public.app_role,
            'admin'::public.app_role
        ]
    )
);

create policy "voting_cards_update"
on public.voting_cards
for update
to authenticated
using (
    public.slzb_has_role(
        array[
            'redaktion'::public.app_role,
            'oea'::public.app_role,
            'admin'::public.app_role
        ]
    )
)
with check (
    public.slzb_has_role(
        array[
            'redaktion'::public.app_role,
            'oea'::public.app_role,
            'admin'::public.app_role
        ]
    )
);


-- ------------------------------------------------------------
-- 6. Teilnahmeinformationen
--
-- Nur Redaktion / ÖA / Admin sehen, WELCHE Karten bereits
-- teilgenommen haben.
--
-- Diese Tabelle enthält KEINE Kandidaten-ID.
-- ------------------------------------------------------------

create policy "voting_participation_select"
on public.voting_participation
for select
to authenticated
using (
    public.slzb_has_role(
        array[
            'redaktion'::public.app_role,
            'oea'::public.app_role,
            'admin'::public.app_role
        ]
    )
);

-- Absichtlich KEINE direkte INSERT-Policy für Browser.
-- Teilnahme wird später ausschließlich über eine kontrollierte
-- RPC-Funktion erzeugt.

