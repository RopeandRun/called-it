-- RLS tests. Run with: npm run test:db (needs a local Postgres; see scripts/test-db.sh).
-- H = host, M = member, O = outsider (signed in, not in the group).
\set ON_ERROR_STOP on
\set QUIET on
\o /dev/null

insert into auth.users (id) values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222'),
  ('33333333-3333-3333-3333-333333333333');

-- Host creates the group, member joins.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
create temp table g as select * from public.create_group('Doomsday Night', 'DJ');
grant select on g to authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select public.join_group(lower((select code from g)), 'Sam') is not null as joined;

-- 1. Codes avoid ambiguous letters.
do $$ begin
  if (select code from g) !~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$' then raise exception 'FAIL: bad code'; end if;
end $$;

-- 2. A non-member can't read the group or its players.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$ begin
  if exists (select 1 from public.vote_counts((select id from g))) then raise exception 'FAIL: outsider sees counts'; end if;
  if exists (select 1 from public.groups) then raise exception 'FAIL: outsider sees groups'; end if;
  if exists (select 1 from public.players) then raise exception 'FAIL: outsider sees players'; end if;
end $$;
-- ...and can't vote in it.
do $$ begin
  insert into public.votes (group_id, user_id, theory_id, value)
    values ((select id from g), '33333333-3333-3333-3333-333333333333', 'doom_is_tony', 'yes');
  raise exception 'FAIL: outsider voted';
exception when insufficient_privilege or foreign_key_violation then null; end $$;

-- 3. Members vote; before lock a member can't read others' votes, only their own.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.votes (group_id, user_id, theory_id, value) values ((select id from g), auth.uid(), 'doom_is_tony', 'yes');
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
insert into public.votes (group_id, user_id, theory_id, value) values ((select id from g), auth.uid(), 'doom_is_tony', 'no');
-- upsert (what the app sends) works for your own vote
insert into public.votes (group_id, user_id, theory_id, value) values ((select id from g), auth.uid(), 'doom_is_tony', 'yes')
  on conflict (group_id, user_id, theory_id) do update set value = excluded.value;
do $$ begin
  if (select count(*) from public.votes) <> 1 then raise exception 'FAIL: member sees other votes before lock'; end if;
  if (select value from public.votes) <> 'yes' then raise exception 'FAIL: upsert did not change own vote'; end if;
end $$;
-- can't write a vote as someone else
do $$ begin
  insert into public.votes (group_id, user_id, theory_id, value)
    values ((select id from g), '11111111-1111-1111-1111-111111111111', 'shield_origin', 'x');
  raise exception 'FAIL: wrote a vote for someone else';
exception when insufficient_privilege then null; end $$;

-- vote_counts gives counts (not values) before lock, and nothing to outsiders.
do $$ begin
  if (select count(*) from public.vote_counts((select id from g))) <> 2 then raise exception 'FAIL: vote_counts'; end if;
end $$;

-- 4. Pitches: max 3, word filter, members only.
insert into public.pitches (group_id, user_id, text) values ((select id from g), auth.uid(), 'Doom sits on a throne of shields');
insert into public.pitches (group_id, user_id, text) values ((select id from g), auth.uid(), 'Sam keeps the shield at the end');
insert into public.pitches (group_id, user_id, text) values ((select id from g), auth.uid(), 'Thor gets the last word');
do $$ begin
  insert into public.pitches (group_id, user_id, text) values ((select id from g), auth.uid(), 'A fourth one');
  raise exception 'FAIL: fourth pitch allowed';
exception when check_violation then null; end $$;
do $$ begin
  update public.players set name = 'sh1thead' where user_id = auth.uid();
  raise exception 'FAIL: blocked word in name allowed';
exception when check_violation then null; end $$;

-- 5. Nobody but the host writes results, lock mode or hidden.
do $$ begin
  insert into public.results (group_id, theory_id, value, revealed) values ((select id from g), 'doom_is_tony', 'yes', true);
  raise exception 'FAIL: member wrote a result';
exception when insufficient_privilege then null; end $$;
do $$ declare n int; begin
  update public.groups set lock_mode = 'open'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: member changed lock mode'; end if;
  update public.pitches set hidden = true; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: member hid a pitch'; end if;
end $$;
do $$ begin
  update public.groups set host_user_id = auth.uid();
  raise exception 'FAIL: member changed host';
exception when insufficient_privilege then null; end $$;

