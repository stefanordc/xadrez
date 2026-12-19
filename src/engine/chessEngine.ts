import { Chess, type Move, type PieceSymbol } from 'chess.js';
import type { AnalyzedMove, MoveClassification, PlayStyle } from '../types/game';
import { buildDidacticExplanation } from './didacticCoach';
import { detectOpeningForHistory, pickBookMove } from './openings';

const MATERIAL_CP: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-Square Tables (Perspectiva das Brancas, linha 0 = rank 8, linha 7 = rank 1)
const PST_PAWN = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [55, 55, 55, 55, 55, 55, 55, 55],
  [12, 12, 22, 32, 32, 22, 12, 12],
  [5, 5, 12, 28, 28, 12, 5, 5],
  [0, 0, 4, 24, 24, 4, 0, 0],
  [5, -5, -8, 2, 2, -8, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_KNIGHT = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 5, 16, 22, 22, 16, 5, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 5, 12, 16, 16, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const PST_BISHOP = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 6, 14, 14, 6, 6, -10],
  [-10, 0, 12, 14, 14, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 8, 0, 0, 0, 0, 8, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const PST_ROOK = [
  [0, 0, 2, 4, 4, 2, 0, 0],
  [8, 16, 16, 16, 16, 16, 16, 8],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 4, 10, 10, 4, 0, 0],
];

const PST_QUEEN = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const PST_KING_MID = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 34, 12, 0, 0, 12, 34, 20],
];

const PST_KING_END = [
  [-50, -40, -30, -20, -20, -30, -40, -50],
  [-30, -20, -10, 0, 0, -10, -20, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -10, 30, 42, 42, 30, -10, -30],
  [-30, -10, 30, 42, 42, 30, -10, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -30, 0, 0, 0, 0, -30, -30],
  [-50, -30, -30, -30, -30, -30, -30, -50],
];

function getPstBonus(
  piece: PieceSymbol,
  color: 'w' | 'b',
  row: number,
  col: number,
  isEndgame: boolean
): number {
  const r = color === 'w' ? row : 7 - row;
  switch (piece) {
    case 'p':
      return PST_PAWN[r][col];
    case 'n':
      return PST_KNIGHT[r][col];
    case 'b':
      return PST_BISHOP[r][col];
    case 'r':
      return PST_ROOK[r][col];
    case 'q':
      return PST_QUEEN[r][col];
    case 'k':
      return isEndgame ? PST_KING_END[r][col] : PST_KING_MID[r][col];
  }
}

/**
 * Avaliação estática em centipawns (positiva = vantagem Brancas, negativa = vantagem Pretas).
 * Inclui material, PST meio-jogo/final, par de bispos, estrutura de peões (dobrados/passados),
 * torres em colunas abertas/semiabertas e escudo de peões do Rei.
 */
