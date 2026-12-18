import { OFFICIAL_TIME_CONTROLS, UNTIMED_CONTROL } from '../data/timeControls';
import type {
  ActiveTournament,
  AIPlayer,
  TournamentParticipant,
  TournamentPairing,
  TournamentTemplate,
  UserProfile,
} from '../types/game';
import { getOfficialFideExpectedScore } from './fideRating';

const findTC = (id: string) =>
  OFFICIAL_TIME_CONTROLS.find((t) => t.id === id) ?? OFFICIAL_TIME_CONTROLS[6];

export const OFFICIAL_TOURNAMENTS: TournamentTemplate[] = [
  {
    id: 'fenaj_sub950',
    realName: 'Festival Nacional da Juventude & Iniciantes (FENAJ)',
    subtitle: 'Circuito Oficial CBX • Divisão de Base',
    location: 'Natal, Brasil 🇧🇷',
    format: 'swiss',
    recommendedTierLabel: 'Iniciantes (400 – 950)',
    minRating: 400,
    maxRating: 950,
    totalParticipants: 16,
    totalRounds: 5,
    officialTimeControl: findTC('rapid_15_10_fide'),
    rulesSummary: [
      'Sistema Suíço Oficial FIDE em 5 rodadas (ninguém é eliminado).',
      'Pontuação FIDE: Vitória = 1.0 pt | Empate = 0.5 pt | Derrota = 0.0 pt.',
      'Critérios de Desempate FIDE: 1º Confronto Direto, 2º Buchholz Total, 3º Sonneborn-Berger, 4º Nº de Vitórias.',
      'Cadência Oficial (Com Tempo): 15 minutos + 10 segundos de acréscimo Fischer por lance.',
    ],
    badgeColor: 'from-emerald-500 to-teal-700',
    trophyIcon: '🥉',
  },
  {
    id: 'floripa_open_amador',
    realName: 'Floripa Chess Open — Divisão Aspirantes',
    subtitle: 'O Maior Aberto de Verão da América do Sul',
    location: 'Florianópolis, Brasil 🇧🇷',
    format: 'swiss',
    recommendedTierLabel: 'Pouca Experiência (900 – 1300)',
    minRating: 880,
    maxRating: 1320,
    totalParticipants: 16,
    totalRounds: 5,
    officialTimeControl: findTC('rapid_15_10_fide'),
    rulesSummary: [
      'Sistema Suíço Oficial FIDE em 5 rodadas com equilíbrio automático de cores.',
      'Emparelhamento entre jogadores da mesma faixa de pontuação a cada rodada.',
      'Desempates Oficiais: Confronto Direto, Buchholz, Sonneborn-Berger e Vitórias.',
      'Cadência Oficial (Com Tempo): Rápido FIDE 15 min + 10s por lance.',
    ],
    badgeColor: 'from-cyan-500 to-sky-700',
    trophyIcon: '🏅',
  },
  {
    id: 'aberto_do_brasil',
    realName: 'Aberto do Brasil — Memorial Bobby Fischer',
    subtitle: 'Etapa Clássica classificatória do Circuito Nacional',
    location: 'São Paulo, Brasil 🇧🇷',
    format: 'swiss',
    recommendedTierLabel: 'Nível Médio (1250 – 1650)',
    minRating: 1240,
    maxRating: 1660,
    totalParticipants: 16,
    totalRounds: 5,
    officialTimeControl: findTC('rapid_25_10_fide'),
    rulesSummary: [
      'Sistema Suíço Oficial FIDE em 5 rodadas valendo Rating FIDE.',
      'Proibida repetição de confrontos entre os mesmos jogadores.',
      'Desempates Oficiais FIDE: Confronto Direto, Buchholz, Sonneborn-Berger e Nº de Vitórias.',
      'Cadência Oficial (Com Tempo): 25 minutos + 10 segundos de incremento por lance.',
    ],
    badgeColor: 'from-blue-500 to-indigo-800',
    trophyIcon: '🏆',
  },
  {
    id: 'reykjavik_open',
    realName: 'Reykjavik Open — International Chess Festival',
    subtitle: 'Tradicional Aberto Internacional na terra do Match do Século',
    location: 'Reykjavik, Islândia 🇮🇸',
    format: 'swiss',
    recommendedTierLabel: 'Jogadores Bons (1600 – 2050)',
    minRating: 1580,
    maxRating: 2060,
    totalParticipants: 16,
    totalRounds: 7,
    officialTimeControl: findTC('classical_90_30_fide'),
    rulesSummary: [
      'Sistema Suíço Internacional FIDE em 7 rodadas.',
      'Desempates Oficiais FIDE: Confronto Direto, Buchholz, Sonneborn-Berger e Vitórias.',
      'Cadência Clássica Standard FIDE (Com Tempo): 90 minutos + 30 segundos por lance desde o lance 1.',
    ],
    badgeColor: 'from-indigo-500 to-violet-800',
    trophyIcon: '🏆',
  },
  {
    id: 'tata_steel_challengers',
    realName: 'Tata Steel Chess — Torneio Challengers',
    subtitle: 'O "Wimbledon do Xadrez" • Porta de entrada para a elite',
    location: 'Wijk aan Zee, Países Baixos 🇳🇱',
    format: 'round_robin',
    recommendedTierLabel: 'Muito Bons / Mestres (2000 – 2450)',
    minRating: 1990,
    maxRating: 2460,
    totalParticipants: 8,
    totalRounds: 7,
    officialTimeControl: findTC('classical_90_30_fide'),
    rulesSummary: [
      'Sistema Schuring / Round-Robin Oficial (Tabelas de Berger): todos os 8 mestres se enfrentam.',
      '7 rodadas com alternância rigorosa entre peças Brancas e Pretas.',
      'Desempate Oficial de Wijk aan Zee: 1º Confronto Direto, 2º Sonneborn-Berger (SB), 3º Nº de Vitórias.',
      'Cadência Clássica Standard FIDE (Com Tempo): 90 minutos + 30 segundos por lance.',
    ],
    badgeColor: 'from-purple-500 to-fuchsia-800',
    trophyIcon: '👑',
  },
  {
    id: 'fide_world_blitz',
    realName: 'FIDE World Blitz Championship',
    subtitle: 'Campeonato Mundial Oficial de Blitz Aberto a Todos os Níveis',
    location: 'Samarcanda / Nova York 🌍',
    format: 'swiss',
    recommendedTierLabel: 'Todos os Níveis (Aberto Geral)',
    minRating: 400,
    maxRating: 9999,
    totalParticipants: 16,
    totalRounds: 7,
    officialTimeControl: findTC('blitz_3_2_fide'),
    rulesSummary: [
      'Aberto a jogadores de qualquer rating (emparelhamento adaptativo + elite).',
      'Sistema Suíço FIDE em 7 rodadas intensas.',
      'Cadência Oficial Mundial de Blitz da FIDE (Com Tempo): 3 minutos + 2 segundos de incremento por lance.',
    ],
    badgeColor: 'from-rose-500 to-orange-700',
    trophyIcon: '⚡',
  },
  {
    id: 'fide_world_cup',
    realName: 'Copa do Mundo da FIDE (FIDE World Cup)',
    subtitle: 'Mata-Mata Oficial em Matches de 2 Partidas + Tiebreak Blitz',
    location: 'Baku, Azerbaijão 🇦🇿',
    format: 'knockout',
    recommendedTierLabel: 'Todos os Níveis (Chave Adaptada ao seu Nível)',
    minRating: 400,
    maxRating: 9999,
    totalParticipants: 8,
    totalRounds: 3, // Quartas, Semifinal e Grande Final (cada fase com mini-match oficial de 2 jogos + tiebreak!)
    officialTimeControl: findTC('rapid_25_10_fide'),
    tiebreakTimeControl: findTC('blitz_3_2_fide'),
    rulesSummary: [
      'Regulamento Oficial da Copa do Mundo FIDE (Eliminatória Direta): Quartas, Semifinal e Final.',
      'Cada fase é disputada em um Match de 2 partidas (uma de Brancas, uma de Pretas).',
      'Quem alcançar 1.5 ou 2.0 pontos avança de fase.',
      'Empate em 1–1 leva ao Tiebreak Oficial de Blitz FIDE (3 min + 2s)!',
    ],
    badgeColor: 'from-sky-500 to-amber-600',
    trophyIcon: '🌍',
  },
  {
    id: 'fide_candidates',
    realName: 'Torneio de Candidatos da FIDE (Candidates)',
    subtitle: 'A Competição Suprema entre os Maiores Grandes Mestres do Planeta',
    location: 'Toronto / Madri 👑',
    format: 'round_robin',
    recommendedTierLabel: 'Grande Mestre / Elite (2450 – 2850)',
    minRating: 2450,
    maxRating: 9999,
    totalParticipants: 8,
    totalRounds: 7,
    officialTimeControl: findTC('classical_90_30_fide'),
    rulesSummary: [
      'Enfrente os 7 maiores Super Grandes Mestres (2720 a 2848 FIDE) no formato oficial Round-Robin.',
      'Critérios Oficiais FIDE Candidates: 1º Pontos, 2º Confronto Direto, 3º Sonneborn-Berger, 4º Total de Vitórias.',
      'Cadência Clássica Oficial FIDE (Com Tempo): 90 minutos + 30 segundos por lance.',
    ],
    badgeColor: 'from-amber-400 via-amber-600 to-red-800',
    trophyIcon: '👑',
  },
];

