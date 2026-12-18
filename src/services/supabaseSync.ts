import type { ActiveTournament, AIPlayer, MatchRecord, UserProfile } from '../types/game';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export type CloudSyncStatus = 'offline_unconfigured' | 'connecting' | 'connected' | 'error';

let cachedUserId: string | null = null;
let lastErrorMessage: string | null = null;

export function getLastCloudError(): string | null {
  return lastErrorMessage;
}

/**
 * Garante uma sessão autenticada no Supabase (usando login anônimo quando ativado no painel),
 * para que as políticas RLS protejam os dados de cada jogador sem exigir cadastro obrigatório.
 */
async function ensureAuthUserId(): Promise<string | null> {
  if (!supabase || !isSupabaseConfigured) return null;
  if (cachedUserId) return cachedUserId;

  try {
    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    if (sessionErr) throw sessionErr;
    if (sessionData.session?.user?.id) {
      cachedUserId = sessionData.session.user.id;
      lastErrorMessage = null;
      return cachedUserId;
    }

    const { data: anonData, error: anonErr } = await supabase.auth.signInAnonymously();
    if (anonErr) throw anonErr;
    cachedUserId = anonData.user?.id ?? null;
    lastErrorMessage = null;
    return cachedUserId;
  } catch (err) {
    lastErrorMessage = err instanceof Error ? err.message : String(err);
    console.warn('[SupabaseSync] Falha na autenticação:', lastErrorMessage);
    return null;
  }
}

export interface CloudHydrationResult {
  status: CloudSyncStatus;
  profile?: UserProfile;
  aiPlayers?: AIPlayer[];
  matches?: MatchRecord[];
  activeTournament?: ActiveTournament | null;
}

