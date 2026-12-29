-- Hotel TV: hotels, people, rooms, TVs and requests.
--
-- How access works:
--   * Every table lives in the schema "tvapp", which the internet can't reach.
--   * The only way in is the functions in "public" at the end of this file. Each one checks who is asking.
--   * People sign in. TVs don't: each TV holds its own long secret, and only its fingerprint is stored here.
-- It is safe to run this file again. It never deletes data.

create schema if not exists tvapp;
revoke all on schema tvapp from public, anon, authenticated;

create table if not exists tvapp.chains (
  id uuid primary key default gen_random_uuid(), name text not null, created_at timestamptz not null default now());

create table if not exists tvapp.hotels (
  id uuid primary key default gen_random_uuid(), chain_id uuid not null references tvapp.chains on delete cascade,
  name text not null, design jsonb not null, rev int not null default 1,
  -- Addresses for "something changed" signals. They never carry any content.
  staff_channel uuid not null default gen_random_uuid(), tv_channel uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now());
create index if not exists hotels_chain on tvapp.hotels (chain_id);

create table if not exists tvapp.rooms (
  id uuid primary key default gen_random_uuid(), hotel_id uuid not null references tvapp.hotels on delete cascade,
  n int not null, label text not null, scene text not null default '',
  guest text not null default '', until text not null default '', message text not null default '',
  lang text not null default 'en', occasion text not null default '',
  stay int not null default 1, -- goes up at check-out, so an old screen can't bring a past guest back
  unique (hotel_id, n));

-- The people who sell the product to hotel chains. They can create chains, and see nothing inside the others.
create table if not exists tvapp.owners (user_id uuid primary key references auth.users on delete cascade);

-- head: every hotel of the chain. manager: one hotel. desk: guests and requests of one hotel.
create table if not exists tvapp.members (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade,
  chain_id uuid not null references tvapp.chains on delete cascade, hotel_id uuid references tvapp.hotels on delete cascade,
  role text not null check (role in ('head', 'manager', 'desk')), name text not null default '', created_at timestamptz not null default now(),
  check ((role = 'head') = (hotel_id is null)),
  unique nulls not distinct (user_id, chain_id, hotel_id));

create table if not exists tvapp.invites (
  id uuid primary key default gen_random_uuid(), hash text not null unique,
  role text not null check (role in ('owner', 'head', 'manager', 'desk')),
  chain_id uuid references tvapp.chains on delete cascade, hotel_id uuid references tvapp.hotels on delete cascade,
  name text not null default '', expires_at timestamptz not null default now() + interval '7 days');

create table if not exists tvapp.tvs (
  id uuid primary key default gen_random_uuid(), hash text not null unique, channel uuid not null default gen_random_uuid(),
  code text unique, code_until timestamptz, ip text not null default '',
  room_id uuid unique references tvapp.rooms on delete cascade,
  is_on boolean not null default true, prefs jsonb not null default '{}', seen_at timestamptz not null default now(), created_at timestamptz not null default now());

create table if not exists tvapp.requests (
  id uuid primary key, room_id uuid not null references tvapp.rooms on delete cascade, item text not null, title text not null,
  state text not null default 'sent' check (state in ('sent', 'accepted', 'done')), at timestamptz not null default now(), unique (room_id, item));

create table if not exists tvapp.notes (
  id uuid primary key default gen_random_uuid(), room_id uuid not null references tvapp.rooms on delete cascade,
  text text not null, at timestamptz not null default now(), read_at timestamptz);
create index if not exists notes_room on tvapp.notes (room_id);

create table if not exists tvapp.photos (
  hotel_id uuid not null references tvapp.hotels on delete cascade, id text not null, data text not null,
  created_at timestamptz not null default now(), primary key (hotel_id, id));

create table if not exists tvapp.misses (user_id uuid not null references auth.users on delete cascade, at timestamptz not null default now());

