-- Online rounds. Run once in the Supabase SQL editor, after 002.
alter table rooms add phase text not null default 'lobby', add round int not null default 0, add game_no int not null default 0,
  add judges uuid[] not null default '{}', add roster jsonb not null default '[]', add totals jsonb not null default '{}',
  add prev_totals jsonb not null default '{}', add hints uuid[] not null default '{}', add prompt_id text, add deadline timestamptz;
create table prompts (id text primary key, category text, difficulty text);
create table secrets (room_code text primary key references rooms on delete cascade, prompt_ids text[]);
create table entries (room_code text references rooms on delete cascade, user_id uuid, label text,
  strokes jsonb not null default '[]', submitted bool not null default false, ratings jsonb not null default '{}',
  average numeric not null default 0, place int not null default 0, points numeric not null default 0, primary key (room_code, user_id));
-- No direct access: everything secret is filtered by get_state.
alter table prompts enable row level security;
alter table secrets enable row level security;
alter table entries enable row level security;
revoke all on prompts, secrets, entries from anon, authenticated;

create function new_round(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare r rooms;
begin
  select * into r from rooms where code = p_code;
  delete from entries where room_code = p_code;
  insert into entries (room_code, user_id, label)
    select p_code, user_id, chr(64 + (row_number() over (order by random()))::int) from players
    where room_code = p_code and not user_id = any(r.judges);
  update rooms set round = r.round + 1, hints = '{}', prev_totals = totals,
    prompt_id = (select prompt_ids[r.round + 1] from secrets where room_code = p_code) where code = p_code;
end $$;

create function begin_draw(p_code text) returns void language sql security definer set search_path = public as $$
  update rooms set phase = 'draw', deadline = now() + make_interval(secs => (settings->>'drawSeconds')::int) where code = p_code
$$;

create function score(p_code text) returns void language plpgsql security definer set search_path = public as $$
begin
  update entries set average = coalesce((select avg(value::numeric) from jsonb_each_text(ratings)), 0) where room_code = p_code;
  with o as (select user_id, average, row_number() over (order by average desc) pos, rank() over (order by average desc) pl
             from entries where room_code = p_code),
  s as (select user_id, pl, avg(coalesce((array[20,17,15,13,11,9,7,5,3])[pos], 1)) over (partition by average) pts from o)
  update entries e set place = s.pl, points = s.pts from s where e.room_code = p_code and e.user_id = s.user_id;
  update rooms set phase = 'results', deadline = now(), totals = totals || coalesce((select jsonb_object_agg(user_id,
    coalesce((totals->>user_id::text)::numeric, 0) + points) from entries where room_code = p_code), '{}') where code = p_code;
end $$;

create function advance(p_code text) returns void language plpgsql security definer set search_path = public as $$
declare r rooms;
begin
  select * into r from rooms where code = p_code for update;
  if r.phase = 'roles' and now() > r.deadline then perform begin_draw(p_code);
  elsif r.phase = 'draw' and (now() > r.deadline + interval '4 seconds' or not exists (
      select 1 from entries e join players p using (room_code, user_id) where e.room_code = p_code and not e.submitted)) then
    update rooms set phase = 'judging', deadline = now() + interval '3 minutes' where code = p_code;
  elsif r.phase = 'judging' and (now() > r.deadline or not exists (
      select 1 from entries e, players p where e.room_code = p_code and p.room_code = p_code
      and p.user_id = any(r.judges) and not e.ratings ? p.user_id::text)) then
    perform score(p_code);
  end if;
end $$;

create function get_state(p_code text) returns jsonb language plpgsql security definer set search_path = public as $$
declare r rooms; me uuid := auth.uid();
begin
  if not is_member(p_code) then return null; end if;
  perform advance(p_code);
  select * into r from rooms where code = p_code;
  return (to_jsonb(r) - 'deadline') || jsonb_build_object(
    'ms_left', greatest(0, extract(epoch from r.deadline - now()) * 1000),
    'done', (select count(*) from entries where room_code = p_code and submitted),
    'entries', coalesce((select jsonb_agg(jsonb_build_object(
        'artist', case when r.phase in ('results','final') or user_id = me then user_id::text else 'hidden-' || label end,
        'label', label, 'submitted', submitted,
        'strokes', case when r.phase in ('results','final') or user_id = me or (r.phase = 'judging' and me = any(r.judges)) then strokes else '[]' end,
        'ratings', case when r.phase in ('results','final') then ratings
                        when ratings ? me::text then jsonb_build_object(me::text, ratings->me::text) else '{}' end,
        'average', average, 'place', place, 'points', points) order by place, label)
      from entries where room_code = p_code), '[]'));
end $$;

create function act(p_code text, p_action text, p_data jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare r rooms; me uuid := auth.uid(); n int; j int;
begin
  if not is_member(p_code) then raise exception 'NOT_MEMBER'; end if;
  perform advance(p_code);
  select * into r from rooms where code = p_code;
  if p_action = 'start' and r.phase = 'lobby' and r.host_id = me then
    select count(*) into n from players where room_code = p_code;
    j := (r.settings->>'judges')::int;
    if n < 4 or n - j < 2 then raise exception 'PLAYERS'; end if;
    insert into secrets values (p_code, array(select id from prompts order by
        (case when r.settings->>'category' in ('Mix', category) then 2 else 0 end)
        + (case when r.settings->>'difficulty' in ('Mix', difficulty) then 1 else 0 end) desc, random()
        limit (r.settings->>'rounds')::int))
      on conflict (room_code) do update set prompt_ids = excluded.prompt_ids;
    update rooms set phase = 'roles', round = 0, game_no = game_no + 1, totals = '{}', deadline = now() + interval '30 seconds',
      judges = array(select user_id from players where room_code = p_code order by random() limit j),
      roster = (select jsonb_agg(jsonb_build_object('id', user_id, 'name', name) order by joined_at) from players where room_code = p_code)
      where code = p_code;
    perform new_round(p_code);
  elsif p_action = 'begin' and r.phase = 'roles' and r.host_id = me then perform begin_draw(p_code);
  elsif p_action in ('draft', 'submit') and r.phase = 'draw' then
    update entries set strokes = p_data, submitted = (p_action = 'submit') where room_code = p_code and user_id = me and not submitted;
  elsif p_action = 'rate' and r.phase = 'judging' and me = any(r.judges) then
    update entries set ratings = ratings || jsonb_build_object(me, greatest(1, least(10, (p_data->>label)::int)))
      where room_code = p_code and p_data ? label;
  elsif p_action = 'hint' and r.phase = 'draw' and not me = any(r.judges) and not me = any(r.hints)
      and coalesce((r.totals->>me::text)::numeric, 0) >= 5 then
    update rooms set hints = hints || me, totals = jsonb_set(totals, array[me::text], to_jsonb((totals->>me::text)::numeric - 5)) where code = p_code;
  elsif p_action = 'next' and r.phase = 'results' and (r.host_id = me or now() > r.deadline + interval '1 minute') then
    if r.round >= (r.settings->>'rounds')::int then update rooms set phase = 'final' where code = p_code;
    else perform new_round(p_code); perform begin_draw(p_code); end if;
  elsif p_action = 'rematch' and r.phase = 'final' and r.host_id = me then
    update rooms set phase = 'lobby', updated_at = now() where code = p_code;
  end if;
  perform advance(p_code);
  if p_action = 'start' then update rooms set updated_at = now() where code = p_code; end if;
end $$;

create or replace function join_room(p_code text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare v_code text := upper(trim(p_code)); v_phase text;
begin
  if auth.uid() is null then raise exception 'NOT_SIGNED_IN'; end if;
  select phase into v_phase from rooms where code = v_code for update;
  if not found then raise exception 'NO_ROOM'; end if;
  if exists (select 1 from players where room_code = v_code and user_id = auth.uid()) then return v_code; end if;
  if v_phase <> 'lobby' then raise exception 'IN_GAME'; end if;
  if (select count(*) from players where room_code = v_code) >= 10 then raise exception 'ROOM_FULL'; end if;
  insert into players (room_code, user_id, name) values (v_code, auth.uid(), trim(p_name));
  update rooms set updated_at = now() where code = v_code;
  return v_code;
end $$;

revoke execute on function new_round(text), begin_draw(text), score(text), advance(text) from public, anon, authenticated;
revoke execute on function get_state(text), act(text, text, jsonb) from public, anon;
grant execute on function get_state(text), act(text, text, jsonb) to authenticated;

insert into prompts values
('snail','Animals','Easy'),
('goldfish','Animals','Easy'),
('owl','Animals','Easy'),
('turtle','Animals','Easy'),
('butterfly','Animals','Easy'),
('giraffe','Animals','Easy'),
('penguin','Animals','Easy'),
('cat-in-a-party-hat','Animals','Medium'),
('dog-wearing-sunglasses','Animals','Medium'),
('elephant-holding-a-balloon','Animals','Medium'),
('frog-on-a-lily-pad','Animals','Medium'),
('hedgehog-carrying-an-apple','Animals','Medium'),
('duck-in-rain-boots','Animals','Medium'),
('bear-eating-honey','Animals','Medium'),
('fish-riding-a-bicycle','Animals','Hard'),
('giraffe-on-roller-skates','Animals','Hard'),
('octopus-playing-the-drums','Animals','Hard'),
('penguin-surfing-a-wave','Animals','Hard'),
('cow-jumping-over-the-moon','Animals','Hard'),
('squirrel-flying-a-kite','Animals','Hard'),
('slice-of-pizza','Food','Easy'),
('ice-cream-cone','Food','Easy'),
('banana','Food','Easy'),
('cupcake','Food','Easy'),
('fried-egg','Food','Easy'),
('pineapple','Food','Easy'),
('doughnut','Food','Easy'),
('worlds-tallest-sandwich','Food','Medium'),
('bowl-of-spaghetti','Food','Medium'),
('birthday-cake-with-candles','Food','Medium'),
('burger-with-fries','Food','Medium'),
('melting-popsicle','Food','Medium'),
('stack-of-pancakes','Food','Medium'),
('teapot-pouring-tea','Food','Medium'),
('pizza-delivered-by-drone','Food','Hard'),
('carrot-lifting-weights','Food','Hard'),
('hot-dog-walking-a-dog','Food','Hard'),
('banana-slipping-on-its-own-peel','Food','Hard'),
('picnic-invaded-by-ants','Food','Hard'),
('strawberry-wearing-headphones','Food','Hard'),
('umbrella','Things','Easy'),
('light-bulb','Things','Easy'),
('key','Things','Easy'),
('pair-of-glasses','Things','Easy'),
('guitar','Things','Easy'),
('clock','Things','Easy'),
('paper-plane','Things','Easy'),
('rocket-blasting-off','Things','Medium'),
('bicycle-with-a-basket','Things','Medium'),
('hot-air-balloon','Things','Medium'),
('sailing-boat','Things','Medium'),
('toy-robot','Things','Medium'),
('backpack-full-of-books','Things','Medium'),
('telescope-pointed-at-the-stars','Things','Medium'),
('washing-machine-full-of-fish','Things','Hard'),
('piano-on-a-skateboard','Things','Hard'),
('umbrella-blown-inside-out','Things','Hard'),
('shopping-cart-racing-downhill','Things','Hard'),
('clock-melting-off-a-table','Things','Hard'),
('toaster-launching-toast-into-space','Things','Hard'),
('lighthouse','Places','Easy'),
('tent','Places','Easy'),
('bridge','Places','Easy'),
('volcano','Places','Easy'),
('igloo','Places','Easy'),
('castle','Places','Easy'),
('windmill','Places','Easy'),
('haunted-house','Places','Medium'),
('treehouse','Places','Medium'),
('desert-island-with-one-palm-tree','Places','Medium'),
('campfire-under-the-stars','Places','Medium'),
('snowy-mountain-cabin','Places','Medium'),
('busy-playground','Places','Medium'),
('farm-with-a-red-barn','Places','Medium'),
('city-floating-on-clouds','Places','Hard'),
('underwater-hotel','Places','Hard'),
('roller-coaster-on-the-moon','Places','Hard'),
('library-inside-a-tree','Places','Hard'),
('traffic-jam-of-boats','Places','Hard'),
('lighthouse-in-a-thunderstorm','Places','Hard'),
('dragon','Fantasy','Easy'),
('unicorn','Fantasy','Easy'),
('ghost','Fantasy','Easy'),
('wizards-hat','Fantasy','Easy'),
('whale','Fantasy','Easy'),
('robot','Fantasy','Easy'),
('alien','Fantasy','Easy'),
('snowman-at-the-beach','Fantasy','Medium'),
('dragon-toasting-a-marshmallow','Fantasy','Medium'),
('wizard-riding-a-broom','Fantasy','Medium'),
('ghost-reading-a-book','Fantasy','Medium'),
('alien-walking-a-dog','Fantasy','Medium'),
('knight-with-a-tiny-sword','Fantasy','Medium'),
('monster-under-the-bed','Fantasy','Medium'),
('unicorn-stuck-in-traffic','Fantasy','Hard'),
('robot-learning-to-dance','Fantasy','Hard'),
('pirate-ship-sailing-through-space','Fantasy','Hard'),
('giant-playing-with-a-train-set','Fantasy','Hard'),
('superhero-doing-laundry','Fantasy','Hard'),
('crocodile-at-the-dentist','Fantasy','Hard');
