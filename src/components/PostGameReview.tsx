import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Sparkles,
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

const INITIAL_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const PostGameReview: React.FC<PostGameReviewProps> = ({
  record,
  onClose,
  onPlayAgainLearning,
}) => {
  // Índice 0 = resumo geral / posição inicial; 1..N = lance analisado
  const [stepIndex, setStepIndex] = useState<number>(() => {
    // Abrir já no primeiro erro/imprecisão do jogador, ou no lance 1 se jogou perfeito!
    const firstMistakeIdx = record.moves.findIndex(
      (m) =>
        m.color === record.playerColor &&
        (m.classification === 'capivarada' ||
          m.classification === 'erro' ||
          m.classification === 'imprecisao')
    );
    return firstMistakeIdx >= 0 ? firstMistakeIdx + 1 : record.moves.length > 0 ? 1 : 0;
  });

  const currentMove: AnalyzedMove | null =
    stepIndex > 0 ? record.moves[stepIndex - 1] ?? null : null;

  // Contagem de cada classificação por cor (exatamente como a tabela de Revisão do Chess.com)
  const counts = useMemo(() => {
    const white: Record<MoveClassification, number> = {
      brilhante: 0,
      otimo: 0,
      melhor: 0,
      excelente: 0,
      bom: 0,
      livro: 0,
      imprecisao: 0,
      erro: 0,
      capivarada: 0,
    };
    const black: Record<MoveClassification, number> = { ...white };

    for (const m of record.moves) {
      if (m.color === 'w') white[m.classification]++;
      else black[m.classification]++;
    }
    return { white, black };
  }, [record.moves]);

  // Lista de índices dos erros do jogador para o botão rápido "Próximo Erro Meu"
  const playerMistakeSteps = useMemo(() => {
    const indices: number[] = [];
    record.moves.forEach((m, i) => {
      if (
        m.color === record.playerColor &&
        (m.classification === 'imprecisao' ||
          m.classification === 'erro' ||
          m.classification === 'capivarada')
      ) {
        indices.push(i + 1);
      }
    });
    return indices;
  }, [record.moves, record.playerColor]);

  const jumpToNextMistake = () => {
    if (playerMistakeSteps.length === 0) return;
    const next = playerMistakeSteps.find((s) => s > stepIndex) ?? playerMistakeSteps[0];
    setStepIndex(next);
  };

  // Quando o lance atual teve uma opção melhor, mostramos no tabuleiro ANTES ou DEPOIS?
  // No Chess.com, vemos a posição após o lance (com o selo ? / ?? / ★ na casa) E a seta verde mostrando de onde para onde era o Melhor Lance!
  const reviewArrows = useMemo<BoardArrow[]>(() => {
    if (!currentMove) return [];
    const arrows: BoardArrow[] = [];
    const isSuboptimal =
      currentMove.classification === 'imprecisao' ||
      currentMove.classification === 'erro' ||
      currentMove.classification === 'capivarada';

    const differentBest =
      currentMove.from !== currentMove.bestMoveFrom || currentMove.to !== currentMove.bestMoveTo;

    if (isSuboptimal && differentBest) {
      // Seta laranja/vermelha tracejada do lance jogado + Seta verde sólida do Melhor Lance!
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
  }, [currentMove]);

  // Pontos do Gráfico de Avaliação estilo Chess.com
  const graphPoints = useMemo(() => {
    if (record.moves.length === 0) return '';
    const n = record.moves.length;
    return record.moves
      .map((m, idx) => {
        const x = n === 1 ? 50 : (idx / (n - 1)) * 100;
        const clampedCp = Math.max(-700, Math.min(700, m.evalAfterCp));
        // y=0 topo (Brancas +7), y=100 fundo (Pretas -7)
        const y = 50 - (clampedCp / 700) * 46;
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  }, [record.moves]);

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
                record.playerRatingDelta >= 0 ? 'text-emerald-400 font-extrabold' : 'text-rose-400 font-extrabold'
              }
            >
              {record.playerRatingDelta >= 0 ? `+${record.playerRatingDelta}` : record.playerRatingDelta} pts
            </span>{' '}
            (K={record.kFactorUsed})
          </div>
        )}
      </div>

      {/* Conteúdo Principal */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Esquerda: Tabuleiro com Setas + Controles de Replay */}
        <div className="lg:col-span-7 flex flex-col items-center gap-3">
          <ChessBoardView
            fen={currentMove ? currentMove.fenAfter : INITIAL_FEN}
            orientation={record.playerColor}
            interactive={false}
            lastMove={currentMove ? { from: currentMove.from, to: currentMove.to } : null}
            arrows={reviewArrows}
            badgeOnSquare={
              currentMove
                ? { square: currentMove.to, classification: currentMove.classification }
                : null
            }
            showEvalBar={true}
            evalWhiteCp={currentMove ? currentMove.evalAfterCp : 20}
          />

          {/* Barra de Navegação Lance a Lance */}
          <div className="w-full max-w-[565px] bg-slate-900/95 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setStepIndex(0)}
                disabled={stepIndex === 0}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                title="Início"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
                disabled={stepIndex === 0}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                title="Lance Anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-xs font-game font-bold text-amber-300">
                {stepIndex === 0
                  ? 'Posição Inicial'
                  : `Lance ${currentMove?.moveNumber}${currentMove?.color === 'w' ? '.' : '...'} ${currentMove?.san}`}
              </span>
              <button
                onClick={() => setStepIndex((s) => Math.min(record.moves.length, s + 1))}
                disabled={stepIndex >= record.moves.length}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                title="Próximo Lance"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => setStepIndex(record.moves.length)}
                disabled={stepIndex >= record.moves.length}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                title="Último Lance"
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

        {/* Direita: Explicação Didática do Lance + Gráfico + Tabela Estilo Chess.com */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* 1. Balão do Treinador (O que você acertou/errou, qual lance era melhor e por quê!) */}
          <div className="bg-slate-900/95 border-2 border-emerald-500/40 rounded-2xl p-4 shadow-xl">
            {!currentMove ? (
              <div className="text-sm text-slate-300">
                Use as setas abaixo do tabuleiro ou clique em <strong>"Próximo Erro Meu"</strong> para revisar cada momento importante da partida com explicações claras e sem complicação.
              </div>
            ) : (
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
                      ({currentMove.color === record.playerColor ? 'Seu lance' : 'Lance do oponente'})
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
            )}
          </div>

          {/* 2. Gráfico Interativo de Vantagem ao Longo da Partida */}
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
                  const targetStep = Math.max(
                    1,
                    Math.min(record.moves.length, Math.round(ratio * record.moves.length))
                  );
                  setStepIndex(targetStep);
                }}
                className="relative h-20 w-full rounded-xl bg-slate-950 border border-slate-800 overflow-hidden cursor-pointer"
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
                  <line x1="0" y1="50" x2="100" y2="50" stroke="#334155" strokeWidth="1" strokeDasharray="2 2" />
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

          {/* 3. Placar de Precisão & Contagem Estilo Chess.com */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            {/* Precisão Geral Brancas x Pretas */}
            <div className="grid grid-cols-3 items-center text-center pb-3 mb-3 border-b border-slate-800">
              <div>
                <div className="text-xs font-bold text-slate-300 truncate">♔ {record.whiteName}</div>
                <div className="mt-1 inline-block px-3 py-1 rounded-lg bg-slate-100 text-slate-950 font-game font-black text-lg">
                  {record.whiteAccuracy ?? 100}%
                </div>
              </div>
              <div className="text-xs font-game font-bold uppercase text-slate-400">
                Precisão Geral
              </div>
              <div>
                <div className="text-xs font-bold text-slate-300 truncate">♚ {record.blackName}</div>
                <div className="mt-1 inline-block px-3 py-1 rounded-lg bg-slate-800 border border-slate-600 text-white font-game font-black text-lg">
                  {record.blackAccuracy ?? 100}%
                </div>
              </div>
            </div>

            {/* Matriz de Classificações */}
            <div className="space-y-1.5 text-xs">
              {ORDERED_CATEGORIES.map((cat) => {
                const meta = CLASSIFICATION_META[cat];
                const wCount = counts.white[cat];
                const bCount = counts.black[cat];
                return (
                  <div
                    key={cat}
                    className="grid grid-cols-3 items-center text-center py-1 px-2 rounded-lg hover:bg-slate-950/60"
                  >
                    <span className="font-game font-bold text-slate-200">{wCount}</span>
                    <div className="flex items-center justify-center gap-1.5">
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center border ${meta.colorClass}`}
                      >
                        {meta.symbol}
                      </span>
                      <span className="font-semibold text-slate-300">{meta.label}</span>
                    </div>
                    <span className="font-game font-bold text-slate-200">{bCount}</span>
                  </div>
                );
              })}
            </div>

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