-- A second lock, in case the schema is ever exposed by mistake: no rules means nobody gets a row.
do $$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'tvapp' loop execute format('alter table tvapp.%I enable row level security', t); end loop;
end $$;

-- ---------------------------------------------------------------- helpers

create or replace function tvapp.fail(p_code text) returns void language plpgsql set search_path = '' as $$
begin raise exception '%', p_code using errcode = case p_code when 'not_allowed' then '42501' else 'P0001' end; end $$;

create or replace function tvapp.hash(p text) returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p, 'UTF8')), 'hex') $$;

create or replace function tvapp.clean(p text, p_max int) returns text language sql immutable set search_path = '' as $$
  select left(btrim(coalesce(p, '')), p_max) $$;

/* What the signed-in person may do in a hotel. 0 nothing, 1 front desk, 2 manager, 3 head office. */
create or replace function tvapp.level(p_hotel uuid) returns int language sql stable security definer set search_path = '' as $$
  select coalesce(max(case m.role when 'head' then 3 when 'manager' then 2 else 1 end), 0)
  from tvapp.hotels h join tvapp.members m on m.chain_id = h.chain_id and (m.hotel_id = h.id or m.role = 'head')
  where h.id = p_hotel and m.user_id = auth.uid() $$;

create or replace function tvapp.need(p_hotel uuid, p_level int) returns void language plpgsql stable security definer set search_path = '' as $$
begin if tvapp.level(p_hotel) < p_level then perform tvapp.fail('not_allowed'); end if; end $$;

create or replace function tvapp.is_head(p_chain uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from tvapp.members where chain_id = p_chain and role = 'head' and user_id = auth.uid()) $$;

/* "Something changed, ask again." No content travels here. A failure never stops the real work, because screens also check by themselves. */
create or replace function tvapp.poke(p_channel uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform realtime.send('{}'::jsonb, 'changed', p_channel::text, false); exception when others then null; end $$;

create or replace function tvapp.poke_room(p_room uuid) returns void language plpgsql security definer set search_path = '' as $$
declare c uuid; begin
  for c in select t.channel from tvapp.tvs t where t.room_id = p_room union all select h.staff_channel from tvapp.hotels h join tvapp.rooms r on r.hotel_id = h.id where r.id = p_room
  loop perform tvapp.poke(c); end loop; end $$;

create or replace function tvapp.poke_hotel(p_hotel uuid) returns void language plpgsql security definer set search_path = '' as $$
declare h record; begin select staff_channel, tv_channel into h from tvapp.hotels where id = p_hotel; perform tvapp.poke(h.staff_channel); perform tvapp.poke(h.tv_channel); end $$;

/* Erases everything about a guest. */
create or replace function tvapp.wipe(p_room uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  update tvapp.rooms set guest = '', until = '', message = '', occasion = '', stay = stay + 1 where id = p_room;
  update tvapp.tvs set prefs = '{}' where room_id = p_room;
  delete from tvapp.requests where room_id = p_room; delete from tvapp.notes where room_id = p_room;
end $$;

/* Forgotten check-outs: a guest is erased by itself once the last day is well over in every time zone. */
create or replace function tvapp.sweep(p_hotel uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r uuid; begin
  for r in select id from tvapp.rooms where hotel_id = p_hotel and until <> '' and until < to_char((now() at time zone 'utc') - interval '2 days', 'YYYY-MM-DD')
  loop perform tvapp.wipe(r); perform tvapp.poke_room(r); end loop; end $$;

create or replace function tvapp.room_id(p_hotel uuid, p_n int) returns uuid language plpgsql stable security definer set search_path = '' as $$
declare r uuid; begin select id into r from tvapp.rooms where hotel_id = p_hotel and n = p_n; if r is null then perform tvapp.fail('no_room'); end if; return r; end $$;

create or replace function tvapp.design(p jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 200000 or jsonb_typeof(p->'pages') is distinct from 'array' or jsonb_typeof(p->'options') is distinct from 'array'
    or jsonb_typeof(p->'notices') is distinct from 'array' then perform tvapp.fail('bad_design'); end if;
  return p - 'rooms' - 'rev'; -- guests are never part of the design
end $$;

/* Letters that can't be mistaken for each other from a bed. */
create or replace function tvapp.new_code() returns text language plpgsql volatile set search_path = '' as $$
declare u bytea := uuid_send(gen_random_uuid()); c text := ''; begin
  for i in 0..5 loop c := c || substr('ACEFHJKMNPQRTWXY34679', get_byte(u, i) % 21 + 1, 1); end loop; return c; end $$;

create or replace function tvapp.requests_of(p_room uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'item', item, 'title', title, 'state', state, 'at', floor(extract(epoch from at) * 1000)) order by at desc), '[]') from tvapp.requests where room_id = p_room $$;

-- ---------------------------------------------------------------- people

create or replace function public.me() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'owner', exists (select 1 from tvapp.owners where user_id = auth.uid()),
    'chains', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name) from tvapp.chains c where tvapp.is_head(c.id)), '[]'),
    'hotels', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name, 'chain', c.id, 'chainName', c.name, 'level', tvapp.level(h.id),
        'rooms', (select count(*) from tvapp.rooms r where r.hotel_id = h.id),
        'tvs', (select count(*) from tvapp.tvs t join tvapp.rooms r on r.id = t.room_id where r.hotel_id = h.id),
        'waiting', (select count(*) from tvapp.requests q join tvapp.rooms r on r.id = q.room_id where r.hotel_id = h.id and q.state = 'sent')) order by c.name, h.name)
      from tvapp.hotels h join tvapp.chains c on c.id = h.chain_id where tvapp.level(h.id) > 0), '[]')) $$;