export function evaluateBoardWhiteCp(game: Chess, plyFromRoot = 0, fullPositional = true): number {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? -95000 + plyFromRoot * 100 : 95000 - plyFromRoot * 100;
  }
  if (
    game.isDraw() ||
    game.isStalemate() ||
    game.isThreefoldRepetition() ||
    game.isInsufficientMaterial()
  ) {
    return 0;
  }

  const board = game.board();
  let whiteMaterialNoPawns = 0;
  let blackMaterialNoPawns = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  const whitePawnsByFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const blackPawnsByFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const whitePawnMinRow = [8, 8, 8, 8, 8, 8, 8, 8]; // menor índice = mais avançado (rank 8 é 0)
  const blackPawnMaxRow = [-1, -1, -1, -1, -1, -1, -1, -1]; // maior índice = mais avançado (rank 1 é 7)
  let whiteKingCol = 4;
  let whiteKingRow = 7;
  let blackKingCol = 4;
  let blackKingRow = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      if (sq.type === 'p') {
        if (sq.color === 'w') {
          whitePawnsByFile[c]++;
          if (r < whitePawnMinRow[c]) whitePawnMinRow[c] = r;
        } else {
          blackPawnsByFile[c]++;
          if (r > blackPawnMaxRow[c]) blackPawnMaxRow[c] = r;
        }
      } else if (sq.type === 'k') {
        if (sq.color === 'w') {
          whiteKingRow = r;
          whiteKingCol = c;
        } else {
          blackKingRow = r;
          blackKingCol = c;
        }
      } else {
        if (sq.color === 'w') {
          whiteMaterialNoPawns += MATERIAL_CP[sq.type];
          if (sq.type === 'b') whiteBishops++;
        } else {
          blackMaterialNoPawns += MATERIAL_CP[sq.type];
          if (sq.type === 'b') blackBishops++;
        }
      }
    }
  }

  const isEndgame = whiteMaterialNoPawns <= 1300 && blackMaterialNoPawns <= 1300;
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      let pieceScore = MATERIAL_CP[sq.type] + getPstBonus(sq.type, sq.color, r, c, isEndgame);

      if (fullPositional) {
        // Torres em coluna aberta / semiaberta
        if (sq.type === 'r') {
          const ownPawns = sq.color === 'w' ? whitePawnsByFile[c] : blackPawnsByFile[c];
          const oppPawns = sq.color === 'w' ? blackPawnsByFile[c] : whitePawnsByFile[c];
          if (ownPawns === 0 && oppPawns === 0) pieceScore += 22;
          else if (ownPawns === 0) pieceScore += 12;
        }

        // Peão passado (nenhum peão adversário à frente na mesma coluna ou adjacentes)
        if (sq.type === 'p') {
          let isPassed = true;
          for (let fc = Math.max(0, c - 1); fc <= Math.min(7, c + 1); fc++) {
            if (sq.color === 'w') {
              if (blackPawnMaxRow[fc] !== -1 && blackPawnMaxRow[fc] < r) {
                isPassed = false;
                break;
              }
            } else {
              if (whitePawnMinRow[fc] !== 8 && whitePawnMinRow[fc] > r) {
                isPassed = false;
                break;
              }
            }
          }
          if (isPassed) {
            const rankProgress = sq.color === 'w' ? 6 - r : r - 1;
            pieceScore += Math.max(0, rankProgress) * (isEndgame ? 18 : 9);
          }
        }
      }

      score += sq.color === 'w' ? pieceScore : -pieceScore;
    }
  }

  if (whiteBishops >= 2) score += 30;
  if (blackBishops >= 2) score -= 30;

  if (fullPositional) {
    // Penalidade de peões dobrados e isolados
    for (let c = 0; c < 8; c++) {
      if (whitePawnsByFile[c] > 1) score -= (whitePawnsByFile[c] - 1) * 14;
      if (blackPawnsByFile[c] > 1) score += (blackPawnsByFile[c] - 1) * 14;

      if (whitePawnsByFile[c] > 0) {
        const hasNeighbor =
          (c > 0 && whitePawnsByFile[c - 1] > 0) || (c < 7 && whitePawnsByFile[c + 1] > 0);
        if (!hasNeighbor) score -= 12;
      }
      if (blackPawnsByFile[c] > 0) {
        const hasNeighbor =
          (c > 0 && blackPawnsByFile[c - 1] > 0) || (c < 7 && blackPawnsByFile[c + 1] > 0);
        if (!hasNeighbor) score += 12;
      }
    }

    // Segurança do Rei no meio-jogo (escudo de peões à frente do Rei roquado)
    if (!isEndgame) {
      if (whiteKingRow === 7 && (whiteKingCol >= 5 || whiteKingCol <= 2)) {
        for (let fc = Math.max(0, whiteKingCol - 1); fc <= Math.min(7, whiteKingCol + 1); fc++) {
          const shield = board[6][fc];
          if (shield && shield.type === 'p' && shield.color === 'w') score += 14;
          else if (board[5][fc]?.type === 'p' && board[5][fc]?.color === 'w') score += 6;
          else score -= 12;
        }
      }
      if (blackKingRow === 0 && (blackKingCol >= 5 || blackKingCol <= 2)) {
        for (let fc = Math.max(0, blackKingCol - 1); fc <= Math.min(7, blackKingCol + 1); fc++) {
          const shield = board[1][fc];
          if (shield && shield.type === 'p' && shield.color === 'b') score -= 14;
          else if (board[2][fc]?.type === 'p' && board[2][fc]?.color === 'b') score -= 6;
          else score += 12;
        }
      }
    }
  }

  return score;
}

function scoreMoveForOrdering(m: Move, pvMoveKey?: string): number {
  let s = 0;
  if (pvMoveKey && `${m.from}${m.to}${m.promotion ?? ''}` === pvMoveKey) s += 10000;
  if (m.promotion) s += 850;
  if (m.captured) {
    s += 10 * MATERIAL_CP[m.captured] - MATERIAL_CP[m.piece] / 10;
  }
  if (m.san.includes('+')) s += 55;
  if (m.san === 'O-O' || m.san === 'O-O-O') s += 40;
  if (m.to === 'd4' || m.to === 'e4' || m.to === 'd5' || m.to === 'e5') s += 20;
  return s;
}

