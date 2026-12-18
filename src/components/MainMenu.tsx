import React, { useEffect, useRef, useState } from 'react';
import { Cloud, CloudOff, Lock, Volume2, VolumeX } from 'lucide-react';
import {
  getTierFromRating,
  PLACEMENT_GAMES_REQUIRED,
  TIER_METADATA,
} from '../services/fideRating';
import { sfx } from '../services/soundEffects';
import type { CloudSyncStatus } from '../services/supabaseSync';
import type { ActiveTournament, AIPlayer, UserProfile } from '../types/game';

interface MainMenuProps {
  user: UserProfile;
  aiPlayers: AIPlayer[];
  activeTournament: ActiveTournament | null;
  cloudStatus: CloudSyncStatus;
  keyboardDisabled?: boolean;
  onStartPlacement: () => void;
  onSelectVsAI: () => void;
  onSelectLearningMode: () => void;
  onSelectGuidedMode: () => void;
  onSelectTournaments: () => void;
  onSelectTwoPlayers: () => void;
  onOpenRanking: () => void;
  onOpenProfile: () => void;
  onToggleSound: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  user,
  aiPlayers,
  activeTournament,
  cloudStatus,
  keyboardDisabled = false,
  onStartPlacement,
  onSelectVsAI,
  onSelectLearningMode,
  onSelectGuidedMode,
  onSelectTournaments,
  onSelectTwoPlayers,
  onOpenRanking,
  onOpenProfile,
  onToggleSound,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const isLocked = !user.isCalibrated;
  const placementDone = user.placementGames.length;
  const worldRank =
    user.isCalibrated && user.rating !== null
      ? 1 + aiPlayers.filter((ai) => ai.rating > user.rating!).length
      : null;
  const tierInfo =
    user.isCalibrated && user.rating !== null
      ? TIER_METADATA[getTierFromRating(user.rating)]
      : null;

  const menuItems: Array<{
    id: string;
    label: string;
    hint: string;
    badge?: string;
    locked?: boolean;
    action: () => void;
  }> = [
    ...(isLocked
      ? [
          {
            id: 'placement',
            label: `Avaliação Inicial (${placementDone}/${PLACEMENT_GAMES_REQUIRED})`,
            hint: `Jogue 5 amistosos progressivos (do nível mais fraco ao mais forte) para definir seu Rating FIDE e desbloquear todos os modos.`,
            badge: 'OBRIGATÓRIO',
            locked: false,
            action: onStartPlacement,
          },
        ]
      : []),
    {
      id: 'vs_ai',
      label: 'Contra a Máquina',
      hint: isLocked
        ? `Bloqueado — conclua os ${PLACEMENT_GAMES_REQUIRED} amistosos de avaliação para liberar.`
        : 'Partida direta contra qualquer um dos 99 jogadores (Iniciantes, Médios, Mestres e GMs).',
      locked: isLocked,
      action: onSelectVsAI,
    },
    {
      id: 'learning',
      label: 'Modo Aprendizado',
      hint: isLocked
        ? `Bloqueado — precisamos definir seu nível antes de emparelhar rivais equivalentes.`
        : 'Jogue contra rivais do seu nível exato e receba a Revisão Completa estilo Chess.com ao final.',
      locked: isLocked,
      action: onSelectLearningMode,
    },
    {
      id: 'guided',
      label: 'Partida Guiada',
      hint: isLocked
        ? `Bloqueado — conclua os ${PLACEMENT_GAMES_REQUIRED} amistosos de avaliação para liberar.`
        : 'Treinador ao vivo dá nota de 1 a 10 após cada jogada sua e mostra qual lance seria melhor.',
      locked: isLocked,
      action: onSelectGuidedMode,
    },
    {
      id: 'tournaments',
      label: activeTournament ? 'Continuar Campeonato' : 'Campeonatos Oficiais',
      hint: isLocked
        ? `Bloqueado — conclua os ${PLACEMENT_GAMES_REQUIRED} amistosos de avaliação para liberar.`
        : activeTournament
        ? `Em andamento: ${activeTournament.template.realName} (Rodada ${activeTournament.currentRound}).`
        : 'Competições reais FIDE para todos os níveis com regras profissionais (Com ou Sem Tempo).',
      badge: !isLocked && activeTournament ? 'ATIVO' : undefined,
      locked: isLocked,
      action: onSelectTournaments,
    },
    {
      id: 'two_players',
      label: 'Dois Jogadores',
      hint: isLocked
        ? `Bloqueado — conclua os ${PLACEMENT_GAMES_REQUIRED} amistosos de avaliação para liberar.`
        : 'Duelo presencial para 2 jogadores na mesma tela com ou sem relógio oficial.',
      locked: isLocked,
      action: onSelectTwoPlayers,
    },
    {
      id: 'leaderboards',
      label: 'Ranking Mundial',
      hint: isLocked
        ? `Bloqueado — conclua os ${PLACEMENT_GAMES_REQUIRED} amistosos para entrar no Top 100.`
        : `Confira a lista oficial dos 100 Enxadristas. Sua posição atual: #${worldRank} de 100.`,
      locked: isLocked,
      action: onOpenRanking,
    },
    {
      id: 'profile',
      label: 'Perfil & Carreira',
      hint: isLocked
        ? `Bloqueado — conclua os ${PLACEMENT_GAMES_REQUIRED} amistosos de avaliação para liberar.`
        : `Carteira FIDE, histórico de partidas com revisão, troféus (${user.trophies.length}) e exportação de dados.`,
      locked: isLocked,
      action: onOpenProfile,
    },
  ];

