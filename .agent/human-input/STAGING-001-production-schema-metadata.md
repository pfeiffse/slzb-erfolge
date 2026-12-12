\# STAGING-001 â€“ Authoritative Production Schema Metadata



\## Provenance



Human-approved structural metadata obtained from the production Supabase instance.



This file contains only:

\- schema metadata

\- column metadata

\- constraint metadata

\- RLS metadata

\- policy metadata



This file contains NO production row data and NO secrets.



\## Tables



| table\_schema | table\_name |

|---|---|

| public | competition\_entries |

| public | competition\_participants |

| public | competition\_result\_participants |

| public | competition\_results |



\## Columns



\### competition\_entries



| # | column\_name | data\_type / udt\_name | nullable | default |

|---:|---|---|---|---|

| 1 | id | uuid / uuid | NO | gen\_random\_uuid() |

| 2 | competition\_id | text / text | NO | null |

| 3 | athlete\_profile\_id | uuid / uuid | YES | null |

| 4 | discipline | text / text | NO | null |

| 5 | round | text / text | YES | null |

| 6 | starts\_at | timestamp with time zone / timestamptz | YES | null |

| 7 | start\_number | text / text | YES | null |

| 8 | status | text / text | NO | 'geplant'::text |

| 9 | notiz | text / text | YES | null |

| 10 | created\_by | uuid / uuid | YES | null |

| 11 | created\_at | timestamp with time zone / timestamptz | NO | now() |

| 12 | updated\_at | timestamp with time zone / timestamptz | NO | now() |

| 13 | entry\_type | text / text | NO | 'individual'::text |

| 14 | section\_label | text / text | YES | null |

| 15 | heat\_label | text / text | YES | null |

| 16 | lane\_label | text / text | YES | null |

| 17 | group\_label | text / text | YES | null |

| 18 | sequence\_number | integer / int4 | YES | null |

| 19 | source\_type | text / text | NO | 'manual'::text |

| 20 | source\_url | text / text | YES | null |

| 21 | source\_event\_id | text / text | YES | null |

| 22 | source\_external\_id | text / text | YES | null |

| 23 | source\_key | text / text | YES | null |

| 24 | source\_data | jsonb / jsonb | NO | '{}'::jsonb |

| 25 | imported\_at | timestamp with time zone / timestamptz | YES | null |

| 26 | start\_date | date / date | YES | null |



\### competition\_participants



| # | column\_name | data\_type / udt\_name | nullable | default |

|---:|---|---|---|---|

| 1 | id | uuid / uuid | NO | gen\_random\_uuid() |

| 2 | competition\_id | text / text | NO | null |

| 3 | athlete\_profile\_id | uuid / uuid | NO | null |

| 4 | status | text / text | NO | 'geplant'::text |

| 5 | klasse | text / text | YES | null |

| 6 | kader | text / text | YES | null |

| 7 | notiz | text / text | YES | null |

| 8 | created\_by | uuid / uuid | YES | null |

| 9 | created\_at | timestamp with time zone / timestamptz | NO | now() |

| 10 | updated\_at | timestamp with time zone / timestamptz | NO | now() |



\### competition\_result\_participants



| # | column\_name | data\_type / udt\_name | nullable | default |

|---:|---|---|---|---|

| 1 | id | uuid / uuid | NO | gen\_random\_uuid() |

| 2 | result\_id | uuid / uuid | NO | null |

| 3 | athlete\_profile\_id | uuid / uuid | NO | null |

| 4 | participant\_role | text / text | YES | null |

| 5 | position | integer / int4 | YES | null |

| 6 | is\_reserve | boolean / bool | NO | false |

| 7 | created\_at | timestamp with time zone / timestamptz | NO | now() |



\### competition\_results



| # | column\_name | data\_type / udt\_name | nullable | default |

|---:|---|---|---|---|

| 1 | id | uuid / uuid | NO | gen\_random\_uuid() |