interface SearchContext {
  deadlineMs: number;
  maxQDepth: number;
  fullPositional: boolean;
  nodes: number;
  aborted: boolean;
  tt: Map<string, { depth: number; score: number; flag: 'exact' | 'lower' | 'upper'; bestKey?: string }>;
}

function ttKeyFromFen(fen: string): string {
  // Primeiros 4 campos do FEN definem unicamente a posição para busca
  const parts = fen.split(' ');
  return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
}

function quiescence(
  game: Chess,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  qDepth: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && performance.now() > ctx.deadlineMs) {
    ctx.aborted = true;
    return evaluateBoardWhiteCp(game, qDepth, ctx.fullPositional);
  }

  const standPat = evaluateBoardWhiteCp(game, qDepth, ctx.fullPositional);
  if (qDepth >= ctx.maxQDepth || game.isGameOver()) {
    return standPat;
  }

  if (maximizingWhite) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const tacticalMoves = game
      .moves({ verbose: true })
      .filter((m) => m.captured || m.promotion)
      .sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a));

    for (const move of tacticalMoves) {
      game.move(move);
      const score = quiescence(game, alpha, beta, false, qDepth + 1, ctx);
      game.undo();
      if (ctx.aborted) return alpha;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;

    const tacticalMoves = game
      .moves({ verbose: true })
      .filter((m) => m.captured || m.promotion)
      .sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a));

    for (const move of tacticalMoves) {
      game.move(move);
      const score = quiescence(game, alpha, beta, true, qDepth + 1, ctx);
      game.undo();
      if (ctx.aborted) return beta;
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function alphaBeta(
  game: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  plyFromRoot: number,
  ctx: SearchContext
): number {
  ctx.nodes++;
  if ((ctx.nodes & 511) === 0 && performance.now() > ctx.deadlineMs) {
    ctx.aborted = true;
    return 0;
  }

  if (game.isGameOver()) {
    return evaluateBoardWhiteCp(game, plyFromRoot, ctx.fullPositional);
  }
  if (depth <= 0) {
    if (ctx.maxQDepth <= 0) {
      return evaluateBoardWhiteCp(game, plyFromRoot, ctx.fullPositional);
    }
    return quiescence(game, alpha, beta, maximizingWhite, 0, ctx);
  }

  const origAlpha = alpha;
  const origBeta = beta;
  const key = ttKeyFromFen(game.fen());
  const cached = ctx.tt.get(key);
  if (cached && cached.depth >= depth) {
    if (cached.flag === 'exact') return cached.score;
    if (cached.flag === 'lower') alpha = Math.max(alpha, cached.score);
    else if (cached.flag === 'upper') beta = Math.min(beta, cached.score);
    if (alpha >= beta) return cached.score;
  }

  const moves = game
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveForOrdering(b, cached?.bestKey) - scoreMoveForOrdering(a, cached?.bestKey));

  let bestKey: string | undefined;

  if (maximizingWhite) {
    let value = -Infinity;
    for (const move of moves) {
      game.move(move);
      const score = alphaBeta(game, depth - 1, alpha, beta, false, plyFromRoot + 1, ctx);
      game.undo();
      if (ctx.aborted) return 0;
      if (score > value) {
        value = score;
        bestKey = `${move.from}${move.to}${move.promotion ?? ''}`;
      }
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    if (ctx.tt.size < 45000) {
      ctx.tt.set(key, {
        depth,
        score: value,
        flag: value <= origAlpha ? 'upper' : value >= origBeta ? 'lower' : 'exact',
        bestKey,
      });
    }
    return value;
  } else {
    let value = Infinity;
    for (const move of moves) {
      game.move(move);
      const score = alphaBeta(game, depth - 1, alpha, beta, true, plyFromRoot + 1, ctx);
      game.undo();
      if (ctx.aborted) return 0;
      if (score < value) {
        value = score;
        bestKey = `${move.from}${move.to}${move.promotion ?? ''}`;
      }
      beta = Math.min(beta, value);
      if (beta <= alpha) break;
    }
    if (ctx.tt.size < 45000) {
      ctx.tt.set(key, {
        depth,
        score: value,
        flag: value <= origAlpha ? 'upper' : value >= origBeta ? 'lower' : 'exact',
        bestKey,
      });
    }
    return value;
  }
}

export interface ScoredMoveCandidate {
  move: Move;
  evalWhiteCp: number;
  evalMoverCp: number;
}

export function rankLegalMoves(
  fen: string,
  searchDepth = 2,
  options?: { maxQDepth?: number; timeBudgetMs?: number; fullPositional?: boolean }
): ScoredMoveCandidate[] {
  const game = new Chess(fen);
  const mover = game.turn();
  const legal = game
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a));

  if (legal.length === 0) return [];

  const maxQDepth = options?.maxQDepth ?? 3;
  const fullPositional = options?.fullPositional ?? true;
  const timeBudgetMs = options?.timeBudgetMs ?? 600;
  const startTime = performance.now();

  const ctx: SearchContext = {
    deadlineMs: startTime + timeBudgetMs,
    maxQDepth,
    fullPositional,
    nodes: 0,
    aborted: false,
    tt: new Map(),
  };

  // Profundidade 0 = apenas avaliação imediata após o lance (sem enxergar resposta do oponente!)
  if (searchDepth <= 0) {
    const scored: ScoredMoveCandidate[] = legal.map((move) => {
      game.move(move);
      const evalWhiteCp = evaluateBoardWhiteCp(game, 1, fullPositional);
      game.undo();
      const evalMoverCp = mover === 'w' ? evalWhiteCp : -evalWhiteCp;
      return { move, evalWhiteCp, evalMoverCp };
    });
    scored.sort((a, b) => b.evalMoverCp - a.evalMoverCp);
    return scored;
  }

  // Iterative deepening para melhor ordenação (PV move) e respeito estrito ao tempo limite
  let bestCompleteRanking: ScoredMoveCandidate[] = [];
  let orderedMoves = legal;
  const maxDepth = legal.length <= 8 ? searchDepth + 1 : searchDepth;

  for (let d = 1; d <= maxDepth; d++) {
    const roundScores: ScoredMoveCandidate[] = [];
    for (const move of orderedMoves) {
      game.move(move);
      const evalWhiteCp = alphaBeta(
        game,
        d - 1,
        -100000,
        100000,
        game.turn() === 'w',
        1,
        ctx
      );
      game.undo();
      if (ctx.aborted) break;
      const evalMoverCp = mover === 'w' ? evalWhiteCp : -evalWhiteCp;
      roundScores.push({ move, evalWhiteCp, evalMoverCp });
    }

    if (ctx.aborted) {
      // Se interrompeu no meio de uma profundidade superior, mantém o último ranking completo
      if (bestCompleteRanking.length > 0) break;
      // Fallback caso o tempo estoure já na profundidade 1
      if (roundScores.length > 0) {
        roundScores.sort((a, b) => b.evalMoverCp - a.evalMoverCp);
        return roundScores;
      }
      break;
    }

    roundScores.sort((a, b) => b.evalMoverCp - a.evalMoverCp);
    bestCompleteRanking = roundScores;
    orderedMoves = roundScores.map((r) => r.move);

    // Se encontrou mate forçado ou gastou mais de 55% do orçamento de tempo, não inicia próxima profundidade
    if (Math.abs(roundScores[0].evalMoverCp) > 85000) break;
    if (performance.now() - startTime > timeBudgetMs * 0.55 && d >= Math.min(2, searchDepth)) {
      break;
    }
  }

  return bestCompleteRanking.length > 0
    ? bestCompleteRanking
    : legal.map((move) => ({ move, evalWhiteCp: 0, evalMoverCp: 0 }));
}

