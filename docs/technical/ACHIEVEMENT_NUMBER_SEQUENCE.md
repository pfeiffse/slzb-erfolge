# Achievement number sequence

## Confirmed behavior

The production schema metadata records `achievements.achievement_no` with a
default using `public.achievement_no_seq` and a UNIQUE constraint named
`achievements_achievement_no_key`. The current application insert paths
(individual, group, and duplicate reports) omit `achievement_no` and use the
number returned by the inserted row. The group-report RPC also omits the
column.

The separate `public.next_achievement_no()` function calls `public.erfolg_seq`;
the current insert paths do not call that function. The repository has no
active achievement import or restore script that synchronizes
`achievement_no_seq`. Historical reset SQL restarts `erfolg_seq`, not the
sequence used by the column default. The reported production sequence value
(13) below the highest stored number (58) is therefore confirmed as a stale
`achievement_no_seq`, but the repository does not identify which historical
import or restore left it stale.

## Safe synchronization

Migration `20261221170000_fix_achievement_number_sequence.sql` installs
`public.sync_achievement_no_seq()` and calls it once. It takes an
`ACCESS EXCLUSIVE` lock on `public.achievements`, finds the greatest canonical
`ERF-<digits>` number, and advances the sequence only when needed. It never
sets the sequence lower. The lock makes normal inserts wait until the
synchronization commits, so a concurrent insert cannot claim a number while
the table maximum is being reconciled. The function is not executable by
`PUBLIC`; it is intended for migration-owner/operator use, not normal saves.

After loading achievement rows through a manual import or restoring table
data without its sequence state, run this statement as a database owner after
the import has completed:

```sql
SELECT public.sync_achievement_no_seq();
```

Do not invoke it for ordinary saves. It does not change existing rows, the
column default, the UNIQUE constraint, or `public.erfolg_seq`. Run imports and
restores only after explicit approval for the target database; this repository
change does not execute SQL against production.

## Validation scope

The PostgreSQL test runner requires a running PostgreSQL 16 container with
Docker network mode `none`. It creates a uniquely named temporary database,
uses synthetic rows only, and drops that database when finished.
