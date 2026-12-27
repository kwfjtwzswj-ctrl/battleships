-- Battleships online play. Tables are closed to the public; everything goes through four functions.
create table public.battleships_games (
  code text primary key check (code ~ '^[A-Z]{4}$'),
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);
create table public.battleships_seats (
  code text not null references public.battleships_games(code) on delete cascade,
  seat int not null check (seat between 0 and 5),
  player_key uuid not null,          -- secret held by the player's device, never returned
  data jsonb not null,               -- public: name, ready, actions, results (host: cfg, started, players)
  fleet jsonb,                       -- private: returned only to its owner
  primary key (code, seat),
  unique (code, player_key)
);
alter table public.battleships_games enable row level security;
alter table public.battleships_seats enable row level security;
revoke all on public.battleships_games, public.battleships_seats from public, anon, authenticated;

create function public.battleships_create(p_key uuid, p_data jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text;
begin
  if p_key is null or p_data is null or length(p_data::text) > 100000 then raise exception 'bad request'; end if;
  delete from public.battleships_games where updated_at < now() - interval '30 days';
  for i in 1..20 loop
    select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 24)::int, 1), '') into v_code from generate_series(1, 4);
    insert into public.battleships_games(code) values (v_code) on conflict do nothing;
    if found then
      insert into public.battleships_seats(code, seat, player_key, data) values (v_code, 0, p_key, p_data);
      return v_code;
    end if;
  end loop;
  raise exception 'no free code';
end $$;

-- returns {"seat": n} or {"error": "missing" | "started" | "full"}
create function public.battleships_join(p_code text, p_key uuid, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_seat int; v_started boolean;
begin
  if p_key is null or p_data is null or length(p_data::text) > 100000 then raise exception 'bad request'; end if;
  perform 1 from public.battleships_games where code = p_code for update;
  if not found then return '{"error":"missing"}'; end if;
  select seat into v_seat from public.battleships_seats where code = p_code and player_key = p_key;
  if found then return jsonb_build_object('seat', v_seat); end if;
  select coalesce(data->'started' = 'true'::jsonb, false) into v_started from public.battleships_seats where code = p_code and seat = 0;
  if v_started then return '{"error":"started"}'; end if;
  select min(n) into v_seat from generate_series(1, 5) n
    where not exists (select 1 from public.battleships_seats s where s.code = p_code and s.seat = n);
  if v_seat is null then return '{"error":"full"}'; end if;
  insert into public.battleships_seats(code, seat, player_key, data) values (p_code, v_seat, p_key, p_data);
  update public.battleships_games set version = version + 1, updated_at = now() where code = p_code;
  return jsonb_build_object('seat', v_seat);
end $$;

-- null = nothing new since p_version (or not a player in this game)
create function public.battleships_state(p_code text, p_key uuid, p_version bigint default 0) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'version', g.version, 'seat', me.seat, 'fleet', me.fleet,
    'seats', (select jsonb_object_agg(s.seat, s.data) from public.battleships_seats s where s.code = g.code))
  from public.battleships_games g
  join public.battleships_seats me on me.code = g.code and me.player_key = p_key
  where g.code = p_code and g.version > p_version
$$;

create function public.battleships_save(p_code text, p_key uuid, p_data jsonb, p_fleet jsonb default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_data is null or length(p_data::text) > 100000 or length(p_fleet::text) > 100000 then raise exception 'bad request'; end if;
  perform 1 from public.battleships_games where code = p_code for update;
  update public.battleships_seats set data = p_data, fleet = coalesce(p_fleet, fleet) where code = p_code and player_key = p_key;
  if not found then raise exception 'not in this game'; end if;
  update public.battleships_games set version = version + 1, updated_at = now() where code = p_code;
end $$;

revoke all on function public.battleships_create(uuid, jsonb), public.battleships_join(text, uuid, jsonb),
  public.battleships_state(text, uuid, bigint), public.battleships_save(text, uuid, jsonb, jsonb) from public, authenticated;
grant execute on function public.battleships_create(uuid, jsonb), public.battleships_join(text, uuid, jsonb),
  public.battleships_state(text, uuid, bigint), public.battleships_save(text, uuid, jsonb, jsonb) to anon;
