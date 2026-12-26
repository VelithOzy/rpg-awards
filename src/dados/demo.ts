/**
 * Semente da demonstração: um grupo inventado, com um ano inteiro de mesa.
 * Só é baixada quando não há Firebase (ver src/nucleo/armazem/index.ts).
 *
 * Quem é quem: `demo-mestre` é o mestre; `demo-{jogadorId}` é cada jogador.
 * O "eu" padrão é `ligia` (EU_DEMO), com 8 votos dados e 13 por dar. Dudu não
 * indicou nem votou nada: serve para ver as telas vazias.
 */
import { idDaCena } from '@/nucleo/nome';
import { ARCANO_POR_ID } from './arcanos';
import { agendaDeExemplo } from './demoAgenda';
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

/** Os aventureiros de cada campanha. Também já concorrem, sem indicação. */
const GRUPOS: [id: string, nome: string, detalhe: string, campanha: string][] = [
  ['barril', 'Os Quatro do Barril', 'Desceram três deles. O quarto rolou.', 'sal'],
  ['bloco9', 'Bloco 9', 'Quatro drones devendo favor e uma geladeira na folha de pagamento.', 'neon'],
  ['plantao', 'O Plantão da Noite', 'Entraram como visita. Ganharam crachá.', 'sanatorio'],
  ['atalho', 'A Companhia do Atalho', 'Nunca chegaram por onde saíram.', 'valdorna'],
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
  for (const [id, nome, detalhe, c] of GRUPOS) elenco[`grupo-${id}`] = { tipo: 'grupo', nome, detalhe, campanhaId: `camp-${c}` };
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
/** O id de cada um é `{arcano}-{posição}`, a partir de 1 (ver `idDe`). A carta de reserva fica de fora. */
const INDICADOS: Record<string, LinhaIndicado[]> = {
  louco: [
    ['Seu Osmar das Boias', 'Batizou as boias do cais. Fez chá de revelação para uma delas.', SAL],
    ['O Homem do Quarto 3', 'Só conversava com a maçaneta. A maçaneta, dizem, respondia bem.', SAN],
    ['Mestre Quilômetro', 'Mediu Valdorna inteira em passos de ganso, para "conferir uma dúvida".', VAL],
    ['Uélinton Wi-Fi', 'Mora dentro de um poste e cobra pedágio de sinal.', NEON],
    ['O Rei Cinzento', 'Serviu sopa para onze cadeiras vazias e reclamou do barulho.', VAL],
  ],
  mago: [
    ['Pipoca', 'Grita o nome do ataque antes de atacar. É por isso que erra.', VAL],
    ['Brisa Marenco', 'Já fez dois vilões largarem a espada na base da conversa.', SAL],
    ['Tonho Cromado', 'Atravessou a balsa inteira correndo com os braços para trás.', NEON],
    ['Sor Ferraz', 'Discurso de quatro minutos sobre amizade no meio do combate. Foi atingido em três deles.', VAL],
  ],
  sacerdotisa: [
    ['A vez da cortina', 'Quem estava sabe. Quem não estava, melhor assim.', SAN],
    ['O silêncio depois do pastel', 'Durou onze segundos. Pareceram três sessões.', NEON],
    ['Olavo olhando para a câmera', 'Ele não tinha como saber onde ela estava.', SAL],
    ['A galinha número quarenta e um', 'Eram quarenta. Contaram duas vezes.', SAL],
  ],
  imperatriz: [
    ['Almirante Corvina Salgueiro', 'Sorriu uma vez. O porto fechou por precaução.', SAL],
    ['MÃE-9', 'É só uma voz. Teve gente que desligou a luz para ouvir melhor.', NEON],
    ['Dona Neide do Pastel', 'Sessenta e oito anos e a maior fila da Baixada.', NEON],
    ['Irmã Celeste', 'Não pisca. Ninguém reclamou.', SAN],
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
    ['Padre Anselmo e Zé Candeia', 'Um rezava, o outro cavava. Dividiam o conhaque.', SAN],
    ['Sor Ferraz e o Rei Cinzento', 'Ninguém encara um inimigo por tanto tempo sem querer.', VAL],
    ['Vex e MÃE-9', 'Ninguém devia conversar tanto com o inimigo.', NEON],
    ['Brisa e a Almirante Corvina', 'Trocaram tiros, trocaram cartas, trocaram de navio.', SAL],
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
  roda: [
    ['O canhão de Pipoca', 'Era para ser uma luneta. Tinha recuo de duas casas.', VAL],
    ['As quarenta galinhas da Nix', 'Bloquearam um porto, uma frota e a sessão seguinte.', SAL],
    ['Íris e a regra do guarda-chuva', 'Dava cobertura total contra tiro. Durou até o vilão abrir um.', NEON],
    ['Tomás e o vilão inspirado', 'Agiu três vezes na mesma rodada. "Ele estava num dia bom."', SAL],
  ],
  justica: [
    ['O cobrador do cais', 'Cobrou estacionamento do navio. Em alto-mar.', SAL],
    ['Cônsul Belarmino', 'Vendeu o grupo duas vezes, e na segunda deu desconto.', VAL],
    ['O zelador do bloco C', 'Trancou a porta e disse "boa noite". Sabemos onde ele mora.', SAN],
    ['O estagiário da torre', 'Apertou o alarme e pediu desculpa. Não aceitamos.', NEON],
  ],
  enforcado: [
    ['O guarda do guarda-roupa', 'Escondeu-se para dar o bote. Esqueceram dele por duas sessões.', SAL],
    ['Barão de Meia-Altura', 'Fez a entrada triunfal na sala errada.', VAL],
    ['Doutor Aurélio Brandão', 'Monólogo de vilão inteiro de costas para a porta. Já tínhamos saído.', SAN],
    ['O drone 14', 'Seguiu o suspeito por três quadras. Era um poste.', NEON],
  ],
  morte: [
    ['Capitão Olavo Três-Dentes', 'Escorregou na própria capa durante a despedida. Voltou, mas o vídeo é eterno.', SAL],
    ['O Barão de Meia-Altura', 'Porta giratória. Não pergunte.', VAL],
    ['Padre Anselmo', 'Caiu na cova que Zé Candeia tinha acabado de elogiar.', SAN],
    ['Tonho Cromado', 'Desligado por falta de atualização, no meio de uma frase de efeito.', NEON],
  ],
  temperanca: [
    ['Seu Baltazar', 'Avisou a guarda que o grupo "não estava ali embaixo, não".', SAL],
    ['A geladeira do Tonho', 'Abriu a porta de casa para todo mundo que pediu com educação.', NEON],
    ['Irmão Lázaro', 'Trouxe uma vela para o quarto do gás.', SAN],
    ['O guia de Valdorna', 'Conhecia um atalho. Era o caminho mais longo e tinha dragão.', VAL],
  ],
  diabo: [
    ['Sor Ferraz', 'Só tira o elmo na chuva. Quando não chove, espera.', VAL],
    ['Vex', 'Tem quatro jaquetas pretas. Uma é para ocasiões tristes.', NEON],
    ['Nix', '"Eu trabalho sozinha", disse ela, em grupo, toda sessão.', SAL],
    ['Padre Anselmo', 'Apaga as velas antes de entrar para poder acender uma só.', SAN],
    ['O Rei Cinzento', 'Morreu, governa, sofre e ainda escolheu a trilha sonora.', VAL],
  ],
  torre: [
    ['O casamento da Almirante', 'Era para roubar um anel. Afundaram a igreja.', SAL],
    ['O assalto ao cofre do cais', 'O alarme tocou antes de alguém entrar.', NEON],
    ['A ceia dos internos', 'Ninguém devia ter servido vinho.', SAN],
    ['O cerco de Valdorna', 'Pipoca abriu o portão para tomar um ar.', VAL],
  ],
  estrela: [
    ['Nix', 'Oito ataques na mesma rodada. O vilão tinha direito a um.', SAL],
    ['Vex', 'Desligou a cidade inteira do ônibus, sem descer no ponto.', NEON],
    ['Pipoca', 'O canhão dava mais dano que o resto do grupo somado.', VAL],
    ['Gromo Casca-Grossa', 'Um navio caiu na cabeça dele. O navio afundou.', SAL],
  ],
  lua: [
    ['Caju, com vantagem', 'Dois uns para descer de um barril. Ficou olhando os dados por um minuto.', SAL],
    ['Lígia e a voz da mãe', 'Largou os dados e foi tomar água. A água demorou vinte minutos.', NEON],
    ['Nando e a tabela de queda', 'Pediu para ver a regra. Viu a regra. Piorou.', VAL],
    ['Tomás remarcando a sessão', 'Nona vez. Mandou só um ponto final no grupo.', SAL],
  ],
  sol: [
    ['Seu Baltazar', 'Avental passado e antebraço de quem carrega barril.', SAL],
    ['Doutor Aurélio Brandão', 'O jaleco sempre impecável. O resto do hospital, não.', SAN],
    ['Cônsul Belarmino', 'Traiu o grupo duas vezes. Ninguém conseguiu ficar bravo.', VAL],
    ['O Rei Cinzento', 'Morto há duzentos anos. O maxilar não ficou sabendo.', VAL],
    ['O guarda do guarda-roupa', 'Duas sessões escondido e nem um fio de cabelo fora do lugar.', SAL],
  ],
  // Não vêm de indicação: são as próprias campanhas e os grupos do Elenco (ver src/nucleo/regras.ts).
  mundo: CAMPANHAS.map(([, nome, detalhe]): LinhaIndicado => [nome, detalhe, '']),
  copas: GRUPOS.map(([, nome, detalhe, c]): LinhaIndicado => [nome, detalhe, CAMPANHAS.find(([id]) => id === c)![1]]),
  julgamento: [
    ['O Portão da Maré', 'Nove rodadas sem cura. O portão segurou; Gromo também.', SAL],
    ['O elevador do bloco 9', 'Quatro andares, quarenta drones e uma bala.', NEON],
    ['A coisa debaixo da cama', 'Ninguém acertou nada. Ela acertou tudo.', SAN],
    ['O dragão do atalho', 'Um herói caiu no primeiro turno. O outro caiu correndo.', VAL],
  ],
};

/** Em melhor campanha e melhor grupo, a carta tem o id do Elenco. */
const idDe = (arcano: string, posicao: number) =>
  arcano === 'mundo' ? `camp-${CAMPANHAS[posicao - 1]![0]}` : arcano === 'copas' ? `grupo-${GRUPOS[posicao - 1]![0]}` : `${arcano}-${posicao}`;

function montarIndicados(): No {
  return Object.fromEntries(
    Object.entries(INDICADOS).map(([arcano, linhas]) => [
      arcano,
      Object.fromEntries(linhas.map(([nome, detalhe, origem], i) => [idDe(arcano, i + 1), obj({ nome, detalhe, origem: origem || undefined, ordem: i })])),
    ]),
  );
}

// ----------------------------------------------------------------- votos

const ORDEM = Object.keys(INDICADOS);
/**
 * Uma posição por categoria, na ordem de INDICADOS. 31 é "primeira escolha a carta 3, segunda a 1"; 0 é "não votou".
 * `sacerdotisa` fica sem nenhum voto, só `lua` empata, e em `imperatriz`, `enamorados`, `roda` e `temperanca`
 * quem tem mais primeiras escolhas perde nas segundas.
 */
const VOTOS: Record<string, number[]> = {
  //      lou mag sac imz imr hie ena car for rod jus enf mor tem dia tor est lua sol mun cop jul
  bia:   [14, 32,  0, 21, 13, 14, 21, 13, 14, 23, 13, 14, 12, 12, 12, 12, 12, 13, 12, 12, 21, 12],
  tomas: [23, 24,  0, 13, 13, 23, 13, 12, 23, 12, 24, 14, 13, 24, 23, 13, 14, 21, 12, 34, 24, 21],
  caju:  [15, 12,  0, 21, 21, 14, 21, 23, 12, 12, 12,  0, 21, 12, 15, 23, 14, 23, 35, 12, 12, 13],
  nando: [12, 34,  0, 14, 14, 13, 14, 34, 52, 12, 13, 21, 12, 12, 41, 14, 21, 12, 14, 21, 23, 12],
  iris:  [51, 31,  0, 21, 31, 32, 21, 13, 12, 32, 32, 13, 12, 23, 15, 41, 14, 43, 21, 14, 32, 32],
  ligia: [41,  0,  0,  0, 12, 13,  0,  0, 13, 24,  0, 13, 14,  0,  0,  0,  0,  0, 14,  0,  0,  0],
};

function montarVotos(agora: number): No {
  return Object.fromEntries(
    Object.entries(VOTOS).map(([jogador, escolhas], j) => [
      jogador,
      Object.fromEntries(
        escolhas.flatMap((n, i) => {
          const arcano = ORDEM[i]!;
          return n ? [[arcano, { primeira: idDe(arcano, Math.floor(n / 10)), segunda: idDe(arcano, n % 10), em: agora - DIA * 2 + j * 3_600_000 + i * 45_000 }]] : [];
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
    ['louco', 'Seu Osmar, o das boias', { c: 'sal', motivo: 'o chá de revelação, gente' }],
    ['louco', 'o cara que fala com a maçaneta', { c: 'sanatorio' }],
    ['mago', 'Tonho correndo de braço pra trás na balsa', { quem: 'Nando', c: 'neon', e: ['pers-tonho'] }],
    ['sacerdotisa', 'a cortina', { c: 'sanatorio', motivo: 'não vou explicar' }],
    ['imperatriz', 'MÃE-9, só a voz já resolve', { c: 'neon', e: ['npc-mae9'] }],
    ['imperador', 'Almirante Corvina', { c: 'sal', e: ['npc-corvina'], motivo: 'as flores no enterro, gente' }],
    ['hierofante', 'Dona Neide do Pastel', { c: 'neon', e: ['npc-neide'] }],
    ['enamorados', 'Ferraz e o Rei Cinzento se encarando por 3 sessões', { c: 'valdorna', e: ['pers-ferraz', 'npc-cinzento'] }],
    ['carro', 'Sor Ferraz x Rei Cinzento na ponte de vidro', { c: 'valdorna' }],
    ['forca', 'Nix', { c: 'sal', e: ['pers-nix'] }],
    ['roda', 'As 40 galinhas da Nix', { quem: 'Nix', c: 'sal', motivo: 'eu ainda ouço o cacarejo' }],
    ['roda', 'o vilão que jogou 3 vezes na mesma rodada', { c: 'sal' }],
    ['justica', 'aquele cobrador do cais. AQUELE.', { c: 'sal' }],
    ['enforcado', 'guarda que ficou no armário 2 sessões', { c: 'sal' }],
    ['morte', 'olavo tropeçando na capa', { c: 'sal', e: ['pers-olavo'], motivo: 'a despedida era tão bonita' }],
    ['temperanca', 'Seu Baltazar "ajudando" com a guarda', { c: 'sal', e: ['npc-baltazar'] }],
    ['diabo', 'Sor Ferraz esperando chover', { c: 'valdorna', e: ['pers-ferraz'] }],
    ['torre', 'o casamento da Corvina', { c: 'sal' }],
    ['estrela', 'Nix, oito ataques', { c: 'sal', e: ['pers-nix'] }],
    ['lua', 'Caju e os dois 1', { c: 'sal', e: ['jog-caju'] }],
    ['julgamento', 'O Portão da Maré', { c: 'sal', motivo: 'acabou a cura na segunda rodada' }],
    ['sol', 'Seu Baltazar, aquele antebraço', { c: 'sal', e: ['npc-baltazar'] }],
  ],
  tomas: [
    ['louco', 'O Homem do Quarto 3 e a maçaneta', { c: 'sanatorio' }],
    ['louco', 'O sujeito que mediu o reino em passos de ganso', { c: 'valdorna' }],
    ['mago', 'A Brisa convencendo vilão a se arrepender. De novo.', { quem: 'Bia', c: 'sal', e: ['pers-brisa'] }],
    ['sacerdotisa', 'Galinha nº 41', { c: 'sal', motivo: 'eu contei. eram quarenta' }],
    ['imperatriz', 'Corvina', { c: 'sal', e: ['npc-corvina'] }],
    ['imperador', 'o Dr. Brandão e o cházinho', { c: 'sanatorio' }],
    ['hierofante', 'Biscoito, o cachorro', { c: 'valdorna', e: ['npc-biscoito'] }],
    ['hierofante', 'A enfermeira que não pisca', { c: 'sanatorio' }],
    ['enamorados', 'Padre e coveiro', { c: 'sanatorio', e: ['pers-anselmo', 'pers-candeia'] }],
    ['carro', 'O duelo na ponte que quebrava', { c: 'valdorna', motivo: 'cada rodada um pedaço a menos' }],
    ['forca', 'Sor Ferraz', { c: 'valdorna', e: ['pers-ferraz'] }],
    ['roda', 'O canhão do Pipoca que era para ser luneta', { quem: 'Dudu', c: 'valdorna', e: ['pers-pipoca'] }],
    ['justica', 'Cônsul Belarmino, que nos vendeu duas vezes', { c: 'valdorna' }],
    ['enforcado', 'Dr. Brandão fazendo o monólogo para a sala vazia', { c: 'sanatorio', e: ['npc-brandao'] }],
    ['morte', 'Padre Anselmo', { quem: 'eu', c: 'sanatorio', e: ['pers-anselmo'], motivo: 'elogiei a cova e caí nela' }],
    ['temperanca', 'o guia do atalho com dragão', { c: 'valdorna' }],
    ['diabo', 'Vex e as jaquetas', { c: 'neon', e: ['pers-vex'] }],
    ['torre', 'O casório que terminou com a igreja no fundo do mar', { c: 'sal' }],
    ['estrela', 'O canhão do Pipoca. Só o canhão já bastava.', { c: 'valdorna', e: ['pers-pipoca'] }],
    ['lua', 'Lígia saindo pra tomar água', { quem: 'Lígia', c: 'neon', e: ['jog-ligia'] }],
    ['julgamento', 'dragão do atalho, dois turnos, dois caídos', { c: 'valdorna' }],
    ['sol', 'O Dr. Brandão, infelizmente', { c: 'sanatorio', e: ['npc-brandao'] }],
  ],
  ligia: [
    ['louco', 'uelinton do poste', { c: 'neon' }],
    ['louco', 'Osmar que batiza boia', { c: 'sal' }],
    ['mago', 'Pipoca gritando o nome do golpe', { c: 'valdorna', e: ['pers-pipoca'] }],
    ['sacerdotisa', 'os 11 segundos depois do pastel', { c: 'neon' }],
    ['imperatriz', 'ALMIRANTE', { c: 'sal', motivo: 'o porto fechou' }],
    ['imperador', 'mae 9', { c: 'neon' }],
    ['hierofante', 'NEIDE', { c: 'neon', e: ['npc-neide'], motivo: 'pastel de vento e chantagem' }],
    ['enamorados', 'Brisa + Corvina', { c: 'sal', e: ['pers-brisa', 'npc-corvina'] }],
    ['enamorados', 'tá bom, eu e a MÃE-9', { quem: 'Vex', c: 'neon', e: ['pers-vex', 'npc-mae9'] }],
    ['carro', 'abordagem do Boa Ventura na tempestade', { c: 'sal' }],
    ['forca', 'Gromo casca grossa', { c: 'sal', e: ['pers-gromo'] }],
    ['roda', 'minhas galinhas, com licença', { quem: 'eu mesma', c: 'sal' }],
    ['roda', 'a regra do GUARDA-CHUVA', { c: 'neon', motivo: 'Íris, a gente te ama, mas não' }],
    ['justica', 'o estagiario que tocou o alarme', { c: 'neon' }],
    ['enforcado', 'drone 14 seguindo o poste', { c: 'neon' }],
    ['morte', 'o barão na porta giratória', { c: 'valdorna', motivo: 'eu tive que sair da sala' }],
    ['temperanca', 'geladeira do Tonho abrindo a porta pro inimigo', { c: 'neon' }],
    ['diabo', 'a Nix não conta, né? conta?', { quem: 'eu', c: 'sal', e: ['pers-nix'] }],
    ['torre', 'assalto do cofre em que o alarme tocou antes da gente entrar', { c: 'neon' }],
    ['estrela', 'eu (Vex) desligando Santos do ônibus', { quem: 'eu', c: 'neon', e: ['pers-vex'] }],
    ['lua', 'Tomás na nona remarcação', { c: 'sal', e: ['jog-tomas'], motivo: 'o ponto final' }],
    ['sol', 'Cônsul Belarmino. Eu perdoo.', { c: 'valdorna', motivo: 'as duas vezes' }],
  ],
  caju: [
    ['louco', 'seu osmar', { c: 'sal' }],
    ['louco', 'eu na vida real', { c: 'sal' }],
    ['mago', 'pipoca (dattebayo)', { c: 'valdorna' }],
    ['mago', 'ferraz falando de amizade e apanhando', { c: 'valdorna', e: ['pers-ferraz'] }],
    ['sacerdotisa', 'galinha 41!!!', { c: 'sal' }],
    ['imperatriz', 'dona neide respeita', { c: 'neon', e: ['npc-neide'] }],
    ['imperador', 'corvina', { c: 'sal' }],
    ['hierofante', 'Seu Baltazar (faliu 4x por nossa causa)', { c: 'sal', e: ['npc-baltazar'] }],
    ['enamorados', 'padre e coveiro', { c: 'sanatorio', motivo: 'o conhaque!!' }],
    ['enamorados', 'olavo e o espelho', { c: 'sal' }],
    ['carro', 'a briga na lavandaria com soda caustica', { c: 'sanatorio' }],
    ['forca', 'vex', { c: 'neon', e: ['pers-vex'] }],
    ['roda', 'galinha', { c: 'sal' }],
    ['justica', 'cobrador do estacionamento maritimo', { c: 'sal', motivo: 'eu sei onde ele atraca' }],
    ['enforcado', 'o guarda do guarda roupa kkkk', { c: 'sal' }],
    ['morte', 'olavo. fui eu. escorreguei na capa', { c: 'sal' }],
    ['temperanca', 'Baltazar mandando a guarda "não olhar embaixo"', { c: 'sal' }],
    ['diabo', 'a jaqueta triste da vex', { c: 'neon' }],
    ['torre', 'casamento', { c: 'sal' }],
    ['estrela', 'a nix joga sozinha', { c: 'sal' }],
    ['lua', 'EU TINHA VANTAGEM', { quem: 'eu', c: 'sal', e: ['jog-caju'] }],
    ['julgamento', 'portao da maré. o gromo tá lá até hoje', { c: 'sal', e: ['pers-gromo'] }],
    ['sol', 'baltazar carregando barril', { c: 'sal' }],
    ['sol', 'dr brandao de jaleco passado', { c: 'sanatorio' }],
  ],
  nando: [
    ['louco', 'Seu Osmar, pelas boias', { c: 'sal' }],
    ['louco', 'Rei Cinzento servindo sopa pra cadeira', { c: 'valdorna', e: ['npc-cinzento'] }],
    ['mago', 'Tonho, e eu assumo', { quem: 'eu', c: 'neon', e: ['pers-tonho'] }],
    ['sacerdotisa', 'O Olavo olhou pra câmera', { c: 'sal', motivo: 'ele olhou MESMO' }],
    ['imperatriz', 'Irmã Celeste', { c: 'sanatorio', e: ['npc-celeste'] }],
    ['imperador', 'Corvina Salgueiro', { c: 'sal', e: ['npc-corvina'] }],
    ['hierofante', 'Dona Neide', { c: 'neon', e: ['npc-neide'] }],
    ['enamorados', 'Vex e a Mãe-9, aquelas conversas de madrugada', { c: 'neon', e: ['pers-vex', 'npc-mae9'] }],
    ['carro', 'Balsa. Rampa. Eu sozinho.', { quem: 'Tonho', c: 'neon' }],
    ['carro', 'batalha dos três navios com raio no mastro', { c: 'sal' }],
    ['forca', 'Helena Duarte', { c: 'sanatorio', e: ['pers-helena'] }],
    ['roda', 'O canhão-luneta', { c: 'valdorna', motivo: 'duas casas de recuo!' }],
    ['justica', 'zelador do bloco C', { c: 'sanatorio' }],
    ['enforcado', 'Barão de Meia-Altura entrando na sala errada', { c: 'valdorna' }],
    ['morte', 'Tonho pedindo atualização no meio da frase', { c: 'neon', e: ['pers-tonho'] }],
    ['temperanca', 'Irmão Lázaro com a vela no quarto do gás', { c: 'sanatorio' }],
    ['diabo', 'O padre que apaga vela pra acender vela', { c: 'sanatorio', e: ['pers-anselmo'] }],
    ['diabo', 'Vex, todas as jaquetas', { c: 'neon' }],
    ['torre', 'Pipoca saindo pra tomar um ar no meio do cerco', { c: 'valdorna', e: ['pers-pipoca'] }],
    ['estrela', 'Gromo, que afundou um navio com a cabeça', { c: 'sal', e: ['pers-gromo'] }],
    ['lua', 'eu com a tabela de dano de queda', { quem: 'eu, infelizmente', c: 'valdorna', e: ['jog-nando'] }],
    ['julgamento', 'O elevador do bloco 9', { c: 'neon' }],
    ['sol', 'Rei Cinzento, com todo o respeito aos mortos', { c: 'valdorna', e: ['npc-cinzento'] }],
  ],
  iris: [
    ['louco', 'Uélinton Wi-Fi, meu orgulho', { quem: 'fui eu que inventei', c: 'neon' }],
    ['mago', 'Pipoca, sem concorrência', { c: 'valdorna', e: ['pers-pipoca'] }],
    ['sacerdotisa', 'A vez da cortina no sanatório', { c: 'sanatorio' }],
    ['sacerdotisa', 'O silêncio do pastel', { c: 'neon' }],
    ['imperatriz', 'a voz da mãe 9', { c: 'neon' }],
    ['imperador', 'O Rei Cinzento só querendo companhia pro jantar', { c: 'valdorna', e: ['npc-cinzento'] }],
    ['imperador', 'Dr. Aurélio Brandão', { c: 'sanatorio', e: ['npc-brandao'] }],
    ['hierofante', 'Irmã Celeste', { c: 'sanatorio', e: ['npc-celeste'] }],
    ['enamorados', 'Anselmo e Candeia, o conhaque e a pá', { c: 'sanatorio' }],
    ['carro', 'Ponte de vidro, sem dúvida', { c: 'valdorna' }],
    ['forca', 'Nix, do orfanato ao trono', { c: 'sal', e: ['pers-nix'] }],
    ['roda', 'Quarenta galinhas num porto só', { c: 'sal' }],
    ['roda', 'Tomás dando turno extra pro vilão porque "estava num dia bom"', { c: 'sal' }],
    ['justica', 'O estagiário da torre', { c: 'neon', motivo: 'eu mestrei e também quero' }],
    ['enforcado', 'O Barão que errou a própria entrada triunfal', { c: 'valdorna' }],
    ['morte', 'Barão, porta giratória', { c: 'valdorna' }],
    ['morte', 'Olavo e a capa', { c: 'sal', e: ['pers-olavo'] }],
    ['temperanca', 'A geladeira educada', { c: 'neon' }],
    ['diabo', 'Ferraz só tirando o elmo quando chove', { c: 'valdorna' }],
    ['diabo', 'O casamento que afundou a igreja', { c: 'sal', motivo: 'acho que cliquei na carta errada' }],
    ['torre', 'Ceia dos internos', { c: 'sanatorio' }],
    ['torre', 'pipoca abrindo o portão no meio do cerco', { c: 'valdorna' }],
    ['estrela', 'Vex no ônibus', { c: 'neon' }],
    ['lua', 'os dois uns do Caju COM vantagem', { c: 'sal', e: ['jog-caju'] }],
    ['julgamento', 'aquilo embaixo da cama', { c: 'sanatorio' }],
    ['sol', 'o guarda do guarda-roupa, que cabelo ❤', { c: 'sal' }],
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

/** Espalhadas pelas três semanas antes de `fim`. */
function montarIndicacoes(fim: number): No {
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
        em: fim - DIA * visita + j * 2_700_000 + i * 95_000,
      });
    });
  });
  return tudo;
}

/** Quem já foi indicado em cada categoria. Na edição de verdade, sai das próprias indicações. */
function montarCitados(): No {
  const tudo: Record<string, No> = {};
  for (const [arcano, , x = {}] of Object.values(INDICACOES).flat()) for (const id of x.e ?? []) (tudo[arcano] ??= {})[id] = true;
  return tudo;
}

/** As cenas à mostra na escolha rápida. */
function montarCenas(): No {
  const tudo: Record<string, No> = {};
  for (const [arcano, texto, x = {}] of Object.values(INDICACOES).flat())
    if (x.c && ARCANO_POR_ID[arcano]?.alvo === 'momento') (tudo[arcano] ??= {})[idDaCena(texto, `camp-${x.c}`)] ??= { texto, campanhaId: `camp-${x.c}` };
  return tudo;
}

// ---------------------------------------------------------------- árvore

export function semearDemo(): Record<string, unknown> {
  const agora = Date.now();
  const agenda = agendaDeExemplo('votacao', agora);
  return {
    admins: { [MESTRE_DEMO]: true },
    edicoes: {
      '2027': {
        config: {
          titulo: 'RPG Awards 2026',
          maxIndicacoes: 0,
          mostrarPlacar: true,
          agenda,
        },
        elenco: montarElenco(),
        citados: montarCitados(),
        cenas: montarCenas(),
        jogadores: Object.fromEntries(
          JOGADORES_DEMO.map((j, i) => [j.jogadorId, { nome: j.nome, nobreza: j.nobreza, sigilo: (i * 5 + 1) % 12, criadoEm: agora - DIA * 40 + i }]),
        ),
        convites: Object.fromEntries(JOGADORES_DEMO.map((j) => [j.codigo, { jogadorId: j.jogadorId }])),
        sessoes: Object.fromEntries(
          JOGADORES_DEMO.map((j) => [uidDemo(j.jogadorId), { jogadorId: j.jogadorId, codigo: j.codigo, em: agora - DIA * 38 }]),
        ),
        indicados: montarIndicados(),
        indicacoes: montarIndicacoes(agenda.indicacoesFecham!),
        votos: montarVotos(agora),
      },
    },
  };
}
