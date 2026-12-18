import type { AIPlayer, FideTitle, PlacementGameRecord, SkillTier } from '../types/game';

export const PLACEMENT_GAMES_REQUIRED = 5;

/**
 * Regulamento Oficial de Rating da FIDE (FIDE Rating Regulations - Handbook B.02)
 *
 * 1. Regra dos 400 pontos (Seção 8.3.1):
 *    Uma diferença de rating superior a 400 pontos é contada como exatamente 400 pontos
 *    para fins de cálculo da expectativa de resultado.
 *
 * 2. Expectativa de pontuação E_A (Tabela Oficial de Conversão FIDE 8.1.1 / Curva Logística):
 *    E_A = 1 / (1 + 10^((R_B - R_A) / 400)), arredondada para 2 casas decimais conforme tabela FIDE.
 *
 * 3. Fator de Desenvolvimento K Oficial FIDE (Seção 8.3.3):
 *    - K = 40 para um jogador novo na lista de rating até completar 30 partidas oficiais.
 *    - K = 20 enquanto o rating do jogador permanecer abaixo de 2400 (após 30 partidas).
 *    - K = 10 assim que o rating publicado/atingido do jogador alcançar 2400, permanecendo
 *      em K = 10 mesmo que o rating caia abaixo de 2400 posteriormente.
 *
 * 4. Variação de Rating:
 *    Delta_R = K * (S - E_A), arredondado para o inteiro mais próximo (padrão de exibição instantânea).
 */

// Tabela oficial FIDE de Diferença de Rating (0..400) -> Expectativa do jogador mais forte (H) e mais fraco (L)
const FIDE_DP_TABLE: Array<{ maxDiff: number; high: number; low: number }> = [
  { maxDiff: 3, high: 0.50, low: 0.50 },
  { maxDiff: 10, high: 0.51, low: 0.49 },
  { maxDiff: 17, high: 0.52, low: 0.48 },
  { maxDiff: 25, high: 0.53, low: 0.47 },
  { maxDiff: 32, high: 0.54, low: 0.46 },
  { maxDiff: 39, high: 0.55, low: 0.45 },
  { maxDiff: 46, high: 0.56, low: 0.44 },
  { maxDiff: 53, high: 0.57, low: 0.43 },
  { maxDiff: 61, high: 0.58, low: 0.42 },
  { maxDiff: 68, high: 0.59, low: 0.41 },
  { maxDiff: 76, high: 0.60, low: 0.40 },
  { maxDiff: 83, high: 0.61, low: 0.39 },
  { maxDiff: 91, high: 0.62, low: 0.38 },
  { maxDiff: 98, high: 0.63, low: 0.37 },
  { maxDiff: 106, high: 0.64, low: 0.36 },
  { maxDiff: 113, high: 0.65, low: 0.35 },
  { maxDiff: 121, high: 0.66, low: 0.34 },
  { maxDiff: 129, high: 0.67, low: 0.33 },
  { maxDiff: 137, high: 0.68, low: 0.32 },
  { maxDiff: 145, high: 0.69, low: 0.31 },
  { maxDiff: 153, high: 0.70, low: 0.30 },
  { maxDiff: 162, high: 0.71, low: 0.29 },
  { maxDiff: 170, high: 0.72, low: 0.28 },
  { maxDiff: 179, high: 0.73, low: 0.27 },
  { maxDiff: 188, high: 0.74, low: 0.26 },
  { maxDiff: 197, high: 0.75, low: 0.25 },
  { maxDiff: 206, high: 0.76, low: 0.24 },
  { maxDiff: 215, high: 0.77, low: 0.23 },
  { maxDiff: 225, high: 0.78, low: 0.22 },
  { maxDiff: 235, high: 0.79, low: 0.21 },
  { maxDiff: 245, high: 0.80, low: 0.20 },
  { maxDiff: 256, high: 0.81, low: 0.19 },
  { maxDiff: 267, high: 0.82, low: 0.18 },
  { maxDiff: 278, high: 0.83, low: 0.17 },
  { maxDiff: 290, high: 0.84, low: 0.16 },
  { maxDiff: 302, high: 0.85, low: 0.15 },
  { maxDiff: 315, high: 0.86, low: 0.14 },
  { maxDiff: 328, high: 0.87, low: 0.13 },
  { maxDiff: 344, high: 0.88, low: 0.12 },
  { maxDiff: 357, high: 0.89, low: 0.11 },
  { maxDiff: 374, high: 0.90, low: 0.10 },
  { maxDiff: 391, high: 0.91, low: 0.09 },
  { maxDiff: 400, high: 0.92, low: 0.08 },
];