export interface StandingsRow {
  participant: TournamentParticipant;
  rank: number;
  buchholz: number;
  sonnebornBerger: number;
}

export function computeOfficialStandings(tournament: ActiveTournament): StandingsRow[] {
  const byId = new Map<string, TournamentParticipant>();
  tournament.participants.forEach((p) => byId.set(p.id, p));

  const rows: StandingsRow[] = tournament.participants.map((p) => {
    let buchholz = 0;
    let sb = 0;

    for (const oppId of p.opponentsPlayed) {
      const opp = byId.get(oppId);
      if (!opp) continue;
      buchholz += opp.points;
    }

    for (const [oppId, scoreAgainst] of Object.entries(p.resultsByOpponent)) {
      const opp = byId.get(oppId);
      if (!opp) continue;
      // Sonneborn-Berger: soma dos pontos dos oponentes que você venceu + metade dos que empatou
      sb += scoreAgainst * opp.points;
    }

    return {
      participant: p,
      rank: 0,
      buchholz: Number(buchholz.toFixed(2)),
      sonnebornBerger: Number(sb.toFixed(2)),
    };
  });

  rows.sort((a, b) => {
    // 1. Pontos Totais
    if (b.participant.points !== a.participant.points) {
      return b.participant.points - a.participant.points;
    }
    // 2. Confronto Direto
    const directA = a.participant.resultsByOpponent[b.participant.id];
    const directB = b.participant.resultsByOpponent[a.participant.id];
    if (directA !== undefined && directB !== undefined && directA !== directB) {
      return directB - directA;
    }
    // 3. No Round-Robin prioriza Sonneborn-Berger; no Suíço prioriza Buchholz
    if (tournament.template.format === 'round_robin') {
      if (b.sonnebornBerger !== a.sonnebornBerger) return b.sonnebornBerger - a.sonnebornBerger;
      if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
    } else {
      if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
      if (b.sonnebornBerger !== a.sonnebornBerger) return b.sonnebornBerger - a.sonnebornBerger;
    }
    // 4. Número de Vitórias
    if (b.participant.wins !== a.participant.wins) {
      return b.participant.wins - a.participant.wins;
    }
    // 5. Rating inicial como desempate técnico final
    return b.participant.rating - a.participant.rating;
  });

  rows.forEach((r, idx) => {
    r.rank = idx + 1;
  });
  return rows;
}

