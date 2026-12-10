-- 003_research_limit_2_and_refund.sql — Rivalfolio beta: 2 researches per user, refunds
-- Paste into Supabase Dashboard → SQL Editor and run once (after 001 and 002). Safe to re-run.
--
-- - Default limit: 2 real researches per user, in total (lifetime, not per day).
--   Developers (DEVELOPER_EMAILS on the server) are not counted at all.
--   A different limit for one user: a row in research_quota (see 002).
-- - consume_research_credit() now also returns the usage row id.
-- - refund_research_credit(id): gives the credit back when a research failed
--   completely (no result). Only the server's service role may call it, so a
--   user can never refund their own successful research.
-- - Only a counter row (user id + time) is stored, never the idea text.

create or replace function public.research_default_limit()
returns int language sql immutable as $$ select 2 $$;

create or replace function public.consume_research_credit()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  lim int;
  used int;
  new_id bigint;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  perform pg_advisory_xact_lock(hashtext('research_credit:' || uid::text));
  select coalesce((select q.max_researches from research_quota q where q.user_id = uid),
                  research_default_limit()) into lim;
  select count(*) into used from research_usage u where u.user_id = uid;
  if used >= lim then
    return json_build_object('allowed', false, 'used', used, 'limit', lim);
  end if;
  insert into research_usage (user_id) values (uid) returning id into new_id;
  return json_build_object('allowed', true, 'used', used + 1, 'limit', lim, 'usage_id', new_id);
end;
$$;

-- Refund: deletes one recent usage row. Service role only (see grants below).
create or replace function public.refund_research_credit(p_usage_id bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  deleted int;
begin
  delete from research_usage
  where id = p_usage_id and created_at > now() - interval '15 minutes';
  get diagnostics deleted = row_count;
  return deleted > 0;
end;
$$;

revoke all on function public.consume_research_credit() from public, anon;
grant execute on function public.consume_research_credit() to authenticated;
revoke all on function public.refund_research_credit(bigint) from public, anon, authenticated;
grant execute on function public.refund_research_credit(bigint) to service_role;