create or replace function tvapp.make_hotel(p_chain uuid, p_name text, p_design jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare h uuid; begin
  if tvapp.clean(p_name, 32) = '' then perform tvapp.fail('no_name'); end if;
  insert into tvapp.hotels (chain_id, name, design) values (p_chain, tvapp.clean(p_name, 32), tvapp.design(p_design)) returning id into h;
  insert into tvapp.rooms (hotel_id, n, label) values (h, 1, 'Room 1'); return h; end $$;

create or replace function public.create_chain(p_name text, p_hotel text, p_design jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare c uuid; begin
  if not exists (select 1 from tvapp.owners where user_id = auth.uid()) then perform tvapp.fail('not_allowed'); end if;
  if tvapp.clean(p_name, 60) = '' then perform tvapp.fail('no_name'); end if;
  insert into tvapp.chains (name) values (tvapp.clean(p_name, 60)) returning id into c;
  insert into tvapp.members (user_id, chain_id, role, name) select auth.uid(), c, 'head', coalesce(raw_user_meta_data->>'name', '') from auth.users where id = auth.uid();
  return tvapp.make_hotel(c, p_hotel, p_design); end $$;

create or replace function public.add_hotel(p_chain uuid, p_name text, p_design jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
begin if not tvapp.is_head(p_chain) then perform tvapp.fail('not_allowed'); end if; return tvapp.make_hotel(p_chain, p_name, p_design); end $$;

create or replace function public.people(p_hotel uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare lv int := tvapp.level(p_hotel); c uuid; begin
  perform tvapp.need(p_hotel, 2); select chain_id into c from tvapp.hotels where id = p_hotel;
  return jsonb_build_object(
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'email', u.email, 'role', m.role, 'me', m.user_id = auth.uid(), 'can', m.user_id <> auth.uid() and (m.role <> 'head' or lv = 3)) order by m.role = 'desk', m.role = 'manager', m.name)
      from tvapp.members m join auth.users u on u.id = m.user_id where m.chain_id = c and (m.hotel_id = p_hotel or m.role = 'head')), '[]'),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'name', i.name, 'role', i.role) order by i.expires_at desc)
      from tvapp.invites i where i.chain_id = c and i.expires_at > now() and (i.hotel_id = p_hotel or (i.role = 'head' and lv = 3))), '[]')); end $$;

