/**
 * As 23 gravuras, todas de Gustave Doré. Um item por arcano:
 * - arquivo, largura: nome no Wikimedia Commons e miniatura a baixar (sem largura, o original)
 * - recorte: [x, y, l] em frações do original; a altura sai da proporção 7:12.
 *   Pode passar da borda de cima ou de baixo: o que falta é espelhado, e fica sob a moldura.
 * - chapa, ceu: ver recortar() em tinta.mjs
 * - tom: [preto, branco, meio, local] níveis em percentil, meio-tom (gama) e contraste local (0 a 1)
 * - foco: [x, y] do rosto ou objeto principal em frações do recorte, para o detalhe ampliado
 */
const BIBLIA = 'A Bíblia Sagrada ilustrada por Doré';
const QUIXOTE = 'Dom Quixote, de Miguel de Cervantes';
const COMEDIA = 'A Divina Comédia, de Dante Alighieri';
const ORLANDO = 'Orlando Furioso, de Ludovico Ariosto';
const MARINHEIRO = 'A Balada do Velho Marinheiro, de Samuel Taylor Coleridge';
const BARAO = 'As Aventuras do Barão de Münchhausen';

export const GRAVURAS = [
  {
    id: 'louco', arquivo: 'Gustave Doré - Miguel de Cervantes - Don Quixote - Part 1 - Chapter 1 - Plate 1 "A world of disorderly notions, picked out of his books, crowded into his imagination".jpg',
    recorte: [0.18, 0.12, 0.6], tom: [1, 96, 1.05, 0.15], foco: [0.46, 0.37],
    alt: 'Dom Quixote ergue a espada na poltrona, lendo em voz alta, enquanto cavaleiros, gigantes e donzelas saem dos livros à sua volta',
    obra: `Um mundo de ideias desordenadas, tiradas de seus livros. ${QUIXOTE}`, ano: '1863',
  },
  {
    id: 'mago', original: 'mago2', arquivo: '075.Saul and the Witch of Endor.jpg',
    recorte: [0.0, 0.0, 0.56], chapa: [0.012, 0.988], tom: [3, 97, 1.2, 0.35], foco: [0.57, 0.395],
    alt: 'De costas, uma figura de manto estende o braço e faz surgir o espectro de um profeta envolto em panos',
    obra: `Saul e a feiticeira de Endor. ${BIBLIA}`, ano: '1866',
  },
  {
    id: 'sacerdotisa', arquivo: 'Orlando Furioso 5.jpg',
    recorte: [0.17, 0.19, 0.6], tom: [1, 98, 1.15, 0.15], foco: [0.5, 0.33],
    alt: 'Uma mulher de véu, cercada de luz, atravessa uma porta secreta e estende a mão a um cavaleiro ajoelhado',
    obra: ORLANDO, ano: '1879',
  },
  {
    id: 'imperatriz', arquivo: 'Orlando Furioso 13.jpg',
    recorte: [0.12, 0.02, 0.76], tom: [1, 95, 1, 0.2], foco: [0.46, 0.32],
    alt: 'Uma rainha de vestido bordado no alto da escadaria, entre cupidos e cortinas',
    obra: ORLANDO, ano: '1879',
  },
  {
    id: 'imperador', arquivo: 'Inferno Canto 34 (148619628).jpg',
    recorte: [0.17, 0.01, 0.45], tom: [14, 94, 1.8, 0.9], foco: [0.48, 0.465],
    alt: 'Lúcifer, imenso e de asas abertas, apoia o queixo na mão, preso no lago de gelo',
    obra: `Lúcifer no Cocito, Inferno, canto XXXIV. ${COMEDIA}`, ano: '1861',
  },
  {
    id: 'hierofante', arquivo: '039.Moses Comes Down from Mount Sinai.jpg',
    recorte: [0.19, -0.04, 0.64], chapa: [0.012, 0.988], tom: [5, 97, 1.05, 0.25], foco: [0.55, 0.37],
    alt: 'Moisés, com raios de luz na fronte, segura as tábuas da lei e aponta para o céu',
    obra: `Moisés desce do monte Sinai. ${BIBLIA}`, ano: '1866',
  },
  {
    id: 'enamorados', arquivo: 'Gottliche Komodie. T. 1, Die Holle 1870 (148618265).jpg', largura: 3840,
    recorte: [0.235, 0.115, 0.485], chapa: [0.182, 0.765], tom: [4, 98, 1.2, 0.15], foco: [0.33, 0.34],
    alt: 'Paolo e Francesca, abraçados, são levados pelo vento escuro',
    obra: `Paolo e Francesca, Inferno, canto V. ${COMEDIA}`, ano: '1861',
  },
  {
    id: 'carro', arquivo: "140.Zechariah's Vision of Four Chariots.jpg", largura: 1920,
    recorte: [0.24, 0.28, 0.5], tom: [12, 95.5, 1.05, 0.5], foco: [0.55, 0.36],
    alt: 'Anjos conduzem carros de guerra puxados por cavalos em disparada sobre as nuvens, entre montanhas',
    obra: `A visão dos quatro carros, de Zacarias. ${BIBLIA}`, ano: '1866',
  },
  {
    id: 'forca', arquivo: "131.Daniel in the Lions' Den.jpg", largura: 1920,
    recorte: [0.2, 0.1, 0.6], chapa: [0.012, 0.988], tom: [6, 97, 1.15, 0.4], foco: [0.52, 0.34],
    alt: 'Daniel, de pé sob um facho de luz, cercado por leões mansos',
    obra: `Daniel na cova dos leões. ${BIBLIA}`, ano: '1866',
  },
  {
    id: 'eremita', arquivo: '120.The Prophet Isaiah.jpg', largura: 1920,
    recorte: [0.22, 0.05, 0.56], chapa: [0.012, 0.988], tom: [6, 97, 1.45, 0.2], foco: [0.48, 0.37],
    alt: 'Um profeta encapuzado, sozinho, sentado sobre a pedra diante de um vale vazio',
    obra: `O profeta Isaías. ${BIBLIA}`, ano: '1866',
  },
  {
    id: 'roda', arquivo: '"The game is done ! I\'ve won, I\'ve won", Quoth she, and whistles thrice - (estampe) (Fumé inédit) - G. Doré ; Pannemaker - btv1b10319647z.jpg', largura: 3840,
    recorte: [0.24, 0.09, 0.6], tom: [2, 93, 1.2, 0.3], foco: [0.36, 0.28],
    alt: 'No convés de um navio em ruínas, a Morte e uma mulher de cabelos ao vento jogam dados pela tripulação',
    obra: `O jogo acabou, eu venci! ${MARINHEIRO}`, ano: '1876',
  },
  {
    id: 'justica', arquivo: '084.The Judgment of Solomon.jpg', largura: 1920,
    recorte: [0.2, -0.03, 0.68], chapa: [0.012, 0.988], tom: [8, 97, 1, 0.3], foco: [0.66, 0.5],
    alt: 'O rei Salomão ergue a mão no trono enquanto um soldado de espada em punho espera a sentença',
    obra: `O julgamento de Salomão. ${BIBLIA}`, ano: '1866',
  },
  {
    id: 'enforcado', arquivo: 'Der Alte Matrose b 21.jpg', largura: 1920,
    recorte: [0.1, 0.085, 0.58], tom: [10, 95.5, 1.35, 0.3], foco: [0.44, 0.38],
    alt: 'Um marinheiro preso às cordas do navio, com o albatroz morto pendurado de cabeça para baixo, e serpentes no mar',
    obra: `As serpentes marinhas. ${MARINHEIRO}`, ano: '1876',
  },
  {
    id: 'morte', arquivo: 'Gustave Dore - Death on the Pale Horse resized.png', largura: 1920,
    recorte: [0.23, 0.12, 0.61], tom: [5, 98, 1.3, 0.15], foco: [0.5, 0.32],
    alt: 'A Morte, de capuz e foice, cavalga um cavalo pálido sobre as nuvens',
    obra: `A Morte no cavalo pálido. ${BIBLIA}`, ano: '1866',
  },
  {
    id: 'temperanca', arquivo: 'Purgatorio Canto 2 (148974163).jpg', largura: 1920,
    recorte: [0.13, -0.07, 0.67], chapa: [0.012, 0.988], tom: [5, 95, 0.95, 0.3], foco: [0.49, 0.33],
    alt: 'Um anjo de asas erguidas conduz as almas pela água serena, diante de dois viajantes',
    obra: `O anjo barqueiro, Purgatório, canto II. ${COMEDIA}`, ano: '1868',
  },
  {
    id: 'diabo', arquivo: 'Paradise Lost 38.jpg',
    recorte: [0.27, -0.03, 0.68], chapa: [0.012, 0.988], tom: [1, 93, 1.15, 0.15], foco: [0.42, 0.42],
    alt: 'Satã, de asas de morcego, sentado na rocha, observa uma serpente enrolada a seus pés',
    obra: 'Satã e a serpente. Paraíso Perdido, de John Milton', ano: '1866',
  },
  {
    id: 'torre', arquivo: 'Confusion of Tongues (89393754).jpg', largura: 1920,
    recorte: [0.18, 0.02, 0.7], chapa: [0.012, 0.988], tom: [3, 95, 1.15, 0.3], foco: [0.47, 0.54],
    alt: 'Um homem ergue os braços em desespero diante da Torre de Babel, que some nas nuvens escuras',
    obra: `A confusão das línguas. ${BIBLIA}`, ano: '1866',
  },
  {
    id: 'estrela', arquivo: 'Paradiso by Gustave Dore (148199891).jpg', largura: 1920,
    recorte: [0.285, 0.46, 0.43], tom: [30, 99.3, 0.8, 0], foco: [0.5, 0.42],
    alt: 'Três anjos brilham como estrelas na noite, cercados de raios',
    obra: `As coroas de luz, Paraíso, canto XII. ${COMEDIA}`, ano: '1868',
  },
  {
    id: 'lua', arquivo: 'Gustave Doré - Baron von Münchhausen - 131.jpg',
    recorte: [0.1, -0.15, 0.74], ceu: 0.53, tom: [1, 98, 1.15, 0.1], foco: [0.48, 0.4],
    alt: 'Um navio voa entre as nuvens diante da lua cheia, muito acima do mar',
    obra: `A viagem à Lua. ${BARAO}`, ano: '1862',
  },
  {
    id: 'sol', arquivo: 'Gustave Doré - Baron von Münchhausen - 044.jpg',
    recorte: [0.1, 0, 0.8], tom: [1, 97, 1, 0], foco: [0.55, 0.42],
    alt: 'Um sol de rosto redondo, resfriado e cheio de frieiras, faz careta no meio dos raios',
    obra: `O Sol castigado pelo inverno. ${BARAO}`, ano: '1862',
  },
  {
    id: 'julgamento', arquivo: 'The Vision of The Valley of The Dry Bones.jpg', largura: 1920,
    recorte: [0.27, -0.17, 0.68], chapa: [0.02, 0.978], tom: [1, 97, 1.3, 0.25], foco: [0.53, 0.36],
    alt: 'O profeta Ezequiel, no alto da rocha, vê os esqueletos se levantarem dos túmulos sob a lua',
    obra: `A visão do vale dos ossos secos. ${BIBLIA}`, ano: '1866',
  },
  {
    id: 'mundo', arquivo: 'Paradiso Canto 31 (148200393).jpg', largura: 1920,
    recorte: [0.15, 0.02, 0.7], chapa: [0.012, 0.988], tom: [2, 98, 1.05, 0.2], foco: [0.5, 0.45],
    alt: 'Dois viajantes contemplam a rosa celeste, um túnel de anjos em círculos ao redor da luz',
    obra: `A rosa celeste, Paraíso, canto XXXI. ${COMEDIA}`, ano: '1868',
  },
  {
    id: 'copas', arquivo: 'Gottliche Komodie. T. 2, Das Fegefeuer 1871 (148975583).jpg', largura: 3840,
    recorte: [0.245, 0.243, 0.4], chapa: [0.19, 0.757], tom: [4, 97, 1.15, 0.25], foco: [0.5, 0.37],
    alt: 'Três mulheres de coroa de folhas dançam em roda, de mãos dadas, na clareira à beira da água',
    obra: `As três mulheres em roda, Purgatório, canto XXIX. ${COMEDIA}`, ano: '1868',
  },
];
