import React, { useEffect, useMemo, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  GraduationCap,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { AnalyzedMove, MatchRecord, MoveClassification } from '../types/game';
import { type BoardArrow, ChessBoardView } from './ChessBoardView';
import { CLASSIFICATION_META } from './ChessPiecesSvg';
import { renderCoachMarkdown } from './GameArena';

interface PostGameReviewProps {
  record: MatchRecord;
  onClose: () => void;
  onPlayAgainLearning?: () => void;
}

const ORDERED_CATEGORIES: MoveClassification[] = [
  'brilhante',
  'otimo',
  'melhor',
  'excelente',
  'bom',
  'livro',
  'imprecisao',
  'erro',
  'capivarada',
];

const PIECE_NAMES_PT: Record<PieceSymbol, string> = {
  p: 'Peão',
  n: 'Cavalo',
  b: 'Bispo',
  r: 'Torre',
  q: 'Dama',
  k: 'Rei',
};

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

interface OpponentTacticalHighlight {
  kind: 'brilliant_tactic' | 'unnoticed_prep';
  badgeLabel: string;
  badgeSymbol: string;
  headline: string;
  technicalTerm: string;
  explanation: string;
  counterTip?: string;
  counterMoveFrom?: string;
  counterMoveTo?: string;
}

/**
 * Inspeciona quais peças valiosas do jogador ficaram sob ataque após um lance do adversário.
 */
function findThreatenedPlayerPieces(fenAfter: string, playerColor: 'w' | 'b'): string[] {
  try {
    const g = new Chess(fenAfter);
    const oppColor: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';
    const board = g.board();
    const threatened: string[] = [];

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c];
        if (!cell || cell.color !== playerColor || PIECE_VALUES[cell.type] < 3) continue;
        const sq = `${'abcdefgh'[c]}${8 - r}` as Square;
        if (g.isAttacked(sq, oppColor)) {
          threatened.push(`${PIECE_NAMES_PT[cell.type]} em ${sq}`);
        }
      }
    }
    return threatened.slice(0, 2);
  } catch {
    return [];
  }
}

/**
 * Avalia se um lance do adversário merece destaque especial:
 * 1) Lance Brilhante (!!) ou Grande Lance (!) -> exibe a leitura tática dele;
 * 2) Preparação de jogada/ameaça que o usuário não percebeu (logo em seguida o usuário errou ou sofreu golpe tático/mate).
 * Todos os demais lances comuns/erros do adversário retornam null (não são analisados).
 */
