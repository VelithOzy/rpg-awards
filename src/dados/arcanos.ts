import type { Alvo, Arcano } from '@/nucleo/tipos';

const ROMANOS = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI', 'III'];

type Linha = [
  id: string, nome: string, titulo: string, subtitulo: string, pergunta: string, convite: string, alvo: Alvo,
  papel: string, tinta: string, realce: string,
];

// Na ordem do tarô, que dá o número de cada carta. A ordem em que o site as mostra é a de ORDEM.
// O título diz o que indicar; o nome antigo do prêmio virou a piada do subtítulo. São palavras do grupo: não "corrija".
const LINHAS: Linha[] = [
  ['louco', 'O Louco', 'NPC mais doido', 'Apepé. Doente.', 'Qual NPC é o mais doido?', 'O NPC mais esquisito do ano, daqueles que abrem a boca e a mesa inteira se entreolha.', 'npc', '#f2c14e', '#3a1430', '#c8434a'],
  ['mago', 'O Mago', 'Personagem mais anime', 'Naruto.', 'Quem é o mais anime de todos?', 'Personagem jogável ou NPC que parece ter saído de um anime.', 'figura', '#e4694f', '#2a0b1e', '#f6d38b'],
  ['sacerdotisa', 'A Sacerdotisa', 'Categoria Shiki', 'Shiki.', 'Qual foi o momento mais Shiki?', 'Quando alguém transcende o material e solta um peido mental inesquecível.', 'momento', '#a9c6e8', '#0f1c52', '#f3ead3'],
  ['imperatriz', 'A Imperatriz', 'Musa do ano', 'A mais dento de todas.', 'Qual personagem é a mais linda?', 'A personagem mulher mais linda e sexy do ano. Só vale personagem adulta.', 'figura', '#e9a3a0', '#4a1230', '#f4d9a0'],
  ['imperador', 'O Imperador', 'Melhor vilão', '', 'Qual vilão merecia ter vencido?', 'O vilão que vocês mais amaram odiar.', 'npc', '#dd4733', '#1b0710', '#f0b95a'],
  ['hierofante', 'O Hierofante', 'Melhor NPC', '', 'Qual NPC roubou a cena?', 'O NPC mais marcante do ano, de qualquer aventura.', 'npc', '#d9c7a0', '#3b1f4b', '#b3392f'],
  ['enamorados', 'Os Enamorados', 'Melhor ship', 'Todos são gays por algum motivo.', 'Qual casal a mesa já casou?', 'O casal que a mesa quer ver junto. Vale canônico, sugerido ou inventado.', 'dupla', '#f0b7a4', '#5a0f2e', '#e2574c'],
  ['carro', 'O Carro', 'Melhor combate', '', 'Qual foi a melhor luta do ano?', 'A luta mais divertida, épica ou bem jogada, mesmo que tenha sido fácil.', 'momento', '#e98a3a', '#2b1036', '#f7dfa6'],
  ['forca', 'A Força', 'Melhor personagem jogável', '', 'Quem carregou a história nas costas?', 'O personagem de jogador que mais marcou o ano.', 'personagem', '#e8b23c', '#571a12', '#fff0c4'],
  ['eremita', 'O Eremita', 'Melhor flashback', '', 'Qual flashback valeu a viagem?', 'A cena de volta ao passado que mais marcou, por ser linda ou por ser conveniente demais.', 'momento', '#7e9aa8', '#101b2e', '#f2c567'],
  ['roda', 'A Roda da Fortuna', 'Mão peluda', 'Medalha Trump de Mão Peluda.', 'Quem meteu o louco mais absurdo?', 'Quando alguém mete o louco sem pudor, principalmente os mestres: NPC ridículo, regra sem noção, ou passar por cima das regras e da boa convivência.', 'momento', '#4fa593', '#10212f', '#f3d27e'],
  ['justica', 'A Justiça', 'NPC mais odiado', 'Vamo te pegar na curva.', 'Qual NPC está jurado de morte?', 'O NPC que a mesa jurou de morte e não esqueceu.', 'npc', '#dfe3d8', '#1e2c5e', '#c0392f'],
  ['enforcado', 'O Enforcado', 'Maior mico de NPC', 'Ele está fora de posição.', 'Qual NPC pagou o maior mico?', 'O NPC que passou a maior vergonha na frente de todo mundo.', 'npc', '#8fb8b0', '#1b1f4a', '#e9d8a6'],
  ['morte', 'A Morte', 'Morte mais feia', 'Morreu feião.', 'Quem morreu mais feio?', 'A morte mais feia, boba ou sem glória. Vale personagem jogável ou NPC.', 'figura', '#e9e4d8', '#0d0b12', '#8e1b2c'],
  ['temperanca', 'A Temperança', 'NPC que mais atrapalhou', 'Estou ajudando. Não está.', 'Qual ajuda só atrapalhou?', 'O NPC que jura que está ajudando e só piora tudo.', 'npc', '#b9d3c2', '#214055', '#e7a46b'],
  ['diabo', 'O Diabo', 'Personagem mais edgy', 'Muito dark & muito fantasy.', 'Quem é o mais edgyzão de todos?', 'Capa preta, passado trágico, frase de efeito. Vale personagem jogável ou NPC.', 'figura', '#b5264a', '#12060f', '#f08a4b'],
  ['torre', 'A Torre', 'Maior desastre', 'Prêmio Titanic. Deu muita merda muito rápido.', 'O que afundou em tempo recorde?', 'O plano, a luta ou a visita que virou desastre em minutos.', 'momento', '#f08a5d', '#27134a', '#ffe08a'],
  ['estrela', 'A Estrela', 'Personagem mais overpowered', 'Prêmio Niels Bohr de Minusculidade Quântica. É muito pequeno.', 'Quem estava forte demais?', 'O mais apelão do ano, que resolvia tudo sozinho. Vale personagem jogável ou NPC.', 'figura', '#8db4f0', '#14124a', '#fff2c9'],
  ['lua', 'A Lua', 'Melhor tilt', 'Ficou tilt.', 'Quem tiltou com mais estilo?', 'O jogador que perdeu a linha, e o que causou.', 'jogador', '#b7b4e6', '#1b1445', '#e9f0ff'],
  ['sol', 'O Sol', 'Galã do ano', 'Colírio Capricho.', 'Qual personagem é o mais lindo?', 'O personagem homem mais lindo e sexy do ano. Só vale personagem adulto.', 'figura', '#ffd45c', '#7a1f12', '#fff6d8'],
  ['julgamento', 'O Julgamento', 'Combate mais difícil', 'pressao baxo. Tava muito spicy.', 'Qual luta fez a pressão cair?', 'A luta que quase levou todo mundo.', 'momento', '#d6b7e0', '#2f0f45', '#f7c873'],
  ['mundo', 'O Mundo', 'Melhor campanha', '', 'Qual foi a melhor campanha?', 'As campanhas do ano já estão na disputa. Aqui ninguém indica: você escolhe na votação.', 'campanha', '#f3dfa2', '#123047', '#3e9c8c'],
  // Acabaram os arcanos maiores. Esta vem do naipe de copas: três companheiros que celebram juntos.
  ['copas', 'O Três de Copas', 'Melhor Grupo', '', 'Qual foi o melhor grupo?', 'Os grupos do ano já estão na disputa. Aqui ninguém indica: você escolhe na votação.', 'grupo', '#d3e08c', '#16382f', '#f0a05c'],
];

