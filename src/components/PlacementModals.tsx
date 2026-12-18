import React from 'react';
import { Award, CheckCircle2, LockOpen, ShieldCheck, Swords, X } from 'lucide-react';
import {
  PLACEMENT_GAMES_REQUIRED,
  TIER_METADATA,
  type PlacementCalibrationResult,
} from '../services/fideRating';
import { sfx } from '../services/soundEffects';
import type { AIPlayer, PlacementGameRecord } from '../types/game';

interface PlacementIntroModalProps {
  completedGames: PlacementGameRecord[];
  nextOpponent: AIPlayer;
  nextColor: 'w' | 'b';
  onStartGame: () => void;
  onClose: () => void;
}

export const PlacementIntroModal: React.FC<PlacementIntroModalProps> = ({
  completedGames,
  nextOpponent,
  nextColor,
  onStartGame,
  onClose,
}) => {
  const nextNumber = completedGames.length + 1;
  const oppTier = TIER_METADATA[nextOpponent.tier];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-slate-900 border-2 border-cyan-400/70 rounded-2xl p-6 shadow-[0_0_50px_rgba(6,182,212,0.25)] space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-game font-bold uppercase tracking-widest text-cyan-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              Avaliação Inicial de Nível (FIDE)
            </span>
            <h3 className="font-game text-2xl font-extrabold text-white mt-0.5">
              Amistoso {nextNumber} de {PLACEMENT_GAMES_REQUIRED}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Para não definir seu rating de forma aleatória, jogue{' '}
          <strong className="text-white">5 amistosos progressivos</strong> (sem tempo e sem
          escolher o adversário). Começamos pelo nível mais fraco e a dificuldade sobe a cada jogo.
        </p>

        {/* Barra de 5 jogos */}
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: PLACEMENT_GAMES_REQUIRED }, (_, idx) => {
            const record = completedGames[idx];
            const isCurrent = idx === completedGames.length;
            return (
              <div
                key={idx}
                className={`p-2 rounded-xl border text-center ${
                  record
                    ? record.score === 1
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-300'
                      : record.score === 0.5
                      ? 'bg-slate-800 border-slate-600 text-slate-200'
                      : 'bg-rose-500/15 border-rose-400/50 text-rose-300'
                    : isCurrent
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 animate-pulse'
                    : 'bg-slate-950/60 border-slate-800 text-slate-500'
                }`}
              >
                <div className="text-[10px] font-bold uppercase">J{idx + 1}</div>
                <div className="font-game font-extrabold text-sm mt-0.5">
                  {record
                    ? record.score === 1
                      ? 'V'
                      : record.score === 0.5
                      ? 'E'
                      : 'D'
                    : isCurrent
                    ? 'VS'
                    : '—'}
                </div>
                <div className="text-[9px] font-mono opacity-80">
                  {record ? record.opponentRating : isCurrent ? nextOpponent.rating : ''}
                </div>
              </div>
            );
          })}
        </div>

        {/* Adversário designado automaticamente */}
        <div className="p-4 rounded-2xl bg-slate-950/85 border border-slate-800 flex items-center gap-4">
          <div
            className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${nextOpponent.avatarBg} flex items-center justify-center text-3xl border border-white/15 shrink-0`}
          >
            {nextOpponent.avatarIcon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Adversário Designado (Automático)
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span>{nextOpponent.countryFlag}</span>
              {nextOpponent.title !== 'NONE' && (
                <span className="px-1 py-0.2 rounded bg-amber-400 text-slate-950 font-black text-[10px]">
                  {nextOpponent.title}
                </span>
              )}
              <span className="font-game font-bold text-lg text-white truncate">
                {nextOpponent.name}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <span className="font-game font-extrabold text-amber-300 text-sm">
                {nextOpponent.rating} FIDE
              </span>
              <span className={`text-[10px] px-2 py-0.5 rounded border ${oppTier.badgeClass}`}>
                {oppTier.label}
              </span>
              <span className="text-[11px] text-slate-400">
                • Você joga de <strong className="text-slate-200">{nextColor === 'w' ? '♔ Brancas' : '♚ Pretas'}</strong>
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            sfx.playMenuSelect();
            onStartGame();
          }}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 hover:from-cyan-300 hover:to-sky-400 text-slate-950 font-game font-extrabold text-base uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(56,189,248,0.4)] cursor-pointer transition"
        >
          <Swords className="w-5 h-5" />
          <span>
            Iniciar Amistoso {nextNumber} de {PLACEMENT_GAMES_REQUIRED}
          </span>
        </button>
      </div>
    </div>
  );
};

interface PlacementResultModalProps {
  calibration: PlacementCalibrationResult;
  games: PlacementGameRecord[];
  onContinue: () => void;
}

export const PlacementResultModal: React.FC<PlacementResultModalProps> = ({
  calibration,
  games,
  onContinue,
}) => {
  const tierMeta = TIER_METADATA[calibration.tier];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="max-w-lg w-full bg-slate-900 border-2 border-amber-400 rounded-2xl p-6 shadow-[0_0_60px_rgba(245,158,11,0.35)] text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center">
          <Award className="w-8 h-8 text-amber-300" />
        </div>

        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-game font-bold uppercase tracking-widest text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
            Avaliação Concluída!
          </span>
          <h3 className="font-game text-2xl sm:text-3xl font-black text-white mt-1">
            Seu Nível Foi Definido
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Calculado pelo Rating de Performance FIDE (MLE) nos seus 5 amistosos
          </p>
        </div>

        {/* Rating Oficial Revelado */}
        <div className="p-5 rounded-2xl bg-gradient-to-b from-slate-950 to-slate-900 border border-amber-400/40">
          <div className="text-xs font-game font-bold uppercase tracking-widest text-slate-400">
            Rating Inicial FIDE
          </div>
          <div className="font-game text-6xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-orange-400 mt-1">
            {calibration.initialRating}
          </div>
          <div className="flex items-center justify-center gap-2 mt-2">
            {calibration.title !== 'NONE' && (
              <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black text-xs">
                {calibration.title}
              </span>
            )}
            <span className={`text-xs px-3 py-0.5 rounded-full border font-bold ${tierMeta.badgeClass}`}>
              {tierMeta.label} ({tierMeta.rangeLabel})
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">{tierMeta.description}</p>
        </div>

        {/* Resumo dos 5 amistosos */}
        <div className="grid grid-cols-3 gap-2 text-center bg-slate-950/70 p-3 rounded-xl border border-slate-800 text-xs">
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-bold">Pontuação</div>
            <div className="font-game text-lg font-extrabold text-white">
              {calibration.totalScore.toFixed(1)} / 5.0
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-bold">Média Rivais</div>
            <div className="font-game text-lg font-extrabold text-amber-300">
              {calibration.averageOpponentRating}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase font-bold">Precisão Média</div>
            <div className="font-game text-lg font-extrabold text-emerald-300">
              {calibration.averageAccuracy}%
            </div>
          </div>
        </div>

        <div className="space-y-1 text-left text-xs max-h-36 overflow-y-auto pr-1">
          {games.map((g) => (
            <div
              key={g.gameNumber}
              className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-slate-950/60 border border-slate-800/80"
            >
              <span className="text-slate-300">
                <strong className="text-slate-500">#{g.gameNumber}</strong> {g.opponentFlag}{' '}
                {g.opponentName} ({g.opponentRating})
              </span>
              <span
                className={`font-game font-bold ${
                  g.score === 1
                    ? 'text-emerald-400'
                    : g.score === 0.5
                    ? 'text-slate-300'
                    : 'text-rose-400'
                }`}
              >
                {g.score === 1 ? 'Vitória' : g.score === 0.5 ? 'Empate' : 'Derrota'}
              </span>
            </div>
          ))}
        </div>

        <button
          onClick={() => {
            sfx.playMenuSelect();
            onContinue();
          }}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-game font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer transition"
        >
          <LockOpen className="w-5 h-5" />
          <span>Desbloquear Todos os Modos</span>
        </button>
      </div>
    </div>
  );
};