/**
 * Seleciona os oponentes de IA ideais para a competição escolhida.
 */
function pickTournamentField(
  template: TournamentTemplate,
  user: UserProfile,
  allAIs: AIPlayer[]
): TournamentParticipant[] {
  const neededAIs = template.totalParticipants - 1;
  const userRating = user.rating ?? 400;
  let pool: AIPlayer[];

  if (template.id === 'fide_candidates') {
    // Os 7 maiores Super GMs do mundo!
    pool = [...allAIs].sort((a, b) => b.rating - a.rating).slice(0, neededAIs);
  } else if (template.id === 'fide_world_cup') {
    // Chave competitiva próxima ao nível do usuário (+ desafios ligeiramente acima)
    pool = [...allAIs]
      .sort((a, b) => Math.abs(a.rating - (userRating + 45)) - Math.abs(b.rating - (userRating + 45)))
      .slice(0, neededAIs);
  } else if (template.maxRating >= 9000) {
    // Aberto geral: mistura equilibrada próxima ao jogador e representantes das faixas superiores
    pool = [...allAIs]
      .sort((a, b) => Math.abs(a.rating - (userRating + 60)) - Math.abs(b.rating - (userRating + 60)))
      .slice(0, neededAIs);
  } else {
    const inRange = allAIs.filter(
      (ai) => ai.rating >= template.minRating && ai.rating <= template.maxRating
    );
    if (inRange.length >= neededAIs) {
      // Espalhar uniformemente pela faixa do torneio
      const sorted = [...inRange].sort((a, b) => b.rating - a.rating);
      pool = sorted.slice(0, neededAIs);
    } else {
      const targetMid = (template.minRating + template.maxRating) / 2;
      pool = [...allAIs]
        .sort((a, b) => Math.abs(a.rating - targetMid) - Math.abs(b.rating - targetMid))
        .slice(0, neededAIs);
    }
  }

  const userParticipant: TournamentParticipant = {
    id: 'USER',
    isUser: true,
    name: user.name,
    countryFlag: user.countryFlag,
    title: user.title,
    rating: userRating,
    points: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    gamesWithWhite: 0,
    gamesWithBlack: 0,
    opponentsPlayed: [],
    resultsByOpponent: {},
  };

  const aiParticipants: TournamentParticipant[] = pool.map((ai) => ({
    id: ai.id,
    isUser: false,
    name: ai.name,
    countryFlag: ai.countryFlag,
    title: ai.title,
    rating: ai.rating,
    points: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    gamesWithWhite: 0,
    gamesWithBlack: 0,
    opponentsPlayed: [],
    resultsByOpponent: {},
  }));

  return [userParticipant, ...aiParticipants].sort((a, b) => b.rating - a.rating);
}

