-- 004_waitlist_approval.sql — Rivalfolio beta: early-access sign-up with team approval
-- Paste into Supabase Dashboard → SQL Editor and run once (after 001–003). Safe to re-run.
--
-- New sign-ups (/api/auth/signup) can sign in but cannot run real research
-- until the team approves them. Approval = a row in research_quota.
--
-- 1) Everyone who already has an account keeps the current beta limit (2).
insert into public.research_quota (user_id, max_researches, note)
select u.id, 2, 'beta: account opened before the waitlist'
from auth.users u
on conflict (user_id) do nothing;

-- 2) From now on, an account without a research_quota row has 0 researches
--    ("waiting for approval" in the app).
create or replace function public.research_default_limit()
returns int language sql immutable as $$ select 0 $$;

-- 3) Waiting list for the team (read it in the SQL editor; not exposed to users):
--    select * from public.waitlist_pending;
create or replace view public.waitlist_pending as
select u.id, u.email, u.created_at,
       u.raw_user_meta_data ->> 'name'   as name,
       u.raw_user_meta_data ->> 'reason' as reason,
       u.email_confirmed_at is not null  as email_confirmed
from auth.users u
left join public.research_quota q on q.user_id = u.id
where q.user_id is null
order by u.created_at;

revoke all on public.waitlist_pending from anon, authenticated;

-- To approve someone (2 researches during the beta):
--   insert into public.research_quota (user_id, max_researches, note)
--   select id, 2, 'beta: approved' from auth.users where email = 'person@example.com';
