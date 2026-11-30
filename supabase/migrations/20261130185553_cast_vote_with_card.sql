-- ============================================================
-- SLZB Voting: sichere anonyme Stimmabgabe per Wahlausweis
-- ============================================================

create or replace function public.cast_vote_with_card(
    p_campaign_id uuid,
    p_candidate_id uuid,
    p_card_code text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_card_id uuid;
    v_code_hash text;
    v_campaign_status text;
    v_campaign_end timestamptz;
begin
    -- --------------------------------------------------------
    -- 1. Grundvalidierung
    -- --------------------------------------------------------

    if p_campaign_id is null
       or p_candidate_id is null
       or p_card_code is null
       or length(trim(p_card_code)) < 8 then
        raise exception using
            errcode = 'P0001',
            message = 'WAHL_CODE_UNGUELTIG';
    end if;


    -- --------------------------------------------------------
    -- 2. Code normalisieren und hashen
    --
    -- Bindestriche, Leerzeichen und sonstige Trennzeichen
    -- beeinflussen den Hash nicht.
    --
    -- Beispiel:
    -- SLZB-K7PM-X4Q2
    -- slzb k7pm x4q2
    -- ergeben denselben Hash.
    -- --------------------------------------------------------

    v_code_hash :=
        encode(
            extensions.digest(
                convert_to(
                    upper(
                        regexp_replace(
                            trim(p_card_code),
                            '[^A-Za-z0-9]',
                            '',
                            'g'
                        )
                    ),
                    'UTF8'
                ),
                'sha256'
            ),
            'hex'
        );


    -- --------------------------------------------------------
    -- 3. Aktiven Wahlausweis sperren und ermitteln
    --
    -- FOR UPDATE verhindert parallele Verwendung derselben
    -- Karte während einer laufenden Transaktion.
    -- --------------------------------------------------------

    select vc.id
      into v_card_id
      from public.voting_cards vc
     where vc.code_hash = v_code_hash
       and vc.active = true
       and vc.revoked_at is null
     for update;

    if v_card_id is null then
        raise exception using
            errcode = 'P0001',
            message = 'WAHL_CODE_UNGUELTIG';
    end if;


    -- --------------------------------------------------------
    -- 4. Kampagne prüfen
    -- --------------------------------------------------------

    select c.status, c.end_at
      into v_campaign_status, v_campaign_end
      from public.voting_campaigns c
     where c.id = p_campaign_id;

    if not found then
        raise exception using
            errcode = 'P0001',
            message = 'WAHL_NICHT_GEFUNDEN';
    end if;

    if v_campaign_status <> 'aktiv' then
        raise exception using
            errcode = 'P0001',
            message = 'WAHL_NICHT_AKTIV';
    end if;

    if v_campaign_end is not null
       and v_campaign_end < now() then
        raise exception using
            errcode = 'P0001',
            message = 'WAHL_BEENDET';
    end if;


    -- --------------------------------------------------------
    -- 5. Kandidat muss zur Kampagne gehören
    -- --------------------------------------------------------

    if not exists (
        select 1
          from public.voting_candidates vc
         where vc.id = p_candidate_id
           and vc.campaign_id = p_campaign_id
    ) then
        raise exception using
            errcode = 'P0001',
            message = 'KANDIDAT_UNGUELTIG';
    end if;


    -- --------------------------------------------------------
    -- 6. Teilnahme registrieren
    --
    -- UNIQUE(campaign_id, card_id) verhindert eine zweite
    -- Teilnahme mit derselben Karte in dieser Kampagne.
    --
    -- Der Zeitpunkt wird bewusst auf den Tag reduziert.
    -- Dadurch ist eine zeitliche Zuordnung zwischen Teilnahme
    -- und konkreter Stimme deutlich schwieriger.
    -- --------------------------------------------------------

    begin
        insert into public.voting_participation (
            campaign_id,
            card_id,
            voted_at
        )
        values (
            p_campaign_id,
            v_card_id,
            date_trunc('day', now())
        );

    exception
        when unique_violation then
            raise exception using
                errcode = 'P0001',
                message = 'BEREITS_ABGESTIMMT';
    end;


    -- --------------------------------------------------------
    -- 7. Anonyme Stimme speichern
    --
    -- Der erzeugte voter_token ist zufällig und enthält
    -- weder Karten-ID noch Code noch sonstige Zuordnung.
    --
    -- Er wird nur vorübergehend benötigt, solange das alte
    -- Tabellenschema voter_token als Pflichtfeld enthält.
    -- --------------------------------------------------------

    insert into public.voting_votes (
        campaign_id,
        candidate_id,
        voter_token,
        abgestimmt_am
    )
    values (
        p_campaign_id,
        p_candidate_id,
        'cardvote_' || gen_random_uuid()::text,
        now()
    );


    -- --------------------------------------------------------
    -- 8. Neutrale Erfolgsantwort
    -- --------------------------------------------------------

    return jsonb_build_object(
        'success', true,
        'status', 'STIMME_GESPEICHERT'
    );
end;
$function$;


-- ------------------------------------------------------------
-- Funktionsrechte
-- ------------------------------------------------------------

revoke all on function public.cast_vote_with_card(
    uuid,
    uuid,
    text
) from public;

grant execute on function public.cast_vote_with_card(
    uuid,
    uuid,
    text
) to anon;

grant execute on function public.cast_vote_with_card(
    uuid,
    uuid,
    text
) to authenticated;


comment on function public.cast_vote_with_card(
    uuid,
    uuid,
    text
) is
'Sichere anonyme Stimmabgabe mit permanentem Wahlausweis. 
Die Teilnahme wird getrennt von der anonymen Stimme gespeichert. 
Ein Wahlausweis kann je Kampagne genau einmal verwendet werden.';