-- Host writes an unrevealed result: only the host can read it.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.results (group_id, theory_id, value) values ((select id from g), 'doom_is_tony', 'yes');
do $$ begin
  update public.groups set host_user_id = '22222222-2222-2222-2222-222222222222';
  raise exception 'FAIL: host changed host_user_id directly';
exception when insufficient_privilege then null; end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  if exists (select 1 from public.results) then raise exception 'FAIL: member sees unrevealed result'; end if;
end $$;

-- 6. Host locks. Writes fail after lock; votes become readable.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
update public.groups set lock_mode = 'locked';
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  insert into public.votes (group_id, user_id, theory_id, value) values ((select id from g), auth.uid(), 'shield_origin', 'x');
  raise exception 'FAIL: vote after lock';
exception when insufficient_privilege then null; end $$;
do $$ declare n int; begin
  update public.votes set value = 'no'; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: changed vote after lock'; end if;
  delete from public.votes; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: deleted vote after lock'; end if;
  delete from public.pitches; get diagnostics n = row_count;
  if n <> 0 then raise exception 'FAIL: deleted pitch after lock'; end if;
  if (select count(*) from public.votes) <> 2 then raise exception 'FAIL: votes not readable after lock'; end if;
end $$;
do $$ begin
  insert into public.pitches (group_id, user_id, text) values ((select id from g), auth.uid(), 'Too late now');
  raise exception 'FAIL: pitch after lock';
exception when insufficient_privilege or check_violation then null; end $$;

-- Auto mode: lock_at in the past locks too.
reset role;
update public.groups set lock_mode = 'auto', lock_at = now() - interval '1 minute';
set role authenticated;
do $$ begin
  insert into public.votes (group_id, user_id, theory_id, value) values ((select id from g), auth.uid(), 'shield_origin', 'x');
  raise exception 'FAIL: vote after auto lock';
exception when insufficient_privilege then null; end $$;
reset role;
update public.groups set lock_mode = 'locked', lock_at = '2026-12-20T00:00:00Z';
set role authenticated;

-- 7. Reveal: member then sees it.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
update public.results set revealed = true where theory_id = 'doom_is_tony';
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  if (select count(*) from public.results where revealed and revealed_at is not null) <> 1 then
    raise exception 'FAIL: member cannot see revealed result';
  end if;
end $$;

-- 8. Reports: member reports, only host reads them; host hides; hidden pitch disappears for others.
insert into public.reports (group_id, pitch_id, reporter_id)
  values ((select id from g), (select id from public.pitches order by created_at limit 1), auth.uid());
do $$ begin
  if exists (select 1 from public.reports) then raise exception 'FAIL: member reads reports'; end if;
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$ begin
  if (select count(*) from public.reports) <> 1 then raise exception 'FAIL: host cannot read reports'; end if;
end $$;
update public.pitches set hidden = true where text like 'Thor%';
reset role;
insert into auth.users (id) values ('44444444-4444-4444-4444-444444444444');
set role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
select public.join_group((select code from g), 'Late Larry') is not null as joined_after_lock;
do $$ begin
  if (select count(*) from public.pitches) <> 2 then raise exception 'FAIL: hidden pitch visible to others'; end if;
end $$;

-- 9. Delete my data: member's rows and auth user go; host leaving hands the group on.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select public.delete_my_data();
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.delete_my_data();
reset role;
do $$ begin
  if exists (select 1 from auth.users where id in ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111')) then
    raise exception 'FAIL: auth user not deleted';
  end if;
  if exists (select 1 from public.players where user_id = '22222222-2222-2222-2222-222222222222') then raise exception 'FAIL: player row left'; end if;
  if exists (select 1 from public.votes where user_id = '22222222-2222-2222-2222-222222222222') then raise exception 'FAIL: votes left'; end if;
  if exists (select 1 from public.pitches) then raise exception 'FAIL: pitches left'; end if;
  if (select host_user_id from public.groups) <> '44444444-4444-4444-4444-444444444444' then raise exception 'FAIL: host not handed off'; end if;
end $$;

-- 10. Word filter samples.
do $$ begin
  if not public.has_blocked_words('What the F*CK fuckin') then raise exception 'FAIL: filter missed'; end if;
  if not public.has_blocked_words('5h1t') then raise exception 'FAIL: filter missed leet'; end if;
  if public.has_blocked_words('Dickens wrote Scunthorpe cocktails') then raise exception 'FAIL: filter too eager'; end if;
end $$;

\o
\echo 'RLS tests passed'