  // Navegação estilo Console PS5 pelo teclado (Setas + Enter + Atalhos)
  useEffect(() => {
    if (keyboardDisabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        e.preventDefault();
        if (isLocked) return;
        sfx.playMenuHover();
        setSelectedIndex((prev) => (prev + 1) % menuItems.length);
      } else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        if (isLocked) return;
        sfx.playMenuHover();
        setSelectedIndex((prev) => (prev - 1 + menuItems.length) % menuItems.length);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const item = isLocked ? menuItems[0] : menuItems[selectedIndex];
        if (item && !item.locked) {
          sfx.playMenuSelect();
          item.action();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Fundo animado cinematográfico estilo PS5 + Referência (Feixes de luz volumétricos, silhuetas e peças flutuantes brilhantes)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const pieces = ['♔', '♕', '♘', '♗', '♖', '♙'];
    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      size: i % 4 === 0 ? 22 + Math.random() * 16 : 2 + Math.random() * 3.5,
      isPiece: i % 4 === 0,
      glyph: pieces[i % pieces.length],
      speedY: -0.00018 - Math.random() * 0.00025,
      driftX: (Math.random() - 0.5) * 0.0002,
      hue: i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#fbbf24' : '#2dd4bf',
      phase: Math.random() * Math.PI * 2,
    }));

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const render = (time: number) => {
      const w = canvas.width;
      const h = canvas.height;

      // 1. Céu atmosférico profundo azul-petróleo / PS5 midnight
      const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.08, 20, w * 0.5, h * 0.55, Math.max(w, h) * 0.85);
      bgGrad.addColorStop(0, '#114b5f');
      bgGrad.addColorStop(0.45, '#0a2239');
      bgGrad.addColorStop(0.8, '#06101e');
      bgGrad.addColorStop(1, '#030710');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Feixes de Luz Volumétricos (God Rays do topo central, como na referência)
      ctx.save();
      for (let i = -2; i <= 2; i++) {
        const sway = Math.sin(time * 0.0004 + i) * 35;
        const rayGrad = ctx.createLinearGradient(w * 0.5, 0, w * 0.5 + i * 210 + sway, h * 0.92);
        rayGrad.addColorStop(0, 'rgba(56, 189, 248, 0.13)');
        rayGrad.addColorStop(0.6, 'rgba(20, 184, 166, 0.04)');
        rayGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(w * 0.5 - 55, -20);
        ctx.lineTo(w * 0.5 + 55, -20);
        ctx.lineTo(w * 0.5 + i * 260 + 180 + sway, h);
        ctx.lineTo(w * 0.5 + i * 260 - 180 + sway, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. Grade de tabuleiro em perspectiva sutil no horizonte inferior
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
      ctx.lineWidth = 1;
      for (let k = -8; k <= 8; k++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + k * 45, h * 0.68);
        ctx.lineTo(w * 0.5 + k * 170, h);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Partículas luminosas e Ícones de Xadrez com olhos/brilho neon flutuando nas laterais
      for (const p of particles) {
        p.y += p.speedY;
        p.x += p.driftX + Math.sin(time * 0.001 + p.phase) * 0.00012;
        if (p.y < -0.05) p.y = 1.05;
        if (p.x < -0.05) p.x = 1.05;
        if (p.x > 1.05) p.x = -0.05;

        // Evitar poluir o centro exato onde fica a caixa do menu
        const px = p.x * w;
        const py = p.y * h;
        const pulse = 0.45 + 0.35 * Math.sin(time * 0.002 + p.phase);

        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.shadowColor = p.hue;
        ctx.shadowBlur = 16;
        ctx.fillStyle = p.hue;

        if (p.isPiece) {
          ctx.font = `${Math.round(p.size)}px serif`;
          ctx.fillText(p.glyph, px, py);
        } else {
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. Vinheta escura cinematográfica nas bordas (silhueta de moldura PS5/Arcade)
      const vignette = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(2,5,12,0.86)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const activeItem = menuItems[selectedIndex] ?? menuItems[0];

  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between select-none">
      {/* Canvas Cinematográfico de Fundo */}
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full pointer-events-none z-0" />

      {/* Barra Superior Minimalista Estilo PSN / PS5 */}
      <header className="relative z-10 w-full px-5 pt-4 flex items-center justify-between">
        {/* Indicador de Rating FIDE e Troféus */}
        <div className="hidden sm:flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-slate-950/65 backdrop-blur-md border border-cyan-400/20 text-xs text-slate-300 shadow-lg">
          <span
            className={`w-2 h-2 rounded-full animate-pulse ${
              isLocked ? 'bg-amber-400' : 'bg-cyan-400'
            }`}
          />
          {isLocked ? (
            <span>
              Rating: <strong className="text-amber-300">Em avaliação ({placementDone}/{PLACEMENT_GAMES_REQUIRED})</strong>
            </span>
          ) : (
            <span>
              Rating FIDE: <strong className="text-white">{user.rating}</strong>
            </span>
          )}
          <span className="text-slate-600">|</span>
          <span className="text-amber-300 font-semibold">🏆 {user.trophies.length}</span>
          <span className="text-slate-600">|</span>
          <span
            title={
              cloudStatus === 'connected'
                ? 'Sincronizado com Supabase PostgreSQL'
                : 'Salvando localmente (configure .env para ativar Supabase)'
            }
            className="flex items-center gap-1 text-[11px] text-slate-400"
          >
            {cloudStatus === 'connected' ? (
              <>
                <Cloud className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Nuvem</span>
              </>
            ) : (
              <>
                <CloudOff className="w-3.5 h-3.5 text-slate-500" />
                <span>Local</span>
              </>
            )}
          </span>
        </div>

        {/* PSN Player Card Compacto */}
        <div className="ml-auto flex items-center gap-2">
          <button
            disabled={isLocked}
            onClick={() => {
              if (isLocked) return;
              sfx.playMenuSelect();
              onOpenProfile();
            }}
            className={`flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-slate-950/70 backdrop-blur-md border border-slate-700/80 transition shadow-lg ${
              isLocked
                ? 'opacity-70 cursor-not-allowed'
                : 'hover:bg-slate-900/90 hover:border-cyan-400/60 cursor-pointer'
            }`}
          >
            <span className="text-base">{user.countryFlag}</span>
            {user.title !== 'NONE' && (
              <span className="px-1.5 py-0.2 rounded bg-amber-400 text-slate-950 font-black text-[10px]">
                {user.title}
              </span>
            )}
            <span className="font-game font-bold text-xs sm:text-sm text-white">{user.name}</span>
            {tierInfo ? (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 font-bold">
                {tierInfo.label}
              </span>
            ) : (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/30 font-bold">
                Sem Nível
              </span>
            )}
          </button>

          <button
            onClick={onToggleSound}
            title={user.soundEnabled ? 'Áudio Ligado' : 'Áudio Desligado'}
            className="p-2 rounded-full bg-slate-950/70 hover:bg-slate-900 backdrop-blur-md border border-slate-700/80 text-slate-300 cursor-pointer"
          >
            {user.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-cyan-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>
        </div>
      </header>

      {/* CENTRO DA TELA: LOGO DRAMÁTICO + CAIXA DE MENU CENTRALIZADA (ESTILO REFERÊNCIA + PS5) */}
      <main className="relative z-10 my-auto flex flex-col items-center justify-center px-4 py-4">
        {/* Logo Estilo Console com Olhos/Coroa Luminosos */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center mb-1">
            <div className="relative px-4 py-1 rounded-2xl bg-slate-950/50 border border-cyan-400/25 shadow-[0_0_30px_rgba(56,189,248,0.25)]">
              <span className="text-2xl sm:text-3xl drop-shadow-[0_0_12px_rgba(251,191,36,0.9)]">
                ♔
              </span>
            </div>
          </div>
          <h1 className="font-game font-black tracking-[0.14em] uppercase leading-none">
            <span className="block text-3xl sm:text-5xl text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.9)]">
              GRANDMASTER
            </span>
            <span className="block text-2xl sm:text-4xl text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-white to-amber-300 tracking-[0.28em] mt-1 drop-shadow-[0_0_20px_rgba(56,189,248,0.45)]">
              ARENA
            </span>
          </h1>
        </div>

        {/* Moldura Central Metálica/Glass PS5 (inspirada diretamente no layout da imagem enviada!) */}
        <div className="relative w-full max-w-[420px] rounded-2xl p-[2px] bg-gradient-to-b from-cyan-400/45 via-slate-700/50 to-cyan-500/35 shadow-[0_20px_65px_rgba(0,0,0,0.85),0_0_40px_rgba(14,165,233,0.18)]">
          {/* Detalhes chanfrados estilo console nas laterais */}
          <div className="rounded-2xl bg-gradient-to-b from-[#132030]/95 via-[#0b1320]/95 to-[#080e18]/98 backdrop-blur-xl px-5 py-5 border border-white/5">
            {/* Sub-barra sutil no topo da caixa */}
            <div className="text-center pb-3 mb-3 border-b border-cyan-400/15">
              <span className="font-game text-[11px] uppercase tracking-[0.25em] text-cyan-300/80 font-bold">
                {isLocked
                  ? `Complete ${PLACEMENT_GAMES_REQUIRED - placementDone} amistoso(s) para liberar`
                  : 'Selecione o Modo'}
              </span>
            </div>

            {/* Botões Horizontais Centralizados Estilo Console */}
            <div className="flex flex-col gap-2">
              {menuItems.map((item, index) => {
                const isFocused = !item.locked && (isLocked ? index === 0 : selectedIndex === index);
                return (
                  <button
                    key={item.id}
                    disabled={item.locked}
                    onMouseEnter={() => {
                      if (!item.locked && selectedIndex !== index) {
                        sfx.playMenuHover();
                        setSelectedIndex(index);
                      }
                    }}
                    onClick={() => {
                      if (item.locked) return;
                      sfx.playMenuSelect();
                      item.action();
                    }}
                    className={`group relative w-full py-2.5 px-4 rounded-xl font-game text-sm sm:text-base font-bold tracking-wider transition-all duration-150 flex items-center justify-center overflow-hidden ${
                      item.locked
                        ? 'bg-slate-950/60 text-slate-500 border border-slate-800/70 opacity-55 cursor-not-allowed'
                        : isFocused
                        ? 'bg-gradient-to-r from-cyan-950/90 via-sky-800/75 to-cyan-950/90 text-white border border-cyan-300/90 shadow-[0_0_22px_rgba(56,189,248,0.45),inset_0_1px_0_rgba(255,255,255,0.35)] scale-[1.025] cursor-pointer'
                        : 'bg-gradient-to-b from-[#182232]/90 to-[#0d1420]/95 text-slate-300 border border-slate-700/70 hover:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] cursor-pointer'
                    }`}
                  >
                    {/* Reflexo superior glossy estilo barra de videogame */}
                    <span className="pointer-events-none absolute inset-x-2 top-0 h-[42%] rounded-t-lg bg-gradient-to-b from-white/12 to-transparent" />

                    {/* Indicadores laterais PS5 quando focado ou cadeado quando bloqueado */}
                    {item.locked ? (
                      <Lock className="w-3.5 h-3.5 absolute left-3 text-slate-500" />
                    ) : (
                      isFocused && (
                        <span className="absolute left-3 text-cyan-300 text-xs animate-pulse">▶</span>
                      )
                    )}

                    <span className="relative z-10">{item.label}</span>

                    {item.badge && !item.locked && (
                      <span
                        className={`absolute right-2.5 text-[9px] px-1.5 py-0.5 rounded font-extrabold tracking-normal ${
                          isFocused
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Descrição Dinâmica PS5 do Item Selecionado */}
        <div className="mt-4 max-w-md text-center min-h-[40px] px-4">
          <p className="text-xs sm:text-sm text-cyan-100/80 font-medium drop-shadow">
            {activeItem.hint}
          </p>
        </div>
      </main>

      {/* Barra Inferior de Comandos Estilo DualSense PS5 */}
      <footer className="relative z-10 w-full px-6 pb-4 flex items-center justify-center">
        <div className="flex flex-wrap items-center justify-center gap-5 px-5 py-2 rounded-full bg-slate-950/70 backdrop-blur-md border border-slate-800/90 text-xs text-slate-300 shadow-xl">
          <span className="flex items-center gap-1.5">
            <kbd className="w-5 h-5 rounded-full bg-sky-500/25 border border-sky-400 text-sky-300 font-bold flex items-center justify-center text-[10px]">
              ✕
            </kbd>
            <span>Confirmar / Enter</span>
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="px-1.5 h-5 rounded bg-slate-800 border border-slate-600 text-slate-200 font-bold flex items-center justify-center text-[10px]">
              ↑↓
            </kbd>
            <span>Navegar</span>
          </span>
          <button
            disabled={isLocked}
            onClick={() => !isLocked && onOpenRanking()}
            className={`flex items-center gap-1.5 transition ${
              isLocked ? 'opacity-45 cursor-not-allowed' : 'hover:text-cyan-300 cursor-pointer'
            }`}
          >
            <kbd className="w-5 h-5 rounded-full bg-pink-500/20 border border-pink-400 text-pink-300 font-bold flex items-center justify-center text-[10px]">
              □
            </kbd>
            <span>{isLocked ? 'Top 100 (Bloqueado)' : `Top 100 (#${worldRank})`}</span>
          </button>
          <button
            disabled={isLocked}
            onClick={() => !isLocked && onOpenProfile()}
            className={`flex items-center gap-1.5 transition ${
              isLocked ? 'opacity-45 cursor-not-allowed' : 'hover:text-amber-300 cursor-pointer'
            }`}
          >
            <kbd className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 font-bold flex items-center justify-center text-[10px]">
              △
            </kbd>
            <span>{isLocked ? 'Carreira (Bloqueado)' : `Carreira & Troféus (${user.trophies.length})`}</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
