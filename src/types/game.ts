export type SkillTier =
  | 'iniciante'
  | 'pouca_experiencia'
  | 'medio'
  | 'bom'
  | 'muito_bom'
  | 'gm';

export type FideTitle = 'NONE' | 'CM' | 'FM' | 'IM' | 'GM';

export type PlayStyle =
  | 'Agressivo'
  | 'Posicional'
  | 'Tático'
  | 'Sólido'
  | 'Defensivo'
  | 'Criativo';

export type GameMode =
  | 'placement'
  | 'vs_ai'
  | 'learning'
  | 'guided'
  | 'tournament'
  | 'two_players';

export type MoveClassification =
  | 'livro'
  | 'brilhante'
  | 'otimo'
  | 'melhor'
  | 'excelente'
  | 'bom'
  | 'imprecisao'
  | 'erro'
  | 'capivarada';

export interface TimeControlConfig {
  id: string;
  name: string;
  category: 'sem_tempo' | 'bullet' | 'blitz' | 'rapido' | 'classico';
  initialSeconds: number; // 0 when untimed
  incrementSeconds: number;
  fideOfficialLabel: string;
}

export interface AIPlayer {
  id: string;
  name: string;
  country: string;
  countryFlag: string;
  rating: number;
  initialRating: number;
  tier: SkillTier;
  title: FideTitle;
  style: PlayStyle;
  avatarBg: string;
  avatarIcon: string;
  bio: string;
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
}

export interface RatingHistoryPoint {
  date: string;
  rating: number;
  delta: number;
  opponentName: string;
  opponentRating: number;
  result: 'win' | 'draw' | 'loss';
  mode: GameMode;
}

export interface PlacementGameRecord {
  gameNumber: number; // 1..5
  opponentId: string;
  opponentName: string;
  opponentFlag: string;
  opponentRating: number;
  playerColor: 'w' | 'b';
  result: '1-0' | '0-1' | '1/2-1/2';
  score: 1 | 0.5 | 0;
  accuracy: number;
  playedAt: string;
}

export interface UserProfile {
  id: string;
  name: string;
  countryFlag: string;
  rating: number | null; // NULL até completar os 5 jogos amistosos de avaliação
  peakRating: number | null;
  isCalibrated: boolean;
  placementGames: PlacementGameRecord[];
  everReached2400: boolean;
  ratedGamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  title: FideTitle;
  trophies: string[];
  ratingHistory: RatingHistoryPoint[];
  soundEnabled: boolean;
  createdAt: string;
}

export interface AnalyzedMove {
  ply: number; // 1-based half-move index
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
  bestMoveSan: string;
  bestMoveFrom: string;
  bestMoveTo: string;
  evalBeforeCp: number;
  evalAfterCp: number;
  bestEvalCp: number;
  cpLoss: number;
  winProbBefore: number;
  winProbAfter: number;
  accuracy: number;
  score1To10: number;
  classification: MoveClassification;
  openingName?: string;
  technicalTerm?: string;
  headline: string;
  explanation: string;
  betterMoveReason?: string;
}

export interface MatchRecord {
  id: string;
  playedAt: string;
  mode: GameMode;
  playerColor: 'w' | 'b';
  whiteName: string;
  blackName: string;
  whiteRatingBefore: number | null;
  blackRatingBefore: number | null;
  playerRatingDelta: number | null;
  kFactorUsed: number | null;
  result: '1-0' | '0-1' | '1/2-1/2';
  terminationReason: string;
  timeControlLabel: string;
  pgn: string;
  moves: AnalyzedMove[];
  whiteAccuracy?: number;
  blackAccuracy?: number;
  tournamentId?: string;
}

export type TournamentFormat = 'swiss' | 'round_robin' | 'knockout';

export interface TournamentTemplate {
  id: string;
  realName: string;
  subtitle: string;
  location: string;
  format: TournamentFormat;
  recommendedTierLabel: string;
  minRating: number;
  maxRating: number;
  totalParticipants: number;
  totalRounds: number;
  officialTimeControl: TimeControlConfig;
  tiebreakTimeControl?: TimeControlConfig;
  rulesSummary: string[];
  badgeColor: string;
  trophyIcon: string;
}

export interface TournamentParticipant {
  id: string;
  isUser: boolean;
  name: string;
  countryFlag: string;
  title: FideTitle;
  rating: number;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  gamesWithWhite: number;
  gamesWithBlack: number;
  opponentsPlayed: string[];
  resultsByOpponent: Record<string, number>;
  eliminated?: boolean;
}

export interface TournamentPairing {
  id: string;
  roundNumber: number;
  whiteId: string;
  blackId: string;
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  isTiebreak?: boolean;
  knockoutMatchScore?: { p1Id: string; p2Id: string; p1Score: number; p2Score: number; gameIndex: number };
}

export interface ActiveTournament {
  instanceId: string;
  template: TournamentTemplate;
  withTime: boolean;
  activeTimeControl: TimeControlConfig;
  currentRound: number;
  status: 'in_progress' | 'completed';
  participants: TournamentParticipant[];
  rounds: TournamentPairing[][];
  championId?: string;
  startedAt: string;
}
