import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol } from 'chess.js';
import {
  ArrowLeft,
  Compass,
  Flag,
  GraduationCap,
  Handshake,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { analyzeExecutedMove, chooseAIMove, computeAverageAccuracy } from '../engine/chessEngine';
import { detectOpeningForHistory } from '../engine/openings';
import { sfx } from '../services/soundEffects';
import type {
  AIPlayer,
  AnalyzedMove,
  GameMode,
  MatchRecord,
  TimeControlConfig,
  UserProfile,
} from '../types/game';
import { type BoardArrow, ChessBoardView } from './ChessBoardView';
import { CLASSIFICATION_META } from './ChessPiecesSvg';

interface GameArenaProps {
  mode: GameMode;
  user: UserProfile;
  opponent: AIPlayer | null; // null in two_players
  playerColor: 'w' | 'b';
  timeControl: TimeControlConfig;
  rated: boolean;
  secondPlayerName?: string;
  autoRotate2P?: boolean;
  tournamentHeaderLabel?: string;
  placementHeaderLabel?: string;
  onMatchFinished: (record: MatchRecord, openReviewImmediately: boolean) => void;
  onAbortToMenu: () => void;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Helper simples para renderizar negrito markdown (**texto**) nas falas do treinador
export function renderCoachMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="text-amber-200 font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export const GameArena: React.FC<GameArenaProps> = ({
  mode,
  user,
  opponent,
  playerColor,
  timeControl,
  rated,
  secondPlayerName = 'Jogador 2',
  autoRotate2P = false,
  tournamentHeaderLabel,
  placementHeaderLabel,
  onMatchFinished,
  onAbortToMenu,
}) => {
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [analyzedMoves, setAnalyzedMoves] = useState<AnalyzedMove[]>([]);
  const [manualFlip, setManualFlip] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);

  // Relógios (em segundos)
  const isTimed = timeControl.initialSeconds > 0;
  const [whiteTime, setWhiteTime] = useState(timeControl.initialSeconds);
  const [blackTime, setBlackTime] = useState(timeControl.initialSeconds);

  // Estado final da partida
  const [finishedRecord, setFinishedRecord] = useState<MatchRecord | null>(null);
  const finalizedRef = useRef(false);

  // Último feedback da Partida Guiada (sempre referente à última jogada do usuário)
  const [guidedFeedback, setGuidedFeedback] = useState<AnalyzedMove | null>(null);

  const whiteName =
    mode === 'two_players'
      ? user.name
      : playerColor === 'w'
      ? user.name
      : `${opponent?.title && opponent.title !== 'NONE' ? `${opponent.title} ` : ''}${opponent?.name ?? 'IA'}`;

  const blackName =
    mode === 'two_players'
      ? secondPlayerName
      : playerColor === 'b'
      ? user.name
      : `${opponent?.title && opponent.title !== 'NONE' ? `${opponent.title} ` : ''}${opponent?.name ?? 'IA'}`;

  const whiteRating: number | null =
    mode === 'two_players'
      ? user.rating
      : playerColor === 'w'
      ? user.rating
      : opponent?.rating ?? 1200;
  const blackRating: number | null =
    mode === 'two_players'
      ? user.rating
      : playerColor === 'b'
      ? user.rating
      : opponent?.rating ?? 1200;

  const finalizeGame = useCallback(
    (result: '1-0' | '0-1' | '1/2-1/2', reason: string, movesSnapshot: AnalyzedMove[]) => {
      if (finalizedRef.current) return;
      finalizedRef.current = true;

      if (mode === 'two_players') {
        sfx.playVictory();
      } else {
        const userWon =
          (result === '1-0' && playerColor === 'w') || (result === '0-1' && playerColor === 'b');
        const isDraw = result === '1/2-1/2';
        if (userWon) sfx.playVictory();
        else if (!isDraw) sfx.playDefeat();
        else sfx.playMenuSelect();
      }

      const record: MatchRecord = {
        id: `match_${Date.now()}`,
        playedAt: new Date().toISOString(),
        mode,
        playerColor,
        whiteName,
        blackName,
        whiteRatingBefore: whiteRating,
        blackRatingBefore: blackRating,
        playerRatingDelta: null, // Calculado e persistido pelo App controller se rated
        kFactorUsed: null,
        result,
        terminationReason: reason,
        timeControlLabel: timeControl.name,
        pgn: chessRef.current.pgn(),
        moves: movesSnapshot,
        whiteAccuracy: computeAverageAccuracy(movesSnapshot, 'w'),
        blackAccuracy: computeAverageAccuracy(movesSnapshot, 'b'),
      };

      setFinishedRecord(record);
    },
    [blackName, blackRating, mode, playerColor, timeControl.name, whiteName, whiteRating]
  );

  // Checar condições oficiais FIDE de fim de jogo após qualquer lance
  const checkNaturalGameOver = useCallback(
    (movesSnapshot: AnalyzedMove[]) => {
      const g = chessRef.current;
      if (!g.isGameOver()) return false;

      if (g.isCheckmate()) {
        const winnerResult = g.turn() === 'w' ? '0-1' : '1-0';
        finalizeGame(winnerResult, 'Xeque-Mate', movesSnapshot);
      } else if (g.isStalemate()) {
        finalizeGame('1/2-1/2', 'Empate por Afogamento (rei sem lances legais e sem xeque)', movesSnapshot);
      } else if (g.isThreefoldRepetition()) {
        finalizeGame('1/2-1/2', 'Empate por Repetição Tripla de Posição (Regra Oficial FIDE)', movesSnapshot);
      } else if (g.isInsufficientMaterial()) {
        finalizeGame('1/2-1/2', 'Empate por Material Insuficiente para Mate', movesSnapshot);
      } else {
        finalizeGame('1/2-1/2', 'Empate pela Regra Oficial dos 50 Lances', movesSnapshot);
      }
      return true;
    },
    [finalizeGame]
  );

  // Relógio Oficial Fischer
  useEffect(() => {
    if (!isTimed || finishedRecord) return;
    if (analyzedMoves.length === 0) return; // Relógio começa após o 1º lance

    const interval = setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((prev) => {
          if (prev <= 0.2) {
            clearInterval(interval);
            finalizeGame('0-1', 'Queda de Seta (Tempo das Brancas esgotado)', analyzedMoves);
            return 0;
          }
          return prev - 0.2;
        });
      } else {
        setBlackTime((prev) => {
          if (prev <= 0.2) {
            clearInterval(interval);
            finalizeGame('1-0', 'Queda de Seta (Tempo das Pretas esgotado)', analyzedMoves);
            return 0;
          }
          return prev - 0.2;
        });
      }
    }, 200);

    return () => clearInterval(interval);
  }, [analyzedMoves, finalizeGame, finishedRecord, isTimed]);

  // Executa um lance (humano ou IA), aplica incremento Fischer e roda o analisador didático
  const executeMoveInternal = useCallback(
    (moveInput: { from: string; to: string; promotion?: PieceSymbol }): boolean => {
      if (finalizedRef.current) return false;
      const g = chessRef.current;
      const fenBefore = g.fen();

      let executed;
      try {
        executed = g.move({
          from: moveInput.from,
          to: moveInput.to,
          promotion: moveInput.promotion ?? 'q',
        });
      } catch {
        return false;
      }
      if (!executed) return false;

      // Sons de tabuleiro
      if (g.inCheck()) sfx.playCheck();
      else if (executed.captured) sfx.playCapture();
      else sfx.playMove();

      // Acréscimo Fischer Oficial
      if (isTimed && timeControl.incrementSeconds > 0) {
        if (executed.color === 'w') {
          setWhiteTime((t) => t + timeControl.incrementSeconds);
        } else {
          setBlackTime((t) => t + timeControl.incrementSeconds);
        }
      }

      const historySan = g.history();
      const ply = historySan.length;
      const analyzed = analyzeExecutedMove({
        fenBefore,
        playedMove: executed,
        historySanUpToMove: historySan,
        ply,
      });

      const nextMoves = [...analyzedMoves, analyzed];
      setAnalyzedMoves(nextMoves);
      setFen(g.fen());

      // Na Partida Guiada, sempre que o USUÁRIO jogar, atualizamos o painel de Nota 1–10!
      if (mode === 'guided' && executed.color === playerColor) {
        setGuidedFeedback(analyzed);
        if (analyzed.score1To10 >= 8) sfx.playCoachGood();
        else if (analyzed.score1To10 <= 6) sfx.playCoachWarn();
      }

      checkNaturalGameOver(nextMoves);
      return true;
    },
    [analyzedMoves, checkNaturalGameOver, isTimed, mode, playerColor, timeControl.incrementSeconds]
  );

  // Turno automático da IA
  useEffect(() => {
    if (mode === 'two_players' || !opponent || finishedRecord) return;
    const g = chessRef.current;
    if (g.isGameOver() || g.turn() === playerColor) return;

    setAiThinking(true);
    const delayMs = 380 + Math.floor(Math.random() * 280);
    const timer = setTimeout(() => {
      if (finalizedRef.current) return;
      const aiMove = chooseAIMove({
        fen: g.fen(),
        historySan: g.history(),
        aiRating: opponent.rating,
        aiStyle: opponent.style,
      });
      setAiThinking(false);
      if (aiMove) {
        executeMoveInternal({
          from: aiMove.from,
          to: aiMove.to,
          promotion: aiMove.promotion,
        });
      }
    }, delayMs);

    return () => clearTimeout(timer);
  }, [executeMoveInternal, fen, finishedRecord, mode, opponent, playerColor]);

  // Botão especial da Partida Guiada: Voltar e tentar o Melhor Lance sugerido!
  const handleGuidedRetryMove = () => {
    if (mode !== 'guided' || finishedRecord || aiThinking) return;
    const g = chessRef.current;
    if (analyzedMoves.length === 0) return;

    // Se a IA já respondeu, desfazemos o lance da IA + o lance do usuário; se ainda não, só o do usuário
    let undos = 0;
    if (g.turn() === playerColor && analyzedMoves.length >= 2) {
      g.undo();
      g.undo();
      undos = 2;
    } else if (g.turn() !== playerColor) {
      g.undo();
      undos = 1;
    }

    if (undos > 0) {
      sfx.playMenuSelect();
      setAnalyzedMoves((prev) => prev.slice(0, prev.length - undos));
      setGuidedFeedback(null);
      setFen(g.fen());
    }
  };

  // Orientação visual do tabuleiro
  const baseOrientation: 'w' | 'b' =
    mode === 'two_players' && autoRotate2P
      ? chessRef.current.turn()
      : mode === 'two_players'
      ? 'w'
      : playerColor;
  const boardOrientation: 'w' | 'b' = manualFlip
    ? baseOrientation === 'w'
      ? 'b'
      : 'w'
    : baseOrientation;

  const lastAnalyzed = analyzedMoves[analyzedMoves.length - 1] ?? null;
  const currentOpening = useMemo(
    () => detectOpeningForHistory(analyzedMoves.map((m) => m.san)),
    [analyzedMoves]
  );

  // Setas na Partida Guiada: se o último lance do usuário teve nota <= 7 e não foi o melhor lance, mostramos a seta verde do melhor lance!
  const guidedArrows = useMemo<BoardArrow[]>(() => {
    if (mode !== 'guided' || !guidedFeedback) return [];
    const sameMove =
      guidedFeedback.from === guidedFeedback.bestMoveFrom &&
      guidedFeedback.to === guidedFeedback.bestMoveTo;
    if (guidedFeedback.score1To10 <= 7 && !sameMove) {
      return [
        {
          from: guidedFeedback.bestMoveFrom,
          to: guidedFeedback.bestMoveTo,
          color: '#10b981', // Seta Esmeralda mostrando qual lance seria melhor
        },
      ];
    }
    return [];
  }, [guidedFeedback, mode]);

  const topColor: 'w' | 'b' = boardOrientation === 'w' ? 'b' : 'w';
  const bottomColor: 'w' | 'b' = boardOrientation;

  const renderPlayerBar = (sideColor: 'w' | 'b') => {
    const isWhite = sideColor === 'w';
    const name = isWhite ? whiteName : blackName;
    const rating = isWhite ? whiteRating : blackRating;
    const clockSec = isWhite ? whiteTime : blackTime;
    const isActiveTurn = !finishedRecord && chessRef.current.turn() === sideColor;
    const isAI = mode !== 'two_players' && sideColor !== playerColor;

    return (
      <div
        className={`flex items-center justify-between px-4 py-2.5 rounded-xl border transition ${
          isActiveTurn
            ? 'bg-slate-900 border-amber-400/70 shadow-[0_0_15px_rgba(245,158,11,0.15)]'
            : 'bg-slate-900/70 border-slate-800'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center text-base font-bold border ${
              isWhite
                ? 'bg-slate-100 text-slate-900 border-slate-300'
                : 'bg-slate-800 text-slate-100 border-slate-600'
            }`}
          >
            {isAI && opponent ? opponent.avatarIcon : isWhite ? '♔' : '♚'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-game font-bold text-sm text-white truncate">{name}</span>
              <span className="text-xs text-amber-300 font-bold">
                ({rating !== null ? rating : 'Em avaliação'})
              </span>
              {isAI && aiThinking && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 animate-pulse">
                  Calculando...
                </span>
              )}
            </div>
          </div>
        </div>

        {isTimed ? (
          <div
            className={`font-game font-extrabold text-lg px-3 py-1 rounded-lg border ${
              clockSec <= 20
                ? 'bg-red-950/90 border-red-500 text-red-300 animate-pulse'
                : isActiveTurn
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-950 text-slate-300 border-slate-800'
            }`}
          >
            {formatClock(clockSec)}
          </div>
        ) : (
          <span className="text-[11px] font-semibold text-slate-400 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800">
            SEM TEMPO
          </span>
        )}
      </div>
    );
  };

  // Agrupar lances em pares (1. e4 e5)
  const moveRows = useMemo(() => {
    const rows: Array<{ num: number; white?: AnalyzedMove; black?: AnalyzedMove }> = [];
    for (let i = 0; i < analyzedMoves.length; i += 2) {
      rows.push({
        num: Math.floor(i / 2) + 1,
        white: analyzedMoves[i],
        black: analyzedMoves[i + 1],
      });
    }
    return rows;
  }, [analyzedMoves]);

  return (
    <div className="min-h-screen arcade-grid-bg px-3 py-4 sm:px-6 flex flex-col">
      {/* Cabeçalho da Arena */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          {mode !== 'tournament' && (
            <button
              onClick={onAbortToMenu}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Sair</span>
            </button>
          )}
          <div className="px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-game font-bold text-amber-300 uppercase tracking-wider">
            {tournamentHeaderLabel
              ? `🏆 ${tournamentHeaderLabel}`
              : mode === 'placement'
              ? `📋 ${placementHeaderLabel ?? 'Avaliação Inicial • Amistoso'}`
              : mode === 'learning'
              ? '🎓 Modo Aprendizado (Revisão Chess.com ao final)'
              : mode === 'guided'
              ? '🧭 Partida Guiada (Avaliador 1 a 10 ao vivo)'
              : mode === 'two_players'
              ? '👥 2 Jogadores Local'
              : rated
              ? '⚔️ Partida Oficial Valendo Rating FIDE'
              : '♟️ Partida Amistosa'}
          </div>
        </div>

        {currentOpening && (
          <div className="text-xs px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-200 font-medium">
            📖 Abertura: <strong>{currentOpening.name}</strong>
          </div>
        )}
      </div>

      {/* Área Central: Tabuleiro + Painel Lateral (Assistente Guiado / Planilha) */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start my-auto">
        {/* Coluna do Tabuleiro */}
        <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
          <div className="w-full max-w-[565px]">{renderPlayerBar(topColor)}</div>

          <ChessBoardView
            fen={fen}
            orientation={boardOrientation}
            interactive={!finishedRecord && !aiThinking}
            allowedTurnColor={mode === 'two_players' ? 'both' : playerColor}
            lastMove={lastAnalyzed ? { from: lastAnalyzed.from, to: lastAnalyzed.to } : null}
            arrows={guidedArrows}
            badgeOnSquare={
              mode === 'guided' && guidedFeedback
                ? { square: guidedFeedback.to, classification: guidedFeedback.classification }
                : null
            }
            showEvalBar={mode === 'guided'}
            evalWhiteCp={lastAnalyzed?.evalAfterCp ?? 0}
            onMakeMove={executeMoveInternal}
          />

          <div className="w-full max-w-[565px]">{renderPlayerBar(bottomColor)}</div>
        </div>

        {/* Coluna Direita: Assistente da Partida Guiada + Planilha Oficial + Controles */}
        <div className="lg:col-span-5 flex flex-col gap-3.5 w-full">
          {/* PAINEL DO ASSISTENTE DA PARTIDA GUIADA (NOTA 1 A 10) */}
          {mode === 'guided' && (
            <div className="bg-slate-900/95 border-2 border-cyan-500/40 rounded-2xl p-4 shadow-[0_0_25px_rgba(6,182,212,0.12)]">
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Compass className="w-5 h-5 text-cyan-400" />
                  <span className="font-game font-bold text-sm uppercase tracking-wider text-cyan-300">
                    Mestre Assistente • Nota da Jogada
                  </span>
                </div>
                {guidedFeedback && (
                  <span
                    className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${
                      CLASSIFICATION_META[guidedFeedback.classification].colorClass
                    }`}
                  >
                    {CLASSIFICATION_META[guidedFeedback.classification].symbol}{' '}
                    {CLASSIFICATION_META[guidedFeedback.classification].label}
                  </span>
                )}
              </div>

              {!guidedFeedback ? (
                <div className="text-sm text-slate-300 py-3">
                  Faça sua jogada no tabuleiro! Assim que você mover uma peça, vou avaliar seu lance com uma{' '}
                  <strong className="text-cyan-300">nota de 1 a 10</strong> e mostrar se existia alguma jogada melhor.
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Placar Grande de 1 a 10 */}
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-16 h-16 rounded-2xl flex flex-col items-center justify-center shrink-0 border-2 shadow-lg ${
                        guidedFeedback.score1To10 >= 8
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : guidedFeedback.score1To10 >= 6
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-rose-500/20 border-rose-400 text-rose-300'
                      }`}
                    >
                      <span className="font-game text-2xl font-black leading-none">
                        {guidedFeedback.score1To10}
                      </span>
                      <span className="text-[10px] font-bold opacity-80">/ 10</span>
                    </div>

                    <div>
                      <div className="text-xs font-bold text-cyan-300 uppercase tracking-wide">
                        {guidedFeedback.technicalTerm}
                      </div>
                      <div className="font-game font-bold text-base text-white">
                        {guidedFeedback.headline}
                      </div>
                    </div>
                  </div>

                  {/* Explicação didática para leigos */}
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    {renderCoachMarkdown(guidedFeedback.explanation)}
                  </p>

                  {/* Se a jogada foi ruim/imprecisa, destacar qual jogada seria melhor! */}
                  {guidedFeedback.score1To10 <= 7 &&
                    (guidedFeedback.from !== guidedFeedback.bestMoveFrom ||
                      guidedFeedback.to !== guidedFeedback.bestMoveTo) && (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/35 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold uppercase text-emerald-300 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5" />
                            Qual jogada seria melhor: {guidedFeedback.bestMoveSan}
                          </span>
                          <span className="text-[10px] text-emerald-400 font-semibold">
                            (Seta verde no tabuleiro)
                          </span>
                        </div>
                        {guidedFeedback.betterMoveReason && (
                          <p className="text-xs text-slate-200 leading-relaxed">
                            {renderCoachMarkdown(guidedFeedback.betterMoveReason)}
                          </p>
                        )}
                        {!finishedRecord && (
                          <button
                            onClick={handleGuidedRetryMove}
                            className="w-full mt-1 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-bold transition cursor-pointer"
                          >
                            ↩ Voltar lance e tentar {guidedFeedback.bestMoveSan}
                          </button>
                        )}
                      </div>
                    )}
                </div>
              )}
            </div>
          )}

          {/* Planilha Oficial de Lances (Notação Algébrica FIDE) */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col">
            <div className="flex items-center justify-between mb-2.5">
              <span className="font-game text-xs font-bold uppercase tracking-wider text-slate-400">
                Planilha de Lances ({analyzedMoves.length} meios-lances)
              </span>
              <button
                onClick={() => setManualFlip((f) => !f)}
                className="flex items-center gap-1 text-xs text-slate-300 hover:text-amber-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Girar Tabuleiro</span>
              </button>
            </div>

            <div className="h-48 overflow-y-auto bg-slate-950/75 rounded-xl border border-slate-800/80 p-2 text-xs space-y-1">
              {moveRows.length === 0 ? (
                <div className="h-full flex items-center justify-center text-slate-500 italic">
                  Aguardando o primeiro lance (1. e4, 1. d4...)
                </div>
              ) : (
                moveRows.map((row) => (
                  <div
                    key={row.num}
                    className="grid grid-cols-12 items-center px-2 py-1 rounded hover:bg-slate-900/80"
                  >
                    <span className="col-span-2 text-slate-500 font-mono">{row.num}.</span>
                    <span className="col-span-5 font-semibold text-slate-200 flex items-center gap-1.5">
                      {row.white?.san}
                      {mode === 'guided' && row.white && row.white.color === playerColor && (
                        <span className="text-[10px] px-1 rounded bg-slate-800 text-cyan-300">
                          {row.white.score1To10}/10
                        </span>
                      )}
                    </span>
                    <span className="col-span-5 font-semibold text-slate-300 flex items-center gap-1.5">
                      {row.black?.san ?? ''}
                      {mode === 'guided' && row.black && row.black.color === playerColor && (
                        <span className="text-[10px] px-1 rounded bg-slate-800 text-cyan-300">
                          {row.black.score1To10}/10
                        </span>
                      )}
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Botões de Ação da Partida */}
            {!finishedRecord && (
              <div className="grid grid-cols-2 gap-2.5 mt-3">
                <button
                  onClick={() => {
                    if (analyzedMoves.length < 6 && mode !== 'two_players') {
                      // Evitar empate sem jogar no turno 1 em partidas ranqueadas; mas permitir se ambos concordarem em 2P ou posição equilibrada
                    }
                    // No modo contra IA, a IA aceita empate se não estiver vencendo por mais de 1.5 peão!
                    if (mode === 'two_players') {
                      finalizeGame('1/2-1/2', 'Empate por Comum Acordo', analyzedMoves);
                    } else {
                      const lastEvalWhite = lastAnalyzed?.evalAfterCp ?? 0;
                      const aiEval = playerColor === 'w' ? -lastEvalWhite : lastEvalWhite;
                      if (analyzedMoves.length >= 10 && aiEval < 140) {
                        finalizeGame('1/2-1/2', 'Empate Aceito pelo Adversário', analyzedMoves);
                      } else {
                        alert(
                          analyzedMoves.length < 10
                            ? 'Pelas regras de torneio (Regra de Sofia FIDE), jogue pelo menos 5 lances completos antes de propor empate!'
                            : `${opponent?.name ?? 'O adversário'} recusou o empate pois prefere continuar lutando na posição!`
                        );
                      }
                    }
                  }}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition cursor-pointer"
                >
                  <Handshake className="w-4 h-4 text-sky-400" />
                  <span>Propor Empate</span>
                </button>

                <button
                  onClick={() => {
                    const winner: '1-0' | '0-1' =
                      mode === 'two_players'
                        ? chessRef.current.turn() === 'w'
                          ? '0-1'
                          : '1-0'
                        : playerColor === 'w'
                        ? '0-1'
                        : '1-0';
                    finalizeGame(winner, 'Abandono (Resignação)', analyzedMoves);
                  }}
                  className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/70 text-xs font-bold text-rose-200 transition cursor-pointer"
                >
                  <Flag className="w-4 h-4 text-rose-400" />
                  <span>Abandonar</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Encerramento da Partida */}
      {finishedRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-slate-900 border-2 border-amber-400/70 rounded-2xl p-6 shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
              <Trophy className="w-7 h-7 text-amber-300" />
            </div>

            <div>
              <span className="text-xs font-game font-bold uppercase tracking-widest text-amber-400">
                Fim de Partida • {finishedRecord.result}
              </span>
              <h3 className="font-game text-2xl font-extrabold text-white mt-1">
                {finishedRecord.result === '1/2-1/2'
                  ? 'Partida Empatada!'
                  : finishedRecord.result === '1-0'
                  ? `Vitória de ${whiteName}!`
                  : `Vitória de ${blackName}!`}
              </h3>
              <p className="text-xs text-slate-400 mt-1">{finishedRecord.terminationReason}</p>
            </div>

            {/* Resumo de Precisão */}
            <div className="grid grid-cols-2 gap-3 bg-slate-950/80 p-3.5 rounded-xl border border-slate-800">
              <div>
                <div className="text-[11px] text-slate-400 truncate">♔ {whiteName}</div>
                <div className="font-game text-xl font-extrabold text-white">
                  {finishedRecord.whiteAccuracy}%
                </div>
                <div className="text-[10px] text-emerald-400 font-semibold">Precisão</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400 truncate">♚ {blackName}</div>
                <div className="font-game text-xl font-extrabold text-white">
                  {finishedRecord.blackAccuracy}%
                </div>
                <div className="text-[10px] text-emerald-400 font-semibold">Precisão</div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              {finishedRecord.moves.length > 0 && (
                <button
                  onClick={() => onMatchFinished(finishedRecord, true)}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-game font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
                >
                  <GraduationCap className="w-5 h-5" />
                  <span>
                    {mode === 'learning'
                      ? 'Abrir Revisão Completa (Estilo Chess.com)'
                      : 'Analisar Meus Erros & Melhores Lances'}
                  </span>
                </button>
              )}

              <button
                onClick={() => onMatchFinished(finishedRecord, false)}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-game font-bold text-sm uppercase tracking-wider cursor-pointer transition"
              >
                {mode === 'tournament'
                  ? 'Voltar à Tabela do Campeonato'
                  : mode === 'placement'
                  ? 'Concluir e Avançar Avaliação'
                  : 'Concluir e Voltar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