/**
 * Gera todas as rodadas de um Round-Robin usando Tabelas Oficiais de Berger (rotação circular).
 */
function generateBergerRoundRobinSchedule(participants: TournamentParticipant[]): TournamentPairing[][] {
  const n = participants.length; // par (8)
  const ids = participants.map((p) => p.id);
  const rounds: TournamentPairing[][] = [];

  const fixed = ids[0];
  let rotating = ids.slice(1);

  for (let r = 0; r < n - 1; r++) {
    const roundNumber = r + 1;
    const currentOrder = [fixed, ...rotating];
    const pairings: TournamentPairing[] = [];

    for (let i = 0; i < n / 2; i++) {
      const pA = currentOrder[i];
      const pB = currentOrder[n - 1 - i];
      const swapColors = (r + i) % 2 === 1;
      pairings.push({
        id: `rr_r${roundNumber}_m${i + 1}`,
        roundNumber,
        whiteId: swapColors ? pB : pA,
        blackId: swapColors ? pA : pB,
        result: null,
      });
    }

    rounds.push(pairings);
    // Rotacionar no sentido horário mantendo o índice 0 fixo
    rotating = [rotating[rotating.length - 1], ...rotating.slice(0, rotating.length - 1)];
  }

  return rounds;
}

/**
 * Gera o emparelhamento de uma rodada do Sistema Suíço FIDE.
 */
