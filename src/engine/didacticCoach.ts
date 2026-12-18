import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { MoveClassification } from '../types/game';
import type { OpeningLine } from './openings';

const PIECE_NAMES_PT: Record<PieceSymbol, string> = {
  p: 'Peão',
  n: 'Cavalo',
  b: 'Bispo',
  r: 'Torre',
  q: 'Dama',
  k: 'Rei',
};

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

export function formatMovePt(move: { piece: PieceSymbol; from: string; to: string; san: string; captured?: PieceSymbol; flags?: string }): string {
  if (move.san === 'O-O' || move.san === 'O-O+') return 'Roque curto (O-O)';
  if (move.san === 'O-O-O' || move.san === 'O-O-O+') return 'Roque grande (O-O-O)';
  const pName = PIECE_NAMES_PT[move.piece];
  if (move.captured) {
    return `${pName} captura ${PIECE_NAMES_PT[move.captured]} em ${move.to} (${move.san})`;
  }
  return `${pName} para ${move.to} (${move.san})`;
}

/**
 * Verifica se após o lance do jogador o oponente ganhou uma captura gratuita ou muito lucrativa
 * (peça pendurada ou troca desfavorável) ou um garfo (ataque duplo).
 */
function detectTacticalPunishment(fenAfter: string, moverColor: 'w' | 'b'): {
  term: string;
  detail: string;
} | null {
  const game = new Chess(fenAfter);
  if (game.isGameOver()) return null;

  const opponentMoves = game.moves({ verbose: true });

  // 1. Checar se o adversário tem Xeque-Mate imediato!
  for (const oppMove of opponentMoves) {
    game.move(oppMove);
    const isMate = game.isCheckmate();
    game.undo();
    if (isMate) {
      return {
        term: 'Ameaça de Xeque-Mate Ignorada',
        detail: `Esse lance permitiu que o adversário aplique **Xeque-Mate imediato** com **${formatMovePt(oppMove)}**! No xadrez, a segurança do Rei tem prioridade absoluta sobre qualquer outro plano.`,
      };
    }
  }

  // 2. Checar Peça Pendurada (adversário captura peça valiosa que não está defendida, ou ganha material limpo)
  let worstNetLoss = 0;
  let punishingCapture: Move | null = null;
  let wasUndefended = false;

  for (const oppMove of opponentMoves) {
    if (!oppMove.captured) continue;
    const victimVal = PIECE_VALUES[oppMove.captured];
    const attackerVal = PIECE_VALUES[oppMove.piece];

    game.move(oppMove);
    // Verificar se o jogador consegue recapturar na mesma casa
    const recaptures = game.moves({ verbose: true }).filter((m) => m.to === oppMove.to);
    game.undo();

    if (recaptures.length === 0 && victimVal >= 3) {
      if (victimVal > worstNetLoss) {
        worstNetLoss = victimVal;
        punishingCapture = oppMove;
        wasUndefended = true;
      }
    } else if (victimVal - attackerVal >= 2) {
      // Ex: Peão ou Cavalo captura Torre ou Dama mesmo defendida
      const net = victimVal - attackerVal;
      if (net > worstNetLoss) {
        worstNetLoss = net;
        punishingCapture = oppMove;
        wasUndefended = false;
      }
    }
  }

  if (punishingCapture && punishingCapture.captured) {
    const victimName = PIECE_NAMES_PT[punishingCapture.captured];
    if (wasUndefended) {
      return {
        term: 'Peça Pendurada (Sem Defesa)',
        detail: `Você deixou seu/sua **${victimName} na casa ${punishingCapture.to} pendurado(a)**! Na gíria do xadrez, **"peça pendurada"** significa uma peça que ficou sem proteção e pode ser capturada de graça pelo adversário com **${formatMovePt(punishingCapture)}**.`,
      };
    }
    const isExchangeLoss =
      punishingCapture.captured === 'r' &&
      (punishingCapture.piece === 'n' || punishingCapture.piece === 'b');
    return {
      term: isExchangeLoss ? 'Perda de Qualidade' : 'Troca Desfavorável de Material',
      detail: isExchangeLoss
        ? `O adversário pode jogar **${formatMovePt(punishingCapture)}**, ganhando sua Torre em troca de uma peça menor. Chamamos isso de **"perder a qualidade"** (a diferença de valor entre uma Torre, que vale 5 pontos, e um Bispo ou Cavalo, que valem 3).`
        : `Esse lance expôs seu/sua **${victimName} em ${punishingCapture.to}** a uma captura por uma peça adversária de menor valor (**${formatMovePt(punishingCapture)}**), causando prejuízo material.`,
    };
  }

  // 3. Checar Garfo / Ataque Duplo no próximo lance do oponente
  for (const oppMove of opponentMoves) {
    game.move(oppMove);
    // Quais casas a peça que acabou de mover ataca agora?
    // Podemos simular ou checar se dá xeque + ataca peça, ou ataca 2 peças maiores (>= Torre/Dama)
    const attackedValuableSquares: string[] = [];
    const board = game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const cell = board[r][c];
        if (cell && cell.color === moverColor && PIECE_VALUES[cell.type] >= 5) {
          const sq = `${'abcdefgh'[c]}${8 - r}` as Square;
          if (game.isAttacked(sq, oppMove.color)) {
            attackedValuableSquares.push(`${PIECE_NAMES_PT[cell.type]} em ${sq}`);
          }
        }
      }
    }
    game.undo();
    if (attackedValuableSquares.length >= 2 && (oppMove.piece === 'n' || oppMove.piece === 'p' || oppMove.piece === 'b')) {
      return {
        term: 'Garfo (Ataque Duplo)',
        detail: `Cuidado com a tática! Seu lance permite **${formatMovePt(oppMove)}**, aplicando um **"Garfo" (ou Ataque Duplo)** — que acontece quando uma única peça ataca dois alvos valiosos ao mesmo tempo (${attackedValuableSquares.slice(0, 2).join(' e ')}), forçando a perda de material.`,
      };
    }
  }

  return null;
}