/* Returns the secret for the invitation link. It is shown once, works once, and lasts seven days. */
create or replace function public.invite(p_hotel uuid, p_role text, p_name text) returns text language plpgsql security definer set search_path = '' as $$
declare s text := replace(gen_random_uuid()::text, '-', ''); c uuid; begin
  perform tvapp.need(p_hotel, case p_role when 'head' then 3 else 2 end);
  if p_role is null or p_role not in ('head', 'manager', 'desk') then perform tvapp.fail('bad_role'); end if;
  select chain_id into c from tvapp.hotels where id = p_hotel;
  delete from tvapp.invites where expires_at < now();
  if (select count(*) from tvapp.invites where chain_id = c) >= 200 then perform tvapp.fail('too_many'); end if;
  insert into tvapp.invites (hash, role, chain_id, hotel_id, name) values (tvapp.hash(s), p_role, c, case when p_role = 'head' then null else p_hotel end, tvapp.clean(p_name, 60));
  return s; end $$;

create or replace function public.remove_person(p_hotel uuid, p_id uuid) returns void language plpgsql security definer set search_path = '' as $$
declare m tvapp.members; begin
  perform tvapp.need(p_hotel, 2);
  select x.* into m from tvapp.members x join tvapp.hotels h on h.chain_id = x.chain_id where x.id = p_id and h.id = p_hotel and (x.hotel_id = p_hotel or x.role = 'head');
  if m.id is null then
    delete from tvapp.invites i using tvapp.hotels h where i.id = p_id and h.id = p_hotel and i.chain_id = h.chain_id and (i.hotel_id = p_hotel or (i.role = 'head' and tvapp.level(p_hotel) = 3)); return; end if;
  if m.user_id = auth.uid() or (m.role = 'head' and tvapp.level(p_hotel) < 3) then perform tvapp.fail('not_allowed'); end if;
  delete from tvapp.members where id = p_id;
  perform tvapp.poke(h.staff_channel) from tvapp.hotels h where h.chain_id = m.chain_id and (m.hotel_id is null or h.id = m.hotel_id); end $$;

