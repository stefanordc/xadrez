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
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_KNIGHT = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const PST_BISHOP = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 10, 10, 8, 0, -10],
  [-10, 5, 5, 12, 12, 5, 5, -10],
  [-10, 0, 10, 12, 12, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 8, 0, 0, 0, 0, 8, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const PST_ROOK = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 12, 12, 12, 12, 12, 12, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 3, 8, 8, 3, 0, 0],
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
  [20, 32, 10, 0, 0, 10, 32, 20],
];

const PST_KING_END = [
  [-50, -40, -30, -20, -20, -30, -40, -50],
  [-30, -20, -10, 0, 0, -10, -20, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 30, 40, 40, 30, -10, -30],
  [-30, -10, 20, 30, 30, 20, -10, -30],
  [-30, -30, 0, 0, 0, 0, -30, -30],
  [-50, -30, -30, -30, -30, -30, -30, -50],
];

function getPstBonus(piece: PieceSymbol, color: 'w' | 'b', row: number, col: number, isEndgame: boolean): number {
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
 * Avaliação estática rápida em centipawns (sempre positiva para vantagem das Brancas, negativa para Pretas).
 */
export function evaluateBoardWhiteCp(game: Chess, plyFromRoot = 0): number {
  if (game.isCheckmate()) {
    return game.turn() === 'w' ? -95000 + plyFromRoot * 100 : 95000 - plyFromRoot * 100;
  }
  if (game.isDraw() || game.isStalemate() || game.isThreefoldRepetition() || game.isInsufficientMaterial()) {
    return 0;
  }

  const board = game.board();
  let whiteMaterialNoPawns = 0;
  let blackMaterialNoPawns = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq || sq.type === 'k' || sq.type === 'p') continue;
      if (sq.color === 'w') {
        whiteMaterialNoPawns += MATERIAL_CP[sq.type];
        if (sq.type === 'b') whiteBishops++;
      } else {
        blackMaterialNoPawns += MATERIAL_CP[sq.type];
        if (sq.type === 'b') blackBishops++;
      }
    }
  }

  const isEndgame = whiteMaterialNoPawns <= 1300 && blackMaterialNoPawns <= 1300;
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      const base = MATERIAL_CP[sq.type] + getPstBonus(sq.type, sq.color, r, c, isEndgame);
      score += sq.color === 'w' ? base : -base;
    }
  }

  if (whiteBishops >= 2) score += 28;
  if (blackBishops >= 2) score -= 28;

  return score;
}

function scoreMoveForOrdering(m: Move): number {
  let s = 0;
  if (m.promotion) s += 800;
  if (m.captured) {
    s += 10 * MATERIAL_CP[m.captured] - MATERIAL_CP[m.piece] / 10;
  }
  if (m.san.includes('+')) s += 45;
  if (m.to === 'd4' || m.to === 'e4' || m.to === 'd5' || m.to === 'e5') s += 20;
  return s;
}

function quiescence(
  game: Chess,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  qDepth = 0
): number {
  const standPat = evaluateBoardWhiteCp(game, qDepth);
  if (qDepth >= 3 || game.isGameOver()) {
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
      const score = quiescence(game, alpha, beta, false, qDepth + 1);
      game.undo();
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
      const score = quiescence(game, alpha, beta, true, qDepth + 1);
      game.undo();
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
  plyFromRoot: number
): number {
  if (game.isGameOver()) {
    return evaluateBoardWhiteCp(game, plyFromRoot);
  }
  if (depth <= 0) {
    return quiescence(game, alpha, beta, maximizingWhite, 0);
  }

  const moves = game
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a));

  if (maximizingWhite) {
    let value = -Infinity;
    for (const move of moves) {
      game.move(move);
      value = Math.max(value, alphaBeta(game, depth - 1, alpha, beta, false, plyFromRoot + 1));
      game.undo();
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  } else {
    let value = Infinity;
    for (const move of moves) {
      game.move(move);
      value = Math.min(value, alphaBeta(game, depth - 1, alpha, beta, true, plyFromRoot + 1));
      game.undo();
      beta = Math.min(beta, value);
      if (beta <= alpha) break;
    }
    return value;
  }
}

