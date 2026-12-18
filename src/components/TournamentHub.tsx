import React, { useState } from 'react';
import { ArrowLeft, Clock, Crown, ShieldCheck, Swords, Trash2, Trophy } from 'lucide-react';
import {
  computeOfficialStandings,
  getPendingUserPairing,
  OFFICIAL_TOURNAMENTS,
} from '../services/tournamentEngine';
import { sfx } from '../services/soundEffects';
import type {
  ActiveTournament,
  TournamentPairing,
  TournamentTemplate,
  UserProfile,
} from '../types/game';

interface TournamentHubProps {
  user: UserProfile;
  activeTournament: ActiveTournament | null;
  onBack: () => void;
  onStartTournament: (template: TournamentTemplate, withTime: boolean) => void;
  onAbandonTournament: () => void;
  onPlayTournamentPairing: (pairing: TournamentPairing) => void;
}

export const TournamentHub: React.FC<TournamentHubProps> = ({
  user,
  activeTournament,
  onBack,
  onStartTournament,
  onAbandonTournament,
  onPlayTournamentPairing,
}) => {
  const userRating = user.rating ?? 400;
  const [selectedTemplate, setSelectedTemplate] = useState<TournamentTemplate | null>(null);
  const [withTime, setWithTime] = useState<boolean>(true);
  const [viewingRound, setViewingRound] = useState<number>(
    activeTournament ? activeTournament.currentRound : 1
  );

  // Se já existe um campeonato ativo, exibir o Painel Oficial da Competição
  if (activeTournament) {
    const standings = computeOfficialStandings(activeTournament);
    const pendingUserGame = getPendingUserPairing(activeTournament);
    const byId = new Map(activeTournament.participants.map((p) => [p.id, p]));
    const roundToDisplay = Math.min(viewingRound, activeTournament.rounds.length);
    const roundPairings = activeTournament.rounds[roundToDisplay - 1] ?? [];
    const champion = activeTournament.championId
      ? byId.get(activeTournament.championId)
      : null;

    return (
      <div className="min-h-screen arcade-grid-bg px-4 py-5 sm:px-8 flex flex-col">
        <div className="max-w-6xl w-full mx-auto space-y-5">
          {/* Topo */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <button
                onClick={onBack}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Menu</span>
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl">{activeTournament.template.trophyIcon}</span>
                  <h2 className="font-game text-lg sm:text-2xl font-extrabold text-white">
                    {activeTournament.template.realName}
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  {activeTournament.template.location} •{' '}
                  {activeTournament.withTime
                    ? `Relógio Oficial: ${activeTournament.activeTimeControl.fideOfficialLabel}`
                    : 'Modalidade Sem Tempo (Pensamento Livre)'}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                if (
                  activeTournament.status === 'completed' ||
                  confirm('Tem certeza que deseja encerrar/abandonar o campeonato atual?')
                ) {
                  onAbandonTournament();
                }
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-800/60 text-xs font-bold text-rose-200 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {activeTournament.status === 'completed'
                  ? 'Escolher Outro Campeonato'
                  : 'Abandonar Torneio'}
              </span>
            </button>
          </div>

          {/* Banner de Campeão ou Próxima Partida do Usuário */}
          {activeTournament.status === 'completed' && champion ? (
            <div className="p-6 rounded-2xl bg-gradient-to-r from-amber-500/20 via-yellow-500/15 to-amber-600/20 border-2 border-amber-400 text-center space-y-2 shadow-[0_0_35px_rgba(245,158,11,0.25)]">
              <div className="text-4xl">🏆 {champion.countryFlag}</div>
              <div className="text-xs font-game font-bold uppercase tracking-widest text-amber-300">
                Campeão Oficial • {activeTournament.template.realName}
              </div>
              <h3 className="font-game text-2xl sm:text-3xl font-black text-white">
                {champion.title !== 'NONE' ? `${champion.title} ` : ''}
                {champion.name} ({champion.points} pts)
              </h3>
              <p className="text-xs sm:text-sm text-slate-200">
                {champion.isUser
                  ? 'Parabéns! O troféu oficial foi adicionado permanentemente à sua galeria de conquistas!'
                  : 'Torneio encerrado! Confira a classificação oficial e os critérios de desempate FIDE abaixo.'}
              </p>
            </div>
          ) : (
            pendingUserGame && (
              <div className="p-5 rounded-2xl bg-gradient-to-r from-purple-900/40 via-slate-900 to-amber-900/30 border-2 border-amber-400/70 flex flex-wrap items-center justify-between gap-4 shadow-xl">
                <div>
                  <div className="text-xs font-game font-bold uppercase tracking-wider text-amber-300">
                    {activeTournament.template.format === 'knockout'
                      ? `Fase ${activeTournament.currentRound}/${activeTournament.template.totalRounds} • ${
                          pendingUserGame.isTiebreak
                            ? '⚡ TIEBREAK BLITZ OFICIAL DE DESEMPATE'
                            : `Jogo ${pendingUserGame.knockoutMatchScore?.gameIndex ?? 1} de 2 do Match`
                        }`
                      : `Rodada ${activeTournament.currentRound} de ${activeTournament.template.totalRounds} • Sua Mesa está Pronta`}
                  </div>
                  <div className="font-game text-lg sm:text-xl font-extrabold text-white mt-1">
                    ♔ {byId.get(pendingUserGame.whiteId)?.name} ({byId.get(pendingUserGame.whiteId)?.rating}){' '}
                    <span className="text-amber-400 mx-1.5">VS</span> ♚{' '}
                    {byId.get(pendingUserGame.blackId)?.name} ({byId.get(pendingUserGame.blackId)?.rating})
                  </div>
                  {pendingUserGame.knockoutMatchScore && (
                    <div className="text-xs text-cyan-300 font-semibold mt-0.5">
                      Placar parcial deste duelo eliminatório:{' '}
                      {byId.get(pendingUserGame.knockoutMatchScore.p1Id)?.name}{' '}
                      {pendingUserGame.knockoutMatchScore.p1Score} x{' '}
                      {pendingUserGame.knockoutMatchScore.p2Score}{' '}
                      {byId.get(pendingUserGame.knockoutMatchScore.p2Id)?.name}
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    sfx.playMenuSelect();
                    onPlayTournamentPairing(pendingUserGame);
                  }}
                  className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-game font-extrabold text-base uppercase tracking-wider flex items-center gap-2 shadow-lg cursor-pointer transition"
                >
                  <Swords className="w-5 h-5" />
                  <span>Jogar Minha Partida</span>
                </button>
              </div>
            )
          )}

          {/* Grid: Classificação Geral FIDE + Mesas da Rodada */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Tabela Oficial de Classificação com Critérios de Desempate FIDE */}
            <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-4 overflow-x-auto">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-game text-base font-bold text-amber-300 uppercase flex items-center gap-2">
                  <Crown className="w-4 h-4" />
                  <span>Classificação Oficial FIDE</span>
                </h3>
                <span className="text-[11px] text-slate-400">
                  BH = Buchholz • SB = Sonneborn-Berger
                </span>
              </div>

              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                    <th className="py-2 px-2">#</th>
                    <th className="py-2 px-2">Enxadrista</th>
                    <th className="py-2 px-2 text-right">Rating</th>
                    <th className="py-2 px-2 text-right">Pts</th>
                    <th className="py-2 px-2 text-right">BH</th>
                    <th className="py-2 px-2 text-right">SB</th>
                    <th className="py-2 px-2 text-right">V-E-D</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {standings.map((row) => {
                    const p = row.participant;
                    return (
                      <tr
                        key={p.id}
                        className={`${
                          p.isUser
                            ? 'bg-amber-500/15 font-bold text-white'
                            : p.eliminated
                            ? 'opacity-50 text-slate-400'
                            : 'text-slate-200 hover:bg-slate-950/50'
                        }`}
                      >
                        <td className="py-2.5 px-2 font-game font-bold">
                          {row.rank === 1 ? '🥇' : row.rank === 2 ? '🥈' : row.rank === 3 ? '🥉' : row.rank}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-1.5">
                            <span>{p.countryFlag}</span>
                            {p.title !== 'NONE' && (
                              <span className="px-1 text-[9px] font-black rounded bg-amber-400 text-slate-950">
                                {p.title}
                              </span>
                            )}
                            <span className="truncate max-w-[155px]">{p.name}</span>
                            {p.eliminated && (
                              <span className="text-[9px] px-1.5 rounded bg-rose-950 text-rose-300">
                                Eliminado
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-slate-300">{p.rating}</td>
                        <td className="py-2.5 px-2 text-right font-game font-extrabold text-amber-300 text-sm">
                          {p.points.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-slate-400">
                          {row.buchholz.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-slate-400">
                          {row.sonnebornBerger.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-slate-400">
                          {p.wins}-{p.draws}-{p.losses}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Emparelhamentos por Rodada */}
            <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="font-game text-base font-bold text-white uppercase">
                  Emparelhamentos
                </h3>
                <div className="flex flex-wrap gap-1">
                  {activeTournament.rounds.map((_, idx) => {
                    const rNum = idx + 1;
                    return (
                      <button
                        key={rNum}
                        onClick={() => setViewingRound(rNum)}
                        className={`px-2 py-1 rounded text-xs font-bold cursor-pointer ${
                          roundToDisplay === rNum
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        R{rNum}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2 overflow-y-auto max-h-[420px]">
                {roundPairings.map((pair, idx) => {
                  const w = byId.get(pair.whiteId);
                  const b = byId.get(pair.blackId);
                  const involvesUser = pair.whiteId === 'USER' || pair.blackId === 'USER';
                  return (
                    <div
                      key={pair.id}
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                        involvesUser
                          ? 'bg-amber-500/10 border-amber-400/50'
                          : 'bg-slate-950/60 border-slate-800'
                      }`}
                    >
                      <span className="text-slate-500 font-mono w-5">M{idx + 1}</span>
                      <div className="flex-1 text-right truncate font-semibold text-slate-200">
                        {w?.countryFlag} {w?.name}
                      </div>
                      <div className="px-2.5 py-1 rounded bg-slate-800 font-game font-bold text-amber-300 shrink-0">
                        {pair.result ?? (pair.isTiebreak ? 'TB' : 'vs')}
                      </div>
                      <div className="flex-1 text-left truncate font-semibold text-slate-200">
                        {b?.name} {b?.countryFlag}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Tela de Seleção de Campeonatos Reais (para Todos os Níveis)
  return (
    <div className="min-h-screen arcade-grid-bg px-4 py-5 sm:px-8 flex flex-col">
      <div className="max-w-6xl w-full mx-auto">
        {/* Topo */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            onClick={() => {
              sfx.playMenuSelect();
              onBack();
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-semibold text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu Principal</span>
          </button>
          <div className="text-right">
            <h2 className="font-game text-xl sm:text-3xl font-extrabold text-amber-300">
              CIRCUITO MUNDIAL DE CAMPEONATOS OFICIAIS
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              Competições reais com regulamento profissional FIDE para todos os níveis • Seu Rating: {userRating}
            </p>
          </div>
        </div>

        {/* Lista de Campeonatos */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {OFFICIAL_TOURNAMENTS.map((t) => {
            const isRecommendedForUser =
              userRating >= t.minRating - 80 && userRating <= t.maxRating + 80;

            return (
              <div
                key={t.id}
                onClick={() => {
                  sfx.playMenuSelect();
                  setSelectedTemplate(t);
                }}
                className="group relative bg-slate-900/90 hover:bg-slate-900 border-2 border-slate-800 hover:border-amber-400/70 rounded-2xl p-5 transition-all cursor-pointer flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-xl bg-gradient-to-br ${t.badgeColor} flex items-center justify-center text-2xl shadow-md shrink-0`}
                      >
                        {t.trophyIcon}
                      </div>
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          {t.recommendedTierLabel}
                        </span>
                        <h3 className="font-game text-lg font-extrabold text-white group-hover:text-amber-200 transition">
                          {t.realName}
                        </h3>
                        <p className="text-xs text-slate-400">
                          {t.location} • {t.subtitle}
                        </p>
                      </div>
                    </div>

                    {isRecommendedForUser && t.maxRating < 9000 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-bold shrink-0">
                        IDEAL P/ SEU RATING
                      </span>
                    )}
                  </div>

                  <div className="mt-3.5 pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 font-semibold">
                      {t.format === 'swiss'
                        ? `Sistema Suíço FIDE (${t.totalRounds} Rodadas)`
                        : t.format === 'round_robin'
                        ? `Round-Robin Berger (${t.totalRounds} Rodadas)`
                        : 'Eliminatória Copa do Mundo (2 Jogos + Tiebreak)'}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 font-semibold">
                      👥 {t.totalParticipants} Enxadristas
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-amber-300 font-semibold">
                      ⏱️ {t.officialTimeControl.name}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Oficial de Inscrição no Campeonato (Apenas Com Tempo Real vs Sem Tempo!) */}
        {selectedTemplate && (
          <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="max-w-lg w-full bg-slate-900 border-2 border-amber-400 rounded-2xl p-6 shadow-2xl space-y-5">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-xl bg-gradient-to-br ${selectedTemplate.badgeColor} flex items-center justify-center text-2xl shrink-0`}
                >
                  {selectedTemplate.trophyIcon}
                </div>
                <div>
                  <div className="text-xs font-bold uppercase text-amber-400">
                    Inscrição Oficial FIDE
                  </div>
                  <h3 className="font-game text-xl font-extrabold text-white">
                    {selectedTemplate.realName}
                  </h3>
                </div>
              </div>

              {/* Regulamento Real */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="text-xs font-bold uppercase text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Regulamento Oficial da Competição:</span>
                </div>
                <ul className="text-xs text-slate-300 space-y-1.5 list-disc pl-4">
                  {selectedTemplate.rulesSummary.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ul>
              </div>

              {/* Escolha Única Permitida: Com Tempo (Minutagem Real Oficial) vs Sem Tempo */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-300 mb-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>Modalidade de Relógio da Competição:</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={() => setWithTime(true)}
                    className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer ${
                      withTime
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-game font-extrabold text-sm text-amber-300">
                      ⏱️ COM TEMPO (OFICIAL)
                    </div>
                    <div className="text-xs mt-1 text-slate-200 font-semibold">
                      {selectedTemplate.officialTimeControl.name}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {selectedTemplate.officialTimeControl.fideOfficialLabel}
                    </div>
                  </button>

                  <button
                    onClick={() => setWithTime(false)}
                    className={`p-3.5 rounded-xl border-2 text-left transition cursor-pointer ${
                      !withTime
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    <div className="font-game font-extrabold text-sm text-emerald-300">
                      ♾️ SEM TEMPO
                    </div>
                    <div className="text-xs mt-1 text-slate-200 font-semibold">
                      Relógio Desativado
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Mesmas regras oficiais de pontuação e desempate FIDE, sem limite de relógio.
                    </div>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-1">
                <button
                  onClick={() => setSelectedTemplate(null)}
                  className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-game font-bold text-sm uppercase cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  onClick={() => {
                    sfx.playMenuSelect();
                    onStartTournament(selectedTemplate, withTime);
                    setSelectedTemplate(null);
                  }}
                  className="flex-2 py-3 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-game font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Trophy className="w-4 h-4" />
                  <span>Iniciar Campeonato</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
