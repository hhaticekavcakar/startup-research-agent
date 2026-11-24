-- 001_research_history.sql — Rivalfolio: per-user research history
-- Paste into Supabase Dashboard → SQL Editor and run once. Safe to re-run.
--
-- Each signed-in user sees and deletes only their own rows (RLS).
-- The server inserts rows with the user's own session, so no service-role
-- key is needed by the app.

create table if not exists public.research_history (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid()
                     references auth.users (id) on delete cascade,
  idea             text not null check (char_length(idea) between 1 and 2000),
  target_market    text not null check (target_market in ('turkiye', 'europe', 'usa', 'global')),
  analysis_type    text not null default 'quick' check (analysis_type in ('quick', 'deep')),
  language         text not null default 'tr' check (language in ('tr', 'en')),
  status           text not null check (status in ('completed', 'partial', 'failed')),
  competitor_count int  not null default 0 check (competitor_count between 0 and 10),
  -- The full CompetitorResearchResult as the API returned it (incl. market).
  result           jsonb not null check (pg_column_size(result) < 1000000),
  created_at       timestamptz not null default now()
);

create index if not exists research_history_user_created_idx
  on public.research_history (user_id, created_at desc);

-- Grants: anonymous visitors get nothing; signed-in users can read, add and
-- delete (RLS below limits them to their own rows). No UPDATE: history is
-- append-only, a result is never edited after it was saved.
revoke all on public.research_history from anon, authenticated;
grant select, insert, delete on public.research_history to authenticated;

alter table public.research_history enable row level security;

drop policy if exists "history_select_own" on public.research_history;
create policy "history_select_own" on public.research_history
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "history_insert_own" on public.research_history;
create policy "history_insert_own" on public.research_history
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "history_delete_own" on public.research_history;
create policy "history_delete_own" on public.research_history
  for delete to authenticated
  using (user_id = (select auth.uid()));
