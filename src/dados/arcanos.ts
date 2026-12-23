import type { Alvo, Arcano } from '@/nucleo/tipos';

const ROMANOS = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

type Linha = [
  id: string, nome: string, titulo: string, pergunta: string, convite: string, alvo: Alvo,
  papel: string, tinta: string, realce: string,
];

// Ordem da Jornada do Louco: da cauda à cabeça do dragão.
const LINHAS: Linha[] = [
  ['louco', 'O Louco', 'Plano mais insano que deu certo', 'Qual plano não tinha o menor direito de funcionar?', 'Conte o plano absurdo que, contra tudo e todos, funcionou.', 'momento', '#f2c14e', '#3a1430', '#c8434a'],
  ['mago', 'O Mago', 'Jogada mais criativa', 'Quem usou a ficha de um jeito que ninguém esperava?', 'Magia, perícia ou objeto: qual uso deixou a mesa sem reação?', 'momento', '#e4694f', '#2a0b1e', '#f6d38b'],
  ['sacerdotisa', 'A Sacerdotisa', 'Melhor mistério', 'Qual segredo tirou o sono da mesa?', 'Um enigma, uma profecia, uma pista que ninguém largava.', 'momento', '#a9c6e8', '#0f1c52', '#f3ead3'],
  ['imperatriz', 'A Imperatriz', 'Melhor interpretação', 'Quem sumiu por trás do personagem?', 'Quem deu voz, corpo e alma a alguém que não existe?', 'personagem', '#e9a3a0', '#4a1230', '#f4d9a0'],
  ['imperador', 'O Imperador', 'Melhor vilão', 'Qual vilão merecia ter vencido?', 'Quem vocês amaram odiar este ano?', 'npc', '#c9372c', '#1b0710', '#f0b95a'],
  ['hierofante', 'O Hierofante', 'Melhor NPC', 'Qual coadjuvante roubou a cena?', 'Aquele NPC que era para durar uma cena e ficou para sempre.', 'npc', '#d9c7a0', '#3b1f4b', '#b3392f'],
  ['enamorados', 'Os Enamorados', 'Melhor dupla', 'Quem ficou melhor junto do que separado?', 'Casal, rivais, irmãos de armas: vale qualquer laço.', 'dupla', '#f0b7a4', '#5a0f2e', '#e2574c'],
  ['carro', 'O Carro', 'Melhor combate', 'Qual batalha fez a mesa levantar da cadeira?', 'A luta que vocês ainda contam rodada por rodada.', 'momento', '#e98a3a', '#2b1036', '#f7dfa6'],
  ['forca', 'A Força', 'Personagem do ano', 'Quem carregou a história nas costas?', 'O personagem de jogador que marcou o ano.', 'personagem', '#e8b23c', '#571a12', '#fff0c4'],
  ['eremita', 'O Eremita', 'Melhor passado', 'Qual história de origem ainda ecoa?', 'O passado de personagem que mudou como vocês o viam.', 'personagem', '#7e9aa8', '#101b2e', '#f2c567'],
  ['roda', 'A Roda da Fortuna', 'Rolagem mais dramática', 'Qual dado parou a mesa?', 'Crítico ou desastre: a rolagem que decidiu tudo.', 'momento', '#4fa593', '#10212f', '#f3d27e'],
  ['justica', 'A Justiça', 'Escolha mais difícil', 'Qual decisão não tinha resposta certa?', 'O dilema que dividiu o grupo.', 'momento', '#dfe3d8', '#1e2c5e', '#c0392f'],
  ['enforcado', 'O Enforcado', 'Maior sacrifício', 'Quem perdeu mais para os outros ganharem?', 'O que alguém entregou, e por quem.', 'momento', '#8fb8b0', '#1b1f4a', '#e9d8a6'],
  ['morte', 'A Morte', 'Morte mais marcante', 'Qual morte ainda dói?', 'Herói, vilão ou cachorro: quem partiu e deixou silêncio.', 'momento', '#e9e4d8', '#0d0b12', '#8e1b2c'],
  ['temperanca', 'A Temperança', 'Alma da mesa', 'Quem faz a mesa ser a mesa?', 'O jogador que cuida, organiza, escuta e dá palco aos outros.', 'jogador', '#b9d3c2', '#214055', '#e7a46b'],
  ['diabo', 'O Diabo', 'Pior ideia do ano', 'Qual decisão foi tomada com confiança demais?', 'O pacto, a porta aberta, o botão vermelho apertado.', 'momento', '#b5264a', '#12060f', '#f08a4b'],
  ['torre', 'A Torre', 'Maior desastre', 'Quando foi que tudo desabou?', 'A sessão em que nada, absolutamente nada, deu certo.', 'momento', '#f08a5d', '#27134a', '#ffe08a'],
  ['estrela', 'A Estrela', 'Revelação do ano', 'Quem chegou agora e já brilhou?', 'Personagem ou jogador que apareceu este ano e surpreendeu.', 'personagem', '#8db4f0', '#14124a', '#fff2c9'],
  ['lua', 'A Lua', 'Melhor reviravolta', 'Qual virada ninguém viu chegar?', 'A traição, a máscara que caiu, o nome que mudou tudo.', 'momento', '#b7b4e6', '#1b1445', '#e9f0ff'],
  ['sol', 'O Sol', 'Momento mais engraçado', 'O que fez a mesa parar de tanto rir?', 'A piada interna que ninguém de fora vai entender.', 'momento', '#ffd45c', '#7a1f12', '#fff6d8'],
  ['julgamento', 'O Julgamento', 'Cena mais emocionante', 'Qual cena deixou alguém sem voz?', 'O reencontro, a despedida, o perdão.', 'momento', '#d6b7e0', '#2f0f45', '#f7c873'],
  ['mundo', 'O Mundo', 'Campanha do ano', 'Qual mundo vocês mais quiseram habitar?', 'A campanha que definiu o ano.', 'campanha', '#f3dfa2', '#123047', '#3e9c8c'],
];

export const ARCANOS: Arcano[] = LINHAS.map(
  ([id, nome, titulo, pergunta, convite, alvo, papel, tinta, realce], numero) => ({
    id, numero, romano: ROMANOS[numero]!, nome, titulo, pergunta, convite, alvo,
    tintas: { papel, tinta, realce }, ativo: true,
  }),
);

export const ARCANO_POR_ID: Record<string, Arcano> = Object.fromEntries(ARCANOS.map((a) => [a.id, a]));
