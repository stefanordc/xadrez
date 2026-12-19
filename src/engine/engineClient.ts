import type { Move, PieceSymbol } from 'chess.js';
import type { AnalyzedMove, PlayStyle } from '../types/game';
import { analyzeExecutedMove, chooseAIMove } from './chessEngine';
import type { EngineWorkerRequest, EngineWorkerResponse } from './engineWorker';

/**
 * Cliente assíncrono para o motor de xadrez rodando em Web Worker (thread separada).
 * Garante 0ms de travamento na interface quando o jogador clica ou arrasta peças!
 */
class ChessEngineWorkerClient {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, (res: EngineWorkerResponse) => void>();

  private ensureWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (!this.worker) {
      this.worker = new Worker(new URL('./engineWorker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (e: MessageEvent<EngineWorkerResponse>) => {
        const resolver = this.pending.get(e.data.id);
        if (resolver) {
          this.pending.delete(e.data.id);
          resolver(e.data);
        }
      };
      this.worker.onerror = (err) => {
        console.warn('[EngineWorker] Erro no worker:', err);
      };
    }
    return this.worker;
  }

  chooseAIMoveAsync(params: {
    fen: string;
    historySan: string[];
    aiRating: number;
    aiStyle: PlayStyle;
  }): Promise<{ from: string; to: string; promotion?: PieceSymbol } | null> {
    const worker = this.ensureWorker();
    if (!worker) {
      const m = chooseAIMove(params);
      return Promise.resolve(m ? { from: m.from, to: m.to, promotion: m.promotion } : null);
    }

    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending.set(id, (res) => {
        if (res.type === 'choose_ai_move_result') {
          resolve(
            res.move
              ? {
                  from: res.move.from,
                  to: res.move.to,
                  promotion: res.move.promotion as PieceSymbol | undefined,
                }
              : null
          );
        } else {
          resolve(null);
        }
      });
      const req: EngineWorkerRequest = {
        id,
        type: 'choose_ai_move',
        ...params,
      };
      worker.postMessage(req);
    });
  }

  analyzeMoveAsync(params: {
    fenBefore: string;
    playedMove: Move;
    historySanUpToMove: string[];
    ply: number;
  }): Promise<AnalyzedMove> {
    const worker = this.ensureWorker();
    if (!worker) {
      return Promise.resolve(analyzeExecutedMove(params));
    }

    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending.set(id, (res) => {
        if (res.type === 'analyze_move_result') {
          resolve(res.analyzed);
        }
      });
      const req: EngineWorkerRequest = {
        id,
        type: 'analyze_move',
        ...params,
      };
      worker.postMessage(req);
    });
  }
}

export const engineClient = new ChessEngineWorkerClient();