/**
 * Explica por que o Melhor Lance recomendado pelo motor é forte (em termos acessíveis para leigos).
 */
function explainBestMoveStrength(fenBefore: string, bestMove: Move, ply: number): {
  reason: string;
  term: string;
} {
  const game = new Chess(fenBefore);
  const centerSquares = new Set(['d4', 'e4', 'd5', 'e5']);
  const extendedCenter = new Set(['c3', 'f3', 'c6', 'f6', 'c4', 'f4', 'c5', 'f5']);

  game.move(bestMove);
  const givesCheckmate = game.isCheckmate();
  const givesCheck = game.inCheck();
  game.undo();

  if (givesCheckmate) {
    return {
      term: 'Xeque-Mate Forçado',
      reason: `**${formatMovePt(bestMove)}** encerrava a partida imediatamente com **Xeque-Mate** (ataque ao Rei sem nenhuma fuga, bloqueio ou captura possível)!`,
    };
  }

  if (bestMove.san === 'O-O' || bestMove.san === 'O-O-O') {
    return {
      term: 'Roque e Segurança do Rei',
      reason: `**${formatMovePt(bestMove)}** faz o **Roque** — o lance especial que cumpre dois objetivos vitais de uma só vez: esconde seu Rei em segurança no canto atrás dos peões e traz a Torre para o centro do jogo.`,
    };
  }

  if (bestMove.captured) {
    const capVal = PIECE_VALUES[bestMove.captured];
    const attVal = PIECE_VALUES[bestMove.piece];
    if (capVal > attVal) {
      return {
        term: 'Ganho de Material',
        reason: `**${formatMovePt(bestMove)}** ganhava material imediatamente ao capturar um(a) **${PIECE_NAMES_PT[bestMove.captured]}** (valor maior) com seu/sua **${PIECE_NAMES_PT[bestMove.piece]}**!`,
      };
    }
    return {
      term: 'Captura Tática / Simplificação Ativa',
      reason: `**${formatMovePt(bestMove)}** eliminava uma peça ativa do adversário${givesCheck ? ' com **ganho de tempo (dando xeque)**' : ''} e melhorava sua coordenação no tabuleiro.`,
    };
  }

  if (ply <= 16 && (bestMove.piece === 'n' || bestMove.piece === 'b')) {
    return {
      term: 'Desenvolvimento de Peças Menores',
      reason: `**${formatMovePt(bestMove)}** prioriza o **"Desenvolvimento"** — princípio clássico da abertura que diz para tirar Cavalos e Bispos das casas iniciais rumo ao centro antes de lançar ataques isolados.`,
    };
  }

  if (bestMove.piece === 'p' && centerSquares.has(bestMove.to)) {
    return {
      term: 'Domínio do Centro',
      reason: `**${formatMovePt(bestMove)}** ocupa diretamente o **Centro do Tabuleiro** (as casas d4, e4, d5 e e5). Quem controla o centro dá mais espaço e mobilidade para todas as próprias peças!`,
    };
  }

  if (bestMove.piece === 'r' && (bestMove.to[0] === 'd' || bestMove.to[0] === 'e' || bestMove.to[0] === 'c')) {
    return {
      term: 'Ativação de Torre em Coluna Central',
      reason: `**${formatMovePt(bestMove)}** centraliza a Torre mirando uma **"Coluna Aberta ou Semiaberta"** (fileira vertical com poucos peões), onde as Torres exercem poder máximo.`,
    };
  }

  if (givesCheck) {
    return {
      term: 'Iniciativa com Xeque',
      reason: `**${formatMovePt(bestMove)}** toma a **"Iniciativa"** dando xeque ao Rei adversário, obrigando-o a se defender enquanto suas peças ganham espaço.`,
    };
  }

  if (extendedCenter.has(bestMove.to) || centerSquares.has(bestMove.to)) {
    return {
      term: 'Centralização e Harmonia',
      reason: `**${formatMovePt(bestMove)}** posiciona seu/sua **${PIECE_NAMES_PT[bestMove.piece]}** perto do centro, aumentando o número de casas controladas e limitando os planos do rival.`,
    };
  }

  return {
    term: 'Melhoria Posicional e Profilaxia',
    reason: `**${formatMovePt(bestMove)}** melhora a proteção das suas peças e pratica a **"Profilaxia"** (conceito técnico que significa antecipar e impedir as ameaças do adversário antes que aconteçam).`,
  };
}

