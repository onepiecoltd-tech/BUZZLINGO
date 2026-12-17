-- Android widget: atomically merge bookmark records into the current user's progress.
-- Apply in Supabase SQL Editor as project owner after schema.sql. Idempotent.
-- No service role client, no new table, no SECURITY DEFINER.
begin;

create or replace function public.buzz_bookmark_valid(p_id text, p_value jsonb)
returns boolean language sql immutable security invoker set search_path = '' as $$
 select case
 when p_id ~ '^L[1-7]-[0-9]{4}$'
   and jsonb_typeof(p_value)='object'
   and jsonb_typeof(p_value->'saved')='boolean'
   and jsonb_typeof(p_value->'at')='number'
 then substring(p_id from 4)::int between 1 and
   (array[500,772,973,1000,1071,1140,5636])[substring(p_id from 2 for 1)::int]
   and (p_value->>'at')::numeric between 0 and 4102444800000
   and trunc((p_value->>'at')::numeric)=(p_value->>'at')::numeric
 else false end;
$$;

create or replace function public.buzz_merge_bookmarks(p_old jsonb, p_new jsonb)
returns jsonb language sql immutable security invoker set search_path = '' as $$
 select coalesce(jsonb_object_agg(coalesce(a.key,b.key),
   case
     when a.key is null then b.value
     when b.key is null then a.value
     when not public.buzz_bookmark_valid(b.key,b.value) then a.value
     when not public.buzz_bookmark_valid(a.key,a.value) then b.value
     when (b.value->>'at')::numeric > (a.value->>'at')::numeric then b.value
     when (b.value->>'at')::numeric = (a.value->>'at')::numeric and b.value->'saved'='false'::jsonb then b.value
     else a.value
   end), '{}'::jsonb)
 from jsonb_each(case when jsonb_typeof(p_old)='object' then p_old else '{}'::jsonb end) a
 full join jsonb_each(case when jsonb_typeof(p_new)='object' then p_new else '{}'::jsonb end) b using(key);
$$;

-- Legacy web clients submit the whole document. Preserve newer bookmark states
-- even when a stale web snapshot arrives after the native partial merge.
create or replace function public.buzz_preserve_bookmarks()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if jsonb_typeof(new.data)='object' then
   new.data := jsonb_set(new.data,'{catalogBookmarks}',
     public.buzz_merge_bookmarks(old.data->'catalogBookmarks',new.data->'catalogBookmarks'),true);
 end if;
 return new;
end;
$$;
drop trigger if exists buzz_preserve_bookmarks on public.progress;
create trigger buzz_preserve_bookmarks before update on public.progress
 for each row execute function public.buzz_preserve_bookmarks();

create or replace function public.merge_widget_bookmarks(p_bookmarks jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
 uid uuid := auth.uid();
 result jsonb;
begin
 if uid is null then raise exception 'Authentication required' using errcode='28000'; end if;
 if p_bookmarks is null or jsonb_typeof(p_bookmarks) <> 'object' then
   raise exception 'Invalid bookmark object' using errcode='22023';
 end if;
 if octet_length(p_bookmarks::text)>1500000 or
   (select count(*) from jsonb_each(p_bookmarks))>11092 or
   exists(select 1 from jsonb_each(p_bookmarks) e where not public.buzz_bookmark_valid(e.key,e.value))
 then raise exception 'Invalid bookmarks' using errcode='22023'; end if;

 -- Empty request is a read-only pull, so the foreground timer doesn't touch updated_at.
 if p_bookmarks='{}'::jsonb then
   select coalesce(data->'catalogBookmarks','{}'::jsonb) into result from public.progress where user_id=uid;
   return coalesce(result,'{}'::jsonb);
 end if;
 insert into public.progress as current_progress(user_id,data)
 values(uid,jsonb_build_object('v',1,'catalogBookmarks',p_bookmarks))
 on conflict(user_id) do update
 set data=jsonb_set(current_progress.data,'{catalogBookmarks}',
   public.buzz_merge_bookmarks(current_progress.data->'catalogBookmarks',excluded.data->'catalogBookmarks'),true)
 -- Avoid updating updated_at on an unchanged retry.
 where public.buzz_merge_bookmarks(current_progress.data->'catalogBookmarks',excluded.data->'catalogBookmarks')
       is distinct from coalesce(current_progress.data->'catalogBookmarks','{}'::jsonb)
 returning data->'catalogBookmarks' into result;
 if result is null then
   select coalesce(data->'catalogBookmarks','{}'::jsonb) into result from public.progress where user_id=uid;
 end if;
 return coalesce(result,'{}'::jsonb);
end;
$$;

revoke all on function public.merge_widget_bookmarks(jsonb) from public, anon;
grant execute on function public.merge_widget_bookmarks(jsonb) to authenticated;
-- These helper functions are pure (no row access); keep execution with the authenticated role.
revoke all on function public.buzz_bookmark_valid(text,jsonb) from public, anon;
revoke all on function public.buzz_merge_bookmarks(jsonb,jsonb) from public, anon;
revoke all on function public.buzz_preserve_bookmarks() from public, anon;
grant execute on function public.buzz_bookmark_valid(text,jsonb),public.buzz_merge_bookmarks(jsonb,jsonb),public.buzz_preserve_bookmarks() to authenticated, service_role;
commit;