| 2 | competition\_id | text / text | YES | null |

| 3 | entry\_id | uuid / uuid | YES | null |

| 4 | athlete\_profile\_id | uuid / uuid | YES | null |

| 5 | result\_type | text / text | NO | 'individual'::text |

| 6 | competition\_name | text / text | YES | null |

| 7 | event\_date | date / date | NO | null |

| 8 | location | text / text | YES | null |

| 9 | sport\_id | text / text | YES | null |

| 10 | discipline | text / text | YES | null |

| 11 | round | text / text | YES | null |

| 12 | placement | integer / int4 | YES | null |

| 13 | medal | text / text | YES | null |

| 14 | result\_value | numeric / numeric | YES | null |

| 15 | result\_unit | text / text | YES | null |

| 16 | result\_text | text / text | YES | null |

| 17 | title | text / text | YES | null |

| 18 | short\_info | text / text | YES | null |

| 19 | source\_url | text / text | YES | null |

| 20 | status | text / text | NO | 'vorlaeufig'::text |

| 21 | created\_by | uuid / uuid | YES | null |

| 22 | created\_at | timestamp with time zone / timestamptz | NO | now() |

| 23 | updated\_at | timestamp with time zone / timestamptz | NO | now() |

| 24 | source\_type | text / text | YES | null |

| 25 | source\_external\_id | text / text | YES | null |

| 26 | source\_data | jsonb / jsonb | NO | '{}'::jsonb |



\## Constraints and relations



\### Primary keys

\- competition\_entries.id

\- competition\_participants.id

\- competition\_result\_participants.id

\- competition\_results.id



\### Foreign keys

\- competition\_entries.athlete\_profile\_id -> athleten\_profile.id

\- competition\_entries.competition\_id -> competitions.id

\- competition\_entries.created\_by -> auth user reference (target not exposed by the supplied information\_schema result)

\- competition\_participants.athlete\_profile\_id -> athleten\_profile.id

\- competition\_participants.competition\_id -> competitions.id

\- competition\_participants.created\_by -> auth user reference (target not exposed by the supplied information\_schema result)

\- competition\_result\_participants.athlete\_profile\_id -> athleten\_profile.id

\- competition\_result\_participants.result\_id -> competition\_results.id

\- competition\_results.athlete\_profile\_id -> athleten\_profile.id

\- competition\_results.competition\_id -> competitions.id

\- competition\_results.created\_by -> auth user reference (target not exposed by the supplied information\_schema result)

\- competition\_results.entry\_id -> competition\_entries.id

\- competition\_results.sport\_id -> sports.id



\### Composite unique constraints



The supplied information\_schema join emitted duplicate combinations for composite unique constraints. Do not interpret those rows as separate constraints without additional confirmation.



Candidate composite UNIQUE constraints inferred from the supplied metadata and to be confirmed structurally if required:

\- competition\_participants: UNIQUE (competition\_id, athlete\_profile\_id)

\- competition\_result\_participants: UNIQUE (result\_id, athlete\_profile\_id)



\## RLS status



| table | rowsecurity |

|---|---|

| competition\_entries | true |

| competition\_participants | true |

| competition\_result\_participants | true |

| competition\_results | true |



\## RLS policies



\### competition\_entries



\*\*SELECT â€” competition\_entries\_select\*\*

Roles: authenticated

USING: `slzb\_user\_active()`



\*\*INSERT â€” competition\_entries\_insert\*\*

Roles: authenticated

WITH CHECK: `slzb\_user\_active() AND created\_by = auth.uid() AND slzb\_has\_role(ARRAY\['trainer'::app\_role, 'mitarbeiter'::app\_role, 'schueler'::app\_role, 'redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role])`



\*\*UPDATE â€” competition\_entries\_update\*\*

Roles: authenticated

USING/WITH CHECK: `slzb\_user\_active() AND (created\_by = auth.uid() OR slzb\_has\_role(ARRAY\['redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role]))`



