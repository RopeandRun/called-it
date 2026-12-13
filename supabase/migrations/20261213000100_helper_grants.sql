-- The policy helpers are only needed by signed-in players (every player signs in anonymously).
revoke all on function public.is_member(uuid) from public, anon;
revoke all on function public.is_host(uuid) from public, anon;
revoke all on function public.is_locked(uuid) from public, anon;
grant execute on function public.is_member(uuid) to authenticated;
grant execute on function public.is_host(uuid) to authenticated;
grant execute on function public.is_locked(uuid) to authenticated;