export async function hydrateFromSupabase(): Promise<CloudHydrationResult> {
  if (!supabase || !isSupabaseConfigured) {
    return { status: 'offline_unconfigured' };
  }

  const userId = await ensureAuthUserId();
  if (!userId) {
    return { status: 'error' };
  }

  try {
    const [profRes, aiRes, matchRes, tournRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('ai_roster_states').select('players').eq('user_id', userId).maybeSingle(),
      supabase
        .from('matches')
        .select('*')
        .eq('user_id', userId)
        .order('played_at', { ascending: false })
        .limit(100),
      supabase
        .from('active_tournaments')
        .select('tournament')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

    if (profRes.error) throw profRes.error;
    if (aiRes.error) throw aiRes.error;
    if (matchRes.error) throw matchRes.error;
    if (tournRes.error) throw tournRes.error;

    const result: CloudHydrationResult = { status: 'connected' };

    if (profRes.data) {
      const p = profRes.data;
      result.profile = {
        id: p.id,
        name: p.name,
        countryFlag: p.country_flag,
        rating: p.rating ?? null,
        peakRating: p.peak_rating ?? null,
        isCalibrated: Boolean(p.is_calibrated),
        placementGames: Array.isArray(p.placement_games) ? p.placement_games : [],
        everReached2400: Boolean(p.ever_reached_2400),
        ratedGamesPlayed: Number(p.rated_games_played ?? 0),
        wins: Number(p.wins ?? 0),
        draws: Number(p.draws ?? 0),
        losses: Number(p.losses ?? 0),
        title: p.title ?? 'NONE',
        trophies: Array.isArray(p.trophies) ? p.trophies : [],
        ratingHistory: Array.isArray(p.rating_history) ? p.rating_history : [],
        soundEnabled: p.sound_enabled ?? true,
        createdAt: p.created_at ?? new Date().toISOString(),
      };
    }

    if (aiRes.data?.players && Array.isArray(aiRes.data.players) && aiRes.data.players.length === 99) {
      result.aiPlayers = aiRes.data.players as AIPlayer[];
    }

    if (Array.isArray(matchRes.data) && matchRes.data.length > 0) {
      result.matches = matchRes.data.map((m) => ({
        id: m.id,
        playedAt: m.played_at,
        mode: m.mode,
        playerColor: m.player_color,
        whiteName: m.white_name,
        blackName: m.black_name,
        whiteRatingBefore: m.white_rating_before ?? null,
        blackRatingBefore: m.black_rating_before ?? null,
        playerRatingDelta: m.player_rating_delta ?? null,
        kFactorUsed: m.k_factor_used ?? null,
        result: m.result,
        terminationReason: m.termination_reason,
        timeControlLabel: m.time_control_label,
        pgn: m.pgn ?? '',
        moves: Array.isArray(m.moves) ? m.moves : [],
        whiteAccuracy: m.white_accuracy != null ? Number(m.white_accuracy) : undefined,
        blackAccuracy: m.black_accuracy != null ? Number(m.black_accuracy) : undefined,
        tournamentId: m.tournament_id ?? undefined,
      }));
    }

    if (tournRes.data?.tournament) {
      result.activeTournament = tournRes.data.tournament as ActiveTournament;
    } else if (profRes.data) {
      result.activeTournament = null;
    }

    lastErrorMessage = null;
    return result;
  } catch (err) {
    lastErrorMessage = err instanceof Error ? err.message : String(err);
    console.warn('[SupabaseSync] Falha ao carregar dados:', lastErrorMessage);
    return { status: 'error' };
  }
}

export async function pushProfileToSupabase(profile: UserProfile): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  const userId = await ensureAuthUserId();
  if (!userId) return;

  const { error } = await supabase.from('profiles').upsert({
    id: userId,
    name: profile.name,
    country_flag: profile.countryFlag,
    rating: profile.rating,
    peak_rating: profile.peakRating,
    is_calibrated: profile.isCalibrated,
    placement_games: profile.placementGames,
    ever_reached_2400: profile.everReached2400,
    rated_games_played: profile.ratedGamesPlayed,
    wins: profile.wins,
    draws: profile.draws,
    losses: profile.losses,
    title: profile.title,
    trophies: profile.trophies,
    rating_history: profile.ratingHistory,
    sound_enabled: profile.soundEnabled,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    lastErrorMessage = error.message;
    console.warn('[SupabaseSync] Erro ao salvar perfil:', error.message);
  }
}

export async function pushAIPlayersToSupabase(players: AIPlayer[]): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  const userId = await ensureAuthUserId();
  if (!userId) return;

  const { error } = await supabase.from('ai_roster_states').upsert({
    user_id: userId,
    players,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    lastErrorMessage = error.message;
    console.warn('[SupabaseSync] Erro ao salvar ranking IA:', error.message);
  }
}

export async function pushMatchToSupabase(match: MatchRecord): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  const userId = await ensureAuthUserId();
  if (!userId) return;

  const { error } = await supabase.from('matches').upsert({
    id: match.id,
    user_id: userId,
    played_at: match.playedAt,
    mode: match.mode,
    player_color: match.playerColor,
    white_name: match.whiteName,
    black_name: match.blackName,
    white_rating_before: match.whiteRatingBefore,
    black_rating_before: match.blackRatingBefore,
    player_rating_delta: match.playerRatingDelta,
    k_factor_used: match.kFactorUsed,
    result: match.result,
    termination_reason: match.terminationReason,
    time_control_label: match.timeControlLabel,
    pgn: match.pgn,
    moves: match.moves,
    white_accuracy: match.whiteAccuracy ?? null,
    black_accuracy: match.blackAccuracy ?? null,
    tournament_id: match.tournamentId ?? null,
  });

  if (error) {
    lastErrorMessage = error.message;
    console.warn('[SupabaseSync] Erro ao salvar partida:', error.message);
  }
}

export async function pushActiveTournamentToSupabase(
  tournament: ActiveTournament | null
): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  const userId = await ensureAuthUserId();
  if (!userId) return;

  if (!tournament) {
    const { error } = await supabase.from('active_tournaments').delete().eq('user_id', userId);
    if (error) console.warn('[SupabaseSync] Erro ao limpar torneio:', error.message);
    return;
  }

  const { error } = await supabase.from('active_tournaments').upsert({
    user_id: userId,
    tournament,
    updated_at: new Date().toISOString(),
  });

  if (error) {
    lastErrorMessage = error.message;
    console.warn('[SupabaseSync] Erro ao salvar torneio:', error.message);
  }
}

export async function clearMatchesInSupabase(): Promise<void> {
  if (!supabase || !isSupabaseConfigured) return;
  const userId = await ensureAuthUserId();
  if (!userId) return;

  const { error } = await supabase.from('matches').delete().eq('user_id', userId);
  if (error) console.warn('[SupabaseSync] Erro ao limpar partidas:', error.message);
}