export function buildDidacticExplanation(params: {
  fenBefore: string;
  fenAfter: string;
  playedMove: Move;
  bestMove: Move;
  ply: number;
  classification: MoveClassification;
  cpLoss: number;
  opening: OpeningLine | null;
}): {
  technicalTerm: string;
  headline: string;
  explanation: string;
  betterMoveReason?: string;
} {
  const { fenBefore, fenAfter, playedMove, bestMove, ply, classification, opening } = params;
  const isSameAsBest = playedMove.from === bestMove.from && playedMove.to === bestMove.to;

  // 1. Lance de Livro (Teoria de Abertura)
  if (classification === 'livro' && opening) {
    return {
      technicalTerm: `Teoria de Abertura • ${opening.name}`,
      headline: `Lance Teórico de Mestre (${playedMove.san})!`,
      explanation: `Você seguiu o livro oficial da **${opening.name}**. No xadrez, **"lance teórico (ou de livro)"** é uma jogada já testada e aprovada por Grandes Mestres ao longo de décadas. ${opening.explanation}`,
    };
  }

  // 2. Brilhante / Ótimo / Melhor / Excelente
  if (classification === 'brilhante') {
    const bestInfo = explainBestMoveStrength(fenBefore, playedMove, ply);
    return {
      technicalTerm: 'Sacrifício Tático Brilhante (!!)',
      headline: `Jogada Brilhante (${playedMove.san})!!`,
      explanation: `Espetacular! Você encontrou um recurso tático digno de mestre: ofereceu ou arriscou material em troca de um ataque decisivo. ${bestInfo.reason}`,
    };
  }

  if (classification === 'otimo' || classification === 'melhor') {
    const bestInfo = explainBestMoveStrength(fenBefore, playedMove, ply);
    return {
      technicalTerm: bestInfo.term,
      headline:
        classification === 'otimo'
          ? `Grande Lance (${playedMove.san})! Decisivo na posição`
          : `Melhor Lance da Posição (${playedMove.san}) ★`,
      explanation: `Parabéns! ${bestInfo.reason}`,
    };
  }

  if (classification === 'excelente' || classification === 'bom') {
    const playedInfo = explainBestMoveStrength(fenBefore, playedMove, ply);
    const altNote = !isSameAsBest
      ? ` Uma alternativa ligeiramente mais precisa seria **${formatMovePt(bestMove)}**, mas sua escolha mantém boa posição.`
      : '';
    return {
      technicalTerm: playedInfo.term,
      headline:
        classification === 'excelente'
          ? `Excelente jogada (${playedMove.san})`
          : `Boa jogada sólida (${playedMove.san})`,
      explanation: `Seu lance cumpre bem o papel na posição. ${playedInfo.reason}${altNote}`,
    };
  }

  // 3. Imprecisão (?!), Erro (?) ou Capivarada (??)
  const tacticalTrouble = detectTacticalPunishment(fenAfter, playedMove.color);
  const bestInfo = explainBestMoveStrength(fenBefore, bestMove, ply);

  // Detectar vícios clássicos de iniciantes na abertura para explicar de forma ainda mais humana
  let positionalDiagnosis = '';
  if (!tacticalTrouble) {
    if (ply <= 10 && playedMove.piece === 'q' && !playedMove.captured) {
      positionalDiagnosis =
        'Você tirou a **Dama cedo demais na abertura**! No xadrez chamamos isso de **"saída prematura da Dama"**: como a Dama vale muito (9 pontos), o adversário pode desenvolver Cavalos e Bispos atacando sua Dama e ganhando **"tempos"** (turnos grátis de desenvolvimento enquanto você foge com ela). ';
    } else if (
      ply <= 14 &&
      playedMove.piece === 'n' &&
      (playedMove.to[0] === 'a' || playedMove.to[0] === 'h')
    ) {
      positionalDiagnosis =
        'Você colocou o **Cavalo na borda do tabuleiro**! Existe um ditado famoso entre mestres: *"Cavalo no canto só traz desencanto"*, porque na lateral o Cavalo controla metade das casas que controlaria no centro. ';
    } else if (ply <= 16 && playedMove.piece === 'p' && (playedMove.to[0] === 'a' || playedMove.to[0] === 'h') && !playedMove.captured) {
      positionalDiagnosis =
        'Avançar peões das pontas na abertura faz você **perder tempo de desenvolvimento** enquanto o centro pede atenção imediata. ';
    }
  }

  const labelByClass =
    classification === 'capivarada'
      ? 'Capivarada / Erro Grave (??)'
      : classification === 'erro'
      ? 'Erro Tático ou Posicional (?)'
      : 'Imprecisão (?!)';

  const capivaradaGlossary =
    classification === 'capivarada'
      ? ' *(No vocabulário do xadrez brasileiro, **"capivarada"** — ou "blunder" em inglês — é um descuido grave que entrega uma peça ou a vitória de uma vez só.)*'
      : '';

  const problemExplanation = tacticalTrouble
    ? `${tacticalTrouble.detail}${capivaradaGlossary}`
    : `${positionalDiagnosis}Jogar **${formatMovePt(playedMove)}** cede vantagem importante na avaliação da posição, deixando suas peças menos coordenadas diante da resposta adversária.${capivaradaGlossary}`;

  return {
    technicalTerm: tacticalTrouble ? tacticalTrouble.term : bestInfo.term,
    headline: `${labelByClass} em ${playedMove.san}`,
    explanation: problemExplanation,
    betterMoveReason: `O melhor lance era ${bestInfo.reason}`,
  };
}
