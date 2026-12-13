-- Two demo groups for Apple's reviewers. Run once with the SQL editor (or execute_sql).
-- Re-running is safe: it deletes and recreates them.
--   REVW23  "Review Demo (voting open)"   - join it, vote, pitch, report, hide.
--   AFTER2  "Review Demo (after the movie)" - locked, with sample revealed results, the leaderboard and titles.
-- The results are sample answers for the demo only; the movie isn't out yet.
delete from public.groups where code in ('REVW23', 'AFTER2');
delete from auth.users where id::text like 'de300000-0000-4000-8000-00000000000%';

insert into auth.users (id, aud, role, is_anonymous, created_at, updated_at) values
  ('de300000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', true, now(), now()),
  ('de300000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', true, now(), now()),
  ('de300000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', true, now(), now());

do $$
declare
  a uuid := 'de300000-0000-4000-8000-000000000001';
  b uuid := 'de300000-0000-4000-8000-000000000002';
  c uuid := 'de300000-0000-4000-8000-000000000003';
  g_open uuid;
  g_done uuid;
  p1 uuid;
  p2 uuid;
begin
  -- Open group: lock far in the future so the reviewer can vote and pitch.
  insert into public.groups (code, name, host_user_id, lock_at, lock_mode)
    values ('REVW23', 'Review Demo (voting open)', a, '2027-12-31T00:00:00Z', 'open') returning id into g_open;
  insert into public.players (group_id, user_id, name, created_at) values
    (g_open, a, 'Alex (demo host)', now() - interval '3 hours'),
    (g_open, b, 'Jordan', now() - interval '2 hours'),
    (g_open, c, 'Sam', now() - interval '1 hour');
  insert into public.votes (group_id, user_id, theory_id, value) values
    (g_open, a, 'doom_is_tony', 'yes'), (g_open, a, 'thor_dies', 'no'), (g_open, a, 'son_name', 'James'),
    (g_open, b, 'doom_is_tony', 'yes'), (g_open, b, 'hulk_shows', 'yes'),
    (g_open, c, 'doom_is_tony', 'no'), (g_open, c, 'bucky_dies', 'yes');
  insert into public.pitches (group_id, user_id, text) values
    (g_open, b, 'The last shot of the movie is Doom sitting on a throne made of shields');
  insert into public.results (group_id, theory_id, value, revealed) values
    (g_open, 'credits_scenes', '2', true),
    (g_open, 'steve_other_earth', 'yes', true);

  -- Locked group: everything revealed so the after-the-movie screens have something to show.
  insert into public.groups (code, name, host_user_id, lock_at, lock_mode)
    values ('AFTER2', 'Review Demo (after the movie)', a, '2026-12-01T00:00:00Z', 'open') returning id into g_done;
  insert into public.players (group_id, user_id, name, created_at) values
    (g_done, a, 'Alex (demo host)', now() - interval '3 hours'),
    (g_done, b, 'Jordan', now() - interval '2 hours'),
    (g_done, c, 'Sam', now() - interval '1 hour');
  insert into public.pitches (group_id, user_id, text, created_at) values
    (g_done, b, 'Thor gets the last word in the movie', now() - interval '90 minutes') returning id into p1;
  insert into public.pitches (group_id, user_id, text, created_at) values
    (g_done, c, 'Sam keeps the shield at the very end', now() - interval '80 minutes') returning id into p2;
  insert into public.votes (group_id, user_id, theory_id, value) values
    (g_done, a, 'doom_is_tony', 'yes'), (g_done, b, 'doom_is_tony', 'yes'), (g_done, c, 'doom_is_tony', 'no'),
    (g_done, a, 'thor_dies', 'yes'), (g_done, b, 'thor_dies', 'no'), (g_done, c, 'thor_dies', 'no'),
    (g_done, a, 'son_name', 'James'), (g_done, b, 'son_name', 'James'), (g_done, c, 'son_name', 'Steven'),
    (g_done, a, 'pitch:' || p1, 'no'), (g_done, b, 'pitch:' || p1, 'yes'), (g_done, c, 'pitch:' || p1, 'yes'),
    (g_done, a, 'pitch:' || p2, 'yes'), (g_done, c, 'pitch:' || p2, 'yes');
  insert into public.results (group_id, theory_id, value, revealed) values
    (g_done, 'doom_is_tony', 'yes', true),
    (g_done, 'thor_dies', 'no', true),
    (g_done, 'son_name', 'James', true),
    (g_done, 'pitch:' || p1, 'yes', true),
    (g_done, 'pitch:' || p2, 'unclear', true);
  -- Lock it last (the write rules refuse votes once locked).
  update public.groups set lock_mode = 'locked' where id = g_done;
end;
$$;
