-- Chibi Cast — Supabase Postgres Schema
-- Jalankan SQL ini 1x di Supabase Dashboard -> SQL Editor -> New Query -> Run

-- 1. Global Leaderboard Table (permanent high scores)
create table if not exists public.leaderboard (
  player_id text primary key,
  name text not null,
  points integer not null default 0,
  rod text not null default 'Pancing Bambu',
  character_id text not null default 'boy',
  total_caught integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_leaderboard_points
  on public.leaderboard (points desc);

-- 2. Hangout Room Peers Table (lightweight HTTPS multiplayer sync + skins + pets + bobbers + held fish + chat)
create table if not exists public.room_peers (
  player_id text primary key,
  room text not null default 'dermaga-1',
  island_id text not null default 'chibi',
  name text not null,
  character_id text not null default 'boy',
  rod_id text not null default 'bamboo',
  pet_id text,
  bobber_id text not null default 'classic',
  x integer not null default 895,
  facing integer not null default 1,
  is_walking boolean not null default false,
  fishing_phase text not null default 'idle',
  bobber_x integer not null default 0,
  bobber_y integer not null default 0,
  last_catch_species text,
  last_catch_name text,
  last_catch_rarity text,
  last_catch_kg real,
  last_catch_at bigint not null default 0,
  held_species_id text,
  held_kg real,
  chat_text text,
  chat_at bigint not null default 0,
  last_seen timestamptz not null default now()
);

create index if not exists idx_room_peers_room_seen
  on public.room_peers (room, last_seen desc);

-- 3. Room Chat History Table
create table if not exists public.room_chat (
  id bigserial primary key,
  room text not null default 'dermaga-1',
  player_id text not null,
  name text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_room_chat_room_id
  on public.room_chat (room, id desc);

-- 4. Room Events Table (Server-wide Luck Party per room)
create table if not exists public.room_events (
  room text primary key,
  party_host text,
  party_until bigint not null default 0,
  updated_at timestamptz not null default now()
);

-- 5. Enable Row Level Security & grant privileges to Vercel backend service_role
alter table public.leaderboard enable row level security;
alter table public.room_peers enable row level security;
alter table public.room_chat enable row level security;
alter table public.room_events enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.leaderboard to service_role;
grant select, insert, update, delete on table public.room_peers to service_role;
grant select, insert, update, delete on table public.room_chat to service_role;
grant select, insert, update, delete on table public.room_events to service_role;
grant usage, select on sequence public.room_chat_id_seq to service_role;
