-- 002_research_quota.sql — Rivalfolio: per-user research limit
-- Paste into Supabase Dashboard → SQL Editor and run once. Safe to re-run.
--
-- Every real research (Tavily + Gemini) uses one credit. The default limit is
-- 4 per user (lifetime). To give someone a different limit, add a row to
-- research_quota (see the bottom of this file). Retries, demo data and cached
-- results do not use credits (the app does not call the function for them).
--
-- Users can only READ their own rows. They can never delete usage rows, so
-- deleting history does not give credits back.

-- 1) Per-user overrides (optional). No row = the default limit below.
create table if not exists public.research_quota (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  max_researches int  not null check (max_researches between 0 and 100000),
  note           text,
  updated_at     timestamptz not null default now()
);

-- 2) One row per research that used a credit.
create table if not exists public.research_usage (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists research_usage_user_idx on public.research_usage (user_id);

revoke all on public.research_quota from anon, authenticated;
revoke all on public.research_usage from anon, authenticated;
grant select on public.research_quota to authenticated;
grant select on public.research_usage to authenticated;

alter table public.research_quota enable row level security;
alter table public.research_usage enable row level security;

drop policy if exists "quota_select_own" on public.research_quota;
create policy "quota_select_own" on public.research_quota
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "usage_select_own" on public.research_usage;
create policy "usage_select_own" on public.research_usage
  for select to authenticated using (user_id = (select auth.uid()));

-- 3) Default limit in one place.
create or replace function public.research_default_limit()
returns int language sql immutable as $$ select 4 $$;

-- 4) Current usage of the signed-in user: { used, limit, remaining }.
create or replace function public.get_research_quota()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  lim int;
  used int;
begin
  if uid is null then
    raise exception 'not signed in' using errcode = '28000';
  end if;
  select coalesce((select q.max_researches from research_quota q where q.user_id = uid),
                  research_default_limit()) into lim;
  select count(*) into used from research_usage u where u.user_id = uid;
  return json_build_object('used', used, 'limit', lim, 'remaining', greatest(lim - used, 0));
end;
$$;

-- 5) Atomically uses one credit for the signed-in user if one is left.
--    The per-user lock makes parallel requests wait, so the limit cannot be
--    passed by sending many requests at once. Returns { allowed, used, limit }.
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
  insert into research_usage (user_id) values (uid);
  return json_build_object('allowed', true, 'used', used + 1, 'limit', lim);
end;
$$;

revoke all on function public.get_research_quota() from public, anon;
revoke all on function public.consume_research_credit() from public, anon;
grant execute on function public.get_research_quota() to authenticated;
grant execute on function public.consume_research_credit() to authenticated;

-- ---------------------------------------------------------------------------
-- Giving someone a different limit (run separately, change the e-mail/number):
--
--   insert into public.research_quota (user_id, max_researches, note)
--   select id, 1000, 'proje ekibi' from auth.users where email = 'ornek@mail.com'
--   on conflict (user_id) do update set max_researches = excluded.max_researches,
--                                       note = excluded.note, updated_at = now();
--
-- Seeing everyone's usage:
--
--   select u.email, count(r.id) as used,
--          coalesce(q.max_researches, public.research_default_limit()) as max
--   from auth.users u
--   left join public.research_usage r on r.user_id = u.id
--   left join public.research_quota q on q.user_id = u.id
--   group by u.email, q.max_researches order by used desc;
