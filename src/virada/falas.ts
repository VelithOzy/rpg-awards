import type { Fase } from '@/nucleo/tipos';

export interface Fala {
  /** O título em sílabas: cada uma entra com uma nota do motivo do prêmio, que tem cinco (seis no amanhecer). */
  canto: string;
  texto: string;
  /** Aviso curto para quem está no meio de um texto. */
  curto: string;
  acao: string;
  destino: string;
}
export const FALAS: Record<Fase, Fala> = {
  vespera: {
    canto: 'A |tar|de |vol|tou', texto: 'As indicações ainda não abriram. Enquanto isso, conheça as cartas.',
    curto: 'O mestre voltou à véspera.', acao: 'Ver o céu', destino: '/ceu',
  },
  indicacoes: {
    canto: 'Caiu |o cre|pús|cu|lo', texto: 'As indicações estão abertas. Conte o que a mesa viveu este ano, hoje e sempre que lembrar.',
    curto: 'As indicações abriram.', acao: 'Ver o céu', destino: '/ceu',
  },
  montagem: {
    canto: 'Ca|iu |a |noi|te', texto: 'As indicações fecharam. O mestre está escolhendo as cartas e montando a votação.',
    curto: 'As indicações fecharam.', acao: 'Ver o céu', destino: '/ceu',
  },
  votacao: {
    canto: 'Ba|teu |mei|a-noi|te', texto: 'As cartas dos indicados estão na mesa. Em cada estrela, escolha a primeira e a segunda.',
    curto: 'A votação começou.', acao: 'Ver o céu', destino: '/ceu',
  },
  apuracao: {
    canto: 'É a |ho|ra do |lo|bo', texto: 'Os votos estão selados. Agora só o mestre sabe.',
    curto: 'A votação fechou.', acao: 'Ver o céu', destino: '/ceu',
  },
  cerimonia: {
    canto: 'Vem |vin|do a |au|rora', texto: 'A cerimônia está aberta. Todos assistem à mesma cena, ao mesmo tempo.',
    curto: 'A cerimônia abriu.', acao: 'Assistir à cerimônia', destino: '/cerimonia',
  },
  encerrado: {
    canto: 'O |di|a a|ma|nhe|ceu', texto: 'O salão dos vencedores está aberto.',
    curto: 'O salão dos vencedores abriu.', acao: 'Visitar o salão', destino: '/salao',
  },
};
export const tituloDe = (fase: Fase) => FALAS[fase].canto.replaceAll('|', '');

const juntar = new Intl.ListFormat('pt-BR', { type: 'conjunction' });
/** Escolha feita e não selada não vale: a pessoa precisa saber na hora, e não na cerimônia. */
export function fraseSemLacre(titulos: string[]): string {
  const varias = titulos.length > 1;
  const onde = titulos.length > 3 ? `${titulos.length} categorias` : juntar.format(titulos);
  return `A votação fechou antes de você selar ${onde}. ${varias ? 'Essas escolhas não foram gravadas' : 'Essa escolha não foi gravada'}; fale com o mestre.`;
}

export interface Letra { letra: string; em: number }
/** As palavras do título com o instante de cada letra: a sílaba cai na nota, e as letras dela se abrem logo atrás. */
export function cantar(canto: string, notas: number[]): Letra[][] {
  const silabas = canto.split('|');
  const palavras: Letra[][] = [[]];
  silabas.forEach((s, i) => {
    // Se a peça tiver outro número de notas, a sílaba cai na mais próxima da sua vez.
    const em = notas[silabas.length === notas.length ? i : Math.round((i / Math.max(1, silabas.length - 1)) * (notas.length - 1))] ?? 0;
    [...s].forEach((letra, j) => (letra === ' ' ? palavras.push([]) : palavras.at(-1)!.push({ letra, em: em + j * 0.045 })));
  });
  return palavras.filter((p) => p.length);
}