function getOpponentHighlight(
  oppMove: AnalyzedMove,
  nextPlayerMove: AnalyzedMove | undefined,
  oppFollowUpMove: AnalyzedMove | undefined,
  playerColor: 'w' | 'b'
): OpponentTacticalHighlight | null {
  const isBrilliantOrGreat =
    oppMove.classification === 'brilhante' || oppMove.classification === 'otimo';

  const threatenedPieces = findThreatenedPlayerPieces(oppMove.fenAfter, playerColor);
  const threatsText =
    threatenedPieces.length > 0
      ? ` deixando sob mira: **${threatenedPieces.join(' e ')}**`
      : '';

  const playerMissedThreat =
    Boolean(nextPlayerMove) &&
    oppMove.cpLoss <= 55 &&
    (nextPlayerMove!.classification === 'capivarada' ||
      nextPlayerMove!.classification === 'erro' ||
      (nextPlayerMove!.classification === 'imprecisao' && nextPlayerMove!.cpLoss >= 80));

  const followUpPunished =
    Boolean(oppFollowUpMove) &&
    (oppFollowUpMove!.san.includes('#') ||
      (oppFollowUpMove!.san.includes('x') &&
        nextPlayerMove !== undefined &&
        nextPlayerMove.cpLoss >= 90));

  if (isBrilliantOrGreat) {
    const isBrilliant = oppMove.classification === 'brilhante';
    const followUpNote = oppFollowUpMove
      ? ` A ideia tática dele continuava visando pressão imediata (na sequência jogou **${oppFollowUpMove.san}**).`
      : '';

    return {
      kind: 'brilliant_tactic',
      badgeLabel: isBrilliant ? 'Brilhante do Oponente' : 'Grande Lance Tático do Oponente',
      badgeSymbol: isBrilliant ? '!!' : '!',
      headline: isBrilliant
        ? `Lance Brilhante do Adversário (${oppMove.san})!!`
        : `Leitura Tática Forte do Adversário (${oppMove.san})!`,
      technicalTerm: oppMove.technicalTerm || 'Recurso Tático Avançado',
      explanation: `Seu adversário encontrou um golpe muito forte com **${oppMove.san}**${threatsText}. ${oppMove.explanation}${followUpNote}`,
      counterTip:
        nextPlayerMove &&
        (nextPlayerMove.classification === 'erro' ||
          nextPlayerMove.classification === 'capivarada' ||
          nextPlayerMove.classification === 'imprecisao') &&
        nextPlayerMove.bestMoveSan !== nextPlayerMove.san
          ? `Diante desse lance, sua melhor defesa/reação no turno seguinte era **${nextPlayerMove.bestMoveSan}** (em vez de ${nextPlayerMove.san}).`
          : undefined,
      counterMoveFrom:
        nextPlayerMove && nextPlayerMove.bestMoveSan !== nextPlayerMove.san
          ? nextPlayerMove.bestMoveFrom
          : undefined,
      counterMoveTo:
        nextPlayerMove && nextPlayerMove.bestMoveSan !== nextPlayerMove.san
          ? nextPlayerMove.bestMoveTo
          : undefined,
    };
  }

  if (playerMissedThreat || (followUpPunished && oppMove.cpLoss <= 55)) {
    const punishmentDetail =
      oppFollowUpMove && (oppFollowUpMove.san.includes('#') || oppFollowUpMove.san.includes('x'))
        ? ` No lance seguinte, ele concretizou a ideia com **${oppFollowUpMove.san}**!`
        : '';

    const defenseText =
      nextPlayerMove && nextPlayerMove.bestMoveSan !== nextPlayerMove.san
        ? `Para neutralizar a preparação antes de cair nela, sua melhor resposta era **${nextPlayerMove.bestMoveSan}** (seta verde no tabuleiro) em vez de **${nextPlayerMove.san}**.`
        : undefined;

    return {
      kind: 'unnoticed_prep',
      badgeLabel: 'Preparação Não Percebida',
      badgeSymbol: '🎯',
      headline: `Armadilha / Preparação do Adversário em ${oppMove.san}`,
      technicalTerm: 'Leitura de Ameaça & Profilaxia',
      explanation: `Fique de olho neste momento: com **${oppMove.san}**, o adversário preparou uma ameaça que acabou passando despercebida${threatsText}.${punishmentDetail} No xadrez, sempre que o oponente faz um lance, chamamos de **"profilaxia"** perguntar primeiro *"o que ele está preparando agora?"* antes de seguir o próprio plano.`,
      counterTip: defenseText,
      counterMoveFrom:
        nextPlayerMove && nextPlayerMove.bestMoveSan !== nextPlayerMove.san
          ? nextPlayerMove.bestMoveFrom
          : undefined,
      counterMoveTo:
        nextPlayerMove && nextPlayerMove.bestMoveSan !== nextPlayerMove.san
          ? nextPlayerMove.bestMoveTo
          : undefined,
    };
  }

  return null;
}

