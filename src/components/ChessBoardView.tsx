import React, { useMemo, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import { CLASSIFICATION_META, ChessPieceSvg } from './ChessPiecesSvg';
import type { MoveClassification } from '../types/game';

export interface BoardArrow {
  from: string;
  to: string;
  color: string; // hex or rgba
  dashed?: boolean;
}

interface ChessBoardViewProps {
  fen: string;
  orientation: 'w' | 'b';
  interactive: boolean;
  allowedTurnColor?: 'w' | 'b' | 'both';
  lastMove?: { from: string; to: string; seq?: number } | null;
  arrows?: BoardArrow[];
  badgeOnSquare?: { square: string; classification: MoveClassification } | null;
  showEvalBar?: boolean;
  evalWhiteCp?: number;
  onMakeMove?: (move: { from: string; to: string; promotion?: PieceSymbol }) => boolean;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function squareToCoords(square: string, orientation: 'w' | 'b'): { x: number; y: number } {
  const fileIdx = FILES.indexOf(square[0]);
  const rankIdx = RANKS.indexOf(square[1]);
  const col = orientation === 'w' ? fileIdx : 7 - fileIdx;
  const row = orientation === 'w' ? rankIdx : 7 - rankIdx;
  return { x: col * 12.5 + 6.25, y: row * 12.5 + 6.25 };
}

export const ChessBoardView: React.FC<ChessBoardViewProps> = ({
  fen,
  orientation,
  interactive,
  allowedTurnColor = 'both',
  lastMove,
  arrows = [],
  badgeOnSquare,
  showEvalBar = false,
  evalWhiteCp = 0,
  onMakeMove,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square; color: 'w' | 'b' } | null>(null);

  const game = useMemo(() => new Chess(fen), [fen]);
  const board = useMemo(() => game.board(), [game]);
  const turn = game.turn();
  const inCheck = game.inCheck();

  const canControlCurrentTurn =
    interactive && (allowedTurnColor === 'both' || allowedTurnColor === turn);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !canControlCurrentTurn) return new Map<string, boolean>();
    const moves = game.moves({ square: selectedSquare, verbose: true });
    const map = new Map<string, boolean>();
    moves.forEach((m) => {
      map.set(m.to, Boolean(m.captured));
    });
    return map;
  }, [game, selectedSquare, canControlCurrentTurn]);

  const handleSquareClick = (sq: Square) => {
    if (!canControlCurrentTurn || !onMakeMove) return;

    const pieceAtSq = game.get(sq);

    // Se clicou em um destino válido da peça já selecionada
    if (selectedSquare && legalTargets.has(sq)) {
      const moves = game.moves({ square: selectedSquare, verbose: true }).filter((m) => m.to === sq);
      const isPromo = moves.some((m) => Boolean(m.promotion));
      if (isPromo) {
        setPendingPromotion({ from: selectedSquare, to: sq, color: turn });
        return;
      }
      onMakeMove({ from: selectedSquare, to: sq });
      setSelectedSquare(null);
      return;
    }

    // Selecionar peça própria
    if (pieceAtSq && pieceAtSq.color === turn) {
      setSelectedSquare(selectedSquare === sq ? null : sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, sq: Square) => {
    if (!canControlCurrentTurn) {
      e.preventDefault();
      return;
    }
    const p = game.get(sq);
    if (!p || p.color !== turn) {
      e.preventDefault();
      return;
    }
    setSelectedSquare(sq);
    e.dataTransfer.setData('text/plain', sq);
  };

  const handleDrop = (e: React.DragEvent, targetSq: Square) => {
    e.preventDefault();
    if (!canControlCurrentTurn || !onMakeMove) return;
    const fromSq = (e.dataTransfer.getData('text/plain') || selectedSquare) as Square | null;
    if (!fromSq || fromSq === targetSq) return;

    const moves = game.moves({ square: fromSq, verbose: true }).filter((m) => m.to === targetSq);
    if (moves.length === 0) return;

    if (moves.some((m) => Boolean(m.promotion))) {
      setPendingPromotion({ from: fromSq, to: targetSq, color: turn });
      return;
    }
    onMakeMove({ from: fromSq, to: targetSq });
    setSelectedSquare(null);
  };

  // Cálculo da barra de avaliação vertical (0 a 100% altura para as Brancas)
  const whiteBarPercent = useMemo(() => {
    if (Math.abs(evalWhiteCp) > 80000) {
      return evalWhiteCp > 0 ? 100 : 0;
    }
    const clamped = Math.max(-1000, Math.min(1000, evalWhiteCp));
    return Math.round(50 + 50 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1));
  }, [evalWhiteCp]);

  const formattedEvalLabel = useMemo(() => {
    if (Math.abs(evalWhiteCp) > 80000) {
      return 'MATE';
    }
    const pawns = evalWhiteCp / 100;
    return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`;
  }, [evalWhiteCp]);

  const displayRows = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const displayCols = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  return (
    <div className="flex items-stretch gap-2.5 select-none">
      {/* Barra de Avaliação Vertical (Eval Bar) */}
      {showEvalBar && (
        <div
          className="w-7 rounded-lg overflow-hidden border border-slate-700/80 bg-slate-900 flex flex-col relative shadow-inner"
          title={`Avaliação da posição: ${formattedEvalLabel}`}
        >
          <div
            className="w-full transition-all duration-500 ease-out"
            style={{
              height: `${orientation === 'w' ? 100 - whiteBarPercent : whiteBarPercent}%`,
              backgroundColor: orientation === 'w' ? '#1e293b' : '#f1f5f9',
            }}
          />
          <div
            className="w-full transition-all duration-500 ease-out"
            style={{
              height: `${orientation === 'w' ? whiteBarPercent : 100 - whiteBarPercent}%`,
              backgroundColor: orientation === 'w' ? '#f1f5f9' : '#1e293b',
            }}
          />
          <span
            className={`absolute left-0 right-0 text-center text-[9px] font-bold tracking-tighter px-0.5 ${
              evalWhiteCp >= 0
                ? orientation === 'w'
                  ? 'bottom-1 text-slate-900'
                  : 'top-1 text-slate-900'
                : orientation === 'w'
                ? 'top-1 text-slate-200'
                : 'bottom-1 text-slate-200'
            }`}
          >
            {formattedEvalLabel}
          </span>
        </div>
      )}

      {/* Moldura Arcade do Tabuleiro */}
      <div className="relative p-2 sm:p-3 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950 border-2 border-slate-700/90 shadow-[0_0_40px_rgba(0,0,0,0.65)]">
        <div className="relative w-[min(84vw,480px)] h-[min(84vw,480px)] sm:w-[500px] sm:h-[500px] lg:w-[540px] lg:h-[540px] rounded-lg overflow-hidden grid grid-cols-8 grid-rows-8 border border-slate-950">
          {displayRows.map((rIdx, visualRow) =>
            displayCols.map((cIdx, visualCol) => {
              const sq = `${FILES[cIdx]}${RANKS[rIdx]}` as Square;
              const isLight = (rIdx + cIdx) % 2 === 0;
              const piece = board[rIdx][cIdx];
              const isSelected = selectedSquare === sq;
              const isLastMove = lastMove?.from === sq || lastMove?.to === sq;
              const isKingInCheck = inCheck && piece?.type === 'k' && piece?.color === turn;
              const isLegalTarget = legalTargets.has(sq);
              const isCaptureTarget = legalTargets.get(sq) === true;
              const squareBadge = badgeOnSquare?.square === sq ? CLASSIFICATION_META[badgeOnSquare.classification] : null;

              let bgClass = isLight ? 'bg-[#e5dec9]' : 'bg-[#648354]';
              if (isLastMove) {
                bgClass = isLight ? 'bg-[#f5e67a]' : 'bg-[#bbc943]';
              }
              if (isSelected) {
                bgClass = 'bg-amber-400';
              }

              return (
                <div
                  key={sq}
                  onClick={() => handleSquareClick(sq)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDrop(e, sq)}
                  className={`relative flex items-center justify-center ${bgClass} ${
                    canControlCurrentTurn ? 'cursor-pointer' : ''
                  } transition-colors duration-100`}
                >
                  {/* Brilho vermelho se o Rei estiver em Xeque */}
                  {isKingInCheck && (
                    <div className="absolute inset-0 bg-radial from-red-500/90 via-red-600/60 to-transparent animate-pulse" />
                  )}

                  {/* Coordenadas nas bordas */}
                  {visualCol === 0 && (
                    <span
                      className={`absolute top-0.5 left-1 text-[10px] font-bold leading-none pointer-events-none ${
                        isLight ? 'text-[#557046]' : 'text-[#e5dec9]'
                      }`}
                    >
                      {RANKS[rIdx]}
                    </span>
                  )}
                  {visualRow === 7 && (
                    <span
                      className={`absolute bottom-0.5 right-1 text-[10px] font-bold leading-none pointer-events-none ${
                        isLight ? 'text-[#557046]' : 'text-[#e5dec9]'
                      }`}
                    >
                      {FILES[cIdx]}
                    </span>
                  )}

                  {/* Peça SVG com deslizamento suave do quadrado de origem ao destino */}
                  {piece && (() => {
                    const shouldGlide = Boolean(lastMove && lastMove.to === sq && lastMove.from !== sq);
                    let glideStyle: React.CSSProperties | undefined;
                    if (shouldGlide && lastMove) {
                      const fromFile = FILES.indexOf(lastMove.from[0]);
                      const fromRank = RANKS.indexOf(lastMove.from[1]);
                      const fromVisCol = orientation === 'w' ? fromFile : 7 - fromFile;
                      const fromVisRow = orientation === 'w' ? fromRank : 7 - fromRank;
                      const dxPct = (fromVisCol - visualCol) * 100;
                      const dyPct = (fromVisRow - visualRow) * 100;
                      glideStyle = {
                        ['--glide-x' as string]: `${dxPct}%`,
                        ['--glide-y' as string]: `${dyPct}%`,
                      };
                    }
                    const isDraggablePiece = canControlCurrentTurn && piece.color === turn;
                    return (
                      <div
                        key={shouldGlide ? `glide_${lastMove?.seq ?? 0}_${sq}` : sq}
                        draggable={isDraggablePiece}
                        onDragStart={(e) => handleDragStart(e, sq)}
                        style={glideStyle}
                        className={`w-[84%] h-[84%] z-10 transition-transform duration-100 ${
                          isDraggablePiece ? 'hover:scale-105 active:scale-110' : ''
                        } ${shouldGlide ? 'animate-piece-glide' : ''}`}
                      >
                        <ChessPieceSvg type={piece.type} color={piece.color} />
                      </div>
                    );
                  })()}

                  {/* Indicador de lance legal */}
                  {isLegalTarget && !isCaptureTarget && (
                    <div className="w-3.5 h-3.5 rounded-full bg-slate-950/30 z-20 pointer-events-none" />
                  )}
                  {isLegalTarget && isCaptureTarget && (
                    <div className="absolute inset-1 rounded-full border-[4px] border-slate-950/35 z-20 pointer-events-none" />
                  )}

                  {/* Selo de classificação estilo Chess.com no canto da casa */}
                  {squareBadge && (
                    <div
                      className={`absolute -top-0.5 -right-0.5 z-30 w-5 h-5 sm:w-6 sm:h-6 rounded-full border text-[10px] sm:text-xs font-extrabold flex items-center justify-center shadow-lg ${squareBadge.colorClass}`}
                      title={squareBadge.label}
                    >
                      {squareBadge.symbol}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {/* Overlay de Setas Táticas SVG (Lance Jogado vs Melhor Lance Recomendado) */}
          {arrows.length > 0 && (
            <svg
              viewBox="0 0 100 100"
              className="absolute inset-0 w-full h-full pointer-events-none z-25"
            >
              <defs>
                {arrows.map((arr, idx) => (
                  <marker
                    key={`head_${idx}`}
                    id={`arrowhead_${idx}`}
                    markerWidth="4.2"
                    markerHeight="4.2"
                    refX="2.7"
                    refY="2.1"
                    orient="auto"
                  >
                    <polygon points="0 0, 4.2 2.1, 0 4.2" fill={arr.color} />
                  </marker>
                ))}
              </defs>
              {arrows.map((arr, idx) => {
                if (arr.from === arr.to) return null;
                const start = squareToCoords(arr.from, orientation);
                const end = squareToCoords(arr.to, orientation);
                const dx = end.x - start.x;
                const dy = end.y - start.y;
                const len = Math.hypot(dx, dy) || 1;
                // Encurtar ponta levemente para encaixar com o marker
                const adjEndX = end.x - (dx / len) * 2.4;
                const adjEndY = end.y - (dy / len) * 2.4;

                return (
                  <line
                    key={`${arr.from}_${arr.to}_${idx}`}
                    x1={start.x}
                    y1={start.y}
                    x2={adjEndX}
                    y2={adjEndY}
                    stroke={arr.color}
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeDasharray={arr.dashed ? '3 2' : undefined}
                    markerEnd={`url(#arrowhead_${idx})`}
                    opacity={0.9}
                  />
                );
              })}
            </svg>
          )}
        </div>

        {/* Modal de Promoção de Peão */}
        {pendingPromotion && onMakeMove && (
          <div className="absolute inset-0 z-40 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center rounded-2xl">
            <div className="bg-slate-900 border-2 border-amber-400 rounded-xl p-4 shadow-2xl text-center">
              <p className="font-game text-sm font-bold text-amber-300 uppercase tracking-wider mb-3">
                Promover Peão Para:
              </p>
              <div className="flex gap-3">
                {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((pType) => (
                  <button
                    key={pType}
                    onClick={() => {
                      onMakeMove({
                        from: pendingPromotion.from,
                        to: pendingPromotion.to,
                        promotion: pType,
                      });
                      setPendingPromotion(null);
                      setSelectedSquare(null);
                    }}
                    className="w-14 h-14 p-2 rounded-lg bg-slate-800 hover:bg-amber-500/25 border border-slate-600 hover:border-amber-400 transition cursor-pointer"
                  >
                    <ChessPieceSvg type={pType} color={pendingPromotion.color} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
