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
  Undo2,
} from 'lucide-react';
import { computeAverageAccuracy } from '../engine/chessEngine';
import { engineClient } from '../engine/engineClient';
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

interface RawMoveEntry {
  seq: number;
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  from: string;
  to: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
}

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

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

  // Registro instantâneo (0ms) dos lances + mapa assíncrono das análises vindas do Web Worker
  const [moveLog, setMoveLog] = useState<RawMoveEntry[]>([]);
  const moveLogRef = useRef<RawMoveEntry[]>([]);
  const [analysisBySeq, setAnalysisBySeq] = useState<Record<number, AnalyzedMove>>({});
  const analysisBySeqRef = useRef<Record<number, AnalyzedMove>>({});
  const pendingAnalysisRef = useRef<Map<number, Promise<AnalyzedMove>>>(new Map());

  const seqCounterRef = useRef(1);
  const turnTokenRef = useRef(1); // Incrementado em todo lance ou Undo para invalidar respostas antigas da IA

  const [manualFlip, setManualFlip] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [guidedAnalyzing, setGuidedAnalyzing] = useState(false);

  // Relógios (em segundos)
  const isTimed = timeControl.initialSeconds > 0;
  const [whiteTime, setWhiteTime] = useState(timeControl.initialSeconds);
  const [blackTime, setBlackTime] = useState(timeControl.initialSeconds);

  // Estado final da partida
  const [finishedRecord, setFinishedRecord] = useState<MatchRecord | null>(null);
  const [finalizing, setFinalizing] = useState(false);
  const finalizedRef = useRef(false);

  // Último feedback da Partida Guiada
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
    async (result: '1-0' | '0-1' | '1/2-1/2', reason: string) => {
      if (finalizedRef.current) return;
      finalizedRef.current = true;
      turnTokenRef.current += 1;
      setAiThinking(false);
      setFinalizing(true);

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

      // Aguardar análises pendentes dos lances atuais no Web Worker (costuma levar < 150ms)
      const currentLog = [...moveLogRef.current];
      const activePromises = currentLog
        .map((entry) => pendingAnalysisRef.current.get(entry.seq))
        .filter((p): p is Promise<AnalyzedMove> => Boolean(p));

      if (activePromises.length > 0) {
        await Promise.allSettled(activePromises);
      }

      const analyzedSnapshot: AnalyzedMove[] = currentLog
        .map((entry) => analysisBySeqRef.current[entry.seq])
        .filter((m): m is AnalyzedMove => Boolean(m));

      const record: MatchRecord = {
        id: `match_${Date.now()}`,
        playedAt: new Date().toISOString(),
        mode,
        playerColor,
        whiteName,
        blackName,
        whiteRatingBefore: whiteRating,
        blackRatingBefore: blackRating,
        playerRatingDelta: null,
        kFactorUsed: null,
        result,
        terminationReason: reason,
        timeControlLabel: timeControl.name,
        pgn: chessRef.current.pgn(),
        moves: analyzedSnapshot,
        whiteAccuracy: computeAverageAccuracy(analyzedSnapshot, 'w'),
        blackAccuracy: computeAverageAccuracy(analyzedSnapshot, 'b'),
      };

      setFinalizing(false);
      setFinishedRecord(record);
    },
    [blackName, blackRating, mode, playerColor, timeControl.name, whiteName, whiteRating]
  );

  const checkNaturalGameOver = useCallback(() => {
    const g = chessRef.current;
    if (!g.isGameOver()) return false;

    if (g.isCheckmate()) {
      const winnerResult = g.turn() === 'w' ? '0-1' : '1-0';
      void finalizeGame(winnerResult, 'Xeque-Mate');
    } else if (g.isStalemate()) {
      void finalizeGame(
        '1/2-1/2',
        'Empate por Afogamento (rei sem lances legais e sem xeque)'
      );
    } else if (g.isThreefoldRepetition()) {
      void finalizeGame(
        '1/2-1/2',
        'Empate por Repetição Tripla de Posição (Regra Oficial FIDE)'
      );
    } else if (g.isInsufficientMaterial()) {
      void finalizeGame('1/2-1/2', 'Empate por Material Insuficiente para Mate');
    } else {
      void finalizeGame('1/2-1/2', 'Empate pela Regra Oficial dos 50 Lances');
    }
    return true;
  }, [finalizeGame]);

  // Relógio Oficial Fischer
  useEffect(() => {
    if (!isTimed || finishedRecord || finalizing) return;
    if (moveLog.length === 0) return;

    const interval = setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((prev) => {
          if (prev <= 0.2) {
            clearInterval(interval);
            void finalizeGame('0-1', 'Queda de Seta (Tempo das Brancas esgotado)');
            return 0;
          }
          return prev - 0.2;
        });
      } else {
        setBlackTime((prev) => {
          if (prev <= 0.2) {
            clearInterval(interval);
            void finalizeGame('1-0', 'Queda de Seta (Tempo das Pretas esgotado)');
            return 0;
          }
          return prev - 0.2;
        });
      }
    }, 200);

    return () => clearInterval(interval);
  }, [finalizeGame, finalizing, finishedRecord, isTimed, moveLog.length]);

  // Execução INSTANTÂNEA (0ms) de um lance + análise assíncrona no Web Worker!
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

      // 1. Atualização imediata do tabuleiro e som (ZERO bloqueio da thread principal!)
      turnTokenRef.current += 1;
      const seq = seqCounterRef.current++;
      const fenAfter = g.fen();
      const historySan = g.history();
      const ply = historySan.length;

      const entry: RawMoveEntry = {
        seq,
        ply,
        moveNumber: Math.ceil(ply / 2),
        color: executed.color,
        san: executed.san,
        from: executed.from,
        to: executed.to,
        promotion: executed.promotion,
        fenBefore,
        fenAfter,
      };

      const nextLog = [...moveLogRef.current, entry];
      moveLogRef.current = nextLog;
      setMoveLog(nextLog);
      setFen(fenAfter);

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

      // 2. Disparar análise didática em paralelo no Web Worker (sem travar o movimento da peça!)
      const isGuidedUserMove = mode === 'guided' && executed.color === playerColor;
      if (isGuidedUserMove) setGuidedAnalyzing(true);

      const analysisPromise = engineClient.analyzeMoveAsync({
        fenBefore,
        playedMove: executed,
        historySanUpToMove: historySan,
        ply,
      });
      pendingAnalysisRef.current.set(seq, analysisPromise);

      analysisPromise.then((analyzed) => {
        pendingAnalysisRef.current.delete(seq);
        // Ignorar se o lance foi desfeito via Voltar Jogada
        if (!moveLogRef.current.some((m) => m.seq === seq)) return;

        analysisBySeqRef.current = { ...analysisBySeqRef.current, [seq]: analyzed };
        setAnalysisBySeq((prev) => ({ ...prev, [seq]: analyzed }));

        if (isGuidedUserMove) {
          setGuidedAnalyzing(false);
          // Só exibe se ainda for o último lance do usuário
          const lastUserEntry = [...moveLogRef.current]
            .reverse()
            .find((m) => m.color === playerColor);
          if (lastUserEntry?.seq === seq) {
            setGuidedFeedback(analyzed);
            if (analyzed.score1To10 >= 8) sfx.playCoachGood();
            else if (analyzed.score1To10 <= 6) sfx.playCoachWarn();
          }
        }
      });

      checkNaturalGameOver();
      return true;
    },
    [checkNaturalGameOver, isTimed, mode, playerColor, timeControl.incrementSeconds]
  );

  // Turno assíncrono da IA no Web Worker (não trava a UI nem animações!)
  useEffect(() => {
    if (mode === 'two_players' || !opponent || finishedRecord || finalizing) return;
    const g = chessRef.current;
    if (g.isGameOver() || g.turn() === playerColor) return;

    const myToken = turnTokenRef.current;
    setAiThinking(true);

    const minHumanDelay = opponent.rating < 900 ? 220 : 280;
    const startedAt = performance.now();
    let cancelled = false;

    engineClient
      .chooseAIMoveAsync({
        fen: g.fen(),
        historySan: g.history(),
        aiRating: opponent.rating,
        aiStyle: opponent.style,
      })
      .then((aiMove) => {
        if (cancelled || finalizedRef.current || turnTokenRef.current !== myToken) return;
        const elapsed = performance.now() - startedAt;
        const waitMore = Math.max(0, minHumanDelay - elapsed);

        setTimeout(() => {
          if (cancelled || finalizedRef.current || turnTokenRef.current !== myToken) return;
          setAiThinking(false);
          if (aiMove) {
            executeMoveInternal(aiMove);
          }
        }, waitMore);
      });

    return () => {
      cancelled = true;
    };
  }, [executeMoveInternal, fen, finalizing, finishedRecord, mode, opponent, playerColor]);

  // VOLTAR JOGADA (Undo) — disponível em todos os modos!
  const canUndo = useMemo(() => {
    if (finishedRecord || finalizing) return false;
    if (moveLog.length === 0) return false;
    if (mode === 'two_players') return true;
    // Contra a IA: só precisa existir ao menos 1 lance do jogador humano no histórico
    return moveLog.some((m) => m.color === playerColor);
  }, [finalizing, finishedRecord, mode, moveLog, playerColor]);

  const handleUndoMove = useCallback(() => {
    if (!canUndo) return;
    const g = chessRef.current;
    let undos = 0;

    if (mode === 'two_players') {
      if (g.undo()) undos = 1;
    } else {
      // Se a IA estava pensando (vez da IA), desfazemos apenas o lance do jogador (1)
      // Se já é a vez do jogador e o último lance foi da IA, desfazemos IA + jogador (2)
      if (g.turn() !== playerColor) {
        if (g.undo()) undos = 1;
      } else {
        const lastIsAI = moveLogRef.current[moveLogRef.current.length - 1]?.color !== playerColor;
        if (lastIsAI && moveLogRef.current.length >= 2) {
          g.undo();
          g.undo();
          undos = 2;
        } else if (g.undo()) {
          undos = 1;
        }
      }
    }

    if (undos > 0) {
      turnTokenRef.current += 1;
      setAiThinking(false);
      setGuidedAnalyzing(false);
      sfx.playMenuSelect();

      const removed = moveLogRef.current.slice(moveLogRef.current.length - undos);
      const remaining = moveLogRef.current.slice(0, moveLogRef.current.length - undos);
      moveLogRef.current = remaining;

      for (const r of removed) {
        pendingAnalysisRef.current.delete(r.seq);
        delete analysisBySeqRef.current[r.seq];
      }

      setMoveLog(remaining);
      setAnalysisBySeq({ ...analysisBySeqRef.current });
      setFen(g.fen());

      // Atualizar feedback da Partida Guiada para o lance anterior do usuário (se houver)
      const prevUserMove = [...remaining].reverse().find((m) => m.color === playerColor);
      setGuidedFeedback(prevUserMove ? analysisBySeqRef.current[prevUserMove.seq] ?? null : null);
    }
  }, [canUndo, mode, playerColor]);

  // Atalho Ctrl+Z para voltar jogada
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndoMove();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndoMove]);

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

  const lastEntry = moveLog[moveLog.length - 1] ?? null;
  const lastAnalyzed = lastEntry ? analysisBySeq[lastEntry.seq] ?? null : null;

  const currentOpening = useMemo(
    () => detectOpeningForHistory(moveLog.map((m) => m.san)),
    [moveLog]
  );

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
          color: '#10b981',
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
    const isActiveTurn = !finishedRecord && !finalizing && chessRef.current.turn() === sideColor;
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
                  Pensando...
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

  const moveRows = useMemo(() => {
    const rows: Array<{
      num: number;
      white?: RawMoveEntry;
      black?: RawMoveEntry;
    }> = [];
    for (let i = 0; i < moveLog.length; i += 2) {
      rows.push({
        num: Math.floor(i / 2) + 1,
        white: moveLog[i],
        black: moveLog[i + 1],
      });
    }
    return rows;
  }, [moveLog]);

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

      {/* Área Central */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start my-auto">
        <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
          <div className="w-full max-w-[565px]">{renderPlayerBar(topColor)}</div>

          <ChessBoardView
            fen={fen}
            orientation={boardOrientation}
            interactive={!finishedRecord && !finalizing && !aiThinking}
            allowedTurnColor={mode === 'two_players' ? 'both' : playerColor}
            lastMove={
              lastEntry
                ? { from: lastEntry.from, to: lastEntry.to, seq: lastEntry.seq }
                : null
            }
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

        <div className="lg:col-span-5 flex flex-col gap-3.5 w-full">
          {/* PAINEL DO ASSISTENTE DA PARTIDA GUIADA */}
          {mode === 'guided' && (
            <div className="bg-slate-900/95 border-2 border-cyan-500/40 rounded-2xl p-4 shadow-[0_0_25px_rgba(6,182,212,0.12)]">
              <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Compass className="w-5 h-5 text-cyan-400" />
                  <span className="font-game font-bold text-sm uppercase tracking-wider text-cyan-300">
                    Mestre Assistente • Nota da Jogada
                  </span>
                </div>
                {guidedAnalyzing ? (
                  <span className="text-[11px] font-bold text-cyan-300 animate-pulse">
                    Avaliando...
                  </span>
                ) : (
                  guidedFeedback && (
                    <span
                      className={`text-xs font-extrabold px-2.5 py-0.5 rounded-full border ${
                        CLASSIFICATION_META[guidedFeedback.classification].colorClass
                      }`}
                    >
                      {CLASSIFICATION_META[guidedFeedback.classification].symbol}{' '}
                      {CLASSIFICATION_META[guidedFeedback.classification].label}
                    </span>
                  )
                )}
              </div>

              {!guidedFeedback ? (
                <div className="text-sm text-slate-300 py-3">
                  Faça sua jogada no tabuleiro! Assim que você mover uma peça, vou avaliar seu lance com uma{' '}
                  <strong className="text-cyan-300">nota de 1 a 10</strong> e mostrar se existia alguma jogada melhor.
                </div>
              ) : (
                <div className="space-y-3">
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

                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                    {renderCoachMarkdown(guidedFeedback.explanation)}
                  </p>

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
                        {canUndo && (
                          <button
                            onClick={handleUndoMove}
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

          {/* Planilha Oficial de Lances + Controles */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col">
            <div className="flex items-center justify-between mb-2.5">
              <span className="font-game text-xs font-bold uppercase tracking-wider text-slate-400">
                Planilha de Lances ({moveLog.length} meios-lances)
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
                moveRows.map((row) => {
                  const wAnalysis = row.white ? analysisBySeq[row.white.seq] : undefined;
                  const bAnalysis = row.black ? analysisBySeq[row.black.seq] : undefined;
                  return (
                    <div
                      key={row.num}
                      className="grid grid-cols-12 items-center px-2 py-1 rounded hover:bg-slate-900/80"
                    >
                      <span className="col-span-2 text-slate-500 font-mono">{row.num}.</span>
                      <span className="col-span-5 font-semibold text-slate-200 flex items-center gap-1.5">
                        {row.white?.san}
                        {mode === 'guided' &&
                          row.white &&
                          row.white.color === playerColor &&
                          wAnalysis && (
                            <span className="text-[10px] px-1 rounded bg-slate-800 text-cyan-300">
                              {wAnalysis.score1To10}/10
                            </span>
                          )}
                      </span>
                      <span className="col-span-5 font-semibold text-slate-300 flex items-center gap-1.5">
                        {row.black?.san ?? ''}
                        {mode === 'guided' &&
                          row.black &&
                          row.black.color === playerColor &&
                          bAnalysis && (
                            <span className="text-[10px] px-1 rounded bg-slate-800 text-cyan-300">
                              {bAnalysis.score1To10}/10
                            </span>
                          )}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Botões de Ação da Partida (incluindo Voltar Jogada!) */}
            {!finishedRecord && !finalizing && (
              <div className="space-y-2 mt-3">
                <button
                  onClick={handleUndoMove}
                  disabled={!canUndo}
                  title="Desfazer sua última jogada (Ctrl+Z)"
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed border border-amber-400/45 text-xs font-bold text-amber-200 transition cursor-pointer"
                >
                  <Undo2 className="w-4 h-4 text-amber-300" />
                  <span>Voltar Jogada (Ctrl+Z)</span>
                </button>

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    onClick={() => {
                      if (mode === 'two_players') {
                        void finalizeGame('1/2-1/2', 'Empate por Comum Acordo');
                      } else {
                        const lastEvalWhite = lastAnalyzed?.evalAfterCp ?? 0;
                        const aiEval = playerColor === 'w' ? -lastEvalWhite : lastEvalWhite;
                        if (moveLog.length >= 10 && aiEval < 140) {
                          void finalizeGame('1/2-1/2', 'Empate Aceito pelo Adversário');
                        } else {
                          alert(
                            moveLog.length < 10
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
                      void finalizeGame(winner, 'Abandono (Resignação)');
                    }}
                    className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/70 text-xs font-bold text-rose-200 transition cursor-pointer"
                  >
                    <Flag className="w-4 h-4 text-rose-400" />
                    <span>Abandonar</span>
                  </button>
                </div>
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