/** Esta começa desligada, e o mestre liga se quiser. */
const RESERVA = 'eremita';

/**
 * Da mais boba à mais séria, para o suspense crescer: da cauda à cabeça do dragão, na indicação,
 * na votação e na cerimônia. Na direção, o mestre ainda pode trocar a ordem da noite.
 */
const ORDEM = [
  'mago', 'louco', 'estrela', 'enforcado', 'imperatriz', 'temperanca', 'sol', 'sacerdotisa', 'roda', 'lua', 'morte',
  'torre', 'justica', 'diabo', 'julgamento', 'enamorados', 'carro', 'eremita', 'hierofante', 'imperador', 'forca', 'copas', 'mundo',
];

export const ARCANOS: Arcano[] = LINHAS.map(
  ([id, nome, titulo, subtitulo, pergunta, convite, alvo, papel, tinta, realce], numero) => ({
    id, numero, lugar: ORDEM.indexOf(id), romano: ROMANOS[numero]!, nome, titulo, ...(subtitulo && { subtitulo }), pergunta, convite, alvo,
    tintas: { papel, tinta, realce }, ativo: id !== RESERVA,
  }),
).sort((a, b) => a.lugar - b.lugar);

export const ARCANO_POR_ID: Record<string, Arcano> = Object.fromEntries(ARCANOS.map((a) => [a.id, a]));
