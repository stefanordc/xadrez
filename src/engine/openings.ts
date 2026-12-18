export interface OpeningLine {
  name: string;
  moves: string[]; // Sequência em notação SAN (ex: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'])
  explanation: string;
}

export const OPENING_BOOK: OpeningLine[] = [
  {
    name: 'Abertura Italiana (Giuoco Piano)',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3'],
    explanation:
      'A Abertura Italiana desenvolve rapidamente Cavalo e Bispo mirando o ponto f7 (a casa mais sensível perto do Rei adversário no início) e prepara o Roque curto.',
  },
  {
    name: 'Defesa dos Dois Cavalos',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6', 'd3', 'Be7', 'O-O'],
    explanation:
      'As Pretas desenvolvem ambos os cavalos ativamente contra-atacando o peão central de e4 antes mesmo de tirar o bispo.',
  },
  {
    name: 'Abertura Espanhola (Ruy Lopez)',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'],
    explanation:
      'Uma das aberturas mais respeitadas pelos Grandes Mestres! O Bispo em b5 pressiona o Cavalo que defende o peão central e5, lutando indiretamente pelo domínio do centro.',
  },
  {
    name: 'Defesa Petroff (Russa)',
    moves: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4', 'd4'],
    explanation:
      'Sólida e simétrica, muito usada em campeonatos mundiais para neutralizar a iniciativa das Brancas com segurança.',
  },
  {
    name: 'Defesa Siciliana — Linha Aberta',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    explanation:
      'A Defesa Siciliana (1...c5) é a resposta mais combativa contra 1.e4: cria uma luta assimétrica onde cada lado ataca em uma ala diferente.',
  },
  {
    name: 'Defesa Siciliana — Variante Clássica',
    moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'd6'],
    explanation:
      'Desenvolvimento natural das peças menores na Siciliana, disputando intensamente a casa central d4.',
  },
  {
    name: 'Defesa Francesa',
    moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e5', 'Nfd7'],
    explanation:
      'A Defesa Francesa constrói uma cadeia sólida de peões (e6-d5) para desafiar o centro das Brancas no contra-ataque.',
  },
  {
    name: 'Defesa Caro-Kann',
    moves: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5', 'Ng3', 'Bg6'],
    explanation:
      'Famosa pela solidez! As Pretas preparam d5 com c6 mantendo a diagonal aberta para desenvolver o Bispo de casas claras sem deixá-lo preso.',
  },
  {
    name: 'Defesa Escandinava',
    moves: ['e4', 'd5', 'exd5', 'Qxd5', 'Nc3', 'Qa5', 'd4', 'Nf6', 'Nf3'],
    explanation:
      'Desafia imediatamente o peão de e4 desde o lance 1, abrindo linhas rápido embora a Dama precise recuar quando atacada pelo Cavalo.',
  },
  {
    name: 'Gambito da Dama Recusado',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O'],
    explanation:
      'No Gambito da Dama (2.c4), as Brancas oferecem temporariamente um peão lateral para desviar o peão central das Pretas. Recusar com 2...e6 mantém o centro firme.',
  },
  {
    name: 'Defesa Eslava',
    moves: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'dxc4', 'a4', 'Bf5'],
    explanation:
      'Defende o centro d5 com o peão de c6, mantendo o caminho livre para o Bispo de c8 sair ativamente.',
  },
  {
    name: 'Sistema Londres',
    moves: ['d4', 'd5', 'Bf4', 'Nf6', 'e3', 'c5', 'c3', 'Nc6', 'Nd2', 'e6'],
    explanation:
      'Excelente para aprender planos claros: desenvolve o Bispo em f4 cedo e forma uma pirâmide super segura de peões (c3-d4-e3).',
  },
  {
    name: 'Defesa Índia do Rei',
    moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6', 'Nf3', 'O-O'],
    explanation:
      'Estratégia hipermoderna! As Pretas colocam o Bispo em "fianchetto" (g7, na grande diagonal) e permitem que as Brancas ocupem o centro para depois explodi-lo no contra-ataque.',
  },
  {
    name: 'Abertura Inglesa',
    moves: ['c4', 'e5', 'Nc3', 'Nf6', 'Nf3', 'Nc6', 'g3', 'Bb4', 'Bg2', 'O-O'],
    explanation:
      'Controla a casa central d5 pelas laterais (abertura de flanco), levando a partidas estratégicas e manobradas.',
  },
];

export function detectOpeningForHistory(historySan: string[]): OpeningLine | null {
  if (historySan.length === 0 || historySan.length > 12) return null;

  let bestMatch: OpeningLine | null = null;
  let longestPrefix = 0;

  for (const line of OPENING_BOOK) {
    if (historySan.length <= line.moves.length) {
      let matches = true;
      for (let i = 0; i < historySan.length; i++) {
        if (line.moves[i] !== historySan[i]) {
          matches = false;
          break;
        }
      }
      if (matches && historySan.length >= longestPrefix) {
        bestMatch = line;
        longestPrefix = historySan.length;
      }
    }
  }

  return bestMatch;
}

export function pickBookMove(historySan: string[], aiRating: number): string | null {
  // Iniciantes saem do livro cedo; GMs conhecem a teoria profunda
  const maxBookPly =
    aiRating < 850
      ? 2
      : aiRating < 1200
      ? 4
      : aiRating < 1600
      ? 6
      : aiRating < 2100
      ? 8
      : 10;

  if (historySan.length >= maxBookPly) return null;

  const candidates: string[] = [];
  for (const line of OPENING_BOOK) {
    if (line.moves.length > historySan.length) {
      let matches = true;
      for (let i = 0; i < historySan.length; i++) {
        if (line.moves[i] !== historySan[i]) {
          matches = false;
          break;
        }
      }
      if (matches) {
        candidates.push(line.moves[historySan.length]);
      }
    }
  }

  if (candidates.length === 0) return null;
  // Chance pequena de sair do livro para jogadores abaixo de 1400
  if (aiRating < 1100 && Math.random() < 0.35) return null;

  return candidates[Math.floor(Math.random() * candidates.length)];
}
