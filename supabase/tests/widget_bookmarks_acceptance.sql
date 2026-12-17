-- Run ONLY after applying 20261217000000_widget_bookmarks.sql in a LOCAL/staging
-- Supabase database, not production. Tests use a transaction and roll back.
begin;
do $$
declare result jsonb;
begin
 if not public.buzz_bookmark_valid('L1-0001','{"at":0,"saved":true}'::jsonb) then raise exception 'Valid bookmark rejected'; end if;
 if public.buzz_bookmark_valid('L1-0501','{"at":1,"saved":true}'::jsonb) then raise exception 'Unknown ID accepted'; end if;
 if public.buzz_bookmark_valid('L1-0001','{"at":1.5,"saved":true}'::jsonb) then raise exception 'Fractional timestamp accepted'; end if;
 if public.buzz_bookmark_valid('L1-0001','{"at":1,"saved":"true"}'::jsonb) then raise exception 'Non-boolean accepted'; end if;
 result:=public.buzz_merge_bookmarks('{"L1-0001":{"at":5,"saved":false}}','{"L1-0001":{"at":4,"saved":true},"L2-0001":{"at":1,"saved":true}}');
 if result <> '{"L1-0001":{"at":5,"saved":false},"L2-0001":{"at":1,"saved":true}}'::jsonb then raise exception 'Merge failed'; end if;
 result:=public.buzz_merge_bookmarks('{"L1-0001":{"at":5,"saved":true}}','{"L1-0001":{"at":5,"saved":false}}');
 if result <> '{"L1-0001":{"at":5,"saved":false}}'::jsonb then raise exception 'Removal tie failed'; end if;
end $$;
-- Use two separate existing test users in local/staging and actual authenticated
-- JWTs for RPC/RLS concurrency tests; do not substitute service_role:
-- 1. user A has XP, lessons, SRS, and a bookmark; user B has different data.
-- 2. A calls RPC with a new mark; verify all A's non-bookmark JSON is unchanged.
-- 3. B calls with {}; verify it returns only B's marks.
-- 4. A un-saves and stale web writes A's old progress; verify tombstone wins.
-- 5. A logs out offline, B signs in; inspect Android account separation.
rollback;
