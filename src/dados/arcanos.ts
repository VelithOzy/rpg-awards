import type { Alvo, Arcano } from '@/nucleo/tipos';

const ROMANOS = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

type Linha = [
  id: string, nome: string, titulo: string, subtitulo: string, pergunta: string, convite: string, alvo: Alvo,
  papel: string, tinta: string, realce: string,
];

// Na ordem do tarô, que dá o número de cada carta. A ordem em que o site as mostra é a de ORDEM.
// Os títulos são os do grupo, do jeito que ele fala: não "corrija" grafia nem piada.
const LINHAS: Linha[] = [
  ['louco', 'O Louco', 'NPC Apepé', 'Doente.', 'Qual NPC não está bem da cabeça?', 'Aquele que abriu a boca e a mesa inteira se entreolhou.', 'npc', '#f2c14e', '#3a1430', '#c8434a'],
  ['mago', 'O Mago', 'Naruto', 'Naruto.', 'Quem é o mais Naruto?', 'Quem foi mais Naruto este ano. Você já pensou em alguém.', 'figura', '#e4694f', '#2a0b1e', '#f6d38b'],
  ['sacerdotisa', 'A Sacerdotisa', 'Categoria Shiki', 'Shiki.', 'Qual foi o momento mais Shiki?', 'Só quem estava na mesa vai entender.', 'momento', '#a9c6e8', '#0f1c52', '#f3ead3'],
  ['imperatriz', 'A Imperatriz', 'Dento', 'A mais dento de todas.', 'Quem é a mais dento?', 'Só vale personagem adulta. De resto, você sabe.', 'figura', '#e9a3a0', '#4a1230', '#f4d9a0'],
  ['imperador', 'O Imperador', 'Melhor vilão', '', 'Qual vilão merecia ter vencido?', 'Quem vocês mais amaram odiar.', 'npc', '#c9372c', '#1b0710', '#f0b95a'],
  ['hierofante', 'O Hierofante', 'Melhor NPC', '', 'Qual NPC roubou a cena?', 'Aquele que era para durar uma cena e ficou para sempre.', 'npc', '#d9c7a0', '#3b1f4b', '#b3392f'],
  ['enamorados', 'Os Enamorados', 'Melhor ship', 'Todos são gays por algum motivo.', 'Qual casal a mesa já casou?', 'Canônico, sugerido ou inventado na hora do lanche.', 'dupla', '#f0b7a4', '#5a0f2e', '#e2574c'],
  ['carro', 'O Carro', 'pressao baxo', 'Tava muito spicy.', 'Qual luta fez a pressão cair?', 'O combate que quase levou todo mundo.', 'momento', '#e98a3a', '#2b1036', '#f7dfa6'],
  ['forca', 'A Força', 'Melhor personagem jogável', '', 'Quem carregou a história nas costas?', 'O personagem de jogador que marcou o ano.', 'personagem', '#e8b23c', '#571a12', '#fff0c4'],
  ['eremita', 'O Eremita', 'Melhor passado', '', 'Qual história de origem ainda ecoa?', 'O passado de personagem que mudou como vocês o viam.', 'personagem', '#7e9aa8', '#101b2e', '#f2c567'],
  ['roda', 'A Roda da Fortuna', 'Medalha Trump de Mão Peluda', 'Ele tá caralho.', 'O que passou do ponto e ninguém conseguiu impedir?', 'Bicho, arma, montaria, votação: vale tudo que estava demais.', 'momento', '#4fa593', '#10212f', '#f3d27e'],
  ['justica', 'A Justiça', 'Vamo te pegar na curva award', 'NPC red skull, jurado de morte.', 'Quem o grupo vai pegar na curva?', 'O NPC que a mesa jurou de morte e não esqueceu.', 'npc', '#dfe3d8', '#1e2c5e', '#c0392f'],
  ['enforcado', 'O Enforcado', 'NPC Micão', 'Ele está fora de posição.', 'Qual NPC pagou o maior mico?', 'Estava no lugar errado, na hora errada, com a pose errada.', 'npc', '#8fb8b0', '#1b1f4a', '#e9d8a6'],
  ['morte', 'A Morte', 'Morreu feião', 'Morri.', 'Quem morreu mais feio?', 'A morte sem glória nenhuma que ninguém vai deixar esquecer.', 'figura', '#e9e4d8', '#0d0b12', '#8e1b2c'],
  ['temperanca', 'A Temperança', 'NPC Estou Ajudando', 'Não está.', 'Qual ajuda só atrapalhou?', 'O aliado cuja boa vontade custou caro.', 'npc', '#b9d3c2', '#214055', '#e7a46b'],
  ['diabo', 'O Diabo', 'Muito Dark & Muito Fantasy', 'O mais edgyzão de todos.', 'Quem sofreu mais bonito no escuro?', 'Capa preta, passado trágico, frase de efeito. Você sabe quem é.', 'figura', '#b5264a', '#12060f', '#f08a4b'],
  ['torre', 'A Torre', 'Prêmio Titanic', 'Deu muita merda muito rápido.', 'Quando tudo afundou em tempo recorde?', 'O plano, a luta ou a visita que virou naufrágio em minutos.', 'momento', '#f08a5d', '#27134a', '#ffe08a'],
  ['estrela', 'A Estrela', 'Prêmio Niels Bohr de Minusculidade Quântica', 'É muito pequeno.', 'Quem precisa de microscópio para entrar em combate?', 'Quem é tão pequeno que a física ainda não explica.', 'figura', '#8db4f0', '#14124a', '#fff2c9'],
  ['lua', 'A Lua', 'Melhor tilt', 'Ficou tilt.', 'Quem tiltou com mais estilo?', 'Quem perdeu a linha, e o que causou.', 'jogador', '#b7b4e6', '#1b1445', '#e9f0ff'],
  ['sol', 'O Sol', 'Colírio Capricho', 'O mais tesudo, mas sem ser adolescente.', 'Quem merecia o pôster na parede?', 'Só vale personagem adulto. De resto, siga o coração.', 'figura', '#ffd45c', '#7a1f12', '#fff6d8'],
  ['julgamento', 'O Julgamento', 'Cena mais emocionante', '', 'Qual cena deixou alguém sem voz?', 'O reencontro, a despedida, o perdão.', 'momento', '#d6b7e0', '#2f0f45', '#f7c873'],
  ['mundo', 'O Mundo', 'Melhor aventura', '', 'Em qual mundo vocês mais quiseram estar?', 'A campanha ou o arco que definiu o ano.', 'campanha', '#f3dfa2', '#123047', '#3e9c8c'],
];

