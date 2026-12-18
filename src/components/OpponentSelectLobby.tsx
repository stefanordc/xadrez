import React, { useMemo, useState } from 'react';
import { ArrowLeft, Clock, Search, Shield, Sparkles, Swords } from 'lucide-react';
import { OFFICIAL_TIME_CONTROLS } from '../data/timeControls';
import { previewFideRatingOutcomes, TIER_METADATA } from '../services/fideRating';
import { sfx } from '../services/soundEffects';
import type { AIPlayer, GameMode, SkillTier, TimeControlConfig, UserProfile } from '../types/game';

interface OpponentSelectLobbyProps {
  mode: 'vs_ai' | 'learning' | 'guided' | 'two_players';
  user: UserProfile;
  aiPlayers: AIPlayer[];
  onBack: () => void;
  onStartMatch: (config: {
    mode: GameMode;
    opponent: AIPlayer | null;
    playerColor: 'w' | 'b';
    timeControl: TimeControlConfig;
    rated: boolean;
    secondPlayerName?: string;
    autoRotate2P?: boolean;
  }) => void;
}

const TIER_FILTERS: Array<{ id: 'all' | SkillTier; label: string }> = [
  { id: 'all', label: 'Todos (99)' },
  { id: 'iniciante', label: 'Iniciantes' },
  { id: 'pouca_experiencia', label: 'Pouca Exp.' },
  { id: 'medio', label: 'Médios' },
  { id: 'bom', label: 'Bons' },
  { id: 'muito_bom', label: 'Muito Bons' },
  { id: 'gm', label: 'GM (Elite)' },
];

