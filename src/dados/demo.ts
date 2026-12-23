/**
 * Semente da demonstração: um grupo inventado, com um ano inteiro de mesa.
 * Só é baixada quando não há Firebase (ver src/nucleo/armazem/index.ts).
 *
 * Quem é quem: `demo-mestre` é o mestre; `demo-{jogadorId}` é cada jogador.
 * O "eu" padrão é `ligia` (EU_DEMO), com 8 votos dados e 14 por dar. Dudu não
 * indicou nem votou nada: serve para ver as telas vazias.
 */
import { JOGADORES_DEMO, MESTRE_DEMO, uidDemo } from './demoJogadores';

export { EU_DEMO, JOGADORES_DEMO, MESTRE_DEMO, uidDemo, type JogadorDemo } from './demoJogadores';

type No = Record<string, unknown>;
const DIA = 86_400_000;

/** Tira `undefined`, para as linhas curtas abaixo poderem omitir colunas. */
const obj = (o: No): No => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

// ---------------------------------------------------------------- elenco

const CAMPANHAS: [id: string, nome: string, detalhe: string][] = [
  ['sal', 'A Coroa de Sal', 'D&D 5e. Piratas, marés malditas e um trono no fundo do mar. Mestrada por Tomás.'],
  ['neon', 'Neon sobre Santos', 'Cyberpunk RED. O porto em 2077, com chuva ácida e pastel. Mestrada por Íris.'],
  ['sanatorio', 'O Sanatório de Pedra Branca', 'Chamado de Cthulhu. Serra mineira, 1931. Mestrada por Nando.'],
  ['valdorna', 'Os Últimos de Valdorna', 'Tormenta20. Dois heróis, um cachorro e um reino que já caiu. Mestrada por Bia.'],
];

const PERSONAGENS: [id: string, nome: string, detalhe: string, campanha: string, jogador: string][] = [
  ['brisa', 'Brisa Marenco', 'Clériga da Tempestade', 'sal', 'Bia Valadares'],
  ['olavo', 'Capitão Olavo Três-Dentes', 'Bardo, capitão por insistência', 'sal', 'Caju'],
  ['nix', 'Nix', 'Ladina, ex-órfã, atual problema', 'sal', 'Lígia Moreno'],
  ['gromo', 'Gromo Casca-Grossa', 'Bárbaro com pavor de galinhas', 'sal', 'Dudu Pacheco'],
  ['vex', 'Vex', 'Trilha-rede que não dorme', 'neon', 'Lígia Moreno'],
  ['sibila', 'Doutora Sibila Prado', 'Médica de rua sem registro', 'neon', 'Bia Valadares'],
  ['tonho', 'Tonho Cromado', 'Segurança, 70% metal, 30% saudade', 'neon', 'Nando Serrat'],
  ['anselmo', 'Padre Anselmo Rocha', 'Jesuíta que leu demais', 'sanatorio', 'Tomás Quintela'],
  ['helena', 'Helena Duarte', 'Repórter do Correio da Serra', 'sanatorio', 'Íris Távora'],
  ['candeia', 'Zé Candeia', 'Coveiro, testemunha profissional', 'sanatorio', 'Caju'],
  ['ferraz', 'Sor Ferraz', 'Cavaleiro que quebrou o juramento', 'valdorna', 'Nando Serrat'],
  ['pipoca', 'Pipoca', 'Goblin inventor, sem sobrancelhas', 'valdorna', 'Dudu Pacheco'],
];

const NPCS: [id: string, nome: string, detalhe: string, campanha: string][] = [
  ['corvina', 'Almirante Corvina Salgueiro', 'Dona da frota que afundou o pai de Nix', 'sal'],
  ['baltazar', 'Seu Baltazar', 'Taverneiro da Lula Manca', 'sal'],
  ['mae9', 'MÃE-9', 'Inteligência que administra o porto', 'neon'],
  ['neide', 'Dona Neide do Pastel', 'Vende pastel e segredos na Ponta da Praia', 'neon'],
  ['brandao', 'Doutor Aurélio Brandão', 'Diretor do sanatório desde 1874', 'sanatorio'],
  ['celeste', 'Irmã Celeste', 'Enfermeira que nunca pisca', 'sanatorio'],
  ['cinzento', 'O Rei Cinzento', 'Rei morto que ainda governa Valdorna', 'valdorna'],
  ['biscoito', 'Biscoito', 'Cachorro de três patas', 'valdorna'],
];

function montarElenco(): No {
  const elenco: No = {};
  for (const [id, nome, detalhe] of CAMPANHAS) elenco[`camp-${id}`] = { tipo: 'campanha', nome, detalhe };
  for (const [id, nome, detalhe, c, jogador] of PERSONAGENS)
    elenco[`pers-${id}`] = { tipo: 'personagem', nome, detalhe, campanhaId: `camp-${c}`, jogador };
  for (const [id, nome, detalhe, c] of NPCS) elenco[`npc-${id}`] = { tipo: 'npc', nome, detalhe, campanhaId: `camp-${c}` };
  for (const j of JOGADORES_DEMO) elenco[`jog-${j.jogadorId}`] = { tipo: 'jogador', nome: j.nome };
  return elenco;
}

