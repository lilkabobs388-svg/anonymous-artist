-- Rooms and lobby. Run once in the Supabase SQL editor.
create table public.rooms (
  code text primary key,
  host_id uuid not null,
  updated_at timestamptz not null default now()
);
create table public.players (
  room_code text not null references public.rooms on delete cascade,
  user_id uuid not null,
  name text not null check (char_length(name) between 1 and 16),
  joined_at timestamptz not null default clock_timestamp(),
  primary key (room_code, user_id)
);

-- Players can only see their own rooms. All writes go through the functions below.
create function public.is_member(p_code text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from players where room_code = p_code and user_id = auth.uid())
$$;
alter table public.rooms enable row level security;
alter table public.players enable row level security;
create policy "members read room" on public.rooms for select to authenticated using (public.is_member(code));
create policy "members read players" on public.players for select to authenticated using (public.is_member(room_code));
revoke all on public.rooms, public.players from anon, authenticated;
grant select on public.rooms, public.players to authenticated;

create function public.create_room(p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  loop
    -- Four letters, no I or O.
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 24)::int, 1), '')
      into v_code from generate_series(1, 4);
    begin
      insert into rooms (code, host_id) values (v_code, auth.uid());
      exit;
    exception when unique_violation then
    end;
  end loop;
  insert into players (room_code, user_id, name) values (v_code, auth.uid(), trim(p_name));
  return v_code;
end $$;

create function public.join_room(p_code text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text := upper(trim(p_code));
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  -- Locking the room stops two people taking the last seat at once.
  perform 1 from rooms where code = v_code for update;
  if not found then raise exception 'NO_ROOM'; end if;
  if exists (select 1 from players where room_code = v_code and user_id = auth.uid()) then return v_code; end if;
  if (select count(*) from players where room_code = v_code) >= 10 then raise exception 'ROOM_FULL'; end if;
  insert into players (room_code, user_id, name) values (v_code, auth.uid(), trim(p_name));
  update rooms set updated_at = now() where code = v_code;
  return v_code;
end $$;

create function public.leave_room(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare v_next uuid;
begin
  perform 1 from rooms where code = p_code for update;
  delete from players where room_code = p_code and user_id = auth.uid();
  if not found then return; end if;
  select user_id into v_next from players where room_code = p_code order by joined_at limit 1;
  if v_next is null then
    delete from rooms where code = p_code;
  else
    -- If the host left, the longest-waiting player takes over.
    update rooms set host_id = case when host_id = auth.uid() then v_next else host_id end, updated_at = now()
      where code = p_code;
  end if;
end $$;

revoke execute on function public.create_room(text), public.join_room(text, text), public.leave_room(text) from public, anon;
grant execute on function public.create_room(text), public.join_room(text, text), public.leave_room(text) to authenticated;

-- Every change to a lobby touches its room row, so this is all the live updates need.
alter publication supabase_realtime add table public.rooms;
