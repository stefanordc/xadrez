/// <reference lib="webworker" />
import type { Move } from 'chess.js';
import type { AnalyzedMove, PlayStyle } from '../types/game';
import { analyzeExecutedMove, chooseAIMove } from './chessEngine';

export type EngineWorkerRequest =
  | {
      id: number;
      type: 'choose_ai_move';
      fen: string;
      historySan: string[];
      aiRating: number;
      aiStyle: PlayStyle;
    }
  | {
      id: number;
      type: 'analyze_move';
      fenBefore: string;
      playedMove: Move;
      historySanUpToMove: string[];
      ply: number;
    };

export type EngineWorkerResponse =
  | {
      id: number;
      type: 'choose_ai_move_result';
      move: { from: string; to: string; promotion?: string } | null;
    }
  | {
      id: number;
      type: 'analyze_move_result';
      analyzed: AnalyzedMove;
    };

self.onmessage = (event: MessageEvent<EngineWorkerRequest>) => {
  const msg = event.data;

  if (msg.type === 'choose_ai_move') {
    const move = chooseAIMove({
      fen: msg.fen,
      historySan: msg.historySan,
      aiRating: msg.aiRating,
      aiStyle: msg.aiStyle,
    });
    const response: EngineWorkerResponse = {
      id: msg.id,
      type: 'choose_ai_move_result',
      move: move
        ? { from: move.from, to: move.to, promotion: move.promotion }
        : null,
    };
    self.postMessage(response);
    return;
  }

  if (msg.type === 'analyze_move') {
    const analyzed = analyzeExecutedMove({
      fenBefore: msg.fenBefore,
      playedMove: msg.playedMove,
      historySanUpToMove: msg.historySanUpToMove,
      ply: msg.ply,
    });
    const response: EngineWorkerResponse = {
      id: msg.id,
      type: 'analyze_move_result',
      analyzed,
    };
    self.postMessage(response);
  }
};
