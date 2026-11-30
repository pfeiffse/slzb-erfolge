-- ============================================================
-- SLZB Voting: Wahlausweis-Pakete generieren
-- ============================================================

create or replace function public.generate_voting_card_batch(
    p_batch_code text,
    p_name text,
    p_regular_count integer,
    p_reserve_count integer default 2
)
returns table (
    card_number text,
    card_code text,
    is_reserve boolean
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
    v_batch_id uuid;
    v_code text;
    v_code_hash text;
    v_card_number text;
    v_batch_code text;
    v_i integer;
    v_total integer;
begin

    -- --------------------------------------------------------
    -- 1. Berechtigungsprüfung
    -- --------------------------------------------------------

    if not public.slzb_has_role(
        array[
            'redaktion'::public.app_role,
            'oea'::public.app_role,
            'admin'::public.app_role
        ]
    ) then
        raise exception using
            errcode = 'P0001',
            message = 'NICHT_BERECHTIGT';
    end if;


    -- --------------------------------------------------------
    -- 2. Eingaben prüfen
    -- --------------------------------------------------------

    v_batch_code := upper(
        regexp_replace(
            trim(p_batch_code),
            '[^A-Za-z0-9-]',
            '',
            'g'
        )
    );

    if v_batch_code is null
       or length(v_batch_code) < 2 then
        raise exception using
            errcode = 'P0001',
            message = 'PAKETCODE_UNGUELTIG';
    end if;

    if p_name is null
       or length(trim(p_name)) < 2 then
        raise exception using
            errcode = 'P0001',
            message = 'PAKETNAME_UNGUELTIG';
    end if;

    if p_regular_count < 1
       or p_regular_count > 1500 then
        raise exception using
            errcode = 'P0001',
            message = 'ANZAHL_UNGUELTIG';
    end if;

    if p_reserve_count < 0
       or p_reserve_count > 100 then
        raise exception using
            errcode = 'P0001',
            message = 'RESERVE_UNGUELTIG';
    end if;

    v_total := p_regular_count + p_reserve_count;


    -- --------------------------------------------------------
    -- 3. Paket anlegen
    -- --------------------------------------------------------

    insert into public.voting_card_batches (
        batch_code,
        name,
        anzahl_regulaer,
        anzahl_reserve,
        active,
        created_by
    )
    values (
        v_batch_code,
        trim(p_name),
        p_regular_count,
        p_reserve_count,
        true,
        auth.uid()
    )
    returning id into v_batch_id;


    -- --------------------------------------------------------
    -- 4. Reguläre Wahlausweise
    -- --------------------------------------------------------

    for v_i in 1..p_regular_count loop

        v_card_number :=
            v_batch_code
            || '-'
            || lpad(v_i::text, 3, '0');

        -- Kryptographisch zufälliger Geheimcode:
        -- 16 Hex-Zeichen aus gen_random_bytes(8)
        v_code :=
            'SLZB-'
            || upper(
                encode(
                    extensions.gen_random_bytes(8),
                    'hex'
                )
            );

        v_code_hash :=
            encode(
                extensions.digest(
                    convert_to(
                        upper(
                            regexp_replace(
                                v_code,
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

        insert into public.voting_cards (
            batch_id,
            card_number,
            code_hash,
            active,
            is_reserve
        )
        values (
            v_batch_id,
            v_card_number,
            v_code_hash,
            true,
            false
        );

        card_number := v_card_number;
        card_code := v_code;
        is_reserve := false;

        return next;

    end loop;


    -- --------------------------------------------------------
    -- 5. Reservekarten
    -- --------------------------------------------------------

    if p_reserve_count > 0 then

        for v_i in 1..p_reserve_count loop

            v_card_number :=
                v_batch_code
                || '-R'
                || lpad(v_i::text, 2, '0');

            v_code :=
                'SLZB-'
                || upper(
                    encode(
                        extensions.gen_random_bytes(8),
                        'hex'
                    )
                );

            v_code_hash :=
                encode(
                    extensions.digest(
                        convert_to(
                            upper(
                                regexp_replace(
                                    v_code,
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

            insert into public.voting_cards (
                batch_id,
                card_number,
                code_hash,
                active,
                is_reserve
            )
            values (
                v_batch_id,
                v_card_number,
                v_code_hash,
                true,
                true
            );

            card_number := v_card_number;
            card_code := v_code;
            is_reserve := true;

            return next;

        end loop;

    end if;

    return;

end;
$function$;


-- ------------------------------------------------------------
-- Rechte
-- ------------------------------------------------------------

revoke all on function public.generate_voting_card_batch(
    text,
    text,
    integer,
    integer
) from public;

grant execute on function public.generate_voting_card_batch(
    text,
    text,
    integer,
    integer
) to authenticated;


comment on function public.generate_voting_card_batch(
    text,
    text,
    integer,
    integer
) is
'Erzeugt ein anonymes Paket permanenter Wahlausweise. 
Die geheimen Codes werden nur einmal als Funktionsergebnis ausgegeben. 
In der Datenbank verbleiben ausschließlich SHA-256-Hashes.';
