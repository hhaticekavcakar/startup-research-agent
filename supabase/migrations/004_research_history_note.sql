-- 004_research_history_note.sql — Rivalfolio: a personal note on a saved research
-- Paste into Supabase Dashboard → SQL Editor and run once. Safe to re-run.
--
-- Users may write a short note on their own saved research. Only the `note`
-- column can be changed: the research result itself stays as it was saved
-- (column-level UPDATE grant), and only on the user's own rows (RLS).

alter table public.research_history
  add column if not exists note text not null default ''
    check (char_length(note) <= 1000);

-- Only the note is editable; idea, result, dates etc. remain append-only.
grant update (note) on public.research_history to authenticated;

drop policy if exists "history_update_own_note" on public.research_history;
create policy "history_update_own_note" on public.research_history
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