function generateSwissRoundPairings(
  participants: TournamentParticipant[],
  roundNumber: number
): TournamentPairing[] {
  // Ordenar por pontos (desc) e rating (desc)
  const sorted = [...participants].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    return b.rating - a.rating;
  });

  const unpaired = new Set(sorted.map((p) => p.id));
  const pairings: TournamentPairing[] = [];
  let matchIdx = 1;

  // Na 1ª rodada, regra oficial FIDE Suíço: metade superior enfrenta metade inferior!
  if (roundNumber === 1) {
    const half = sorted.length / 2;
    for (let i = 0; i < half; i++) {
      const top = sorted[i];
      const bottom = sorted[i + half];
      const topPlaysWhite = i % 2 === 0;
      pairings.push({
        id: `sw_r1_m${i + 1}`,
        roundNumber: 1,
        whiteId: topPlaysWhite ? top.id : bottom.id,
        blackId: topPlaysWhite ? bottom.id : top.id,
        result: null,
      });
    }
    return pairings;
  }

  for (let i = 0; i < sorted.length; i++) {
    const p1 = sorted[i];
    if (!unpaired.has(p1.id)) continue;
    unpaired.delete(p1.id);

    // Buscar melhor adversário ainda não enfrentado
    let chosen: TournamentParticipant | null = null;
    for (let j = i + 1; j < sorted.length; j++) {
      const candidate = sorted[j];
      if (!unpaired.has(candidate.id)) continue;
      if (!p1.opponentsPlayed.includes(candidate.id)) {
        chosen = candidate;
        break;
      }
    }
    // Fallback raro se todos já se enfrentaram
    if (!chosen) {
      for (let j = i + 1; j < sorted.length; j++) {
        if (unpaired.has(sorted[j].id)) {
          chosen = sorted[j];
          break;
        }
      }
    }

    if (chosen) {
      unpaired.delete(chosen.id);
      // Equilibrar cores (quem tem saldo menor de Brancas joga de Brancas)
      const p1WhiteDiff = p1.gamesWithWhite - p1.gamesWithBlack;
      const chosenWhiteDiff = chosen.gamesWithWhite - chosen.gamesWithBlack;
      const p1GetsWhite = p1WhiteDiff <= chosenWhiteDiff;

      pairings.push({
        id: `sw_r${roundNumber}_m${matchIdx++}`,
        roundNumber,
        whiteId: p1GetsWhite ? p1.id : chosen.id,
        blackId: p1GetsWhite ? chosen.id : p1.id,
        result: null,
      });
    }
  }

  return pairings;
}

/**
 * Gera os confrontos da fase atual do Mata-Mata (Copa do Mundo FIDE: seeding 1x8, 4x5, 2x7, 3x6).
 */
function generateKnockoutStageGame1(
  activeSurvivors: TournamentParticipant[],
  roundNumber: number
): TournamentPairing[] {
  const sorted = [...activeSurvivors].sort((a, b) => b.rating - a.rating);
  const n = sorted.length;
  const pairings: TournamentPairing[] = [];

  for (let i = 0; i < n / 2; i++) {
    const highSeed = sorted[i];
    const lowSeed = sorted[n - 1 - i];
    const highWhite = i % 2 === 0;
    pairings.push({
      id: `ko_r${roundNumber}_m${i + 1}_g1`,
      roundNumber,
      whiteId: highWhite ? highSeed.id : lowSeed.id,
      blackId: highWhite ? lowSeed.id : highSeed.id,
      result: null,
      knockoutMatchScore: {
        p1Id: highSeed.id,
        p2Id: lowSeed.id,
        p1Score: 0,
        p2Score: 0,
        gameIndex: 1,
      },
    });
  }

  return pairings;
}

export function startNewTournament(params: {
  template: TournamentTemplate;
  withTime: boolean;
  user: UserProfile;
  allAIs: AIPlayer[];
}): ActiveTournament {
  const { template, withTime, user, allAIs } = params;
  const participants = pickTournamentField(template, user, allAIs);
  const activeTimeControl = withTime ? template.officialTimeControl : UNTIMED_CONTROL;

  let rounds: TournamentPairing[][] = [];
  if (template.format === 'round_robin') {
    rounds = generateBergerRoundRobinSchedule(participants);
  } else if (template.format === 'swiss') {
    rounds = [generateSwissRoundPairings(participants, 1)];
  } else {
    rounds = [generateKnockoutStageGame1(participants, 1)];
  }

  return {
    instanceId: `tourn_${Date.now()}`,
    template,
    withTime,
    activeTimeControl,
    currentRound: 1,
    status: 'in_progress',
    participants,
    rounds,
    startedAt: new Date().toISOString(),
  };
}

/**
 * Simula uma partida IA vs IA usando probabilidades oficiais Elo FIDE + taxa realista de empate.
 */