export function getOfficialFideExpectedScore(playerRating: number, opponentRating: number): number {
  const rawDiff = playerRating - opponentRating;
  const cappedAbsDiff = Math.min(400, Math.abs(rawDiff));

  for (const row of FIDE_DP_TABLE) {
    if (cappedAbsDiff <= row.maxDiff) {
      return rawDiff >= 0 ? row.high : row.low;
    }
  }
  return rawDiff >= 0 ? 0.92 : 0.08;
}

export function getOfficialFideKFactor(ratedGamesPlayed: number, everReached2400: boolean, currentRating: number): 10 | 20 | 40 {
  if (everReached2400 || currentRating >= 2400) {
    // Na regra FIDE, um novo jogador com <30 jogos usa K=40 exceto quando já alcança 2400+ após consolidar
    if (ratedGamesPlayed < 30 && !everReached2400) {
      return 40;
    }
    return 10;
  }
  if (ratedGamesPlayed < 30) {
    return 40;
  }
  return 20;
}

export interface FideRatingCalculationResult {
  expectedScore: number; // 0.08 .. 0.92
  kFactor: 10 | 20 | 40;
  rawDelta: number;
  roundedDelta: number;
  newRating: number;
  everReached2400: boolean;
  achievedTitle: FideTitle;
}

export function calculateFideRatingChange(params: {
  playerRating: number;
  opponentRating: number;
  score: 1 | 0.5 | 0;
  ratedGamesPlayed: number;
  everReached2400: boolean;
  currentTitle?: FideTitle;
}): FideRatingCalculationResult {
  const expectedScore = getOfficialFideExpectedScore(params.playerRating, params.opponentRating);
  const kFactor = getOfficialFideKFactor(
    params.ratedGamesPlayed,
    params.everReached2400,
    params.playerRating
  );

  const rawDelta = kFactor * (params.score - expectedScore);
  const roundedDelta = Math.round(rawDelta);
  const newRating = Math.max(400, params.playerRating + roundedDelta);
  const everReached2400 = params.everReached2400 || newRating >= 2400;

  const candidateTitle = getTitleForRating(newRating);
  const achievedTitle = pickHighestTitle(params.currentTitle ?? 'NONE', candidateTitle);

  return {
    expectedScore,
    kFactor,
    rawDelta: Number(rawDelta.toFixed(2)),
    roundedDelta,
    newRating,
    everReached2400,
    achievedTitle,
  };
}

export function previewFideRatingOutcomes(params: {
  playerRating: number;
  opponentRating: number;
  ratedGamesPlayed: number;
  everReached2400: boolean;
}): {
  expectedScore: number;
  kFactor: 10 | 20 | 40;
  onWin: number;
  onDraw: number;
  onLoss: number;
} {
  const win = calculateFideRatingChange({ ...params, score: 1 });
  const draw = calculateFideRatingChange({ ...params, score: 0.5 });
  const loss = calculateFideRatingChange({ ...params, score: 0 });

  return {
    expectedScore: win.expectedScore,
    kFactor: win.kFactor,
    onWin: win.roundedDelta,
    onDraw: draw.roundedDelta,
    onLoss: loss.roundedDelta,
  };
}

const TITLE_RANK: Record<FideTitle, number> = {
  NONE: 0,
  CM: 1,
  FM: 2,
  IM: 3,
  GM: 4,
};

export function getTitleForRating(rating: number): FideTitle {
  if (rating >= 2500) return 'GM';
  if (rating >= 2400) return 'IM';
  if (rating >= 2300) return 'FM';
  if (rating >= 2200) return 'CM';
  return 'NONE';
}

export function pickHighestTitle(a: FideTitle, b: FideTitle): FideTitle {
  return TITLE_RANK[a] >= TITLE_RANK[b] ? a : b;
}

export function getTierFromRating(rating: number): SkillTier {
  if (rating < 900) return 'iniciante';
  if (rating < 1250) return 'pouca_experiencia';
  if (rating < 1600) return 'medio';
  if (rating < 2000) return 'bom';
  if (rating < 2450) return 'muito_bom';
  return 'gm';
}

export const TIER_METADATA: Record<
  SkillTier,
  { label: string; rangeLabel: string; badgeClass: string; description: string }
