import { INITIAL_99_AI_PLAYERS } from '../data/aiPlayers';
import type { ActiveTournament, AIPlayer, MatchRecord, UserProfile } from '../types/game';

/**
 * Camada de Persistência desacoplada (Repository Pattern).
 * Atualmente utiliza LocalStorage, mas toda a interface já está estruturada
 * por entidades relacionais (users, ai_players, matches, active_tournament)
 * pronta para futura migração direta para PostgreSQL / Prisma / Supabase / REST API.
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
  exportFullDatabaseSnapshot(): string;
  resetAllData(startingRating?: number, playerName?: string): UserProfile;
}

const KEYS = {
  USER: 'gm_arena_db_v1_user',
  AI_ROSTER: 'gm_arena_db_v1_ai_players',
  MATCHES: 'gm_arena_db_v1_matches',
  TOURNAMENT: 'gm_arena_db_v1_active_tournament',
};

export function createDefaultUserProfile(startingRating = 800, name = 'Você'): UserProfile {
  return {
    id: 'user_main_001',
    name,
    countryFlag: '🇧🇷',
    rating: startingRating,
    peakRating: startingRating,
    everReached2400: startingRating >= 2400,
    ratedGamesPlayed: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    title:
      startingRating >= 2500
        ? 'GM'
        : startingRating >= 2400
        ? 'IM'
        : startingRating >= 2300
        ? 'FM'
        : startingRating >= 2200
        ? 'CM'
        : 'NONE',
    trophies: [],
    ratingHistory: [
      {
        date: new Date().toISOString(),
        rating: startingRating,
        delta: 0,
        opponentName: 'Registro Inicial FIDE',
        opponentRating: startingRating,
        result: 'draw',
        mode: 'vs_ai',
      },
    ],
    soundEnabled: true,
    createdAt: new Date().toISOString(),
  };
}

class LocalStorageDatabaseRepository implements IDatabaseRepository {
  getUserProfile(): UserProfile {
    try {
      const raw = localStorage.getItem(KEYS.USER);
      if (raw) {
        const parsed = JSON.parse(raw) as UserProfile & { openWorld?: unknown };
        if ('openWorld' in parsed) {
          delete parsed.openWorld;
          if (Array.isArray(parsed.ratingHistory)) {
            parsed.ratingHistory = parsed.ratingHistory.map((h) => ({
              ...h,
              mode: (h.mode as string) === 'open_world' ? 'vs_ai' : h.mode,
            }));
          }
          this.saveUserProfile(parsed);
        }
        return parsed;
      }
    } catch {
      // ignore corrupted storage
    }
    const fresh = createDefaultUserProfile(800, 'Você');
    this.saveUserProfile(fresh);
    return fresh;
  }

  saveUserProfile(profile: UserProfile): void {
    localStorage.setItem(KEYS.USER, JSON.stringify(profile));
  }

  getAIPlayers(): AIPlayer[] {
    try {
      const raw = localStorage.getItem(KEYS.AI_ROSTER);
      if (raw) {
        const parsed = JSON.parse(raw) as AIPlayer[];
        if (Array.isArray(parsed) && parsed.length === 99) {
          return parsed;
        }
      }
    } catch {
      // fallback
    }
    const copy = INITIAL_99_AI_PLAYERS.map((p) => ({ ...p }));
    this.saveAIPlayers(copy);
    return copy;
  }

  saveAIPlayers(players: AIPlayer[]): void {
    localStorage.setItem(KEYS.AI_ROSTER, JSON.stringify(players));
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
  }

  exportFullDatabaseSnapshot(): string {
    return JSON.stringify(
      {
        schemaVersion: '1.0.0-postgres-ready',
        exportedAt: new Date().toISOString(),
        tables: {
          users: [this.getUserProfile()],
          ai_players: this.getAIPlayers(),
          matches: this.getMatches(),
          active_tournaments: this.getActiveTournament() ? [this.getActiveTournament()] : [],
        },
      },
      null,
      2
    );
  }

  resetAllData(startingRating = 800, playerName = 'Você'): UserProfile {
    const freshUser = createDefaultUserProfile(startingRating, playerName);
    this.saveUserProfile(freshUser);
    this.saveAIPlayers(INITIAL_99_AI_PLAYERS.map((p) => ({ ...p })));
    localStorage.removeItem(KEYS.MATCHES);
    localStorage.removeItem(KEYS.TOURNAMENT);
    return freshUser;
  }
}

export const db: IDatabaseRepository = new LocalStorageDatabaseRepository();
