-- =============================================================================
-- GRANDMASTER ARENA — Schema PostgreSQL para Supabase (Plano Gratuito)
-- =============================================================================
-- Como usar:
-- 1. Crie um projeto gratuito em https://supabase.com (sem cartão de crédito).
-- 2. Em Authentication -> Sign In / Providers, ative "Anonymous Sign-Ins"
--    (assim o jogo salva automaticamente sem exigir cadastro obrigatório).
-- 3. Em SQL Editor, cole e execute este arquivo inteiro.
-- 4. Em Project Settings -> API, copie a Project URL e a anon/public key
--    para o arquivo .env na raiz do projeto.
-- =============================================================================

-- 1. Perfil do jogador (1 linha por usuário autenticado)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Você',
  country_flag text not null default '🇧🇷',
  rating integer, -- NULL enquanto não concluir os 5 jogos amistosos de avaliação
  peak_rating integer,
  is_calibrated boolean not null default false,
  placement_games jsonb not null default '[]'::jsonb,
  ever_reached_2400 boolean not null default false,
  rated_games_played integer not null default 0,
  wins integer not null default 0,
  draws integer not null default 0,
  losses integer not null default 0,
  title text not null default 'NONE',
  trophies jsonb not null default '[]'::jsonb,
  rating_history jsonb not null default '[]'::jsonb,
  sound_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Estado dos 99 jogadores IA (salvo por usuário para que a evolução de rating seja individual)
create table if not exists public.ai_roster_states (
  user_id uuid primary key references auth.users (id) on delete cascade,
  players jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Histórico de partidas jogadas (com análise completa dos lances)
create table if not exists public.matches (
  id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  played_at timestamptz not null default now(),
  mode text not null,
  player_color text not null,
  white_name text not null,
  black_name text not null,
  white_rating_before integer,
  black_rating_before integer,
  player_rating_delta integer,
  k_factor_used integer,
  result text not null,
  termination_reason text not null,
  time_control_label text not null,
  pgn text not null default '',
  moves jsonb not null default '[]'::jsonb,
  white_accuracy numeric,
  black_accuracy numeric,
  tournament_id text,
  primary key (user_id, id)
);

create index if not exists idx_matches_user_played_at
  on public.matches (user_id, played_at desc);

-- 4. Torneio ativo em andamento (no máximo 1 por usuário)
create table if not exists public.active_tournaments (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tournament jsonb not null,
  updated_at timestamptz not null default now()
);

-- =============================================================================
-- Row Level Security (RLS) — cada jogador só lê e altera os próprios dados
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.ai_roster_states enable row level security;
alter table public.matches enable row level security;
alter table public.active_tournaments enable row level security;

drop policy if exists "profiles_own_all" on public.profiles;
create policy "profiles_own_all"
  on public.profiles for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "ai_roster_own_all" on public.ai_roster_states;
create policy "ai_roster_own_all"
  on public.ai_roster_states for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "matches_own_all" on public.matches;
create policy "matches_own_all"
  on public.matches for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "tournaments_own_all" on public.active_tournaments;
create policy "tournaments_own_all"
  on public.active_tournaments for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Permissões de tabela para a role authenticated (usada também por login anônimo)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.ai_roster_states to authenticated;
grant select, insert, update, delete on public.matches to authenticated;
grant select, insert, update, delete on public.active_tournaments to authenticated;
