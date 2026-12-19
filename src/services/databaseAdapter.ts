import { INITIAL_99_AI_PLAYERS } from '../data/aiPlayers';
import type { ActiveTournament, AIPlayer, MatchRecord, UserProfile } from '../types/game';
import {
  clearMatchesInSupabase,
  hydrateFromSupabase,
  pushActiveTournamentToSupabase,
  pushAIPlayersToSupabase,
  pushMatchToSupabase,
  pushProfileToSupabase,
  type CloudSyncStatus,
} from './supabaseSync';

/**
 * Camada de Persistência híbrida (Local-First + Supabase PostgreSQL).
 * - Lê e grava instantaneamente no LocalStorage para zero latência na UI.
 * - Quando VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY estão configurados no .env,
 *   sincroniza automaticamente todas as tabelas com o PostgreSQL do Supabase (plano gratuito).
 */
export interface IDatabaseRepository {
  getUserProfile(): UserProfile;
  saveUserProfile(profile: UserProfile): void;
  getAIPlayers(): AIPlayer[];
  saveAIPlayers(players: AIPlayer[]): void;
  getMatches(): MatchRecord[];
  saveMatch(match: MatchRecord): void;
  getActiveTournament(): ActiveTournament | null;
  saveActiveTournament(tournament: ActiveTournament | null): void;
  syncWithCloud(): Promise<{
    status: CloudSyncStatus;
    updatedFromCloud: boolean;
  }>;
  exportFullDatabaseSnapshot(): string;
  resetAllData(playerName?: string, countryFlag?: string): UserProfile;
}

const KEYS = {
  USER: 'gm_arena_db_v1_user',
  AI_ROSTER: 'gm_arena_db_v1_ai_players',
  MATCHES: 'gm_arena_db_v1_matches',
  TOURNAMENT: 'gm_arena_db_v1_active_tournament',
};

export function createDefaultUserProfile(name = 'Você', countryFlag = '🇧🇷'): UserProfile {
  return {
    id: 'user_main_001',
    name,
    countryFlag,
    rating: null,
    peakRating: null,
    isCalibrated: false,
    placementGames: [],
    everReached2400: false,
    ratedGamesPlayed: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    title: 'NONE',
    trophies: [],
    ratingHistory: [],
    soundEnabled: true,
    createdAt: new Date().toISOString(),
  };
}

class HybridDatabaseRepository implements IDatabaseRepository {
  getUserProfile(): UserProfile {
    try {
      const raw = localStorage.getItem(KEYS.USER);
      if (raw) {
        const parsed = JSON.parse(raw) as UserProfile & { openWorld?: unknown };
        let dirty = false;

        if ('openWorld' in parsed) {
          delete parsed.openWorld;
          dirty = true;
        }

        // Migrar saves antigos que tinham rating fixo inicial para o novo fluxo de 5 jogos amistosos
        if (typeof parsed.isCalibrated !== 'boolean') {
          parsed.isCalibrated = false;
          parsed.rating = null;
          parsed.peakRating = null;
          parsed.placementGames = [];
          parsed.ratedGamesPlayed = 0;
          parsed.ratingHistory = [];
          parsed.everReached2400 = false;
          parsed.title = 'NONE';
          localStorage.removeItem(KEYS.TOURNAMENT);
          dirty = true;
        }

        if (!Array.isArray(parsed.placementGames)) {
          parsed.placementGames = [];
          dirty = true;
        }

        if (Array.isArray(parsed.ratingHistory)) {
          parsed.ratingHistory = parsed.ratingHistory.map((h) => ({
            ...h,
            mode: (h.mode as string) === 'open_world' ? 'vs_ai' : h.mode,
          }));
        }

        if (dirty) {
          localStorage.setItem(KEYS.USER, JSON.stringify(parsed));
        }
        return parsed;
      }
    } catch {
      // ignore corrupted storage
    }
    const fresh = createDefaultUserProfile('Você', '🇧🇷');
    localStorage.setItem(KEYS.USER, JSON.stringify(fresh));
    return fresh;
  }

  saveUserProfile(profile: UserProfile): void {
    localStorage.setItem(KEYS.USER, JSON.stringify(profile));
    void pushProfileToSupabase(profile);
  }