function simulateAIvsAIResult(
  white: TournamentParticipant,
  black: TournamentParticipant,
  mustHaveWinner = false
): '1-0' | '0-1' | '1/2-1/2' {
  // Bônus estatístico leve de ~25 pontos Elo para as peças Brancas
  const expectedWhite = getOfficialFideExpectedScore(white.rating + 25, black.rating);
  const avgRating = (white.rating + black.rating) / 2;
  const ratingGap = Math.abs(white.rating - black.rating);

  if (mustHaveWinner) {
    return Math.random() < expectedWhite ? '1-0' : '0-1';
  }

  // No xadrez profissional, quanto maior o rating médio e menor a diferença, maior a taxa de empate
  const baseDrawRate = avgRating >= 2400 ? 0.42 : avgRating >= 1800 ? 0.28 : 0.16;
  const drawProb = Math.max(0.05, baseDrawRate * Math.exp(-ratingGap / 350));

  const whiteWinProb = Math.max(0.02, expectedWhite - drawProb / 2);
  const roll = Math.random();

  if (roll < whiteWinProb) return '1-0';
  if (roll < whiteWinProb + drawProb) return '1/2-1/2';
  return '0-1';
}

function applyPairingScoreToParticipants(
  participants: TournamentParticipant[],
  pairing: TournamentPairing,
  result: '1-0' | '0-1' | '1/2-1/2'
) {
  const white = participants.find((p) => p.id === pairing.whiteId);
  const black = participants.find((p) => p.id === pairing.blackId);
  if (!white || !black) return;

  white.gamesWithWhite += 1;
  black.gamesWithBlack += 1;

  if (!white.opponentsPlayed.includes(black.id)) white.opponentsPlayed.push(black.id);
  if (!black.opponentsPlayed.includes(white.id)) black.opponentsPlayed.push(white.id);

  const wPts = result === '1-0' ? 1 : result === '1/2-1/2' ? 0.5 : 0;
  const bPts = 1 - wPts;

  white.points += wPts;
  black.points += bPts;

  white.resultsByOpponent[black.id] = (white.resultsByOpponent[black.id] ?? 0) + wPts;
  black.resultsByOpponent[white.id] = (black.resultsByOpponent[white.id] ?? 0) + bPts;

  if (wPts === 1) {
    white.wins += 1;
    black.losses += 1;
  } else if (wPts === 0.5) {
    white.draws += 1;
    black.draws += 1;
  } else {
    white.losses += 1;
    black.wins += 1;
  }
}

/**
 * Registra o resultado da partida do usuário (ou simula rodada se o usuário já tiver sido eliminado na Copa do Mundo)
 * e avança automaticamente as demais partidas da rodada!
 */