// ------------------------------------------------------------- indicados

const SAL = 'A Coroa de Sal';
const NEON = 'Neon sobre Santos';
const SAN = 'O Sanatório de Pedra Branca';
const VAL = 'Os Últimos de Valdorna';

type LinhaIndicado = [nome: string, detalhe: string, origem: string];
/** O id de cada um é `{arcano}-{posição}`, a partir de 1. */
const INDICADOS: Record<string, LinhaIndicado[]> = {
  louco: [
    ['Quarenta galinhas no convés', 'Nix soltou as galinhas para distrair a guarda. A guarda fugiu. Gromo também.', SAL],
    ['A catapulta de um goblin só', 'Pipoca mirou na torre, faltou pedra, e ele mesmo entrou na concha.', VAL],
    ['Fingir que o navio estava com peste', 'Olavo pintou bolinhas em todo mundo com tinta de lula. O porto abriu passagem.', SAL],
    ['Entrar no servidor pelo delivery', 'Vex invadiu a torre da MÃE-9 pelo aplicativo de entrega de pastel.', NEON],
    ['Internar-se por vontade própria', 'Helena pediu um quarto no sanatório. Deram o mesmo de 1907.', SAN],
  ],
  mago: [
    ['Criar água dentro do canhão', 'Brisa molhou a pólvora de trinta canhões sem sair do lugar.', SAL],
    ['Cirurgia com kit de churrasco', 'Sibila tirou a bala do Tonho com pegador de carne e muita fé.', NEON],
    ['A sanfona que ninou o kraken', 'Olavo gastou Sugestão num polvo de oitenta metros. Ele dormiu.', SAL],
    ['O sino da capela como arma', 'Padre Anselmo entendeu que a coisa caçava pelo som e fez o sino tocar do outro lado do vale.', SAN],
  ],
  sacerdotisa: [
    ['A fotografia de 1907', 'Helena está na foto. Helena nasceu em 1903.', SAN],
    ['Quem escreve os bilhetes na garrafa', 'Sete garrafas, a letra de Nix, datas que ainda não chegaram.', SAL],
    ['O nono andar que não existe', 'O elevador do porto para num andar que nenhuma planta mostra.', NEON],
    ['O nome raspado do trono', 'Alguém apagou o verdadeiro rei de Valdorna. À unha.', VAL],
    ['Por que a Irmã Celeste não pisca', 'Três sessões de aposta. Todo mundo errou.', SAN],
  ],
  imperatriz: [
    ['Bia como Brisa Marenco', 'Discutia com a própria deusa em voz alta, e às vezes perdia.', SAL],
    ['Nando como Sor Ferraz', 'Ficou uma sessão inteira sem falar, e ninguém achou que era timidez.', VAL],
    ['Íris como Helena Duarte', 'O caderninho de repórter era de verdade. Está preenchido.', SAN],
    ['Caju como Zé Candeia', 'Trocou o pirata pelo coveiro e ninguém reconheceu a voz.', SAN],
  ],
  imperador: [
    ['Almirante Corvina Salgueiro', 'Mandou flores ao enterro de quem ela mesma afundou.', SAL],
    ['MÃE-9', 'Nunca levantou a voz. Chamava todo mundo de meu bem.', NEON],
    ['Doutor Aurélio Brandão', 'Oferecia chá antes de cada horror. O chá era ótimo.', SAN],
    ['O Rei Cinzento', 'Só queria que alguém ficasse para jantar.', VAL],
  ],
  hierofante: [
    ['Dona Neide do Pastel', 'Era para ser um cenário. Virou a maior rede de informação da Baixada.', NEON],
    ['Seu Baltazar', 'Faliu quatro tavernas por culpa do grupo e guardou a mesa em todas.', SAL],
    ['Biscoito', 'Três patas, nenhum medo, voto de Minerva em toda decisão.', VAL],
    ['Irmã Celeste', 'Assustou a mesa por dez sessões e salvou todo mundo na última.', SAN],
  ],
  enamorados: [
    ['Nix e Gromo', 'Ela roubava, ele pedia desculpa. Ele ainda devolvia o troco.', SAL],
    ['Sor Ferraz e Pipoca', 'Um cavaleiro sem fé e um goblin sem sobrancelhas criando um cachorro.', VAL],
    ['Vex e MÃE-9', 'Ninguém devia conversar tanto com o inimigo.', NEON],
    ['Padre Anselmo e Zé Candeia', 'Um rezava, o outro cavava. Dividiam o conhaque.', SAN],
    ['Olavo e o próprio reflexo', 'O relacionamento mais estável da campanha.', SAL],
  ],
  carro: [
    ['A ponte de vidro', 'Sor Ferraz contra o Rei Cinzento, com a ponte rachando a cada rodada.', VAL],
    ['O abordo do Boa Ventura', 'Três navios, uma tempestade e Brisa chamando raio no próprio mastro.', SAL],
    ['Tiroteio na balsa', 'Tonho segurou a rampa sozinho enquanto a balsa afundava de lado.', NEON],
    ['A coisa na lavanderia', 'Nenhuma arma funcionou. Venceram com soda cáustica e gritaria.', SAN],
  ],
  forca: [
    ['Nix', 'Começou roubando moedas e terminou devolvendo um reino.', SAL],
    ['Sor Ferraz', 'Quebrou o juramento e passou o ano inteiro colando os pedaços.', VAL],
    ['Helena Duarte', 'Foi investigar o sanatório e descobriu que nunca tinha saído dele.', SAN],
    ['Vex', 'Esqueceu a própria irmã para que Santos tivesse amanhã.', NEON],
    ['Gromo Casca-Grossa', 'Segurou o Portão da Maré. Ainda está segurando.', SAL],
  ],
  eremita: [
    ['Brisa e o farol apagado', 'Ela era a faroleira na noite em que o navio do irmão não voltou.', SAL],
    ['Tonho antes do cromo', 'Cada peça de metal tem o nome de alguém que ele não conseguiu proteger.', NEON],
    ['A primeira cova de Zé Candeia', 'Enterrou a própria mãe aos nove anos, porque não havia mais ninguém.', SAN],
    ['O irmão de Sor Ferraz', 'O juramento que ele quebrou foi o de matar o irmão.', VAL],
  ],
  roda: [
    ['Dois uns com vantagem', 'Olavo só precisava descer do barril. Caju ficou olhando os dados por um minuto.', SAL],
    ['O 20 no último teste de morte', 'Brisa já estava sem voz. Levantou com um raio na mão.', SAL],
    ['O 01 na foto', 'Sanidade cheia, um por cento de chance. Helena não gritou. Riu.', SAN],
    ['Pipoca acerta a própria mira', 'Precisava de 20 para acertar a janela da torre, voando. Tirou 20.', VAL],
  ],
  justica: [
    ['Porto Lume ou a tripulação', 'Havia tempo para salvar um dos dois. Eles discutiram por quarenta minutos.', SAL],
    ['Desligar a MÃE-9', 'Ela mantinha a cidade viva e o povo preso, com o mesmo cabo.', NEON],
    ['Contar a verdade a Helena', 'Padre Anselmo sabia da foto. Calou por três sessões.', SAN],
    ['Coroar ou queimar o trono', 'Valdorna podia ter outro rei. Sor Ferraz trouxe a tocha.', VAL],
  ],
  enforcado: [
    ['As lembranças de Vex', 'O preço para apagar a MÃE-9 era apagar o rosto da irmã.', NEON],
    ['O navio Boa Ventura', 'Brisa afundou a própria casa para fechar o canal.', SAL],
    ['A mão direita de Sor Ferraz', 'Era a mão da espada. Ele deu mesmo assim.', VAL],
    ['O silêncio de Padre Anselmo', 'Ficou no sanatório para a porta continuar fechada.', SAN],
  ],
  morte: [
    ['Gromo no Portão da Maré', 'Mandou todo mundo correr. Pediu só que ninguém contasse das galinhas.', SAL],
    ['Biscoito', 'Quatro lobos. Três patas. Nenhum passo atrás.', VAL],
    ['Padre Anselmo', 'Zé Candeia já tinha cavado aquela cova. O nome estava na pedra.', SAN],
    ['Seu Baltazar', 'Morreu atrás do balcão, com a mesa do grupo posta.', SAL],
  ],
  temperanca: [
    ['Íris Távora', 'Mestrou pela primeira vez e mandou resumo ilustrado toda segunda.', 'Mestra de Neon sobre Santos'],
    ['Dudu Pacheco', 'Chega antes, sai depois, leva o pão de queijo.', 'Gromo e Pipoca'],
    ['Tomás Quintela', 'Marca a sessão, remarca a sessão, nunca perde a paciência.', 'Mestre de A Coroa de Sal'],
    ['Bia Valadares', 'Pergunta sempre "e o seu personagem, o que acha?" para quem está quieto.', 'Mestra de Os Últimos de Valdorna'],
  ],
  diabo: [
    ['"É só latim"', 'Padre Anselmo leu o livro em voz alta. Inteiro. Com boa dicção.', SAN],
    ['Assinar sem ler', 'Olavo vendeu a alma por um chapéu. O chapéu é bonito, admita.', SAL],
    ['O bolo com pavio', 'Pipoca fez o bolo de aniversário do Rei. E acendeu a vela errada.', VAL],
    ['Dar a senha para a geladeira', 'Tonho achou que era a MÃE-9. Depois era mesmo.', NEON],
    ['Separar o grupo no porão', 'Eram cinco porões.', SAN],
  ],
  torre: [
    ['O casamento da Almirante', 'Era para roubar um anel. Afundaram a igreja.', SAL],
    ['O assalto ao cofre do cais', 'O alarme tocou antes de alguém entrar.', NEON],
    ['A ceia dos internos', 'Ninguém devia ter servido vinho.', SAN],
    ['O cerco de Valdorna', 'Pipoca abriu o portão para tomar um ar.', VAL],
  ],
  estrela: [
    ['Pipoca', 'Nasceu para ser piada de uma sessão. Tem até brasão agora.', VAL],
    ['Zé Candeia', 'Entrou na quarta sessão e sabia mais que todo mundo desde o começo.', SAN],
    ['Doutora Sibila Prado', 'Bia fez a ficha em dez minutos e nunca mais largou.', NEON],
    ['Íris Távora', 'Primeira campanha mestrada na vida, e que campanha.', 'Mestra de Neon sobre Santos'],
  ],
  lua: [
    ['Helena nunca saiu do sanatório', 'O jornal, o trem, a pensão: tudo dentro do quarto 12.', SAN],
    ['A MÃE-9 tem a voz da mãe de Vex', 'Lígia largou os dados e saiu para tomar água.', NEON],
    ['Seu Baltazar é o rei afogado', 'A Coroa de Sal passou o ano pendurada em cima do balcão.', SAL],
    ['O Rei Cinzento é o irmão', 'Sor Ferraz levantou o elmo e reconheceu os olhos.', VAL],
  ],
  sol: [
    ['Vinte minutos com a geladeira', 'Tonho negociou reféns com um eletrodoméstico. Conseguiu gelo.', NEON],
    ['Gromo e a galinha solitária', 'Um bárbaro de dois metros em cima da mesa, pedindo ajuda.', SAL],
    ['"Boa noite, eu sou o cadáver"', 'Zé Candeia tentou se disfarçar no próprio local de trabalho.', SAN],
    ['O discurso do chapéu', 'Olavo fez um funeral para o chapéu. Durou mais que o do pai de Nix.', SAL],
    ['Pipoca descobre a escada', 'Depois de quarenta minutos tentando escalar a parede ao lado.', VAL],
  ],
  julgamento: [
    ['A carta que Gromo ditou', 'Nix leu em voz alta. Ele não sabia escrever, mas sabia o que dizer.', SAL],
    ['O perdão de Sor Ferraz', 'Não foi com palavras. Ele pôs mais um prato na mesa.', VAL],
    ['Sibila conta a Vex quem era a irmã', 'Toda manhã, do começo, com a mesma paciência.', NEON],
    ['O último sino de Pedra Branca', 'Zé Candeia tocou doze vezes e tirou o chapéu.', SAN],
  ],
  mundo: [
    ['A Coroa de Sal', 'Trinta e uma sessões, quatro tavernas, um trono e muita galinha.', 'D&D 5e, mestrada por Tomás'],
    ['Neon sobre Santos', 'A chuva ácida, o pastel e a cidade que respira por cabo.', 'Cyberpunk RED, mestrada por Íris'],
    ['O Sanatório de Pedra Branca', 'Doze sessões de luz apagada e ninguém querendo ir ao banheiro sozinho.', 'Chamado de Cthulhu, mestrada por Nando'],
    ['Os Últimos de Valdorna', 'Dois jogadores, um cachorro e o fim do mundo.', 'Tormenta20, mestrada por Bia'],
  ],
};

