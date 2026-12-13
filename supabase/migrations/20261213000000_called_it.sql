-- Called It: groups, players, votes, crew pitches, results and reports.
--
-- Who can do what (enforced here, not just in the app):
--   * Only members of a group read that group's rows.
--   * Players write only their own votes and pitches, and only while the group is unlocked.
--   * Nobody reads anyone else's votes until the group locks. Your own votes are always yours to read.
--   * Only the host writes results, the lock mode and a pitch's hidden flag.
--   * Results that aren't revealed yet are readable only by the host.
-- Players join and create groups only through create_group / join_group.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- word filter
-- Kept in step with src/content/blocked-words.json (npm test checks).
create or replace function public.has_blocked_words(t text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  with norm as (
    select regexp_split_to_array(
      trim(regexp_replace(translate(lower(coalesce(t, '')), '013457@$', 'oieastas'), '[^a-z]+', ' ', 'g')),
      ' '
    ) as words
  )
  select exists (
    select 1
    from norm, unnest(norm.words) as w
    where w = any (array[
        'dick','cock','pussy','fag','twat','kike','spic','chink','tranny','rape','raped','rapist',
        'wanker','bastard','cum','tits','porn','nazi'
      ])
      or exists (
        select 1
        from unnest(array[
          'fuck','shit','cunt','bitch','nigg','fagg','motherf','whore','slut','retard','asshole','dickhead'
        ]) as s
        where starts_with(w, s)
      )
  );
$$;

-- ---------------------------------------------------------------- tables
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$'),
  name text not null check (char_length(name) between 1 and 40 and not public.has_blocked_words(name)),
  host_user_id uuid not null references auth.users (id) on delete cascade,
  pack_id text not null default 'doomsday',
  lock_at timestamptz not null default '2026-12-20T00:00:00Z',
  lock_mode text not null default 'auto' check (lock_mode in ('auto', 'open', 'locked')),
  created_at timestamptz not null default now()
);

create table public.players (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24 and not public.has_blocked_words(name)),
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.votes (
  group_id uuid not null,
  user_id uuid not null,
  theory_id text not null check (theory_id ~ '^([a-z0-9_]{1,60}|pitch:[0-9a-f-]{36})$'),
  value text not null check (char_length(value) between 1 and 200),
  updated_at timestamptz not null default now(),
  primary key (group_id, user_id, theory_id),
  foreign key (group_id, user_id) references public.players (group_id, user_id) on delete cascade
);

create table public.pitches (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  user_id uuid not null,
  text text not null check (char_length(btrim(text)) between 3 and 160 and not public.has_blocked_words(text)),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (group_id, user_id) references public.players (group_id, user_id) on delete cascade
);
create index pitches_group_idx on public.pitches (group_id);

create table public.results (
  group_id uuid not null references public.groups (id) on delete cascade,
  theory_id text not null check (theory_id ~ '^([a-z0-9_]{1,60}|pitch:[0-9a-f-]{36})$'),
  value text not null check (char_length(value) between 1 and 200),
  revealed boolean not null default false,
  revealed_at timestamptz,
  primary key (group_id, theory_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  pitch_id uuid not null references public.pitches (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (pitch_id, reporter_id)
);

-- ---------------------------------------------------------------- helpers
create or replace function public.is_member(g uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.players p where p.group_id = g and p.user_id = auth.uid());
$$;

create or replace function public.is_host(g uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups x where x.id = g and x.host_user_id = auth.uid());
$$;

create or replace function public.is_locked(g uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select x.lock_mode = 'locked' or (x.lock_mode = 'auto' and now() >= x.lock_at)
     from public.groups x where x.id = g),
    true);
$$;

-- ---------------------------------------------------------------- triggers
-- At most 3 pitches per person per group, and only while voting is open.
create or replace function public.pitch_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.pitches p where p.group_id = new.group_id and p.user_id = new.user_id) >= 3 then
    raise exception 'You can pitch up to 3 theories.' using errcode = 'check_violation';
  end if;
  new.text := btrim(new.text);
  new.hidden := false;
  return new;
