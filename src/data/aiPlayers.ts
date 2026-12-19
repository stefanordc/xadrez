import type { AIPlayer, FideTitle, PlayStyle, SkillTier } from '../types/game';

interface RawPlayerSeed {
  name: string;
  country: string;
  flag: string;
  rating: number;
  tier: SkillTier;
  title?: FideTitle;
  style: PlayStyle;
  icon: string;
  bio: string;
}

const AVATAR_GRADIENTS: Record<SkillTier, string[]> = {
  iniciante: ['from-emerald-600 to-teal-800', 'from-green-600 to-emerald-900'],
  pouca_experiencia: ['from-teal-600 to-cyan-800', 'from-cyan-600 to-slate-800'],
  medio: ['from-sky-600 to-blue-900', 'from-blue-600 to-indigo-900'],
  bom: ['from-indigo-600 to-violet-900', 'from-violet-600 to-purple-900'],
  muito_bom: ['from-purple-600 to-fuchsia-900', 'from-fuchsia-600 to-rose-900'],
  gm: ['from-amber-500 to-red-800', 'from-yellow-500 to-amber-800'],
};

/**
 * Exatos 99 Jogadores de IA distribuídos nas 6 categorias:
 * - Iniciantes (17 jogadores: 450 – 890)
 * - Pouca Experiência (17 jogadores: 910 – 1240)
 * - Médios (17 jogadores: 1260 – 1590)
 * - Bons (17 jogadores: 1610 – 1990)
 * - Muito Bons (16 jogadores: 2015 – 2440 • CM, FM, IM)
 * - GM - Grandes Mestres (15 jogadores: 2505 – 2845 • GM)
 * Total = 17 + 17 + 17 + 17 + 16 + 15 = 99 jogadores!
 */