export const OpponentSelectLobby: React.FC<OpponentSelectLobbyProps> = ({
  mode,
  user,
  aiPlayers,
  onBack,
  onStartMatch,
}) => {
  const userRating = user.rating ?? 400;

  // No modo Aprendizado, pré-selecionamos automaticamente os rivais mais próximos do usuário!
  const closestOpponents = useMemo(() => {
    return [...aiPlayers]
      .sort((a, b) => Math.abs(a.rating - userRating) - Math.abs(b.rating - userRating))
      .slice(0, 6);
  }, [aiPlayers, userRating]);

  const [selectedTier, setSelectedTier] = useState<'all' | SkillTier>('all');
  const [search, setSearch] = useState('');
  const [selectedAI, setSelectedAI] = useState<AIPlayer>(closestOpponents[0] ?? aiPlayers[0]);
  const [colorChoice, setColorChoice] = useState<'w' | 'b' | 'random'>('w');
  const [selectedTC, setSelectedTC] = useState<TimeControlConfig>(OFFICIAL_TIME_CONTROLS[0]); // Sem Tempo por padrão amigável
  const [rated, setRated] = useState<boolean>(mode !== 'guided');
  const [player2Name, setPlayer2Name] = useState('Jogador 2');
  const [autoRotate2P, setAutoRotate2P] = useState(false);

  const visibleList = useMemo(() => {
    if (mode === 'learning') {
      // No Modo Aprendizado, sempre jogamos contra jogadores de nível muito próximo ao nosso!
      return closestOpponents;
    }
    return aiPlayers.filter((p) => {
      if (selectedTier !== 'all' && p.tier !== selectedTier) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.country.toLowerCase().includes(q) ||
          String(p.rating).includes(q)
        );
      }
      return true;
    });
  }, [aiPlayers, closestOpponents, mode, search, selectedTier]);

  const ratingPreview = useMemo(() => {
    return previewFideRatingOutcomes({
      playerRating: userRating,
      opponentRating: selectedAI.rating,
      ratedGamesPlayed: user.ratedGamesPlayed,
      everReached2400: user.everReached2400,
    });
  }, [selectedAI.rating, user.everReached2400, user.ratedGamesPlayed, userRating]);

  const handleLaunch = () => {
    sfx.playMenuSelect();
    const resolvedColor: 'w' | 'b' =
      colorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice;

    if (mode === 'two_players') {
      onStartMatch({
        mode: 'two_players',
        opponent: null,
        playerColor: 'w',
        timeControl: selectedTC,
        rated: false,
        secondPlayerName: player2Name.trim() || 'Jogador 2',
        autoRotate2P,
      });
      return;
    }

    onStartMatch({
      mode,
      opponent: selectedAI,
      playerColor: resolvedColor,
      timeControl: selectedTC,
      rated,
    });
  };

  const modeHeader = {
    vs_ai: {
      title: 'SELEÇÃO DE ADVERSÁRIO (99 JOGADORES)',
      subtitle: 'Escolha seu oponente entre Iniciantes, Intermediários, Mestres e Grandes Mestres',
    },
    learning: {
      title: 'MODO APRENDIZADO — PAREAMENTO EQUILIBRADO',
      subtitle:
        'Rivais selecionados com rating muito próximo ao seu. Ao final, receba a Revisão Completa estilo Chess.com!',
    },
    guided: {
      title: 'PARTIDA GUIADA — ASSISTENTE AO VIVO (1 A 10)',
      subtitle:
        'Após cada lance seu, o treinador dará uma nota de 1 a 10 e mostrará no tabuleiro caso exista uma jogada melhor.',
    },
    two_players: {
      title: 'DUELO DE 2 JOGADORES (MESMA TELA)',
      subtitle: 'Configure os nomes e o relógio oficial para jogar com um amigo presencialmente.',
    },
  }[mode];

  return (
    <div className="min-h-screen arcade-grid-bg px-4 py-5 sm:px-8 flex flex-col">
      <div className="max-w-6xl w-full mx-auto flex-1 flex flex-col">
        {/* Topo */}
        <div className="flex items-center justify-between gap-4 mb-6">
          <button
            onClick={() => {
              sfx.playMenuSelect();
              onBack();
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-semibold text-slate-200 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Menu Principal</span>
          </button>
          <div className="text-right">
            <h2 className="font-game text-xl sm:text-2xl font-extrabold text-amber-300">
              {modeHeader.title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">{modeHeader.subtitle}</p>
          </div>
        </div>

        {mode === 'two_players' ? (
          /* Configuração limpa para 2 Jogadores */
          <div className="max-w-xl w-full mx-auto my-auto bg-slate-900/90 border-2 border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                  Peças Brancas
                </label>
                <input
                  type="text"
                  value={user.name}
                  disabled
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800/70 border border-slate-700 text-white font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                  Peças Pretas
                </label>
                <input
                  type="text"
                  value={player2Name}
                  onChange={(e) => setPlayer2Name(e.target.value)}
                  placeholder="Nome do Jogador 2"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-amber-400 outline-none text-white font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-400 mb-2">
                Controle de Tempo Oficial FIDE
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {OFFICIAL_TIME_CONTROLS.map((tc) => (
                  <button
                    key={tc.id}
                    onClick={() => setSelectedTC(tc)}
                    className={`px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                      selectedTC.id === tc.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-bold">{tc.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{tc.fideOfficialLabel}</div>
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRotate2P}
                onChange={(e) => setAutoRotate2P(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
              <span className="text-sm text-slate-300">
                Girar tabuleiro automaticamente a cada jogada
              </span>
            </label>

            <button
              onClick={handleLaunch}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-slate-950 font-game font-extrabold text-lg tracking-wider uppercase shadow-lg cursor-pointer transition"
            >
              ⚔️ Iniciar Duelo de 2 Jogadores
            </button>
          </div>
        ) : (
          /* Tela Estilo Videogame: Lista de Oponentes à esquerda + Card "VS" à direita */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
            {/* Grade de Seleção dos 99 Jogadores */}
            <div className="lg:col-span-7 bg-slate-900/85 border border-slate-800 rounded-2xl p-4 flex flex-col max-h-[76vh]">
              {mode !== 'learning' ? (
                <div className="space-y-3 mb-3">
                  <div className="flex flex-wrap gap-1.5">
                    {TIER_FILTERS.map((tf) => (
                      <button
                        key={tf.id}
                        onClick={() => setSelectedTier(tf.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          selectedTier === tf.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {tf.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar por nome, país ou rating..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 focus:border-amber-400 outline-none text-sm text-slate-200"
                    />
                  </div>
                </div>
              ) : (
                <div className="mb-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Estes são os <strong>6 jogadores mais próximos do seu rating atual ({userRating})</strong> para garantir aprendizado máximo!
                  </span>
                </div>
              )}

              <div className="overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
                {visibleList.map((ai) => {
                  const isSelected = selectedAI.id === ai.id;
                  const tMeta = TIER_METADATA[ai.tier];
                  return (
                    <button
                      key={ai.id}
                      onClick={() => {
                        sfx.playMenuHover();
                        setSelectedAI(ai);
                      }}
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer flex items-center gap-3 ${
                        isSelected
                          ? 'bg-amber-500/15 border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.2)]'
                          : 'bg-slate-950/65 border-slate-800/90 hover:border-slate-600'
                      }`}
                    >
                      <div
                        className={`w-11 h-11 rounded-xl bg-gradient-to-br ${ai.avatarBg} flex items-center justify-center text-xl shrink-0 border border-white/15`}
                      >
                        {ai.avatarIcon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span>{ai.countryFlag}</span>
                          {ai.title !== 'NONE' && (
                            <span className="px-1 py-0.2 text-[10px] font-black rounded bg-amber-400 text-slate-950">
                              {ai.title}
                            </span>
                          )}
                          <span className="font-bold text-sm text-white truncate">{ai.name}</span>
                        </div>
                        <div className="flex items-center justify-between mt-1">
                          <span className="font-game font-bold text-amber-300 text-sm">
                            {ai.rating}
                          </span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded border ${tMeta.badgeClass}`}>
                            {tMeta.label}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Painel Direito: Card "VS" e Configurações da Partida */}
            <div className="lg:col-span-5 bg-slate-900/90 border-2 border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              {/* Confronto VS */}
              <div>
                <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-center flex-1">
                      <div className="text-2xl mb-1">{user.countryFlag}</div>
                      <div className="font-game font-bold text-white text-sm truncate">{user.name}</div>
                      <div className="font-game text-amber-300 font-extrabold text-lg">{userRating}</div>
                    </div>

                    <div className="px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 font-game font-black text-amber-300 text-sm">
                      VS
                    </div>

                    <div className="text-center flex-1">
                      <div className="text-2xl mb-1">
                        {selectedAI.avatarIcon} {selectedAI.countryFlag}
                      </div>
                      <div className="font-game font-bold text-white text-sm truncate">
                        {selectedAI.title !== 'NONE' ? `${selectedAI.title} ` : ''}
                        {selectedAI.name}
                      </div>
                      <div className="font-game text-amber-300 font-extrabold text-lg">
                        {selectedAI.rating}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 italic text-center mt-3 pt-2.5 border-t border-slate-800/80">
                    "{selectedAI.bio}" • Estilo: <strong className="text-slate-200">{selectedAI.style}</strong>
                  </p>
                </div>

                {/* Previsão Oficial de Rating FIDE */}
                <div className="mt-3 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-semibold text-slate-300 flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-amber-400" />
                      Cálculo Oficial FIDE (K={ratingPreview.kFactor} • Exp: {Math.round(ratingPreview.expectedScore * 100)}%)
                    </span>
                    {mode !== 'learning' && (
                      <label className="flex items-center gap-1.5 cursor-pointer text-amber-300 font-semibold">
                        <input
                          type="checkbox"
                          checked={rated}
                          onChange={(e) => setRated(e.target.checked)}
                          className="accent-amber-500"
                        />
                        <span>Valendo Rating</span>
                      </label>
                    )}
                  </div>

                  {rated ? (
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
                        <div className="text-[10px] text-emerald-300 uppercase font-bold">Vitória</div>
                        <div className="font-game font-extrabold text-emerald-400 text-base">
                          {ratingPreview.onWin >= 0 ? `+${ratingPreview.onWin}` : ratingPreview.onWin}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-800/70 border border-slate-700">
                        <div className="text-[10px] text-slate-300 uppercase font-bold">Empate</div>
                        <div className="font-game font-extrabold text-slate-200 text-base">
                          {ratingPreview.onDraw >= 0 ? `+${ratingPreview.onDraw}` : ratingPreview.onDraw}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/25">
                        <div className="text-[10px] text-rose-300 uppercase font-bold">Derrota</div>
                        <div className="font-game font-extrabold text-rose-400 text-base">
                          {ratingPreview.onLoss}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-xs text-slate-400 text-center py-1">
                      Partida Amistosa / Treino Livre (seu Rating FIDE não será alterado).
                    </div>
                  )}
                </div>
              </div>

              {/* Escolha de Peças e Tempo */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-400 mb-1.5">
                    Suas Peças
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'w', label: '♔ Brancas' },
                      { id: 'random', label: '🎲 Aleatório' },
                      { id: 'b', label: '♚ Pretas' },
                    ].map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setColorChoice(c.id as 'w' | 'b' | 'random')}
                        className={`py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          colorChoice === c.id
                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold uppercase text-slate-400 mb-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Cadência de Tempo Oficial</span>
                  </label>
                  <select
                    value={selectedTC.id}
                    onChange={(e) => {
                      const found = OFFICIAL_TIME_CONTROLS.find((t) => t.id === e.target.value);
                      if (found) setSelectedTC(found);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white font-semibold outline-none focus:border-amber-400"
                  >
                    {OFFICIAL_TIME_CONTROLS.map((tc) => (
                      <option key={tc.id} value={tc.id}>
                        {tc.name} — {tc.fideOfficialLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                onClick={handleLaunch}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-game font-extrabold text-lg tracking-wider uppercase shadow-[0_0_25px_rgba(245,158,11,0.35)] flex items-center justify-center gap-2 cursor-pointer transition"
              >
                <Swords className="w-5 h-5" />
                <span>Entrar na Partida</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