end;
$$;
create trigger pitches_limit before insert on public.pitches
  for each row execute function public.pitch_limit();

-- A pitch that goes away takes its votes, result and reports with it.
create or replace function public.pitch_cleanup()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.votes v where v.group_id = old.group_id and v.theory_id = 'pitch:' || old.id::text;
  delete from public.results r where r.group_id = old.group_id and r.theory_id = 'pitch:' || old.id::text;
  return old;
end;
$$;
create trigger pitches_cleanup after delete on public.pitches
  for each row execute function public.pitch_cleanup();

create or replace function public.result_stamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.revealed and (tg_op = 'INSERT' or not old.revealed) then
    new.revealed_at := now();
  elsif not new.revealed then
    new.revealed_at := null;
  end if;
  return new;
end;
$$;
create trigger results_stamp before insert or update on public.results
  for each row execute function public.result_stamp();

create or replace function public.vote_stamp()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger votes_stamp before insert or update on public.votes
  for each row execute function public.vote_stamp();

-- ---------------------------------------------------------------- row level security
alter table public.groups enable row level security;
alter table public.players enable row level security;
alter table public.votes enable row level security;
alter table public.pitches enable row level security;
alter table public.results enable row level security;
alter table public.reports enable row level security;

create policy groups_read on public.groups for select to authenticated
  using (public.is_member(id));
create policy groups_host_update on public.groups for update to authenticated
  using (public.is_host(id)) with check (public.is_host(id));

create policy players_read on public.players for select to authenticated
  using (public.is_member(group_id));
create policy players_rename on public.players for update to authenticated
  using (user_id = auth.uid() and not public.is_locked(group_id))
  with check (user_id = auth.uid() and not public.is_locked(group_id));

create policy votes_read on public.votes for select to authenticated
  using (user_id = auth.uid() or (public.is_member(group_id) and public.is_locked(group_id)));
create policy votes_insert on public.votes for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(group_id) and not public.is_locked(group_id));
create policy votes_update on public.votes for update to authenticated
  using (user_id = auth.uid() and not public.is_locked(group_id))
  with check (user_id = auth.uid() and public.is_member(group_id) and not public.is_locked(group_id));
create policy votes_delete on public.votes for delete to authenticated
  using (user_id = auth.uid() and not public.is_locked(group_id));

create policy pitches_read on public.pitches for select to authenticated
  using (public.is_member(group_id) and (not hidden or user_id = auth.uid() or public.is_host(group_id)));
create policy pitches_insert on public.pitches for insert to authenticated
  with check (user_id = auth.uid() and public.is_member(group_id) and not public.is_locked(group_id));
create policy pitches_delete_own on public.pitches for delete to authenticated
  using ((user_id = auth.uid() and not public.is_locked(group_id)) or public.is_host(group_id));
create policy pitches_host_hide on public.pitches for update to authenticated
  using (public.is_host(group_id)) with check (public.is_host(group_id));

create policy results_read on public.results for select to authenticated
  using (public.is_host(group_id) or (revealed and public.is_member(group_id)));
create policy results_host_insert on public.results for insert to authenticated
  with check (public.is_host(group_id));
create policy results_host_update on public.results for update to authenticated
  using (public.is_host(group_id)) with check (public.is_host(group_id));
create policy results_host_delete on public.results for delete to authenticated
  using (public.is_host(group_id));

create policy reports_insert on public.reports for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and public.is_member(group_id)
    and exists (select 1 from public.pitches p where p.id = pitch_id and p.group_id = reports.group_id)
  );
create policy reports_host_read on public.reports for select to authenticated
  using (public.is_host(group_id));

-- Column-level grants: even the host can only change lock_mode on a group, and only hidden on a pitch.
revoke all on public.groups, public.players, public.votes, public.pitches, public.results, public.reports from anon, authenticated;
grant select, update (lock_mode) on public.groups to authenticated;
grant select, update (name) on public.players to authenticated;
grant select, insert, update (group_id, user_id, theory_id, value, updated_at), delete on public.votes to authenticated;
grant select, insert (group_id, user_id, text), update (hidden), delete on public.pitches to authenticated;
grant select, insert, update (group_id, theory_id, value, revealed, revealed_at), delete on public.results to authenticated;
grant select, insert (group_id, pitch_id, reporter_id) on public.reports to authenticated;