export function recordUserTournamentResultAndAdvance(
  tournament: ActiveTournament,
  userPairingId: string | null,
  userResult: '1-0' | '0-1' | '1/2-1/2' | null
): ActiveTournament {
  const next: ActiveTournament = JSON.parse(JSON.stringify(tournament));
  const roundIdx = next.currentRound - 1;
  const currentPairings = next.rounds[roundIdx];
  const byId = new Map(next.participants.map((p) => [p.id, p]));

  // 1. Completar todos os jogos pendentes desta lista de pairings
  const justCompletedPairings: TournamentPairing[] = [];
  for (const pairing of currentPairings) {
    if (pairing.result !== null) continue;

    let res: '1-0' | '0-1' | '1/2-1/2';
    if (pairing.id === userPairingId && userResult) {
      res = userResult;
    } else {
      const w = byId.get(pairing.whiteId)!;
      const b = byId.get(pairing.blackId)!;
      res = simulateAIvsAIResult(w, b, Boolean(pairing.isTiebreak));
    }

    pairing.result = res;
    justCompletedPairings.push(pairing);
    applyPairingScoreToParticipants(next.participants, pairing, res);

    // Atualizar placar do mini-match caso seja Copa do Mundo (Knockout)
    if (pairing.knockoutMatchScore) {
      const kms = pairing.knockoutMatchScore;
      const wPts = res === '1-0' ? 1 : res === '1/2-1/2' ? 0.5 : 0;
      const bPts = 1 - wPts;
      if (pairing.whiteId === kms.p1Id) {
        kms.p1Score += wPts;
        kms.p2Score += bPts;
      } else {
        kms.p2Score += wPts;
        kms.p1Score += bPts;
      }
    }
  }

  // 2. Lógica específica da Copa do Mundo FIDE (Match de 2 partidas + Tiebreak Blitz se empatar 1-1)
  if (next.template.format === 'knockout') {
    const followUpGamesInSameStage: TournamentPairing[] = [];

    for (const pairing of justCompletedPairings) {
      const kms = pairing.knockoutMatchScore;
      if (!kms) continue;

      if (kms.gameIndex === 1) {
        // Criar Jogo 2 com cores invertidas!
        followUpGamesInSameStage.push({
          id: `${pairing.id.replace('_g1', '')}_g2`,
          roundNumber: next.currentRound,
          whiteId: pairing.blackId,
          blackId: pairing.whiteId,
          result: null,
          knockoutMatchScore: {
            ...kms,
            gameIndex: 2,
          },
        });
      } else if (kms.gameIndex === 2 && kms.p1Score === kms.p2Score) {
        // Empate 1.0 a 1.0! Disputar Tiebreak Blitz Oficial FIDE (Morte Súbita / Armageddon se empatar)
        followUpGamesInSameStage.push({
          id: `${pairing.id.replace('_g2', '')}_tb`,
          roundNumber: next.currentRound,
          whiteId: kms.p1Id,
          blackId: kms.p2Id,
          result: null,
          isTiebreak: true,
          knockoutMatchScore: {
            ...kms,
            gameIndex: 3,
          },
        });
      } else {
        // Match encerrado! Marcar perdedor como eliminado
        // Se empatar no Tiebreak Armageddon (gameIndex 3), Pretas têm vantagem de empate oficial FIDE Armageddon!
        let winnerId: string;
        if (kms.p1Score > kms.p2Score) {
          winnerId = kms.p1Id;
        } else if (kms.p2Score > kms.p1Score) {
          winnerId = kms.p2Id;
        } else {
          winnerId = pairing.blackId; // Regra Armageddon Oficial FIDE
        }
        const loserId = winnerId === kms.p1Id ? kms.p2Id : kms.p1Id;
        const loser = next.participants.find((p) => p.id === loserId);
        if (loser) loser.eliminated = true;
      }
    }

    if (followUpGamesInSameStage.length > 0) {
      // Simular imediatamente jogos onde o usuário NÃO está envolvido se o usuário não tem jogo pendente,
      // ou manter na rodada atual para o usuário jogar seu Jogo 2 / Tiebreak!
      next.rounds[roundIdx] = [...currentPairings, ...followUpGamesInSameStage];
      const userHasPendingInStage = followUpGamesInSameStage.some(
        (p) => p.whiteId === 'USER' || p.blackId === 'USER'
      );
      if (!userHasPendingInStage) {
        return recordUserTournamentResultAndAdvance(next, null, null);
      }
      return next;
    }

    // Todos os matches desta fase terminaram! Verificar sobreviventes
    const survivors = next.participants.filter((p) => !p.eliminated);
    if (survivors.length <= 1 || next.currentRound >= next.template.totalRounds) {
      next.status = 'completed';
      next.championId = survivors[0]?.id ?? computeOfficialStandings(next)[0]?.participant.id;
      return next;
    }

    next.currentRound += 1;
    const nextStagePairings = generateKnockoutStageGame1(survivors, next.currentRound);
    next.rounds.push(nextStagePairings);

    // Se o usuário foi eliminado, podemos simular o restante para coroar o campeão real
    const userAlive = survivors.some((p) => p.isUser);
    if (!userAlive) {
      return recordUserTournamentResultAndAdvance(next, null, null);
    }
    return next;
  }

  // 3. Sistema Suíço ou Round-Robin
  if (next.currentRound >= next.template.totalRounds) {
    next.status = 'completed';
    const finalStandings = computeOfficialStandings(next);
    next.championId = finalStandings[0]?.participant.id;
    return next;
  }

  next.currentRound += 1;
  if (next.template.format === 'swiss') {
    const nextSwissPairings = generateSwissRoundPairings(next.participants, next.currentRound);
    next.rounds.push(nextSwissPairings);
  }
  // No Round-Robin, next.rounds[next.currentRound - 1] já foi pré-gerado pela Tabela Berger!

  return next;
}

export function getPendingUserPairing(tournament: ActiveTournament): TournamentPairing | null {
  if (tournament.status !== 'in_progress') return null;
  const roundPairings = tournament.rounds[tournament.currentRound - 1] ?? [];
  return (
    roundPairings.find(
      (p) => p.result === null && (p.whiteId === 'USER' || p.blackId === 'USER')
    ) ?? null
  );
}