export const PostGameReview: React.FC<PostGameReviewProps> = ({
  record,
  onClose,
  onPlayAgainLearning,
}) => {
  const isTwoPlayers = record.mode === 'two_players';

  // Mapa de destaques táticos/preparações do adversário (chave = step 1-based)
  const opponentHighlightsByStep = useMemo(() => {
    const map = new Map<number, OpponentTacticalHighlight>();
    if (isTwoPlayers) return map;

    record.moves.forEach((m, idx) => {
      if (m.color === record.playerColor) return;
      const highlight = getOpponentHighlight(
        m,
        record.moves[idx + 1],
        record.moves[idx + 2],
        record.playerColor
      );
      if (highlight) {
        map.set(idx + 1, highlight);
      }
    });
    return map;
  }, [isTwoPlayers, record.moves, record.playerColor]);

  // Passos navegáveis: SEMPRE seus lances + apenas preparações despercebidas ou brilhantes do oponente
  const reviewableSteps = useMemo(() => {
    const steps: number[] = [];
    record.moves.forEach((m, idx) => {
      const step = idx + 1;
      if (isTwoPlayers || m.color === record.playerColor || opponentHighlightsByStep.has(step)) {
        steps.push(step);
      }
    });
    return steps;
  }, [isTwoPlayers, opponentHighlightsByStep, record.moves, record.playerColor]);

  // Índice 0 = posição inicial; 1..N = índice do lance em record.moves
  const [stepIndex, setStepIndex] = useState<number>(() => {
    const firstMistakeIdx = record.moves.findIndex(
      (m) =>
        (isTwoPlayers || m.color === record.playerColor) &&
        (m.classification === 'capivarada' ||
          m.classification === 'erro' ||
          m.classification === 'imprecisao')
    );
    if (firstMistakeIdx >= 0) return firstMistakeIdx + 1;
    return reviewableSteps[0] ?? 0;
  });

  const currentMove: AnalyzedMove | null =
    stepIndex > 0 ? record.moves[stepIndex - 1] ?? null : null;

  const isPlayerMove =
    currentMove !== null && (isTwoPlayers || currentMove.color === record.playerColor);
  const currentOpponentHighlight =
    currentMove && !isPlayerMove ? opponentHighlightsByStep.get(stepIndex) ?? null : null;

  // Posição atual dentro da lista filtrada de passos revisáveis
  const currentPosInReviewable = reviewableSteps.indexOf(stepIndex);

  const goFirst = () => setStepIndex(0);
  const goLast = () => setStepIndex(reviewableSteps[reviewableSteps.length - 1] ?? 0);
  const goPrev = () => {
    if (stepIndex === 0) return;
    if (currentPosInReviewable > 0) {
      setStepIndex(reviewableSteps[currentPosInReviewable - 1]);
    } else if (currentPosInReviewable === 0) {
      setStepIndex(0);
    } else {
      const prevStep = [...reviewableSteps].reverse().find((s) => s < stepIndex);
      setStepIndex(prevStep ?? 0);
    }
  };
  const goNext = () => {
    if (reviewableSteps.length === 0) return;
    if (stepIndex === 0) {
      setStepIndex(reviewableSteps[0]);
      return;
    }
    if (currentPosInReviewable >= 0 && currentPosInReviewable < reviewableSteps.length - 1) {
      setStepIndex(reviewableSteps[currentPosInReviewable + 1]);
    } else {
      const nextStep = reviewableSteps.find((s) => s > stepIndex);
      if (nextStep !== undefined) setStepIndex(nextStep);
    }
  };

  const canGoPrev = stepIndex > 0;
  const canGoNext =
    reviewableSteps.length > 0 &&
    stepIndex < reviewableSteps[reviewableSteps.length - 1];

  // Atalhos de teclado (← / → / Home / End) para navegar sem mover o mouse
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'Home') {
        e.preventDefault();
        goFirst();
      } else if (e.key === 'End') {
        e.preventDefault();
        goLast();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Contagem de classificações
  const counts = useMemo(() => {
    const empty = (): Record<MoveClassification, number> => ({
      brilhante: 0,
      otimo: 0,
      melhor: 0,
      excelente: 0,
      bom: 0,
      livro: 0,
      imprecisao: 0,
      erro: 0,
      capivarada: 0,
    });
    const white = empty();
    const black = empty();

    for (const m of record.moves) {
      if (m.color === 'w') white[m.classification]++;
      else black[m.classification]++;
    }
    return {
      white,
      black,
      player: record.playerColor === 'w' ? white : black,
    };
  }, [record.moves, record.playerColor]);

  // Erros do jogador para o botão "Próximo Erro Meu"
  const playerMistakeSteps = useMemo(() => {
    const indices: number[] = [];
    record.moves.forEach((m, i) => {
      if (
        (isTwoPlayers || m.color === record.playerColor) &&
        (m.classification === 'imprecisao' ||
          m.classification === 'erro' ||
          m.classification === 'capivarada')
      ) {
        indices.push(i + 1);
      }
    });
    return indices;
  }, [isTwoPlayers, record.moves, record.playerColor]);

  const jumpToNextMistake = () => {
    if (playerMistakeSteps.length === 0) return;
    const next = playerMistakeSteps.find((s) => s > stepIndex) ?? playerMistakeSteps[0];
    setStepIndex(next);
  };

  const reviewArrows = useMemo<BoardArrow[]>(() => {
    if (!currentMove) return [];
    const arrows: BoardArrow[] = [];

    if (isPlayerMove) {
      const isSuboptimal =
        currentMove.classification === 'imprecisao' ||
        currentMove.classification === 'erro' ||
        currentMove.classification === 'capivarada';

      const differentBest =
        currentMove.from !== currentMove.bestMoveFrom || currentMove.to !== currentMove.bestMoveTo;

      if (isSuboptimal && differentBest) {
        arrows.push({
          from: currentMove.from,
          to: currentMove.to,
          color: '#ef4444',
          dashed: true,
        });
        arrows.push({
          from: currentMove.bestMoveFrom,
          to: currentMove.bestMoveTo,
          color: '#10b981',
        });
      } else {
        arrows.push({
          from: currentMove.from,
          to: currentMove.to,
          color: '#38bdf8',
        });
      }
      return arrows;
    }

    // Lance do adversário: só exibe setas quando for brilhante ou preparação não percebida!
    if (currentOpponentHighlight) {
      arrows.push({
        from: currentMove.from,
        to: currentMove.to,
        color:
          currentOpponentHighlight.kind === 'brilliant_tactic' ? '#22d3ee' : '#a855f7',
      });
      if (
        currentOpponentHighlight.counterMoveFrom &&
        currentOpponentHighlight.counterMoveTo
      ) {
        arrows.push({
          from: currentOpponentHighlight.counterMoveFrom,
          to: currentOpponentHighlight.counterMoveTo,
          color: '#10b981',
        });
      }
    }
    return arrows;
  }, [currentMove, currentOpponentHighlight, isPlayerMove]);

  // Pontos do Gráfico de Avaliação
  const graphPoints = useMemo(() => {
    if (record.moves.length === 0) return '';
    const n = record.moves.length;
    return record.moves
      .map((m, idx) => {
        const x = n === 1 ? 50 : (idx / (n - 1)) * 100;
        const clampedCp = Math.max(-700, Math.min(700, m.evalAfterCp));
        const y = 50 - (clampedCp / 700) * 46;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  }, [record.moves]);

  const playerName = record.playerColor === 'w' ? record.whiteName : record.blackName;
  const playerAccuracy =
    record.playerColor === 'w' ? record.whiteAccuracy ?? 100 : record.blackAccuracy ?? 100;

  return (
    <div className="min-h-screen arcade-grid-bg px-3 py-4 sm:px-6 flex flex-col">
      {/* Topo */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 mb-4">
        <button
          onClick={onClose}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs sm:text-sm font-semibold text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar</span>
        </button>

        <div className="flex items-center gap-2">
          <GraduationCap className="w-5 h-5 text-emerald-400" />
          <h2 className="font-game text-lg sm:text-2xl font-extrabold text-white">
            REVISÃO DA PARTIDA — RAIO-X DO TREINADOR
          </h2>
        </div>

        {record.playerRatingDelta !== null && (
          <div className="px-3.5 py-1.5 rounded-xl bg-slate-900 border border-amber-500/40 text-xs font-bold text-slate-200">
            Rating FIDE:{' '}
            <span
              className={
                record.playerRatingDelta >= 0
                  ? 'text-emerald-400 font-extrabold'
                  : 'text-rose-400 font-extrabold'
              }
            >
              {record.playerRatingDelta >= 0
                ? `+${record.playerRatingDelta}`
                : record.playerRatingDelta}{' '}
              pts
            </span>{' '}
            (K={record.kFactorUsed})
          </div>
        )}
      </div>

      {/* Conteúdo Principal */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Esquerda: Tabuleiro + Controles de Navegação focados nos seus lances */}
        <div className="lg:col-span-7 flex flex-col items-center gap-3">
          <ChessBoardView
            fen={currentMove ? currentMove.fenAfter : INITIAL_FEN}
            orientation={record.playerColor}
            interactive={false}
            lastMove={currentMove ? { from: currentMove.from, to: currentMove.to } : null}
            arrows={reviewArrows}
            badgeOnSquare={
              currentMove &&
              (isPlayerMove ||
                (currentOpponentHighlight &&
                  currentOpponentHighlight.kind === 'brilliant_tactic'))
                ? { square: currentMove.to, classification: currentMove.classification }
                : null
            }
            showEvalBar={true}
            evalWhiteCp={currentMove ? currentMove.evalAfterCp : 20}
          />

          {/* Barra de Navegação com posições fixas dos botões */}
          <div className="w-full max-w-[565px] bg-slate-900/95 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={goFirst}
                disabled={!canGoPrev}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer shrink-0"
                title="Início (Home)"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                onClick={goPrev}
                disabled={!canGoPrev}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer shrink-0"
                title="Lance Anterior (←)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="w-36 px-2 text-center text-xs font-game font-bold text-amber-300 tabular-nums truncate shrink-0">
                {stepIndex === 0
                  ? 'Posição Inicial'
                  : `Lance ${currentMove?.moveNumber}${currentMove?.color === 'w' ? '.' : '...'} ${currentMove?.san}`}
              </span>
              <button
                onClick={goNext}
                disabled={!canGoNext}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer shrink-0"
                title="Próximo Lance (→)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={goLast}
                disabled={!canGoNext}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer shrink-0"
                title="Último Lance (End)"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
            </div>

            {playerMistakeSteps.length > 0 && (
              <button
                onClick={jumpToNextMistake}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-xs font-bold transition cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>Próximo Erro Meu ({playerMistakeSteps.length})</span>
              </button>
            )}
          </div>
        </div>

        {/* Direita: Explicação do Treinador + Gráfico + Resumo dos Seus Lances */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* 1. Balão do Treinador */}
          <div
            className={`bg-slate-900/95 border-2 rounded-2xl p-4 shadow-xl ${
              currentOpponentHighlight
                ? currentOpponentHighlight.kind === 'brilliant_tactic'
                  ? 'border-cyan-400/60'
                  : 'border-purple-400/60'
                : 'border-emerald-500/40'
            }`}
          >
            {!currentMove ? (
              <div className="text-sm text-slate-300">
                Use as setas abaixo do tabuleiro ou clique em <strong>"Próximo Erro Meu"</strong>{' '}
                para revisar <strong>os seus lances</strong> (além de eventuais jogadas brilhantes
                ou preparações táticas do adversário que passaram despercebidas).
              </div>
            ) : isPlayerMove ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                        CLASSIFICATION_META[currentMove.classification].colorClass
                      }`}
                    >
                      {CLASSIFICATION_META[currentMove.classification].symbol}{' '}
                      {CLASSIFICATION_META[currentMove.classification].label}
                    </span>
                    <span className="text-xs text-slate-400">
                      ({isTwoPlayers ? (currentMove.color === 'w' ? 'Brancas' : 'Pretas') : 'Seu lance'})
                    </span>
                  </div>
                  <span className="text-xs font-bold text-emerald-300">
                    Precisão: {currentMove.accuracy}%
                  </span>
                </div>

                <div>
                  {currentMove.technicalTerm && (
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      Conceito Técnico: {currentMove.technicalTerm}
                    </div>
                  )}
                  <h3 className="font-game text-lg font-extrabold text-white">
                    {currentMove.headline}
                  </h3>
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-slate-950/80 p-3 rounded-xl border border-slate-800">
                  {renderCoachMarkdown(currentMove.explanation)}
                </p>

                {currentMove.betterMoveReason &&
                  (currentMove.from !== currentMove.bestMoveFrom ||
                    currentMove.to !== currentMove.bestMoveTo) && (
                    <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/40 space-y-1">
                      <div className="text-xs font-extrabold uppercase text-emerald-300 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>
                          Melhor Lance Recomendado: {currentMove.bestMoveSan} (Seta Verde)
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {renderCoachMarkdown(currentMove.betterMoveReason)}
                      </p>
                    </div>
                  )}
              </div>
            ) : currentOpponentHighlight ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                      currentOpponentHighlight.kind === 'brilliant_tactic'
                        ? 'bg-cyan-400/20 text-cyan-200 border-cyan-400/50'
                        : 'bg-purple-500/20 text-purple-200 border-purple-400/50'
                    }`}
                  >
                    {currentOpponentHighlight.kind === 'brilliant_tactic' ? (
                      <Zap className="w-3.5 h-3.5" />
                    ) : (
                      <Crosshair className="w-3.5 h-3.5" />
                    )}
                    {currentOpponentHighlight.badgeLabel}
                  </span>
                  <span className="text-[11px] font-bold text-slate-400">
                    Leitura Tática do Rival
                  </span>
                </div>

                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    Conceito: {currentOpponentHighlight.technicalTerm}
                  </div>
                  <h3 className="font-game text-lg font-extrabold text-white">
                    {currentOpponentHighlight.headline}
                  </h3>
                </div>

                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed bg-slate-950/80 p-3 rounded-xl border border-slate-800">
                  {renderCoachMarkdown(currentOpponentHighlight.explanation)}
                </p>

                {currentOpponentHighlight.counterTip && (
                  <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/40 space-y-1">
                    <div className="text-xs font-extrabold uppercase text-emerald-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Como Você Podia Responder (Seta Verde)</span>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      {renderCoachMarkdown(currentOpponentHighlight.counterTip)}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-slate-400">
                Lance do adversário (<strong>{currentMove.san}</strong>). A revisão foca apenas nos
                seus lances e em preparações ou golpes brilhantes do oponente.
              </div>
            )}
          </div>

          {/* 2. Gráfico Interativo de Vantagem */}
          {record.moves.length > 1 && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold uppercase mb-2">
                <span>Gráfico de Vantagem (Clique para navegar)</span>
                <span>Linha Central = Equilíbrio 0.0</span>
              </div>
              <div
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                  const rawTarget = Math.max(
                    1,
                    Math.min(record.moves.length, Math.round(ratio * record.moves.length))
                  );
                  if (reviewableSteps.length === 0) {
                    setStepIndex(0);
                    return;
                  }
                  // Ajusta para o lance revisável mais próximo (evita cair em lance irrelevante do rival)
                  const snapped = reviewableSteps.reduce((best, curr) =>
                    Math.abs(curr - rawTarget) < Math.abs(best - rawTarget) ? curr : best
                  );
                  setStepIndex(snapped);
                }}
                className="relative h-20 w-full rounded-xl bg-slate-950 border border-slate-800 overflow-hidden cursor-pointer"
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                  <line
                    x1="0"
                    y1="50"
                    x2="100"
                    y2="50"
                    stroke="#334155"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <polygon
                    points={`0,50 ${graphPoints} 100,50`}
                    fill="rgba(245, 158, 11, 0.22)"
                  />
                  <polyline
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth="2"
                    points={graphPoints}
                  />
                  {stepIndex > 0 && (
                    <line
                      x1={
                        record.moves.length === 1
                          ? 50
                          : ((stepIndex - 1) / (record.moves.length - 1)) * 100
                      }
                      y1="0"
                      x2={
                        record.moves.length === 1
                          ? 50
                          : ((stepIndex - 1) / (record.moves.length - 1)) * 100
                      }
                      y2="100"
                      stroke="#10b981"
                      strokeWidth="1.5"
                    />
                  )}
                </svg>
              </div>
            </div>
          )}

          {/* 3. Placar de Precisão & Contagem (Foco nos Seus Lances!) */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            {isTwoPlayers ? (
              <>
                <div className="grid grid-cols-3 items-center text-center pb-3 mb-3 border-b border-slate-800">
                  <div>
                    <div className="text-xs font-bold text-slate-300 truncate">
                      ♔ {record.whiteName}
                    </div>
                    <div className="mt-1 inline-block px-3 py-1 rounded-lg bg-slate-100 text-slate-950 font-game font-black text-lg">
                      {record.whiteAccuracy ?? 100}%
                    </div>
                  </div>
                  <div className="text-xs font-game font-bold uppercase text-slate-400">
                    Precisão Geral
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-300 truncate">
                      ♚ {record.blackName}
                    </div>
                    <div className="mt-1 inline-block px-3 py-1 rounded-lg bg-slate-800 border border-slate-600 text-white font-game font-black text-lg">
                      {record.blackAccuracy ?? 100}%
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5 text-xs">
                  {ORDERED_CATEGORIES.map((cat) => {
                    const meta = CLASSIFICATION_META[cat];
                    return (
                      <div
                        key={cat}
                        className="grid grid-cols-3 items-center text-center py-1 px-2 rounded-lg hover:bg-slate-950/60"
                      >
                        <span className="font-game font-bold text-slate-200">
                          {counts.white[cat]}
                        </span>
                        <div className="flex items-center justify-center gap-1.5">
                          <span
                            className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center border ${meta.colorClass}`}
                          >
                            {meta.symbol}
                          </span>
                          <span className="font-semibold text-slate-300">{meta.label}</span>
                        </div>
                        <span className="font-game font-bold text-slate-200">
                          {counts.black[cat]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
                  <div>
                    <div className="text-[11px] font-game font-bold uppercase tracking-wider text-slate-400">
                      Seu Desempenho na Partida
                    </div>
                    <div className="text-sm font-bold text-white mt-0.5">
                      {record.playerColor === 'w' ? '♔' : '♚'} {playerName}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="px-3.5 py-1 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-game font-black text-xl">
                      {playerAccuracy}%
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Sua Precisão</div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  {ORDERED_CATEGORIES.map((cat) => {
                    const meta = CLASSIFICATION_META[cat];
                    return (
                      <div
                        key={cat}
                        className="flex items-center justify-between py-1 px-2.5 rounded-lg hover:bg-slate-950/60"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center border ${meta.colorClass}`}
                          >
                            {meta.symbol}
                          </span>
                          <span className="font-semibold text-slate-300">{meta.label}</span>
                        </div>
                        <span className="font-game font-bold text-slate-100 text-sm">
                          {counts.player[cat]}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {opponentHighlightsByStep.size > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-xs text-purple-200">
                    <span className="flex items-center gap-1.5">
                      <Crosshair className="w-3.5 h-3.5 text-purple-400" />
                      <span>Alertas táticos / brilhantes do adversário:</span>
                    </span>
                    <strong className="font-game text-purple-300">
                      {opponentHighlightsByStep.size}
                    </strong>
                  </div>
                )}
              </>
            )}

            {onPlayAgainLearning && (
              <button
                onClick={onPlayAgainLearning}
                className="w-full mt-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-game font-extrabold text-sm uppercase tracking-wider cursor-pointer transition"
              >
                🎓 Jogar Nova Partida no Modo Aprendizado
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