-- ---------------------------------------------------------------- RPCs
create or replace function public.create_group(group_name text, player_name text)
returns public.groups
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  chars constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  new_code text;
  g public.groups;
begin
  if uid is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  if (select count(*) from public.groups x where x.host_user_id = uid) >= 5 then
    raise exception 'You already host 5 groups.' using errcode = 'check_violation';
  end if;
  loop
    new_code := '';
    for i in 1..6 loop
      new_code := new_code || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    exit when not exists (select 1 from public.groups x where x.code = new_code);
  end loop;
  insert into public.groups (code, name, host_user_id)
    values (new_code, btrim(group_name), uid) returning * into g;
  insert into public.players (group_id, user_id, name) values (g.id, uid, btrim(player_name));
  return g;
end;
$$;

create or replace function public.join_group(group_code text, player_name text)
returns public.groups
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  g public.groups;
begin
  if uid is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  select * into g from public.groups x where x.code = upper(btrim(group_code));
  if not found then
    raise exception 'No group with that code. Check it and try again.' using errcode = 'no_data_found';
  end if;
  if not exists (select 1 from public.players p where p.group_id = g.id and p.user_id = uid) then
    if (select count(*) from public.players p where p.group_id = g.id) >= 50 then
      raise exception 'That group is full.' using errcode = 'check_violation';
    end if;
    insert into public.players (group_id, user_id, name) values (g.id, uid, btrim(player_name));
  end if;
  return g;
end;
$$;

-- Hands the host role to the longest-standing other player, or deletes the group if nobody is left.
create or replace function public.hand_off_or_close(g uuid, leaving uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  heir uuid;
begin
  select p.user_id into heir from public.players p
    where p.group_id = g and p.user_id <> leaving order by p.created_at limit 1;
  if heir is null then
    delete from public.groups x where x.id = g;
  else
    update public.groups x set host_user_id = heir where x.id = g;
  end if;
end;
$$;
revoke all on function public.hand_off_or_close(uuid, uuid) from public, anon, authenticated;

create or replace function public.leave_group(g uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then return; end if;
  if exists (select 1 from public.groups x where x.id = g and x.host_user_id = uid) then
    perform public.hand_off_or_close(g, uid);
  end if;
  delete from public.reports r where r.group_id = g and r.reporter_id = uid;
  delete from public.players p where p.group_id = g and p.user_id = uid;
end;
$$;

-- Deletes everything about the caller: player rows (votes and pitches go with them),
-- reports, hosted groups (handed off or closed) and the anonymous sign-in itself.
create or replace function public.delete_my_data()
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  g uuid;
begin
  if uid is null then return; end if;
  for g in select x.id from public.groups x where x.host_user_id = uid loop
    perform public.hand_off_or_close(g, uid);
  end loop;
  delete from public.reports r where r.reporter_id = uid;
  delete from public.players p where p.user_id = uid;
  delete from auth.users u where u.id = uid;
end;
$$;

revoke all on function public.create_group(text, text) from public, anon;
revoke all on function public.join_group(text, text) from public, anon;
revoke all on function public.leave_group(uuid) from public, anon;
revoke all on function public.delete_my_data() from public, anon;
grant execute on function public.create_group(text, text) to authenticated;
grant execute on function public.join_group(text, text) to authenticated;
grant execute on function public.leave_group(uuid) to authenticated;
grant execute on function public.delete_my_data() to authenticated;
revoke all on function public.pitch_limit() from public, anon, authenticated;
revoke all on function public.pitch_cleanup() from public, anon, authenticated;

-- ---------------------------------------------------------------- realtime
-- Postgres changes respect the policies above, so a reveal reaches members only once it's revealed.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  alter publication supabase_realtime add table
    public.groups, public.players, public.votes, public.pitches, public.results;
end;
$$;