/** São 20 categorias para 22 arcanos: estas duas começam desligadas e o mestre liga se quiser. */
const RESERVAS = ['eremita', 'julgamento'];

/**
 * Da mais boba à mais séria, para o suspense crescer: da cauda à cabeça do dragão, na indicação,
 * na votação e na cerimônia. Na direção, o mestre ainda pode trocar a ordem da noite.
 */
const ORDEM = [
  'mago', 'louco', 'estrela', 'enforcado', 'imperatriz', 'temperanca', 'sol', 'sacerdotisa', 'roda', 'lua', 'morte',
  'torre', 'justica', 'diabo', 'carro', 'enamorados', 'eremita', 'julgamento', 'hierofante', 'imperador', 'forca', 'mundo',
];

export const ARCANOS: Arcano[] = LINHAS.map(
  ([id, nome, titulo, subtitulo, pergunta, convite, alvo, papel, tinta, realce], numero) => ({
    id, numero, lugar: ORDEM.indexOf(id), romano: ROMANOS[numero]!, nome, titulo, ...(subtitulo && { subtitulo }), pergunta, convite, alvo,
    tintas: { papel, tinta, realce }, ativo: !RESERVAS.includes(id),
  }),
).sort((a, b) => a.lugar - b.lugar);

export const ARCANO_POR_ID: Record<string, Arcano> = Object.fromEntries(ARCANOS.map((a) => [a.id, a]));
