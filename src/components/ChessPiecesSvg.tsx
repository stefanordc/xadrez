import React from 'react';
import type { PieceSymbol } from 'chess.js';
import type { MoveClassification } from '../types/game';

interface PieceSvgProps {
  type: PieceSymbol;
  color: 'w' | 'b';
  className?: string;
}

export const ChessPieceSvg: React.FC<PieceSvgProps> = ({ type, color, className = 'w-full h-full' }) => {
  const isWhite = color === 'w';
  const fill = isWhite ? '#f8fafc' : '#1e293b';
  const stroke = isWhite ? '#0f172a' : '#020617';
  const accent = isWhite ? '#cbd5e1' : '#64748b';

  switch (type) {
    case 'p':
      return (
        <svg viewBox="0 0 45 45" className={`${className} drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]`}>
          <path
            d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path d="M14 36.5h17" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'r':
      return (
        <svg viewBox="0 0 45 45" className={`${className} drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]`}>
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5" />
            <path d="M34 14l-3 3H14l-3-3" />
            <path d="M31 17v12.5H14V17" />
            <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" />
          </g>
          <path d="M15 20h15M15 27h15" stroke={accent} strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );
    case 'n':
      return (
        <svg viewBox="0 0 45 45" className={`${className} drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]`}>
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" />
            <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          </g>
          <circle cx="15.5" cy="15.5" r="1.2" fill={isWhite ? '#0f172a' : '#f8fafc'} />
        </svg>
      );
    case 'b':
      return (
        <svg viewBox="0 0 45 45" className={`${className} drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]`}>
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z" />
            <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" />
            <circle cx="22.5" cy="8" r="2.5" />
          </g>
          <path d="M17.5 26h10M15 30h15M22.5 15.5v5M20 18h5" stroke={isWhite ? '#0f172a' : '#cbd5e1'} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'q':
      return (
        <svg viewBox="0 0 45 45" className={`${className} drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]`}>
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14l2 12z" />
            <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" />
            <circle cx="6" cy="12" r="2" />
            <circle cx="14" cy="9" r="2" />
            <circle cx="22.5" cy="8" r="2" />
            <circle cx="31" cy="9" r="2" />
            <circle cx="39" cy="12" r="2" />
          </g>
          <path d="M12 33.5c6-1 15-1 21 0" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'k':
      return (
        <svg viewBox="0 0 45 45" className={`${className} drop-shadow-[0_3px_3px_rgba(0,0,0,0.45)]`}>
          <g fill={fill} stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22.5 11.63V6M20 8h5" stroke={isWhite ? '#0f172a' : '#f8fafc'} strokeWidth="2" />
            <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
            <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
          </g>
          <path d="M11.5 30c5.5-3 15.5-3 21 0M11.5 33.5c5.5-3 15.5-3 21 0" stroke={accent} strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
  }
};

export const CLASSIFICATION_META: Record<
  MoveClassification,
  { label: string; symbol: string; colorClass: string; bgHex: string }
> = {
  brilhante: {
    label: 'Brilhante',
    symbol: '!!',
    colorClass: 'bg-cyan-400 text-slate-950 border-cyan-200',
    bgHex: '#22d3ee',
  },
  otimo: {
    label: 'Grande Lance',
    symbol: '!',
    colorClass: 'bg-sky-500 text-white border-sky-300',
    bgHex: '#0ea5e9',
  },
  melhor: {
    label: 'Melhor Lance',
    symbol: '★',
    colorClass: 'bg-emerald-500 text-slate-950 border-emerald-300',
    bgHex: '#10b981',
  },
  excelente: {
    label: 'Excelente',
    symbol: '👍',
    colorClass: 'bg-green-500/90 text-slate-950 border-green-300',
    bgHex: '#22c55e',
  },
  bom: {
    label: 'Bom',
    symbol: '✓',
    colorClass: 'bg-lime-500/80 text-slate-950 border-lime-300',
    bgHex: '#84cc16',
  },
  livro: {
    label: 'Teórico (Livro)',
    symbol: '📖',
    colorClass: 'bg-amber-600 text-white border-amber-300',
    bgHex: '#d97706',
  },
  imprecisao: {
    label: 'Imprecisão',
    symbol: '?!',
    colorClass: 'bg-yellow-400 text-slate-950 border-yellow-200',
    bgHex: '#facc15',
  },
  erro: {
    label: 'Erro',
    symbol: '?',
    colorClass: 'bg-orange-500 text-white border-orange-300',
    bgHex: '#f97316',
  },
  capivarada: {
    label: 'Capivarada',
    symbol: '??',
    colorClass: 'bg-red-600 text-white border-red-300',
    bgHex: '#dc2626',
  },
};
