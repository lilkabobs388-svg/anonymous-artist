-- Run once in the Supabase SQL editor, after 003.
alter table players add own_name text;
create function random_name() returns text language sql volatile as $$
  select (array['Pumpkin','Mango','Sleepy','Turbo','Cosmic','Fuzzy','Sneaky','Jolly','Pickle','Golden'])[1+floor(random()*10)::int]
  || ' ' || (array['Otter','Panda','Falcon','Turtle','Penguin','Camel','Owl','Koala','Gecko','Whale'])[1+floor(random()*10)::int] $$;
create function name_player() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.own_name := new.name;
  if (select settings->>'names' from rooms where code = new.room_code) = 'random' then new.name := random_name(); end if;
  return new;
end $$;
create trigger name_player before insert on players for each row execute function name_player();
create function rename_players() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.settings->>'names' is distinct from old.settings->>'names' then
    update players set name = case when new.settings->>'names' = 'random' then random_name() else coalesce(own_name, name) end where room_code = new.code;
  end if;
  return new;
end $$;
create trigger rename_players after update of settings on rooms for each row execute function rename_players();
create function kick(p_code text, p_user uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from rooms where code = p_code and host_id = auth.uid() and phase = 'lobby' for update;
  if not found or p_user = auth.uid() then return; end if;
  delete from players where room_code = p_code and user_id = p_user;
  update rooms set updated_at = now() where code = p_code;
end $$;
revoke execute on function kick(text, uuid) from public, anon;
grant execute on function kick(text, uuid) to authenticated;