function gaussianRandom(): number {
  // Box-Muller aproximado com média 0 e desvio padrão ~1
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Seleciona o lance da IA calibrado fielmente ao Rating FIDE (250 a 2848) e Estilo de Jogo:
 * - 250–550 (Muito Fraco): não olha resposta rival, comete erros reais de principiante, perde táticas simples.
 * - 551–899 (Iniciante): busca 1-ply sem quiescence, cai em recapturas e deixa peças sem defesa às vezes.
 * - 900–1249 (Pouca Experiência): busca rasa com quiescence curta, vê capturas básicas mas cai em garfos/cravadas.
 * - 1250–1599 (Médio): busca 2-ply com quiescence, joga sólido mas erra táticas de 2–3 lances e posicionamento.
 * - 1600–1999 (Bom): busca 3-ply completa + posicionamento, ruído moderado.
 * - 2000–2449 (Muito Bom / CM-FM-IM): Iterative Deepening até 4-ply, livro profundo, ruído mínimo.
 * - 2450–2848 (GM): Iterative Deepening até 5-ply + quiescence profunda + zero ruído na elite.
 */
export function chooseAIMove(params: {
  fen: string;
  historySan: string[];
  aiRating: number;
  aiStyle: PlayStyle;
}): Move | null {
  const { fen, historySan, aiRating, aiStyle } = params;
  const game = new Chess(fen);
  const legal = game.moves({ verbose: true });
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  // 1. Livro de Aberturas apenas a partir de 650+ (iniciantes muito fracos não decoram aberturas!)
  if (aiRating >= 650) {
    const bookSan = pickBookMove(historySan, aiRating);
    if (bookSan) {
      const matching = legal.find((m) => m.san === bookSan);
      if (matching) return matching;
    }
  }

  // 2. Perfil técnico realista por faixa de rating
  let searchDepth: number;
  let maxQDepth: number;
  let timeBudgetMs: number;
  let noiseSigmaCp: number;
  let blunderChance: number;
  let fullPositional: boolean;

  if (aiRating < 500) {
    // Iniciante absoluto (250–499): avalia apenas o lance imediato sem enxergar a resposta do oponente!
    searchDepth = 0;
    maxQDepth = 0;
    timeBudgetMs = 80;
    noiseSigmaCp = 420 - ((aiRating - 250) / 250) * 140; // ~420cp em 250 -> ~280cp em 500
    blunderChance = 0.36 - ((aiRating - 250) / 250) * 0.12; // 36% -> 24% chance de lance bem descuidado
    fullPositional = false;
  } else if (aiRating < 900) {
    // Iniciante (500–899): 1-ply SEM quiescence (vê capturas óbvias, mas erra trocas e táticas de 2 lances)
    searchDepth = 1;
    maxQDepth = 0;
    timeBudgetMs = 120;
    const t = (aiRating - 500) / 400;
    noiseSigmaCp = 260 - t * 110; // 260 -> 150cp
    blunderChance = 0.22 - t * 0.1; // 22% -> 12%
    fullPositional = false;
  } else if (aiRating < 1250) {
    // Pouca Experiência (900–1249): 1-2 plies com quiescence curta (1 ply)
    searchDepth = 2;
    maxQDepth = 1;
    timeBudgetMs = 180;
    const t = (aiRating - 900) / 350;
    noiseSigmaCp = 145 - t * 55; // 145 -> 90cp
    blunderChance = 0.1 - t * 0.05; // 10% -> 5%
    fullPositional = false;
  } else if (aiRating < 1600) {
    // Médio (1250–1599): 2-ply com quiescence 2
    searchDepth = 2;
    maxQDepth = 2;
    timeBudgetMs = 260;
    const t = (aiRating - 1250) / 350;
    noiseSigmaCp = 85 - t * 35; // 85 -> 50cp
    blunderChance = 0.04 - t * 0.025;
    fullPositional = true;
  } else if (aiRating < 2000) {
    // Bom (1600–1999): 3-ply + quiescence 3 + avaliação posicional completa
    searchDepth = 3;
    maxQDepth = 3;
    timeBudgetMs = 380;
    const t = (aiRating - 1600) / 400;
    noiseSigmaCp = 45 - t * 25; // 45 -> 20cp
    blunderChance = 0.01;
    fullPositional = true;
  } else if (aiRating < 2450) {
    // Muito Bom (2000–2449 — CM, FM, IM): Iterative Deepening até 4-ply
    searchDepth = 4;
    maxQDepth = 4;
    timeBudgetMs = 620;
    const t = (aiRating - 2000) / 450;
    noiseSigmaCp = 18 - t * 12; // 18 -> 6cp
    blunderChance = 0;
    fullPositional = true;
  } else {
    // Grande Mestre (2450–2848): Iterative Deepening profundo (até 5-ply) + quiescence 5 + precisão cirúrgica
    searchDepth = 5;
    maxQDepth = 5;
    timeBudgetMs = aiRating >= 2750 ? 1050 : 820;
    noiseSigmaCp = aiRating >= 2750 ? 0 : Math.max(0, 6 - ((aiRating - 2450) / 300) * 6);
    blunderChance = 0;
    fullPositional = true;
  }

  // Iniciantes muito fracos às vezes cometem um lance puramente intuitivo/aleatório (mas ainda evitam ignorar mate em 1 se acima de 600)
  if (blunderChance > 0 && Math.random() < blunderChance && legal.length > 2) {
    const shallow = rankLegalMoves(fen, 0, {
      maxQDepth: 0,
      timeBudgetMs: 60,
      fullPositional: false,
    });
    // Escolhe um lance do meio da tabela (imprecisão ou erro típico humano daquela faixa)
    const maxIdx = Math.min(
      shallow.length - 1,
      aiRating < 500 ? Math.min(10, shallow.length - 1) : Math.min(5, shallow.length - 1)
    );
    const minIdx = Math.min(maxIdx, 1);
    const pickIdx = minIdx + Math.floor(Math.random() * (maxIdx - minIdx + 1));
    return shallow[pickIdx].move;
  }

  const ranked = rankLegalMoves(fen, searchDepth, {
    maxQDepth,
    timeBudgetMs,
    fullPositional,
  });

  // Se houver mate em 1 e o jogador tiver >= 600, sempre aplica o mate!
  if (aiRating >= 600 && ranked[0].evalMoverCp > 85000) {
    return ranked[0].move;
  }

  // Aplicar ruído gaussiano proporcional ao rating + personalidade do jogador
  let bestPicked = ranked[0];
  let highestAdjustedScore = -Infinity;

  for (const cand of ranked) {
    let styleBias = 0;
    if (aiStyle === 'Agressivo') {
      if (cand.move.captured || cand.move.san.includes('+')) styleBias += 14;
    } else if (aiStyle === 'Posicional') {
      if (['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(cand.move.to)) styleBias += 10;
    } else if (aiStyle === 'Sólido' || aiStyle === 'Defensivo') {
      if (cand.move.san === 'O-O' || cand.move.san === 'O-O-O') styleBias += 18;
    } else if (aiStyle === 'Tático') {
      if (cand.move.captured) styleBias += 12;
    }

    const noise = noiseSigmaCp > 0 ? gaussianRandom() * noiseSigmaCp : 0;
    const adjusted = cand.evalMoverCp + styleBias + noise;

    if (adjusted > highestAdjustedScore) {
      highestAdjustedScore = adjusted;
      bestPicked = cand;
    }
  }

  return bestPicked.move;
}

/**
 * Curva oficial estilo Chess.com: Centipawns -> Probabilidade de Vitória (0 a 100%)
 */
export function centipawnsToWinProbability(cpFromMoverPerspective: number): number {
  const clamped = Math.max(-2500, Math.min(2500, cpFromMoverPerspective));
  const prob = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  return Math.max(0, Math.min(100, prob));
}

/**
 * Fórmula oficial estilo Chess.com: Queda de Win% -> Precisão do Lance (0 a 100%)
 */
export function winDropToAccuracy(winProbDrop: number): number {
  if (winProbDrop <= 0) return 100;
  const acc = 103.1668 * Math.exp(-0.04354 * winProbDrop) - 3.1669;
  return Math.max(0, Math.min(100, Number(acc.toFixed(1))));
}

/**
 * Analisa um lance recém-executado (roda no Web Worker para 0ms de lag na interface).
 */
export function analyzeExecutedMove(params: {
  fenBefore: string;
  playedMove: Move;
  historySanUpToMove: string[];
  ply: number;
}): AnalyzedMove {
  const { fenBefore, playedMove, historySanUpToMove, ply } = params;
  const color = playedMove.color;

  const ranked = rankLegalMoves(fenBefore, 2, {
    maxQDepth: 3,
    timeBudgetMs: 320,
    fullPositional: true,
  });
  const bestCandidate = ranked[0];
  const secondBestCandidate = ranked[1] ?? ranked[0];

  const playedCandidate = ranked.find(
    (c) =>
      c.move.from === playedMove.from &&
      c.move.to === playedMove.to &&
      (c.move.promotion ?? '') === (playedMove.promotion ?? '')
  );

  const gameAfter = new Chess(fenBefore);
  gameAfter.move(playedMove);
  const fenAfter = gameAfter.fen();

  const bestEvalWhiteCp = bestCandidate ? bestCandidate.evalWhiteCp : 0;
  const bestEvalMoverCp = bestCandidate ? bestCandidate.evalMoverCp : 0;

  let evalAfterWhiteCp: number;
  if (playedCandidate) {
    evalAfterWhiteCp = playedCandidate.evalWhiteCp;
  } else {
    evalAfterWhiteCp = evaluateBoardWhiteCp(gameAfter, 1, true);
  }
  const evalAfterMoverCp = color === 'w' ? evalAfterWhiteCp : -evalAfterWhiteCp;

  const cpLoss = Math.max(0, Math.round(bestEvalMoverCp - evalAfterMoverCp));
  const winProbBefore = centipawnsToWinProbability(bestEvalMoverCp);
  const winProbAfter = centipawnsToWinProbability(evalAfterMoverCp);
  const winDrop = Math.max(0, winProbBefore - winProbAfter);
  const accuracy = winDropToAccuracy(winDrop);

  const opening = detectOpeningForHistory(historySanUpToMove);
  const isExactBest =
    bestCandidate &&
    playedMove.from === bestCandidate.move.from &&
    playedMove.to === bestCandidate.move.to;

  let classification: MoveClassification;
  let score1To10: number;

  if (opening && ply <= 12 && cpLoss <= 25) {
    classification = 'livro';
    score1To10 = 10;
  } else if (isExactBest || cpLoss <= 5) {
    const marginOverSecond = bestEvalMoverCp - secondBestCandidate.evalMoverCp;
    const isRiskyPieceSacrifice =
      !playedMove.captured &&
      MATERIAL_CP[playedMove.piece] >= 320 &&
      gameAfter.isAttacked(playedMove.to, color === 'w' ? 'b' : 'w') &&
      evalAfterMoverCp >= 120;

    if (isRiskyPieceSacrifice && ranked.length > 2) {
      classification = 'brilhante';
      score1To10 = 10;
    } else if (marginOverSecond >= 160 && ranked.length > 2) {
      classification = 'otimo';
      score1To10 = 10;
    } else {
      classification = 'melhor';
      score1To10 = 10;
    }
  } else if (winDrop <= 2.5 || cpLoss <= 22) {
    classification = 'excelente';
    score1To10 = 9;
  } else if (winDrop <= 5.5 || cpLoss <= 50) {
    classification = 'bom';
    score1To10 = cpLoss <= 35 ? 8 : 7;
  } else if (winDrop <= 11.5 || cpLoss <= 110) {
    classification = 'imprecisao';
    score1To10 = cpLoss <= 80 ? 6 : 5;
  } else if (winDrop <= 22 || cpLoss <= 235) {
    classification = 'erro';
    score1To10 = cpLoss <= 170 ? 4 : 3;
  } else {
    classification = 'capivarada';
    score1To10 = cpLoss >= 450 ? 1 : 2;
  }

  const bestMoveObj = bestCandidate ? bestCandidate.move : playedMove;
  const didactic = buildDidacticExplanation({
    fenBefore,
    fenAfter,
    playedMove,
    bestMove: bestMoveObj,
    ply,
    classification,
    cpLoss,
    opening,
  });

  return {
    ply,
    moveNumber: Math.ceil(ply / 2),
    color,
    san: playedMove.san,
    from: playedMove.from,
    to: playedMove.to,
    promotion: playedMove.promotion,
    fenBefore,
    fenAfter,
    bestMoveSan: bestMoveObj.san,
    bestMoveFrom: bestMoveObj.from,
    bestMoveTo: bestMoveObj.to,
    evalBeforeCp: bestEvalWhiteCp,
    evalAfterCp: evalAfterWhiteCp,
    bestEvalCp: bestEvalWhiteCp,
    cpLoss,
    winProbBefore: Number(winProbBefore.toFixed(1)),
    winProbAfter: Number(winProbAfter.toFixed(1)),
    accuracy,
    score1To10,
    classification,
    openingName: opening?.name,
    technicalTerm: didactic.technicalTerm,
    headline: didactic.headline,
    explanation: didactic.explanation,
    betterMoveReason: didactic.betterMoveReason,
  };
}

export function computeAverageAccuracy(moves: AnalyzedMove[], color: 'w' | 'b'): number {
  const sideMoves = moves.filter((m) => m.color === color);
  if (sideMoves.length === 0) return 100;
  const sum = sideMoves.reduce((acc, m) => acc + m.accuracy, 0);
  return Number((sum / sideMoves.length).toFixed(1));
}