function montarIndicados(): No {
  return Object.fromEntries(
    Object.entries(INDICADOS).map(([arcano, linhas]) => [
      arcano,
      Object.fromEntries(linhas.map(([nome, detalhe, origem], i) => [`${arcano}-${i + 1}`, { nome, detalhe, origem, ordem: i }])),
    ]),
  );
}

// ----------------------------------------------------------------- votos

const ORDEM = Object.keys(INDICADOS);
/**
 * Uma posição por arcano, na ordem da jornada; 0 é "não votou".
 * `eremita` (a décima) fica sem nenhum voto e `lua` (a décima nona) empata em 2 a 2 a 1.
 */
const VOTOS: Record<string, number[]> = {
  //       0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21
  bia:   [ 1, 3, 1, 2, 1, 1, 2, 1, 1, 0, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  tomas: [ 2, 2, 1, 1, 1, 2, 1, 1, 2, 0, 1, 2, 1, 1, 2, 2, 1, 1, 2, 1, 2, 3],
  caju:  [ 1, 1, 5, 2, 2, 1, 2, 2, 1, 0, 1, 1, 0, 2, 1, 1, 2, 1, 2, 3, 1, 1],
  nando: [ 1, 3, 1, 1, 1, 1, 1, 3, 5, 0, 1, 1, 2, 1, 1, 4, 1, 2, 1, 1, 3, 2],
  iris:  [ 5, 3, 2, 2, 3, 3, 2, 1, 1, 0, 3, 3, 1, 1, 2, 1, 4, 1, 4, 2, 1, 1],
  ligia: [ 4, 0, 1, 0, 1, 1, 0, 0, 0, 0, 2, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 0],
};

function montarVotos(agora: number): No {
  return Object.fromEntries(
    Object.entries(VOTOS).map(([jogador, escolhas], j) => [
      jogador,
      Object.fromEntries(
        escolhas.flatMap((n, i) => {
          const arcano = ORDEM[i]!;
          return n ? [[arcano, { indicadoId: `${arcano}-${n}`, em: agora - DIA * 2 + j * 3_600_000 + i * 45_000 }]] : [];
        }),
      ),
    ]),
  );
}

// ------------------------------------------------------------ indicações

type LinhaIndicacao = [arcano: string, texto: string, extra?: { quem?: string; c?: string; motivo?: string; e?: string[] }];
/**
 * De propósito bagunçadas, para o Oráculo ter trabalho: apelidos, erros de
 * digitação, a mesma cena contada de vários jeitos, coisa na categoria errada
 * e uma ou outra que não diz nada. Não arrume.
 */
const INDICACOES: Record<string, LinhaIndicacao[]> = {
  bia: [
    ['louco', 'As galinhas da Nix no navio da almirante', { quem: 'Nix', c: 'sal', motivo: 'eu ainda ouço o cacarejo', e: ['pers-nix'] }],
    ['louco', 'pipoca se jogando de catapulta', { c: 'valdorna', e: ['pers-pipoca'] }],
    ['mago', 'Olavo fazendo o kraken dormir com sanfona', { quem: 'Caju', c: 'sal', e: ['pers-olavo'] }],
    ['sacerdotisa', 'a foto da Helena de 1907!!!', { c: 'sanatorio', motivo: 'não dormi' }],
    ['imperatriz', 'Sor Ferraz', { quem: 'Nando', c: 'valdorna', e: ['pers-ferraz'] }],
    ['imperador', 'Almirante Corvina', { c: 'sal', e: ['npc-corvina'], motivo: 'as flores no enterro, gente' }],
    ['hierofante', 'Dona Neide do Pastel', { c: 'neon', e: ['npc-neide'] }],
    ['enamorados', 'Ferraz e Pipoca, pais do Biscoito', { c: 'valdorna', e: ['pers-ferraz', 'pers-pipoca'] }],
    ['carro', 'Sor Ferraz x Rei Cinzento na ponte de vidro', { c: 'valdorna' }],
    ['forca', 'Nix', { c: 'sal', e: ['pers-nix'] }],
    ['eremita', 'o irmão do Ferraz, quando a gente entende o juramento', { c: 'valdorna' }],
    ['roda', 'meu 20 no teste de morte da Brisa', { c: 'sal', motivo: 'eu já tinha pegado outra ficha', e: ['pers-brisa'] }],
    ['justica', 'Salvar Porto Lume ou salvar os marujos', { c: 'sal' }],
    ['enforcado', 'A Vex apagar a memória da irmã', { quem: 'Lígia', c: 'neon', e: ['pers-vex'] }],
    ['morte', 'GROMO', { c: 'sal', e: ['pers-gromo'], motivo: 'sem comentários' }],
    ['temperanca', 'Íris', { e: ['jog-iris'], motivo: 'os resumos de segunda-feira' }],
    ['diabo', 'padre lendo o livro em voz alta', { c: 'sanatorio' }],
    ['torre', 'o casamento da Corvina', { c: 'sal' }],
    ['estrela', 'Pipoca', { c: 'valdorna', e: ['pers-pipoca'] }],
    ['lua', 'Helena nunca ter saído do hospício', { c: 'sanatorio' }],
    ['sol', 'Tonho conversando com a geladeira', { quem: 'Nando', c: 'neon' }],
    ['julgamento', 'carta do Gromo lida pela Nix', { c: 'sal', motivo: 'chorei no mudo' }],
    ['mundo', 'A Coroa de Sal', { c: 'sal', e: ['camp-sal'] }],
  ],
  tomas: [
    ['louco', 'Pipoca virar munição da própria catapulta', { quem: 'Dudu', c: 'valdorna' }],
    ['louco', 'soltar 40 galinhas como distração, e dar certo', { c: 'sal' }],
    ['mago', 'A Sibila operar o Tonho com pegador de churrasco', { c: 'neon', e: ['pers-sibila'] }],
    ['mago', 'molhar a pólvora com Criar Água', { quem: 'Bia', c: 'sal' }],
    ['sacerdotisa', 'Fotografia antiga em que a Helena aparece', { c: 'sanatorio' }],
    ['imperatriz', 'Bia fazendo a Brisa brigar com a deusa', { c: 'sal', e: ['pers-brisa'] }],
    ['imperador', 'o Dr. Brandão e o cházinho', { c: 'sanatorio' }],
    ['hierofante', 'Biscoito, o cachorro', { c: 'valdorna', e: ['npc-biscoito'] }],
    ['hierofante', 'A enfermeira que não pisca', { c: 'sanatorio' }],
    ['enamorados', 'Nix e Gromo', { c: 'sal', e: ['pers-nix', 'pers-gromo'] }],
    ['carro', 'O duelo na ponte que quebrava', { c: 'valdorna', motivo: 'cada rodada um pedaço a menos' }],
    ['forca', 'Sor Ferraz', { c: 'valdorna', e: ['pers-ferraz'] }],
    ['eremita', 'O farol da Brisa', { c: 'sal' }],
    ['roda', 'Caju tirando dois 1 com vantagem pra descer de um barril', { c: 'sal' }],
    ['justica', 'desligar ou não a MÃE-9', { c: 'neon' }],
    ['enforcado', 'Vex esquecer a irmã', { c: 'neon', e: ['pers-vex'] }],
    ['morte', 'Gromo segurando o portão', { c: 'sal' }],
    ['temperanca', 'Dudu, pelo pão de queijo e por tudo', { e: ['jog-dudu'] }],
    ['diabo', 'o bolo-bomba de aniversário', { c: 'valdorna' }],
    ['torre', 'O casório que terminou com a igreja no fundo do mar', { c: 'sal' }],
    ['lua', 'a voz da MÃE-9 ser a da mãe da Vex', { c: 'neon' }],
    ['sol', 'negociação de reféns com a geladeira', { c: 'neon' }],
    ['mundo', 'Sanatório de Pedra Branca', { c: 'sanatorio', e: ['camp-sanatorio'] }],
  ],
  ligia: [
    ['louco', 'minhas galinhas, com licença', { quem: 'eu mesma', c: 'sal' }],
    ['louco', 'hackear a torre pelo app do pastel', { c: 'neon', e: ['pers-vex'] }],
    ['mago', 'ninar o kraken', { c: 'sal' }],
    ['sacerdotisa', 'As garrafas com a MINHA letra que eu não escrevi', { c: 'sal', motivo: 'Tomás me deve explicações' }],
    ['sacerdotisa', 'Foto 1907', { c: 'sanatorio' }],
    ['imperatriz', 'Nando de Ferraz, a sessão muda', { c: 'valdorna', e: ['pers-ferraz'] }],
    ['imperador', 'mae 9', { c: 'neon' }],
    ['hierofante', 'NEIDE', { c: 'neon', e: ['npc-neide'], motivo: 'pastel de vento e chantagem' }],
    ['enamorados', 'Pipoca + Ferraz', { c: 'valdorna' }],
    ['carro', 'abordagem do Boa Ventura na tempestade', { c: 'sal' }],
    ['forca', 'Gromo casca grossa', { c: 'sal', e: ['pers-gromo'] }],
    ['roda', 'O vinte da Bia no último death save', { c: 'sal' }],
    ['justica', 'Porto Lume', { c: 'sal' }],
    ['enforcado', 'A Brisa afundando o proprio navio', { c: 'sal' }],
    ['morte', 'o Biscoitoooo', { c: 'valdorna', motivo: 'não falo sobre isso' }],
    ['morte', 'Grommo no portão da maré', { c: 'sal' }],
    ['temperanca', 'a Iris, mestrando de primeira', { e: ['jog-iris'] }],
    ['diabo', '"é só latim"', { quem: 'Tomás', c: 'sanatorio' }],
    ['torre', 'assalto do cofre em que o alarme tocou antes da gente entrar', { c: 'neon' }],
    ['estrela', 'Zé Candeia', { c: 'sanatorio', e: ['pers-candeia'] }],
    ['lua', 'Rei Cinzento = irmão do Ferraz', { c: 'valdorna' }],
    ['sol', 'O Gromo em cima da mesa por causa de UMA galinha', { c: 'sal' }],
    ['julgamento', 'a carta do gromo', { c: 'sal' }],
    ['mundo', 'Coroa de Sal', { c: 'sal', e: ['camp-sal'] }],
  ],
  caju: [
    ['louco', 'a peste falsa do navio, com bolinha de tinta de lula', { quem: 'Olavo, modéstia à parte', c: 'sal' }],
    ['louco', 'galinha', {}],
    ['mago', 'eu', { motivo: 'sanfona + polvo' }],
    ['mago', 'água na polvora do canhão', { c: 'sal' }],
    ['sacerdotisa', 'pq a freira nao pisca??', { c: 'sanatorio' }],
    ['imperatriz', 'a iris com o caderninho de verdade', { c: 'sanatorio', e: ['pers-helena'] }],
    ['imperador', 'corvina', { c: 'sal' }],
    ['hierofante', 'Seu Baltazar (faliu 4x por nossa causa)', { c: 'sal', e: ['npc-baltazar'] }],
    ['enamorados', 'padre e coveiro', { c: 'sanatorio', motivo: 'o conhaque!!' }],
    ['enamorados', 'olavo e o espelho', { c: 'sal' }],
    ['carro', 'a briga na lavandaria com soda caustica', { c: 'sanatorio' }],
    ['forca', 'vex', { c: 'neon', e: ['pers-vex'] }],
    ['eremita', 'zé candeia enterrando a mãe com 9 anos', { c: 'sanatorio', e: ['pers-candeia'] }],
    ['roda', 'meus dois 1', { c: 'sal', motivo: 'eu tinha VANTAGEM' }],
    ['justica', 'contar ou não pra helena da foto', { c: 'sanatorio' }],
    ['enforcado', 'padre ficando pra tras pra segurar a porta', { c: 'sanatorio' }],
    ['morte', 'seu baltazar com a mesa posta', { c: 'sal' }],
    ['temperanca', 'o tomás que remarca sessão 9 vezes e n reclama', { e: ['jog-tomas'] }],
    ['diabo', 'trocar a alma por um chapeu. faria de novo', { c: 'sal' }],
    ['torre', 'casamento', { c: 'sal' }],
    ['lua', 'BALTAZAR ERA O REI AFOGADO', { c: 'sal' }],
    ['sol', 'boa noite eu sou o cadaver', { c: 'sanatorio' }],
    ['sol', 'enterro do chapéu', { c: 'sal' }],
    ['sol', 'pipoca x escada', { c: 'valdorna', e: ['pers-pipoca'] }],
    ['sol', 'aquela vez da galinha em cima da mesa (era o gromo em cima da mesa, n a galinha)', { c: 'sal' }],
    ['julgamento', 'asdfgh depois eu escrevo', {}],
  ],
  nando: [
    ['louco', 'Quando a Helena pediu pra ser internada', { quem: 'Íris', c: 'sanatorio' }],
    ['louco', 'O goblin de catapulta. Acertou a janela!', { c: 'valdorna', e: ['pers-pipoca'] }],
    ['mago', 'Padre Anselmo usar o sino pra atrair a criatura', { c: 'sanatorio', e: ['pers-anselmo'] }],
    ['mago', 'Cirurgia do churrasco', { c: 'neon', motivo: 'o paciente era eu' }],
    ['sacerdotisa', 'O andar 9 do elevador', { c: 'neon' }],
    ['imperatriz', 'Caju de coveiro, irreconhecível', { c: 'sanatorio', e: ['pers-candeia'] }],
    ['imperador', 'Corvina Salgueiro', { c: 'sal', e: ['npc-corvina'] }],
    ['hierofante', 'Dona Neide', { c: 'neon', e: ['npc-neide'] }],
    ['enamorados', 'Vex e a Mãe-9, aquelas conversas de madrugada', { c: 'neon', e: ['pers-vex', 'npc-mae9'] }],
    ['carro', 'Balsa. Rampa. Eu sozinho.', { quem: 'Tonho', c: 'neon' }],
    ['carro', 'batalha dos três navios com raio no mastro', { c: 'sal' }],
    ['forca', 'Helena Duarte', { c: 'sanatorio', e: ['pers-helena'] }],
    ['eremita', 'os nomes gravados no metal do Tonho', { c: 'neon', e: ['pers-tonho'] }],
    ['roda', 'O 01 de sanidade da Íris vendo a foto', { c: 'sanatorio' }],
    ['justica', 'Queimar o trono de Valdorna', { c: 'valdorna' }],
    ['enforcado', 'Dar a mão da espada', { quem: 'Ferraz', c: 'valdorna' }],
    ['morte', 'Gromo', { c: 'sal', e: ['pers-gromo'] }],
    ['temperanca', 'Bia, porque sempre puxa quem tá quieto', { e: ['jog-bia'] }],
    ['diabo', 'Dizer a senha pra uma geladeira', { quem: 'eu, infelizmente', c: 'neon' }],
    ['estrela', 'Íris como mestra estreante', { e: ['jog-iris'] }],
    ['estrela', 'Dra. Sibila', { c: 'neon', e: ['pers-sibila'] }],
    ['lua', 'O plot twist do quarto 12', { c: 'sanatorio' }],
    ['sol', 'Pipoca escalando a parede do lado da escada', { c: 'valdorna' }],
    ['mundo', 'Neon sobre Santos', { c: 'neon', e: ['camp-neon'] }],
    ['mundo', 'Coroa', { c: 'sal' }],
  ],
  iris: [
    ['louco', 'As 40 galinhas amaldiçoadas', { c: 'sal' }],
    ['mago', 'A sanfona do Olavo contra o polvo gigante', { c: 'sal', e: ['pers-olavo'] }],
    ['sacerdotisa', 'Quem raspou o nome do rei no trono', { c: 'valdorna' }],
    ['sacerdotisa', 'Os bilhetes nas garrafas do futuro', { c: 'sal' }],
    ['imperatriz', 'Bia Valadares, em qualquer mesa', { e: ['jog-bia'] }],
    ['imperador', 'O Rei Cinzento só querendo companhia pro jantar', { c: 'valdorna', e: ['npc-cinzento'] }],
    ['imperador', 'Dr. Aurélio Brandão', { c: 'sanatorio', e: ['npc-brandao'] }],
    ['hierofante', 'Irmã Celeste', { c: 'sanatorio', e: ['npc-celeste'] }],
    ['enamorados', 'A ladra e o bárbaro', { quem: 'Lígia e Dudu', c: 'sal' }],
    ['carro', 'Ponte de vidro, sem dúvida', { c: 'valdorna' }],
    ['forca', 'Nix, do orfanato ao trono', { c: 'sal', e: ['pers-nix'] }],
    ['eremita', 'Brisa faroleira', { c: 'sal', e: ['pers-brisa'] }],
    ['roda', '20 natural do pipoca no meio do voo', { c: 'valdorna' }],
    ['justica', 'A discussão de 40 minutos sobre Porto Lume', { c: 'sal' }],
    ['enforcado', 'As memórias da Vex', { c: 'neon', e: ['pers-vex'], motivo: 'fui eu que mestrei e chorei' }],
    ['morte', 'Padre Anselmo na cova que já tinha o nome dele', { c: 'sanatorio' }],
    ['morte', 'Gromo pedindo para não contarem das galinhas', { c: 'sal' }],
    ['temperanca', 'Dudu ❤', { e: ['jog-dudu'] }],
    ['diabo', 'Separar o grupo num lugar com 5 porões', { c: 'sanatorio' }],
    ['diabo', 'A parte em que o Gromo morre', { c: 'sal', motivo: 'acho que cliquei na carta errada' }],
    ['torre', 'Ceia dos internos', { c: 'sanatorio' }],
    ['torre', 'pipoca abrindo o portão no meio do cerco', { c: 'valdorna' }],
    ['lua', 'a Mãe 9 falando com a voz da mãe da Lígia. digo, da Vex', { c: 'neon' }],
    ['sol', 'Geladeira', { c: 'neon' }],
    ['julgamento', 'Sibila recontando a irmã pra Vex toda manhã', { c: 'neon' }],
    ['julgamento', 'Ferraz pondo mais um prato na mesa', { c: 'valdorna' }],
    ['mundo', 'Os Últimos de Valdorna', { c: 'valdorna', e: ['camp-valdorna'] }],
  ],
};

/** O período durou três semanas: cada um apareceu em alguns dias, quase sempre depois de uma sessão. */
const VISITAS: Record<string, number[]> = {
  bia: [23, 16, 9, 6],
  tomas: [22, 16, 5],
  ligia: [23, 20, 15, 9, 5],
  caju: [15, 8, 5],
  nando: [21, 9, 6],
  iris: [22, 19, 16, 12, 5],
};

function montarIndicacoes(agora: number): No {
  const tudo: Record<string, Record<string, No>> = {};
  Object.entries(INDICACOES).forEach(([jogador, linhas], j) => {
    const meu: Record<string, No> = (tudo[jogador] = {});
    const dias = VISITAS[jogador]!;
    // Embaralha as linhas entre as visitas: ninguém indica na ordem do baralho.
    linhas.forEach(([arcano, texto, x = {}], i) => {
      const visita = dias[(i * 7 + j) % dias.length]!;
      (meu[arcano] ??= {})[`${jogador}-${String(i + 1).padStart(2, '0')}`] = obj({
        texto,
        quem: x.quem,
        campanhaId: x.c && `camp-${x.c}`,
        motivo: x.motivo,
        elencoIds: x.e && Object.fromEntries(x.e.map((id) => [id, true])),
        em: agora - DIA * visita + j * 2_700_000 + i * 95_000,
      });
    });
  });
  return tudo;
}

// ---------------------------------------------------------------- árvore

export function semearDemo(): Record<string, unknown> {
  const agora = Date.now();
  return {
    admins: { [MESTRE_DEMO]: true },
    edicoes: {
      '2027': {
        config: {
          titulo: 'RPG Awards 2027',
          fase: 'votacao',
          maxIndicacoes: 0,
          mostrarPlacar: true,
          prazos: { indicacoes: agora - DIA * 4, votacao: agora + DIA * 5, cerimonia: agora + DIA * 8 },
        },
        elenco: montarElenco(),
        jogadores: Object.fromEntries(
          JOGADORES_DEMO.map((j, i) => [j.jogadorId, { nome: j.nome, sigilo: (i * 5 + 1) % 12, criadoEm: agora - DIA * 30 + i }]),
        ),
        convites: Object.fromEntries(JOGADORES_DEMO.map((j) => [j.codigo, { jogadorId: j.jogadorId }])),
        sessoes: Object.fromEntries(
          JOGADORES_DEMO.map((j) => [uidDemo(j.jogadorId), { jogadorId: j.jogadorId, codigo: j.codigo, em: agora - DIA * 28 }]),
        ),
        indicados: montarIndicados(),
        indicacoes: montarIndicacoes(agora),
        votos: montarVotos(agora),
      },
    },
  };
}