> = {
  iniciante: {
    label: 'Iniciante',
    rangeLabel: '400 – 899',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    description: 'Aprendendo os movimentos, capturas básicas e primeiros xeques.',
  },
  pouca_experiencia: {
    label: 'Pouca Experiência',
    rangeLabel: '900 – 1249',
    badgeClass: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    description: 'Conhece princípios básicos de abertura, mas ainda deixa táticas simples escaparem.',
  },
  medio: {
    label: 'Médio',
    rangeLabel: '1250 – 1599',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    description: 'Jogador regular de clube; aplica garfos, cravadas e protege bem o Rei.',
  },
  bom: {
    label: 'Bom',
    rangeLabel: '1600 – 1999',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    description: 'Competidor experiente de torneios; forte visão tática e boa técnica de finais.',
  },
  muito_bom: {
    label: 'Muito Bom',
    rangeLabel: '2000 – 2449',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    description: 'Nível Mestre (Candidatos a Mestre, Mestres FIDE e Mestres Internacionais).',
  },
  gm: {
    label: 'Grande Mestre (GM)',
    rangeLabel: '2450 – 2850+',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
    description: 'A elite mundial do xadrez: cálculo profundo, repertório teórico e precisão cirúrgica.',
  },
};

/**
 * Seleciona automaticamente o próximo adversário dos 5 amistosos de avaliação inicial.
 * - Começa sempre pelo jogador mais fraco do ranking (Iniciante, ~450).
 * - A cada partida seguinte, aumenta o nível do adversário (nunca repete nem regride),
 *   calibrando o tamanho do salto conforme vitória, empate ou derrota no jogo anterior.
 */
export function pickNextPlacementOpponent(
  placementGames: PlacementGameRecord[],
  aiPlayers: AIPlayer[]
): AIPlayer {
  const sorted = [...aiPlayers].sort((a, b) => a.rating - b.rating);
  const playedIds = new Set(placementGames.map((g) => g.opponentId));

  if (placementGames.length === 0) {
    return sorted[0];
  }

  const last = placementGames[placementGames.length - 1];
  const stepIndex = Math.min(4, placementGames.length);

  const winSteps = [0, 420, 340, 380, 420];
  const drawSteps = [0, 220, 180, 200, 220];
  const lossSteps = [0, 120, 100, 110, 120];

  const step =
    last.score === 1
      ? winSteps[stepIndex]
      : last.score === 0.5
      ? drawSteps[stepIndex]
      : lossSteps[stepIndex];

  const targetRating = Math.min(2650, last.opponentRating + step);

  // Filtrar candidatos estritamente mais fortes que o último adversário e ainda não enfrentados
  const strongerUnplayed = sorted.filter(
    (p) => !playedIds.has(p.id) && p.rating > last.opponentRating
  );
  const pool =
    strongerUnplayed.length > 0
      ? strongerUnplayed
      : sorted.filter((p) => !playedIds.has(p.id));

  if (pool.length === 0) return sorted[sorted.length - 1];

  return pool.reduce((best, curr) =>
    Math.abs(curr.rating - targetRating) < Math.abs(best.rating - targetRating) ? curr : best
  );
}

export interface PlacementCalibrationResult {
  initialRating: number;
  totalScore: number;
  averageOpponentRating: number;
  averageAccuracy: number;
  tier: SkillTier;
  title: FideTitle;
}

/**
 * Calcula o rating inicial oficial após os 5 jogos amistosos usando
 * Rating de Performance FIDE por Máxima Verossimilhança (MLE):
 * encontra R tal que sum(1 / (1 + 10^((R_i - R) / 400))) = S.
 */
export function calculateInitialFideRatingFromPlacement(
  placementGames: PlacementGameRecord[]
): PlacementCalibrationResult {
  const n = placementGames.length || 1;
  const totalScore = placementGames.reduce((acc, g) => acc + g.score, 0);
  const averageOpponentRating = Math.round(
    placementGames.reduce((acc, g) => acc + g.opponentRating, 0) / n
  );
  const averageAccuracy = Number(
    (placementGames.reduce((acc, g) => acc + g.accuracy, 0) / n).toFixed(1)
  );

  const oppRatings = placementGames.map((g) => g.opponentRating);
  const minOpp = Math.min(...oppRatings);
  const maxOpp = Math.max(...oppRatings);

  let initialRating: number;

  if (totalScore <= 0) {
    initialRating = Math.max(400, Math.round(minOpp - 50));
  } else if (totalScore >= n) {
    initialRating = Math.min(2300, Math.round(maxOpp + 80));
  } else {
    // Busca binária para resolver o Rating de Performance FIDE (MLE)
    let low = 400;
    let high = 2600;
    for (let iter = 0; iter < 40; iter++) {
      const mid = (low + high) / 2;
      let expectedSum = 0;
      for (const rOpp of oppRatings) {
        expectedSum += 1 / (1 + Math.pow(10, (rOpp - mid) / 400));
      }
      if (expectedSum < totalScore) {
        low = mid;
      } else {
        high = mid;
      }
    }
    initialRating = Math.max(400, Math.min(2300, Math.round((low + high) / 2)));
  }

  return {
    initialRating,
    totalScore,
    averageOpponentRating,
    averageAccuracy,
    tier: getTierFromRating(initialRating),
    title: getTitleForRating(initialRating),
  };
}