\*\*DELETE â€” competition\_entries\_delete\*\*

Roles: authenticated

USING: `slzb\_user\_active() AND (created\_by = auth.uid() OR slzb\_has\_role(ARRAY\['redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role]))`



\### competition\_participants



\*\*SELECT â€” competition\_participants\_select\*\*

Roles: authenticated

USING: `slzb\_user\_active()`



\*\*INSERT â€” competition\_participants\_insert\*\*

Roles: authenticated

WITH CHECK: `slzb\_user\_active() AND created\_by = auth.uid() AND slzb\_has\_role(ARRAY\['trainer'::app\_role, 'mitarbeiter'::app\_role, 'schueler'::app\_role, 'redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role])`



\*\*UPDATE â€” competition\_participants\_update\*\*

Roles: authenticated

USING/WITH CHECK: `slzb\_user\_active() AND (created\_by = auth.uid() OR slzb\_has\_role(ARRAY\['redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role]))`



\*\*DELETE â€” competition\_participants\_delete\*\*

Roles: authenticated

USING: `slzb\_user\_active() AND (created\_by = auth.uid() OR slzb\_has\_role(ARRAY\['redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role]))`



\### competition\_result\_participants



\*\*SELECT â€” competition\_result\_participants\_select\*\*

Roles: authenticated

USING: `slzb\_user\_active()`



\*\*INSERT â€” competition\_result\_participants\_insert\*\*

Roles: authenticated

WITH CHECK: `slzb\_user\_active() AND EXISTS (SELECT 1 FROM competition\_results r WHERE r.id = competition\_result\_participants.result\_id AND (r.created\_by = auth.uid() OR slzb\_has\_role(ARRAY\['redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role])))`



\*\*UPDATE â€” competition\_result\_participants\_update\*\*

Roles: authenticated

USING/WITH CHECK: `slzb\_user\_active() AND EXISTS (SELECT 1 FROM competition\_results r WHERE r.id = competition\_result\_participants.result\_id AND (r.created\_by = auth.uid() OR slzb\_has\_role(ARRAY\['redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role])))`



\*\*DELETE â€” competition\_result\_participants\_delete\*\*

Roles: authenticated

USING: `slzb\_user\_active() AND EXISTS (SELECT 1 FROM competition\_results r WHERE r.id = competition\_result\_participants.result\_id AND (r.created\_by = auth.uid() OR slzb\_has\_role(ARRAY\['redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role])))`



\### competition\_results



\*\*SELECT â€” competition\_results\_select\*\*

Roles: authenticated

USING: `slzb\_user\_active()`



\*\*INSERT â€” competition\_results\_insert\*\*

Roles: authenticated

WITH CHECK: `slzb\_user\_active() AND created\_by = auth.uid() AND slzb\_has\_role(ARRAY\['trainer'::app\_role, 'mitarbeiter'::app\_role, 'schueler'::app\_role, 'redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role])`



\*\*UPDATE â€” competition\_results\_update\*\*

Roles: authenticated

USING/WITH CHECK: `slzb\_user\_active() AND (created\_by = auth.uid() OR slzb\_has\_role(ARRAY\['redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role]))`



\*\*DELETE â€” competition\_results\_delete\*\*

Roles: authenticated

USING: `slzb\_user\_active() AND slzb\_has\_role(ARRAY\['redaktion'::app\_role, 'oea'::app\_role, 'admin'::app\_role])`



\## Confirmed RLS dependencies



The supplied policies reference:

\- `slzb\_user\_active()`

\- `slzb\_has\_role(...)`

\- `app\_role`

\- `auth.uid()`



Definitions of `app\_role`, `slzb\_user\_active()` and `slzb\_has\_role()` are not included in this human-input file and remain subject to separate structural confirmation before staging is provisioned.



\## Staging safety rule



Do not use this file to derive or copy production data. It is only an approved structural metadata input for STAGING-001.