const RAW_99_PLAYERS: RawPlayerSeed[] = [
  // ==================== 1. INICIANTES (17) ====================
  { name: 'Lucas Mendes', country: 'Brasil', flag: '🇧🇷', rating: 250, tier: 'iniciante', style: 'Criativo', icon: '🌱', bio: 'Aprendeu as regras ontem e ainda esquece peças desprotegidas pelo tabuleiro.' },
  { name: 'Sofia Martins', country: 'Portugal', flag: '🇵🇹', rating: 300, tier: 'iniciante', style: 'Defensivo', icon: '🐣', bio: 'Cuida da Dama, mas quase sempre esquece as Torres nos cantos.' },
  { name: 'Toby Miller', country: 'EUA', flag: '🇺🇸', rating: 350, tier: 'iniciante', style: 'Agressivo', icon: '🛹', bio: 'Tenta dar o Mate do Pastor sempre que possível e ataca sem calcular!' },
  { name: 'Camila Rocha', country: 'Brasil', flag: '🇧🇷', rating: 400, tier: 'iniciante', style: 'Posicional', icon: '🎨', bio: 'Gosta de posições calmas, mas ainda cai em capturas simples.' },
  { name: 'Mateo Silva', country: 'Argentina', flag: '🇦🇷', rating: 445, tier: 'iniciante', style: 'Tático', icon: '⚽', bio: 'Joga rápido e busca trocas de peças a todo momento.' },
  { name: 'Chloe Dubois', country: 'França', flag: '🇫🇷', rating: 490, tier: 'iniciante', style: 'Sólido', icon: '🥐', bio: 'Faz o roque cedo, mas ainda se confunde com cavalos adversários.' },
  { name: 'Pedro Henrique', country: 'Brasil', flag: '🇧🇷', rating: 535, tier: 'iniciante', style: 'Agressivo', icon: '🎮', bio: 'Veio dos videogames de estratégia para testar o tabuleiro.' },
  { name: 'Emma Rossi', country: 'Itália', flag: '🇮🇹', rating: 580, tier: 'iniciante', style: 'Criativo', icon: '🎭', bio: 'Adora movimentar os bispos pelas diagonais longas.' },
  { name: 'Noah Tanaka', country: 'Japão', flag: '🇯🇵', rating: 625, tier: 'iniciante', style: 'Defensivo', icon: '🎋', bio: 'Paciente, constrói muros de peões antes de atacar.' },
  { name: 'Júlia Costa', country: 'Brasil', flag: '🇧🇷', rating: 665, tier: 'iniciante', style: 'Sólido', icon: '📚', bio: 'Começou o clube de xadrez da escola este semestre.' },
  { name: 'Liam O’Connor', country: 'Irlanda', flag: '🇮🇪', rating: 705, tier: 'iniciante', style: 'Agressivo', icon: '🍀', bio: 'Confia na sorte e parte para cima da ala do Rei.' },
  { name: 'Valentina Gómez', country: 'Colômbia', flag: '🇨🇴', rating: 740, tier: 'iniciante', style: 'Tático', icon: '☕', bio: 'Atenta às capturas diretas, mas vulnerável a cravadas.' },
  { name: 'Gabriel Souza', country: 'Brasil', flag: '🇧🇷', rating: 775, tier: 'iniciante', style: 'Posicional', icon: '🧭', bio: 'Já entende a importância de dominar o centro do tabuleiro.' },
  { name: 'Mia Lindqvist', country: 'Suécia', flag: '🇸🇪', rating: 805, tier: 'iniciante', style: 'Sólido', icon: '❄️', bio: 'Raramente entrega a Dama, focada em desenvolver peças menores.' },
  { name: 'Diego Herrera', country: 'México', flag: '🇲🇽', rating: 835, tier: 'iniciante', style: 'Agressivo', icon: '🌮', bio: 'Gosta de abrir colunas rapidamente para atacar.' },
  { name: 'Beatriz Almeida', country: 'Brasil', flag: '🇧🇷', rating: 865, tier: 'iniciante', style: 'Defensivo', icon: '🛡️', bio: 'Difícil de derrubar nos primeiros 15 lances.' },
  { name: 'Oliver Wright', country: 'Reino Unido', flag: '🇬🇧', rating: 890, tier: 'iniciante', style: 'Tático', icon: '🎩', bio: 'Prestes a sair da faixa iniciante graças aos exercícios de mate.' },

  // ==================== 2. POUCA EXPERIÊNCIA (17) ====================
  { name: 'Rafael Nogueira', country: 'Brasil', flag: '🇧🇷', rating: 910, tier: 'pouca_experiencia', style: 'Posicional', icon: '🧩', bio: 'Conhece a Abertura Italiana e desenvolve cavalos antes dos bispos.' },
  { name: 'Hannah Meyer', country: 'Alemanha', flag: '🇩🇪', rating: 930, tier: 'pouca_experiencia', style: 'Sólido', icon: '⚙️', bio: 'Metódica na abertura, mas às vezes perde o fio no meio-jogo.' },
  { name: 'Tiago Ferreira', country: 'Portugal', flag: '🇵🇹', rating: 950, tier: 'pouca_experiencia', style: 'Tático', icon: '⚓', bio: 'Caçador de garfos de cavalo descuidados.' },
  { name: 'Amina Diallo', country: 'Senegal', flag: '🇸🇳', rating: 970, tier: 'pouca_experiencia', style: 'Criativo', icon: '🌟', bio: 'Encontra lances surpreendentes em posições abertas.' },
  { name: 'Bruno Carvalho', country: 'Brasil', flag: '🇧🇷', rating: 990, tier: 'pouca_experiencia', style: 'Agressivo', icon: '🔥', bio: 'Sempre busca sacrificar um peão por ataque rápido.' },
  { name: 'Lucas Fernández', country: 'Espanha', flag: '🇪🇸', rating: 1010, tier: 'pouca_experiencia', style: 'Posicional', icon: '🏰', bio: 'Fã da Ruy Lopez, mesmo sem decorar toda a teoria.' },
  { name: 'Yuki Sato', country: 'Japão', flag: '🇯🇵', rating: 1030, tier: 'pouca_experiencia', style: 'Defensivo', icon: '⛩️', bio: 'Defende com calma e espera o adversário exagerar.' },
  { name: 'Mariana Ribeiro', country: 'Brasil', flag: '🇧🇷', rating: 1050, tier: 'pouca_experiencia', style: 'Sólido', icon: '💎', bio: 'Valoriza cada peão e adora levar o jogo para o final.' },
  { name: 'Ethan Brooks', country: 'Canadá', flag: '🇨🇦', rating: 1075, tier: 'pouca_experiencia', style: 'Tático', icon: '🍁', bio: 'Resolve problemas táticos diariamente para evoluir.' },
  { name: 'Lara Castro', country: 'Chile', flag: '🇨🇱', rating: 1095, tier: 'pouca_experiencia', style: 'Criativo', icon: '🏔️', bio: 'Joga o Sistema Londres com confiança de Brancas.' },
  { name: 'Felipe Moreira', country: 'Brasil', flag: '🇧🇷', rating: 1115, tier: 'pouca_experiencia', style: 'Agressivo', icon: '⚡', bio: 'Especialista em partidas rápidas de fim de semana.' },
  { name: 'Zoe Papadopoulos', country: 'Grécia', flag: '🇬🇷', rating: 1135, tier: 'pouca_experiencia', style: 'Posicional', icon: '🏛️', bio: 'Estuda os clássicos para melhorar a harmonia das peças.' },
  { name: 'Min-jun Park', country: 'Coreia do Sul', flag: '🇰🇷', rating: 1155, tier: 'pouca_experiencia', style: 'Tático', icon: '🎯', bio: 'Rápido nos cálculos curtos de 2 lances.' },
  { name: 'Larissa Teixeira', country: 'Brasil', flag: '🇧🇷', rating: 1180, tier: 'pouca_experiencia', style: 'Defensivo', icon: '🛡️', bio: 'Adora a Defesa Caro-Kann para manter estrutura sólida.' },
  { name: 'Arthur Petit', country: 'França', flag: '🇫🇷', rating: 1200, tier: 'pouca_experiencia', style: 'Sólido', icon: '🥖', bio: 'Fiel adepto da Defesa Francesa com Pretas.' },
  { name: 'Rohan Sharma', country: 'Índia', flag: '🇮🇳', rating: 1220, tier: 'pouca_experiencia', style: 'Tático', icon: '🐅', bio: 'Jovem promissor de clube escolar com visão tática afiada.' },
  { name: 'Gustavo Barros', country: 'Brasil', flag: '🇧🇷', rating: 1240, tier: 'pouca_experiencia', style: 'Agressivo', icon: '🚀', bio: 'No topo da categoria aspirante, pronto para torneios regionais.' },

  // ==================== 3. MÉDIOS (17) ====================
  { name: 'Eduardo Santana', country: 'Brasil', flag: '🇧🇷', rating: 1265, tier: 'medio', style: 'Posicional', icon: '♟️', bio: 'Frequentador assíduo do clube municipal de xadrez.' },
  { name: 'Clara Novak', country: 'Rep. Tcheca', flag: '🇨🇿', rating: 1285, tier: 'medio', style: 'Sólido', icon: '🎼', bio: 'Joga com harmonia clássica e evita fraquezas de peões.' },
  { name: 'Santiago Morales', country: 'Uruguai', flag: '🇺🇾', rating: 1305, tier: 'medio', style: 'Defensivo', icon: '🧉', bio: 'Calmo sob pressão, transforma defesas em contra-ataques.' },
  { name: 'Renata Azevedo', country: 'Brasil', flag: '🇧🇷', rating: 1325, tier: 'medio', style: 'Tático', icon: '⚔️', bio: 'Não perdoa peças sem defesa ou reis atrasados no centro.' },
  { name: 'Liam Kowalski', country: 'Polônia', flag: '🇵🇱', rating: 1345, tier: 'medio', style: 'Agressivo', icon: '🦅', bio: 'Joga a Defesa Siciliana buscando luta desequilibrada.' },
  { name: 'Helena Berg', country: 'Noruega', flag: '🇳🇴', rating: 1365, tier: 'medio', style: 'Posicional', icon: '🌊', bio: 'Excelente técnica em finais de Torres para sua faixa.' },
  { name: 'André Cavalcanti', country: 'Brasil', flag: '🇧🇷', rating: 1385, tier: 'medio', style: 'Criativo', icon: '🎲', bio: 'Gosta de gambitos e linhas secundárias para tirar o rival do livro.' },
  { name: 'Omar Al-Mansoor', country: 'Emirados Árabes', flag: '🇦🇪', rating: 1405, tier: 'medio', style: 'Sólido', icon: '🏜️', bio: 'Paciente, acumula pequenas vantagens posicionais.' },
  { name: 'Bárbara Dias', country: 'Portugal', flag: '🇵🇹', rating: 1425, tier: 'medio', style: 'Tático', icon: '🌹', bio: 'Especialista em ataques descobertos e cravadas cruzadas.' },
  { name: 'Marco Bianchi', country: 'Itália', flag: '🇮🇹', rating: 1445, tier: 'medio', style: 'Agressivo', icon: '🍷', bio: 'Ama o Gambito Evans e posições abertas explosivas.' },
  { name: 'Vitor Hugo Lima', country: 'Brasil', flag: '🇧🇷', rating: 1465, tier: 'medio', style: 'Posicional', icon: '📐', bio: 'Estuda estruturas de peões e casas fracas com dedicação.' },
  { name: 'Nadia Ivanova', country: 'Bulgária', flag: '🇧🇬', rating: 1490, tier: 'medio', style: 'Defensivo', icon: '🏔️', bio: 'Muito difícil quebrar sua fortaleza na ala do Rei.' },
  { name: 'Daniel Kim', country: 'EUA', flag: '🇺🇸', rating: 1510, tier: 'medio', style: 'Tático', icon: '⚡', bio: 'Veterano de torneios universitários rápidos.' },
  { name: 'Carolina Freitas', country: 'Brasil', flag: '🇧🇷', rating: 1530, tier: 'medio', style: 'Sólido', icon: '🦉', bio: 'Raramente comete erros graves, pune o excesso de confiança.' },
  { name: 'Tomasz Zielinski', country: 'Polônia', flag: '🇵🇱', rating: 1550, tier: 'medio', style: 'Agressivo', icon: '🗡️', bio: 'Lança tempestades de peões em roques de lados opostos.' },
  { name: 'Mei Lin', country: 'China', flag: '🇨🇳', rating: 1570, tier: 'medio', style: 'Posicional', icon: '🏮', bio: 'Domina colunas abertas com precisão exemplar.' },
  { name: 'Marcelo Duarte', country: 'Brasil', flag: '🇧🇷', rating: 1590, tier: 'medio', style: 'Tático', icon: '🏅', bio: 'Campeão amador regional, pronto para o salto aos 1600+.' },

  // ==================== 4. BONS (17) ====================
  { name: 'Henrique Vasconcelos', country: 'Brasil', flag: '🇧🇷', rating: 1615, tier: 'bom', style: 'Posicional', icon: '🦅', bio: 'Competidor experiente de Abertos do Brasil.' },
  { name: 'Elena Popescu', country: 'Romênia', flag: '🇷🇴', rating: 1640, tier: 'bom', style: 'Tático', icon: '🔮', bio: 'Calcula combinações de 3 a 4 lances com clareza.' },
  { name: 'David Horváth', country: 'Hungria', flag: '🇭🇺', rating: 1665, tier: 'bom', style: 'Criativo', icon: '🎻', bio: 'Escola húngara dinâmica: atividade de peças acima de tudo.' },
  { name: 'Fernanda Lacerda', country: 'Brasil', flag: '🇧🇷', rating: 1690, tier: 'bom', style: 'Sólido', icon: '🏛️', bio: 'Repertório consistente com Gambito da Dama Recusado.' },
  { name: 'Arjun Nair', country: 'Índia', flag: '🇮🇳', rating: 1715, tier: 'bom', style: 'Agressivo', icon: '🔥', bio: 'Especialista na Defesa Índia do Rei, perigoso no contra-ataque.' },
  { name: 'Sébastien Laurent', country: 'França', flag: '🇫🇷', rating: 1740, tier: 'bom', style: 'Posicional', icon: '⚜️', bio: 'Converte um peão a mais no final com técnica limpa.' },
  { name: 'Rodrigo Peixoto', country: 'Brasil', flag: '🇧🇷', rating: 1765, tier: 'bom', style: 'Tático', icon: '⚡', bio: 'Temido nos torneios estaduais de Rápido e Blitz.' },
  { name: 'Katarina Petrovic', country: 'Sérvia', flag: '🇷🇸', rating: 1790, tier: 'bom', style: 'Agressivo', icon: '⚔️', bio: 'Pressiona desde a abertura com a Siciliana Najdorf.' },
  { name: 'Jack Thompson', country: 'Austrália', flag: '🇦🇺', rating: 1815, tier: 'bom', style: 'Criativo', icon: '🦘', bio: 'Imprevisível, adora sacrificar qualidade por iniciativa.' },
  { name: 'Natália Guedes', country: 'Brasil', flag: '🇧🇷', rating: 1840, tier: 'bom', style: 'Defensivo', icon: '🛡️', bio: 'Mestre em profilaxia: antecipa os planos do adversário.' },
  { name: 'Viktor Lindholm', country: 'Finlândia', flag: '🇫🇮', rating: 1865, tier: 'bom', style: 'Sólido', icon: '🌲', bio: 'Frio e preciso mesmo com pouco tempo no relógio.' },
  { name: 'Alejandro Ruiz', country: 'Argentina', flag: '🇦🇷', rating: 1890, tier: 'bom', style: 'Tático', icon: '☀️', bio: 'Forte jogador da tradicional escola portenha de xadrez.' },
  { name: 'Tatiana Sokolova', country: 'Cazaquistão', flag: '🇰🇿', rating: 1915, tier: 'bom', style: 'Posicional', icon: '🐎', bio: 'Domina finais de bispos e estrutura de peões isolados.' },
  { name: 'Caio Albuquerque', country: 'Brasil', flag: '🇧🇷', rating: 1935, tier: 'bom', style: 'Agressivo', icon: '🦁', bio: 'Busca sua primeira norma rumo aos 2000 pontos FIDE.' },
  { name: 'Lukas Weber', country: 'Áustria', flag: '🇦🇹', rating: 1955, tier: 'bom', style: 'Sólido', icon: '🏔️', bio: 'Preparação teórica profunda nas linhas principais.' },
  { name: 'Ananya Deshmukh', country: 'Índia', flag: '🇮🇳', rating: 1975, tier: 'bom', style: 'Tático', icon: '✨', bio: 'Prodígio juvenil com visão tática implacável.' },
  { name: 'Alexandre Monteiro', country: 'Portugal', flag: '🇵🇹', rating: 1990, tier: 'bom', style: 'Posicional', icon: '🧭', bio: 'Na porta da faixa dos mestres, raramente comete imprecisões.' },

  // ==================== 5. MUITO BONS (16 • CM / FM / IM) ====================
  { name: 'Leonardo Braga', country: 'Brasil', flag: '🇧🇷', rating: 2020, tier: 'muito_bom', title: 'NONE', style: 'Tático', icon: '🎖️', bio: 'Expert nacional acima de 2000 FIDE, cálculo muito afiado.' },
  { name: 'Ingrid Solberg', country: 'Noruega', flag: '🇳🇴', rating: 2060, tier: 'muito_bom', title: 'NONE', style: 'Posicional', icon: '❄️', bio: 'Especialista na Abertura Inglesa e manobras sutis.' },
  { name: 'Davi Mendonça', country: 'Brasil', flag: '🇧🇷', rating: 2110, tier: 'muito_bom', title: 'NONE', style: 'Agressivo', icon: '🔥', bio: 'Veterano de Abertos Internacionais com repertório dinâmico.' },
  { name: 'Mikhail Voronov', country: 'Geórgia', flag: '🇬🇪', rating: 2165, tier: 'muito_bom', title: 'NONE', style: 'Criativo', icon: '🦅', bio: 'Criatividade caucasiana pura em posições complexas.' },
  { name: 'Ricardo Tavares', country: 'Brasil', flag: '🇧🇷', rating: 2210, tier: 'muito_bom', title: 'CM', style: 'Sólido', icon: '🥉', bio: 'Candidato a Mestre (CM) pela FIDE, muralha posicional.' },
  { name: 'Claire Beaumont', country: 'França', flag: '🇫🇷', rating: 2240, tier: 'muito_bom', title: 'CM', style: 'Posicional', icon: '👑', bio: 'CM com técnica refinada de transição para o final.' },
  { name: 'Mateusz Kaczmarek', country: 'Polônia', flag: '🇵🇱', rating: 2270, tier: 'muito_bom', title: 'CM', style: 'Tático', icon: '⚔️', bio: 'CM perigosíssimo em complicações táticas no meio-jogo.' },
  { name: 'Thiago Valente', country: 'Brasil', flag: '🇧🇷', rating: 2305, tier: 'muito_bom', title: 'FM', style: 'Agressivo', icon: '🥈', bio: 'Mestre FIDE (FM) brasileiro, letal com o par de bispos.' },
  { name: 'Sofia Kovalenko', country: 'Ucrânia', flag: '🇺🇦', rating: 2330, tier: 'muito_bom', title: 'FM', style: 'Tático', icon: '⚡', bio: 'Mestre FIDE formada na escola clássica de Kiev.' },
  { name: 'Karthik Subramanian', country: 'Índia', flag: '🇮🇳', rating: 2355, tier: 'muito_bom', title: 'FM', style: 'Criativo', icon: '🐅', bio: 'FM em rápida ascensão, calcula variantes longas sem esforço.' },
  { name: 'Maximilian Braun', country: 'Alemanha', flag: '🇩🇪', rating: 2375, tier: 'muito_bom', title: 'FM', style: 'Sólido', icon: '🏛️', bio: 'FM da Bundesliga com repertório teórico blindado.' },
  { name: 'Guilherme Pacheco', country: 'Brasil', flag: '🇧🇷', rating: 2395, tier: 'muito_bom', title: 'FM', style: 'Posicional', icon: '🎯', bio: 'Mestre FIDE a apenas 5 pontos do título de Mestre Internacional.' },
  { name: 'Arman Hakobyan', country: 'Armênia', flag: '🇦🇲', rating: 2410, tier: 'muito_bom', title: 'IM', style: 'Tático', icon: '🦅', bio: 'Mestre Internacional (IM) armênio com espírito combativo.' },
  { name: 'Linnea Holm', country: 'Suécia', flag: '🇸🇪', rating: 2420, tier: 'muito_bom', title: 'IM', style: 'Posicional', icon: '💎', bio: 'Mestre Internacional reconhecida pela precisão nos finais.' },
  { name: 'Esteban Peralta', country: 'Argentina', flag: '🇦🇷', rating: 2432, tier: 'muito_bom', title: 'IM', style: 'Agressivo', icon: '☀️', bio: 'IM sul-americano com duas normas de Grande Mestre.' },
  { name: 'Chen Wei', country: 'China', flag: '🇨🇳', rating: 2445, tier: 'muito_bom', title: 'IM', style: 'Sólido', icon: '🐉', bio: 'IM de elite pronto para conquistar o título definitivo de GM.' },

  // ==================== 6. GM - GRANDES MESTRES (15 • GM) ====================
  { name: 'Rafael Leitão-Viana', country: 'Brasil', flag: '🇧🇷', rating: 2510, tier: 'gm', title: 'GM', style: 'Posicional', icon: '👑', bio: 'Grande Mestre brasileiro multicampeão nacional.' },
  { name: 'Nino Batsiashvili-Dolidze', country: 'Geórgia', flag: '🇬🇪', rating: 2535, tier: 'gm', title: 'GM', style: 'Tático', icon: '👑', bio: 'Grande Mestre conhecida por sacrifícios posicionais profundos.' },
  { name: 'Alejandro Ramírez-Corrales', country: 'Espanha', flag: '🇪🇸', rating: 2565, tier: 'gm', title: 'GM', style: 'Sólido', icon: '👑', bio: 'GM europeu especialista na Abertura Espanhola e Defesa Berlim.' },
  { name: 'Javokhir Karimov', country: 'Uzbequistão', flag: '🇺🇿', rating: 2595, tier: 'gm', title: 'GM', style: 'Agressivo', icon: '👑', bio: 'Jovem GM da nova geração campeã olímpica.' },
  { name: 'Henrik Supi-Mecking', country: 'Brasil', flag: '🇧🇷', rating: 2620, tier: 'gm', title: 'GM', style: 'Tático', icon: '👑', bio: 'Super GM brasileiro famoso por combinações brilhantes contra a elite.' },
  { name: 'Jorden Van Der Berg', country: 'Países Baixos', flag: '🇳🇱', rating: 2645, tier: 'gm', title: 'GM', style: 'Criativo', icon: '👑', bio: 'Estrela de Wijk aan Zee com preparação de abertura cirúrgica.' },
  { name: 'Ekaterina Lagno-Kosteniuk', country: 'Suíça', flag: '🇨🇭', rating: 2670, tier: 'gm', title: 'GM', style: 'Agressivo', icon: '👑', bio: 'Lenda mundial do xadrez rápido e clássico.' },
  { name: 'Levon Petrosian-Sargissian', country: 'Armênia', flag: '🇦🇲', rating: 2695, tier: 'gm', title: 'GM', style: 'Criativo', icon: '👑', bio: 'Artista do tabuleiro capaz de encontrar recursos invisíveis.' },
  { name: 'Maxime Bacrot-Laurent', country: 'França', flag: '🇫🇷', rating: 2720, tier: 'gm', title: 'GM', style: 'Tático', icon: '👑', bio: 'Super GM acima de 2700, mestre supremo da Grünfeld e Najdorf.' },
  { name: 'Wesley Caruana-Vaughn', country: 'EUA', flag: '🇺🇸', rating: 2745, tier: 'gm', title: 'GM', style: 'Sólido', icon: '👑', bio: 'Super GM de preparação enciclopédica e cálculo exato.' },
  { name: 'Nodirbek Erigaisi-Pragg', country: 'Índia', flag: '🇮🇳', rating: 2768, tier: 'gm', title: 'GM', style: 'Agressivo', icon: '👑', bio: 'Fenômeno mundial que luta pela vitória em toda partida.' },
  { name: 'Ding Wei-Liren', country: 'China', flag: '🇨🇳', rating: 2785, tier: 'gm', title: 'GM', style: 'Posicional', icon: '👑', bio: 'Mestre da defesa fria e contra-ataque posicional impecável.' },
  { name: 'Hikaru Nakamura-Mori', country: 'EUA', flag: '🇺🇸', rating: 2805, tier: 'gm', title: 'GM', style: 'Tático', icon: '👑', bio: 'Lenda dos recursos táticos, velocidade sobre-humana e defesa tenaz.' },
  { name: 'Dommaraju Anand-Dev', country: 'Índia', flag: '🇮🇳', rating: 2822, tier: 'gm', title: 'GM', style: 'Posicional', icon: '👑', bio: 'Prodígio do cálculo profundo na luta pelo topo mundial.' },
  { name: 'Magnus Vikernes-Sol', country: 'Noruega', flag: '🇳🇴', rating: 2848, tier: 'gm', title: 'GM', style: 'Posicional', icon: '🏆', bio: 'O Chefão Final (2848 FIDE): espreme água de pedra em finais aparentemente empatados.' },
];

export const INITIAL_99_AI_PLAYERS: AIPlayer[] = RAW_99_PLAYERS.map((seed, index) => {
  const gradients = AVATAR_GRADIENTS[seed.tier];
  return {
    id: `ai_${String(index + 1).padStart(3, '0')}`,
    name: seed.name,
    country: seed.country,
    countryFlag: seed.flag,
    rating: seed.rating,
    initialRating: seed.rating,
    tier: seed.tier,
    title: seed.title ?? 'NONE',
    style: seed.style,
    avatarBg: gradients[index % gradients.length],
    avatarIcon: seed.icon,
    bio: seed.bio,
    gamesPlayed: 35 + ((index * 17) % 140),
    wins: 15 + ((index * 9) % 70),
    draws: 10 + ((index * 5) % 35),
    losses: 10 + ((index * 7) % 45),
  };
});
