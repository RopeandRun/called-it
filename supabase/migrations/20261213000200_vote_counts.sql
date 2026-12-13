-- How many theories each member has voted on, for the Crew tab before lock.
-- Counts only: the votes themselves stay hidden until the group locks.
create or replace function public.vote_counts(g uuid)
returns table (user_id uuid, voted integer)
language sql stable security definer set search_path = '' as $$
  select v.user_id, count(*)::int
  from public.votes v
  where v.group_id = g and public.is_member(g)
  group by v.user_id;
$$;
revoke all on function public.vote_counts(uuid) from public, anon;
grant execute on function public.vote_counts(uuid) to authenticated;
