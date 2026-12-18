import React, { useMemo, useState } from 'react';
import { Cloud, CloudOff, Crown, Database, Download, GraduationCap, RefreshCw, User, X } from 'lucide-react';
import { getOfficialFideKFactor, getTierFromRating, TIER_METADATA } from '../services/fideRating';
import { getLastCloudError, type CloudSyncStatus } from '../services/supabaseSync';
import type { AIPlayer, MatchRecord, SkillTier, UserProfile } from '../types/game';

interface WorldRankingModalProps {
  user: UserProfile;
  aiPlayers: AIPlayer[];
  onClose: () => void;
}

export const WorldRankingModal: React.FC<WorldRankingModalProps> = ({
  user,
  aiPlayers,
  onClose,
}) => {
  const [tierFilter, setTierFilter] = useState<'all' | SkillTier>('all');

  const userRating = user.rating ?? 400;

  const combined100 = useMemo(() => {
    const entries = [
      {
        id: 'USER',
        isUser: true,
        name: user.name,
        flag: user.countryFlag,
        country: 'Você',
        rating: userRating,
        title: user.title,
        tier: getTierFromRating(userRating),
        style: 'Jogador Humano',
      },
      ...aiPlayers.map((ai) => ({
        id: ai.id,
        isUser: false,
        name: ai.name,
        flag: ai.countryFlag,
        country: ai.country,
        rating: ai.rating,
        title: ai.title,
        tier: ai.tier,
        style: ai.style,
      })),
    ].sort((a, b) => b.rating - a.rating);

    return entries.map((item, idx) => ({ ...item, rank: idx + 1 }));
  }, [aiPlayers, user]);

  const filtered = useMemo(() => {
    if (tierFilter === 'all') return combined100;
    return combined100.filter((e) => e.tier === tierFilter);
  }, [combined100, tierFilter]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-4xl w-full bg-slate-900 border-2 border-slate-700 rounded-2xl p-5 shadow-2xl flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Crown className="w-6 h-6 text-amber-400" />
            <div>
              <h3 className="font-game text-xl font-extrabold text-white">
                RANKING MUNDIAL FIDE — TOP 100 ENXADRISTAS
              </h3>
              <p className="text-xs text-slate-400">
                Você + 99 jogadores distribuídos de Iniciante (450) até Super Grande Mestre (2848)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 my-3">
          {(
            [
              { id: 'all', label: 'Todos (100)' },
              { id: 'gm', label: 'GM (2450+)' },
              { id: 'muito_bom', label: 'Muito Bons (2000–2449)' },
              { id: 'bom', label: 'Bons (1600–1999)' },
              { id: 'medio', label: 'Médios (1250–1599)' },
              { id: 'pouca_experiencia', label: 'Pouca Exp. (900–1249)' },
              { id: 'iniciante', label: 'Iniciantes (400–899)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setTierFilter(tab.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                tierFilter === tab.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto flex-1 rounded-xl border border-slate-800 bg-slate-950/60">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Pos</th>
                <th className="py-2.5 px-3">Jogador</th>
                <th className="py-2.5 px-3">Categoria</th>
                <th className="py-2.5 px-3">Estilo</th>
                <th className="py-2.5 px-3 text-right">Rating FIDE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filtered.map((item) => {
                const tMeta = TIER_METADATA[item.tier];
                return (
                  <tr
                    key={item.id}
                    className={
                      item.isUser
                        ? 'bg-amber-500/20 text-white font-bold'
                        : 'text-slate-200 hover:bg-slate-900/60'
                    }
                  >
                    <td className="py-2.5 px-3 font-game font-bold text-sm">#{item.rank}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <span className="text-base">{item.flag}</span>
                        {item.title !== 'NONE' && (
                          <span className="px-1.5 py-0.2 text-[10px] font-black rounded bg-amber-400 text-slate-950">
                            {item.title}
                          </span>
                        )}
                        <span>{item.name}</span>
                        {item.isUser && (
                          <span className="px-2 py-0.5 text-[10px] rounded-full bg-amber-400 text-slate-950 font-extrabold">
                            VOCÊ
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded border text-[10px] ${tMeta.badgeClass}`}>
                        {tMeta.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">{item.style}</td>
                    <td className="py-2.5 px-3 text-right font-game font-extrabold text-amber-300 text-sm">
                      {item.rating}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface ProfileCareerModalProps {
  user: UserProfile;
  matches: MatchRecord[];
  cloudStatus: CloudSyncStatus;
  onClose: () => void;
  onUpdateNameAndFlag: (name: string, flag: string) => void;
  onResetCareer: (name: string, flag: string) => void;
  onExportDatabase: () => void;
  onOpenMatchReview: (match: MatchRecord) => void;
}

export const ProfileCareerModal: React.FC<ProfileCareerModalProps> = ({
  user,
  matches,
  cloudStatus,
  onClose,
  onUpdateNameAndFlag,
  onResetCareer,
  onExportDatabase,
  onOpenMatchReview,
}) => {
  const [name, setName] = useState(user.name);
  const [flag, setFlag] = useState(user.countryFlag);

  const userRating = user.rating ?? 400;
  const kFactor = getOfficialFideKFactor(
    user.ratedGamesPlayed,
    user.everReached2400,
    userRating
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="max-w-4xl w-full bg-slate-900 border-2 border-slate-700 rounded-2xl p-5 shadow-2xl flex flex-col max-h-[90vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <User className="w-6 h-6 text-sky-400" />
            <div>
              <h3 className="font-game text-xl font-extrabold text-white">
                CARTEIRA OFICIAL FIDE & HISTÓRICO DE PARTIDAS
              </h3>
              <p className="text-xs text-slate-400">
                Gerencie seu perfil, revise jogos anteriores e exporte a estrutura de dados
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cartão FIDE + Edição Rápida */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="text-xs font-bold uppercase text-amber-300">Identidade do Jogador</div>
            <div className="flex gap-2">
              <select
                value={flag}
                onChange={(e) => setFlag(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-lg"
              >
                {['🇧🇷', '🇵🇹', '🇺🇸', '🇦🇷', '🇪🇸', '🇫🇷', '🇩🇪', '🇮🇹', '🇯🇵', '🇮🇳', '🇳🇴'].map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold text-sm"
                placeholder="Seu nome no tabuleiro"
              />
              <button
                onClick={() => onUpdateNameAndFlag(name.trim() || 'Você', flag)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-game font-bold text-xs uppercase cursor-pointer"
              >
                Salvar
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 text-center">
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Rating Atual</div>
                <div className="font-game text-xl font-black text-amber-300">
                  {user.rating ?? '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Pico FIDE</div>
                <div className="font-game text-xl font-black text-emerald-300">
                  {user.peakRating ?? '—'}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Fator K Oficial</div>
                <div className="font-game text-xl font-black text-sky-300">K={kFactor}</div>
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              Regra FIDE ativa: K=40 nas primeiras 30 partidas ranqueadas ({user.ratedGamesPlayed}/30 concluídas), K=20 abaixo de 2400, e K=10 definitivo ao atingir 2400+. Títulos oficiais: CM (2200), FM (2300), IM (2400) e GM (2500).
            </p>
          </div>

          {/* Galeria de Troféus & Banco de Dados Futuro */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-3">
            <div>
              <div className="text-xs font-bold uppercase text-amber-300 mb-2">
                Troféus de Campeonatos Conquistados ({user.trophies.length})
              </div>
              {user.trophies.length === 0 ? (
                <p className="text-xs text-slate-500 italic">
                  Vença qualquer competição oficial no modo Campeonatos para exibir a taça aqui!
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {user.trophies.map((t, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-semibold"
                    >
                      🏆 {t}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
                <span className="flex items-center gap-1.5 font-semibold">
                  {cloudStatus === 'connected' ? (
                    <>
                      <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Supabase PostgreSQL Conectado</span>
                    </>
                  ) : cloudStatus === 'error' ? (
                    <>
                      <CloudOff className="w-3.5 h-3.5 text-rose-400" />
                      <span className="text-rose-300" title={getLastCloudError() ?? ''}>
                        Erro no Supabase (usando local)
                      </span>
                    </>
                  ) : (
                    <>
                      <Database className="w-3.5 h-3.5 text-sky-400" />
                      <span>Modo Local (configure .env p/ Supabase)</span>
                    </>
                  )}
                </span>
                <button
                  onClick={onExportDatabase}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-bold cursor-pointer shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exportar JSON</span>
                </button>
              </div>

              <button
                onClick={() => {
                  if (
                    confirm(
                      'Reiniciar sua carreira? Seu rating será zerado e você fará novamente os 5 jogos amistosos de avaliação.'
                    )
                  ) {
                    onResetCareer(name.trim() || 'Você', flag);
                  }
                }}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-rose-950/70 hover:bg-rose-900 border border-rose-800 text-rose-200 text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reiniciar e Refazer os 5 Amistosos de Avaliação</span>
              </button>
            </div>
          </div>
        </div>

        {/* Histórico de Partidas Salvas (com botão para abrir Revisão Chess.com!) */}
        <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
          <div className="text-xs font-bold uppercase text-slate-300 mb-3">
            Últimas Partidas Disputadas ({matches.length})
          </div>
          {matches.length === 0 ? (
            <p className="text-xs text-slate-500 italic">
              Nenhuma partida concluída ainda. Entre na arena para estrear seu Rating FIDE!
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {matches.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">
                      ♔ {m.whiteName} vs ♚ {m.blackName}
                    </span>
                    <span className="ml-2 px-2 py-0.5 rounded bg-slate-800 text-amber-300 font-bold">
                      {m.result}
                    </span>
                    {m.playerRatingDelta !== null && (
                      <span
                        className={`ml-2 font-bold ${
                          m.playerRatingDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        ({m.playerRatingDelta >= 0 ? `+${m.playerRatingDelta}` : m.playerRatingDelta})
                      </span>
                    )}
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {m.terminationReason} • Precisão: {m.whiteAccuracy}% / {m.blackAccuracy}%
                    </div>
                  </div>

                  {m.moves.length > 0 && (
                    <button
                      onClick={() => onOpenMatchReview(m)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 font-bold cursor-pointer"
                    >
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Revisar Partida</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