create or replace function public.invite_info(p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('role', i.role, 'name', i.name, 'place', coalesce(h.name, c.name, '')) from tvapp.invites i left join tvapp.hotels h on h.id = i.hotel_id left join tvapp.chains c on c.id = i.chain_id
  where i.hash = tvapp.hash(p_code) and i.expires_at > now() $$;

create or replace function public.join_team(p_code text) returns void language plpgsql security definer set search_path = '' as $$
declare i tvapp.invites; nm text; begin
  if auth.uid() is null then perform tvapp.fail('not_allowed'); end if;
  delete from tvapp.invites where hash = tvapp.hash(p_code) and expires_at > now() returning * into i; -- deleting it first means it can't be used twice
  if i.id is null then perform tvapp.fail('bad_invite'); end if;
  if i.role = 'owner' then insert into tvapp.owners values (auth.uid()) on conflict do nothing; return; end if;
  select coalesce(nullif(tvapp.clean(raw_user_meta_data->>'name', 60), ''), i.name) into nm from auth.users where id = auth.uid();
  insert into tvapp.members (user_id, chain_id, hotel_id, role, name) values (auth.uid(), i.chain_id, i.hotel_id, i.role, nm)
    on conflict (user_id, chain_id, hotel_id) do update set role = excluded.role; end $$;

-- ---------------------------------------------------------------- the hotel's staff

create or replace function public.hotel_load(p_hotel uuid, p_rev int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare h tvapp.hotels; begin
  perform tvapp.need(p_hotel, 1); perform tvapp.sweep(p_hotel); select * into h from tvapp.hotels where id = p_hotel;
  return jsonb_build_object('level', tvapp.level(p_hotel), 'name', h.name, 'channel', h.staff_channel, 'rev', h.rev, 'design', case when h.rev <> coalesce(p_rev, 0) then h.design end,
    'rooms', (select coalesce(jsonb_agg(jsonb_build_object('n', r.n, 'stay', r.stay, 'label', r.label, 'scene', r.scene, 'guest', r.guest, 'until', r.until, 'message', r.message, 'lang', r.lang, 'occasion', r.occasion,
        'tv', (select jsonb_build_object('on', t.is_on, 'ago', floor(extract(epoch from now() - t.seen_at))) from tvapp.tvs t where t.room_id = r.id)) order by r.n), '[]') from tvapp.rooms r where r.hotel_id = p_hotel),
    'requests', (select coalesce(jsonb_agg(x order by (x->>'at')::numeric desc), '[]') from (select q || jsonb_build_object('room', r.n) x from tvapp.rooms r, jsonb_array_elements(tvapp.requests_of(r.id)) q where r.hotel_id = p_hotel) s),
    'notes', (select coalesce(jsonb_agg(x order by (x->>'at')::numeric desc), '[]') from (select jsonb_build_object('id', o.id, 'room', r.n, 'text', o.text, 'at', floor(extract(epoch from o.at) * 1000), 'read', floor(extract(epoch from o.read_at) * 1000)) x
        from tvapp.notes o join tvapp.rooms r on r.id = o.room_id where r.hotel_id = p_hotel order by o.at desc limit 60) s)); end $$;

/* p_base is the version the person was editing. If somebody else published since then, nothing is saved and null comes back. */
create or replace function public.publish_design(p_hotel uuid, p_base int, p_design jsonb) returns int language plpgsql security definer set search_path = '' as $$
declare v int; d jsonb := tvapp.design(p_design); begin
  perform tvapp.need(p_hotel, 2);
  update tvapp.hotels set design = d, rev = rev + 1, name = coalesce(nullif(tvapp.clean(d->>'hotel', 32), ''), name) where id = p_hotel and rev = p_base returning rev into v;
  if v is null then return null; end if;
  delete from tvapp.photos p where p.hotel_id = p_hotel and p.created_at < now() - interval '30 days' and position('photo:' || p.id in d::text) = 0
    and not exists (select 1 from tvapp.rooms r where r.hotel_id = p_hotel and r.scene = 'photo:' || p.id);
  perform tvapp.poke_hotel(p_hotel); return v; end $$;

/* Saves a room. Only a manager changes its name and background. False means that guest has already left. */
create or replace function public.save_room(p_hotel uuid, p_n int, p_stay int, p_room jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
declare r uuid; lv int := tvapp.level(p_hotel); begin
  perform tvapp.need(p_hotel, 1);
  if coalesce(p_room->>'until', '') !~ '^(\d{4}-\d\d-\d\d)?$' or coalesce(p_room->>'lang', '') not in ('en', 'es', 'pt') or coalesce(p_room->>'occasion', '') not in ('', 'birthday', 'celebration') then perform tvapp.fail('bad_room'); end if;
  update tvapp.rooms set guest = tvapp.clean(p_room->>'guest', 40), until = coalesce(p_room->>'until', ''), message = tvapp.clean(p_room->>'message', 160), lang = p_room->>'lang', occasion = coalesce(p_room->>'occasion', ''),
    label = case when lv >= 2 then coalesce(nullif(tvapp.clean(p_room->>'label', 18), ''), label) else label end, scene = case when lv >= 2 then tvapp.clean(p_room->>'scene', 80) else scene end
    where hotel_id = p_hotel and n = p_n and stay = p_stay returning id into r;
  if r is null then return false; end if; perform tvapp.poke_room(r); return true; end $$;

create or replace function public.add_rooms(p_hotel uuid, p_labels text[]) returns int language plpgsql security definer set search_path = '' as $$
declare k int; l text; begin
  perform tvapp.need(p_hotel, 2); perform 1 from tvapp.hotels where id = p_hotel for update;
  select coalesce(max(n), 0) into k from tvapp.rooms where hotel_id = p_hotel;
  if coalesce(cardinality(p_labels), 0) + (select count(*) from tvapp.rooms where hotel_id = p_hotel) > 1000 then perform tvapp.fail('too_many'); end if;
  foreach l in array p_labels loop if tvapp.clean(l, 18) <> '' then k := k + 1; insert into tvapp.rooms (hotel_id, n, label) values (p_hotel, k, tvapp.clean(l, 18)); end if; end loop;
  perform tvapp.poke_hotel(p_hotel); return k; end $$;

create or replace function public.remove_room(p_hotel uuid, p_n int) returns void language plpgsql security definer set search_path = '' as $$
declare r uuid; c uuid; begin
  perform tvapp.need(p_hotel, 2); r := tvapp.room_id(p_hotel, p_n);
  if (select count(*) from tvapp.rooms where hotel_id = p_hotel) < 2 then perform tvapp.fail('last_room'); end if;
  select channel into c from tvapp.tvs where room_id = r; delete from tvapp.rooms where id = r;
  if c is not null then perform tvapp.poke(c); end if; perform tvapp.poke_hotel(p_hotel); end $$;

create or replace function public.checkout(p_hotel uuid, p_n int) returns void language plpgsql security definer set search_path = '' as $$
declare r uuid; begin perform tvapp.need(p_hotel, 1); r := tvapp.room_id(p_hotel, p_n); perform tvapp.wipe(r); perform tvapp.poke_room(r); end $$;

create or replace function public.set_request(p_hotel uuid, p_id uuid, p_state text) returns void language plpgsql security definer set search_path = '' as $$
declare r uuid; begin
  perform tvapp.need(p_hotel, 1); if p_state is null or p_state not in ('accepted', 'done') then perform tvapp.fail('bad_state'); end if;
  update tvapp.requests q set state = p_state from tvapp.rooms x where q.id = p_id and x.id = q.room_id and x.hotel_id = p_hotel returning x.id into r;
  if r is null then perform tvapp.fail('gone'); end if; perform tvapp.poke_room(r); end $$;

create or replace function public.send_note(p_hotel uuid, p_rooms int[], p_text text) returns void language plpgsql security definer set search_path = '' as $$
declare r uuid; begin
  perform tvapp.need(p_hotel, 1); if tvapp.clean(p_text, 140) = '' then perform tvapp.fail('empty'); end if;
  for r in select x.id from tvapp.rooms x join tvapp.tvs t on t.room_id = x.id where x.hotel_id = p_hotel and x.n = any (p_rooms) loop
    delete from tvapp.notes where room_id = r and id in (select id from tvapp.notes where room_id = r order by at desc offset 19);
    insert into tvapp.notes (room_id, text) values (r, tvapp.clean(p_text, 140)); perform tvapp.poke_room(r); end loop; end $$;

create or replace function public.pair_tv(p_hotel uuid, p_n int, p_code text) returns boolean language plpgsql security definer set search_path = '' as $$
declare r uuid; t uuid; begin
  perform tvapp.need(p_hotel, 2); r := tvapp.room_id(p_hotel, p_n);
  delete from tvapp.misses where at < now() - interval '10 minutes';
  if (select count(*) from tvapp.misses where user_id = auth.uid()) >= 10 then perform tvapp.fail('slow_down'); end if;
  if exists (select 1 from tvapp.tvs where room_id = r) then perform tvapp.fail('has_tv'); end if;
  update tvapp.tvs set room_id = r, code = null, code_until = null, prefs = '{}' where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) and room_id is null and code_until > now() returning id into t;
  if t is null then insert into tvapp.misses (user_id) values (auth.uid()); return false; end if;
  perform tvapp.poke_room(r); return true; end $$;

/* The TV's secret stops working at once. */
create or replace function public.unpair_tv(p_hotel uuid, p_n int) returns void language plpgsql security definer set search_path = '' as $$
declare r uuid; c uuid; begin
  perform tvapp.need(p_hotel, 2); r := tvapp.room_id(p_hotel, p_n);
  delete from tvapp.tvs where room_id = r returning channel into c; if c is not null then perform tvapp.poke(c); end if; perform tvapp.poke_room(r); end $$;

create or replace function public.put_photo(p_hotel uuid, p_id text, p_data text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform tvapp.need(p_hotel, 2);
  if p_id !~ '^[\w-]{4,60}$' or p_data is null or length(p_data) > 2500000 or p_data !~ '^data:image/(jpeg|png);base64,[A-Za-z0-9+/=]+$' then perform tvapp.fail('bad_photo'); end if;
  if (select count(*) from tvapp.photos where hotel_id = p_hotel) >= 60 then perform tvapp.fail('too_many'); end if;
  insert into tvapp.photos (hotel_id, id, data) values (p_hotel, p_id, p_data) on conflict do nothing; end $$;

create or replace function public.get_photo(p_hotel uuid, p_id text) returns text language plpgsql stable security definer set search_path = '' as $$
begin perform tvapp.need(p_hotel, 1); return (select data from tvapp.photos where hotel_id = p_hotel and id = p_id); end $$;

-- ---------------------------------------------------------------- the TVs

/* A new TV shows itself and gets a code that lasts 15 minutes. It can do nothing else until a manager types that code. */
create or replace function public.tv_hello(p_secret text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t tvapp.tvs; v_ip text := coalesce(nullif(current_setting('request.headers', true), '')::jsonb->>'cf-connecting-ip', ''); begin
  if p_secret is null or length(p_secret) not between 40 and 200 then perform tvapp.fail('bad_secret'); end if;
  delete from tvapp.tvs where room_id is null and seen_at < now() - interval '1 hour';
  select * into t from tvapp.tvs where hash = tvapp.hash(p_secret);
  if t.room_id is not null then return jsonb_build_object('state', 'paired'); end if;
  if t.id is null and (select count(*) from tvapp.tvs where room_id is null and ip = v_ip) >= 300 then perform tvapp.fail('slow_down'); end if;
  if t.id is null or t.code_until < now() + interval '1 minute' then
    for i in 1..5 loop begin
      insert into tvapp.tvs (hash, code, code_until, ip) values (tvapp.hash(p_secret), tvapp.new_code(), now() + interval '15 minutes', v_ip)
        on conflict (hash) do update set code = excluded.code, code_until = excluded.code_until returning * into t; exit;
    exception when unique_violation then if i = 5 then raise; end if; end; end loop;
  end if;
  update tvapp.tvs set seen_at = now() where id = t.id;
  return jsonb_build_object('state', 'waiting', 'code', t.code, 'channel', t.channel, 'seconds', floor(extract(epoch from t.code_until - now()))); end $$;

create or replace function tvapp.tv(p_secret text) returns tvapp.tvs language sql stable security definer set search_path = '' as $$
  select * from tvapp.tvs where hash = tvapp.hash(p_secret) and room_id is not null $$;

/* Everything one TV may see: its hotel's design and its own room. */
create or replace function public.tv_sync(p_secret text, p_rev int default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare t tvapp.tvs := tvapp.tv(p_secret); r tvapp.rooms; h tvapp.hotels; begin
  if t.id is null then return jsonb_build_object('state', 'gone'); end if;
  select * into r from tvapp.rooms where id = t.room_id; perform tvapp.sweep(r.hotel_id);
  select * into r from tvapp.rooms where id = t.room_id; select * into h from tvapp.hotels where id = r.hotel_id;
  update tvapp.tvs set seen_at = now() where id = t.id returning * into t;
  return jsonb_build_object('state', 'paired', 'channel', t.channel, 'hotelChannel', h.tv_channel, 'rev', h.rev, 'design', case when h.rev <> coalesce(p_rev, 0) then h.design end, 'prefs', t.prefs,
    'room', jsonb_build_object('n', r.n, 'stay', r.stay, 'label', r.label, 'scene', r.scene, 'guest', r.guest, 'until', r.until, 'message', r.message, 'lang', r.lang, 'occasion', r.occasion),
    'requests', tvapp.requests_of(r.id),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'text', o.text, 'at', floor(extract(epoch from o.at) * 1000)) order by o.at desc), '[]') from tvapp.notes o where o.room_id = r.id and o.read_at is null)); end $$;

/* What a guest can do with the remote. p_stay stops a press made by one guest from reaching the next one. */
create or replace function public.tv_do(p_secret text, p_what text, p_data jsonb default '{}', p_stay int default null) returns boolean language plpgsql security definer set search_path = '' as $$
declare t tvapp.tvs := tvapp.tv(p_secret); begin
  if t.id is null then return false; end if;
  if p_what = 'power' then update tvapp.tvs set is_on = (p_data->>'on')::boolean, seen_at = now() where id = t.id; perform tvapp.poke_room(t.room_id); return true; end if;
  if p_stay is distinct from (select stay from tvapp.rooms where id = t.room_id) then return false; end if;
  if p_what = 'prefs' then
    if jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 300 then return false; end if; update tvapp.tvs set prefs = p_data where id = t.id; return true;
  elsif p_what = 'request' then
    if tvapp.clean(p_data->>'title', 60) = '' or length(coalesce(p_data->>'item', '')) not between 1 and 120 then return false; end if;
    if (select count(*) from tvapp.requests where room_id = t.room_id) >= 40 then return false; end if;
    delete from tvapp.requests where room_id = t.room_id and item = p_data->>'item';
    insert into tvapp.requests (id, room_id, item, title) values ((p_data->>'id')::uuid, t.room_id, p_data->>'item', tvapp.clean(p_data->>'title', 60)) on conflict (id) do nothing;
  elsif p_what = 'cancel' then delete from tvapp.requests where room_id = t.room_id and id = (p_data->>'id')::uuid and state = 'sent';
  elsif p_what = 'read' then update tvapp.notes set read_at = now() where room_id = t.room_id and id = (p_data->>'id')::uuid and read_at is null;
  else return false; end if;
  perform tvapp.poke_room(t.room_id); return true; end $$;

create or replace function public.tv_photo(p_secret text, p_id text) returns text language sql stable security definer set search_path = '' as $$
  select p.data from tvapp.tv(p_secret) t join tvapp.rooms r on r.id = t.room_id join tvapp.photos p on p.hotel_id = r.hotel_id where p.id = p_id $$;

-- ---------------------------------------------------------------- who may call what

revoke all on all functions in schema tvapp from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('me','create_chain','add_hotel','people','invite','remove_person','join_team','hotel_load','publish_design','save_room','add_rooms','remove_room','checkout','set_request','send_note','pair_tv','unpair_tv','put_photo','get_photo',
     'invite_info','tv_hello','tv_sync','tv_do','tv_photo') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
    if f.proname in ('invite_info','tv_hello','tv_sync','tv_do','tv_photo') then execute format('grant execute on function %s to anon', f.sig); end if;
  end loop; end $$;

/* Makes the link for the first person. Only the project's own SQL editor can run it. */
create or replace function tvapp.first_link(p_site text) returns text language plpgsql security definer set search_path = '' as $$
declare s text := replace(gen_random_uuid()::text, '-', ''); begin
  delete from tvapp.invites where role = 'owner'; insert into tvapp.invites (hash, role) values (tvapp.hash(s), 'owner'); return p_site || '#join-' || s; end $$;
revoke all on function tvapp.first_link(text) from public, anon, authenticated;
notify pgrst, 'reload schema';