  getAIPlayers(): AIPlayer[] {
    try {
      const raw = localStorage.getItem(KEYS.AI_ROSTER);
      if (raw) {
        const parsed = JSON.parse(raw) as AIPlayer[];
        if (Array.isArray(parsed) && parsed.length === 99) {
          // Migrar faixa iniciante antiga (450) para nova escala desde 250 para testes realmente progressivos
          if (parsed[0]?.initialRating === 450) {
            const refreshed = parsed.map((p, idx) => {
              const seed = INITIAL_99_AI_PLAYERS[idx];
              if (seed && seed.tier === 'iniciante' && p.rating === p.initialRating) {
                return { ...p, rating: seed.rating, initialRating: seed.rating, bio: seed.bio };
              }
              return p;
            });
            localStorage.setItem(KEYS.AI_ROSTER, JSON.stringify(refreshed));
            return refreshed;
          }
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    const copy = INITIAL_99_AI_PLAYERS.map((p) => ({ ...p }));
    localStorage.setItem(KEYS.AI_ROSTER, JSON.stringify(copy));
    return copy;
  }

  saveAIPlayers(players: AIPlayer[]): void {
    localStorage.setItem(KEYS.AI_ROSTER, JSON.stringify(players));
    void pushAIPlayersToSupabase(players);
  }

  getMatches(): MatchRecord[] {
    try {
      const raw = localStorage.getItem(KEYS.MATCHES);
      if (raw) return JSON.parse(raw) as MatchRecord[];
    } catch {
      // ignore
    }
    return [];
  }

  saveMatch(match: MatchRecord): void {
    const existing = this.getMatches();
    const updated = [match, ...existing].slice(0, 100);
    localStorage.setItem(KEYS.MATCHES, JSON.stringify(updated));
    void pushMatchToSupabase(match);
  }

  getActiveTournament(): ActiveTournament | null {
    try {
      const raw = localStorage.getItem(KEYS.TOURNAMENT);
      if (raw) return JSON.parse(raw) as ActiveTournament;
    } catch {
      // ignore
    }
    return null;
  }

  saveActiveTournament(tournament: ActiveTournament | null): void {
    if (!tournament) {
      localStorage.removeItem(KEYS.TOURNAMENT);
    } else {
      localStorage.setItem(KEYS.TOURNAMENT, JSON.stringify(tournament));
    }
    void pushActiveTournamentToSupabase(tournament);
  }

  async syncWithCloud(): Promise<{ status: CloudSyncStatus; updatedFromCloud: boolean }> {
    const cloud = await hydrateFromSupabase();
    if (cloud.status !== 'connected') {
      return { status: cloud.status, updatedFromCloud: false };
    }

    if (cloud.profile) {
      localStorage.setItem(KEYS.USER, JSON.stringify(cloud.profile));
      if (cloud.aiPlayers) {
        localStorage.setItem(KEYS.AI_ROSTER, JSON.stringify(cloud.aiPlayers));
      }
      if (cloud.matches) {
        localStorage.setItem(KEYS.MATCHES, JSON.stringify(cloud.matches));
      }
      if (cloud.activeTournament !== undefined) {
        if (cloud.activeTournament) {
          localStorage.setItem(KEYS.TOURNAMENT, JSON.stringify(cloud.activeTournament));
        } else {
          localStorage.removeItem(KEYS.TOURNAMENT);
        }
      }
      return { status: 'connected', updatedFromCloud: true };
    }

    // Primeiro acesso na nuvem: enviar os dados locais atuais para inicializar o Supabase
    await Promise.all([
      pushProfileToSupabase(this.getUserProfile()),
      pushAIPlayersToSupabase(this.getAIPlayers()),
      pushActiveTournamentToSupabase(this.getActiveTournament()),
    ]);
    return { status: 'connected', updatedFromCloud: false };
  }

  exportFullDatabaseSnapshot(): string {
    return JSON.stringify(
      {
        schemaVersion: '1.1.0-supabase-postgres',
        exportedAt: new Date().toISOString(),
        tables: {
          profiles: [this.getUserProfile()],
          ai_players: this.getAIPlayers(),
          matches: this.getMatches(),
          active_tournaments: this.getActiveTournament() ? [this.getActiveTournament()] : [],
        },
      },
      null,
      2
    );
  }

  resetAllData(playerName = 'Você', countryFlag = '🇧🇷'): UserProfile {
    const freshUser = createDefaultUserProfile(playerName, countryFlag);
    const freshAIs = INITIAL_99_AI_PLAYERS.map((p) => ({ ...p }));
    localStorage.setItem(KEYS.USER, JSON.stringify(freshUser));
    localStorage.setItem(KEYS.AI_ROSTER, JSON.stringify(freshAIs));
    localStorage.removeItem(KEYS.MATCHES);
    localStorage.removeItem(KEYS.TOURNAMENT);

    void Promise.all([
      pushProfileToSupabase(freshUser),
      pushAIPlayersToSupabase(freshAIs),
      pushActiveTournamentToSupabase(null),
      clearMatchesInSupabase(),
    ]);

    return freshUser;
  }
}

export const db: IDatabaseRepository = new HybridDatabaseRepository();