export interface ScoredMoveCandidate {
  move: Move;
  evalWhiteCp: number;
  evalMoverCp: number;
}

export function rankLegalMoves(fen: string, searchDepth = 2): ScoredMoveCandidate[] {
  const game = new Chess(fen);
  const mover = game.turn();
  const legal = game
    .moves({ verbose: true })
    .sort((a, b) => scoreMoveForOrdering(b) - scoreMoveForOrdering(a));

  if (legal.length === 0) return [];

  // Ajuste dinâmico de profundidade caso haja poucas peças (finais calculam mais fundo rápido)
  const effectiveDepth = legal.length <= 10 ? Math.min(3, searchDepth + 1) : searchDepth;

  const scored: ScoredMoveCandidate[] = [];
  for (const move of legal) {
    game.move(move);
    const evalWhiteCp = alphaBeta(
      game,
      Math.max(0, effectiveDepth - 1),
      -100000,
      100000,
      game.turn() === 'w',
      1
    );
    game.undo();
    const evalMoverCp = mover === 'w' ? evalWhiteCp : -evalWhiteCp;
    scored.push({ move, evalWhiteCp, evalMoverCp });
  }

  scored.sort((a, b) => b.evalMoverCp - a.evalMoverCp);
  return scored;
}

/**
 * Seleciona o lance da IA calibrado precisamente ao Rating FIDE (450 a 2850) e Estilo de Jogo.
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

  // 1. Tentar Livro de Aberturas Oficial
  const bookSan = pickBookMove(historySan, aiRating);
  if (bookSan) {
    const matching = legal.find((m) => m.san === bookSan);
    if (matching) return matching;
  }

  // 2. Definir profundidade de busca de acordo com o Rating
  const depth =
    aiRating < 850
      ? 1
      : aiRating < 1550
      ? 2
      : 3;

  const ranked = rankLegalMoves(fen, depth);

  // 3. Aplicar ruído gaussiano/humano proporcional ao Rating + bônus leve de estilo
  // GM (2600+): ruído quase zero (~6cp); Iniciante (500): ruído alto (~290cp)
  const normalizedSkill = Math.max(0, Math.min(1, (aiRating - 450) / (2850 - 450)));
  const maxNoiseCp = Math.round(310 * Math.pow(1 - normalizedSkill, 2.15));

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

    const randomNoise = maxNoiseCp > 0 ? (Math.random() - 0.5) * 2 * maxNoiseCp : 0;
    const adjusted = cand.evalMoverCp + styleBias + randomNoise;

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
 * Analisa um lance recém-executado, atribuindo:
 * - Classificação estilo Chess.com (Livro, Brilhante, Ótimo, Melhor, Excelente, Bom, Imprecisão, Erro, Capivarada)
 * - Nota de 1 a 10 para a Partida Guiada
 * - Precisão % (0–100%)
 * - Explicação didática com termos técnicos traduzidos para leigos!
 */
export function analyzeExecutedMove(params: {
  fenBefore: string;
  playedMove: Move;
  historySanUpToMove: string[];
  ply: number;
}): AnalyzedMove {
  const { fenBefore, playedMove, historySanUpToMove, ply } = params;
  const color = playedMove.color;

  // Ranquear todos os lances possíveis na posição anterior (profundidade 2 rápida + quiescence)
  const ranked = rankLegalMoves(fenBefore, 2);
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
    evalAfterWhiteCp = evaluateBoardWhiteCp(gameAfter, 1);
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

  // Determinar classificação estilo Chess.com + Nota 1 a 10
  let classification: MoveClassification;
  let score1To10: number;

  if (opening && ply <= 12 && cpLoss <= 25) {
    classification = 'livro';
    score1To10 = 10;
  } else if (isExactBest || cpLoss <= 5) {
    // Verificar se foi Brilhante (sacrifício de peça valiosa mantendo vantagem!) ou Ótimo (único lance bom com grande margem sobre o 2º melhor)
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
