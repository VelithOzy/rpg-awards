/**
 * A partitura da virada: os instantes em que som e imagem se encontram, em segundos a partir da troca de fase.
 * A música (src/som/virada) e os atos (src/virada/atos) leem daqui e de mais nenhum lugar, então o que se vê
 * e o que se ouve caem sempre juntos. Tudo sai de um andamento: mexeu em `bpm`, mexeu nos dois.
 */
import { type Fase, HORA_DA_FASE, type Hora } from '@/nucleo/tipos';

/** O que marca cada chegada. `voltar` é o mestre desfazendo uma fase: curto e sem festa. */
export type NomeDoAto = 'acender' | 'recolher' | 'badalar' | 'selar' | 'romper' | 'amanhecer' | 'voltar';

export type TipoDeMarca =
  /** O golpe da troca. Sempre no zero. */
  | 'impacto'
  /** Estrela do lugar `n` acende (acender) ou se apaga (selar). */
  | 'estrela' | 'apaga'
  /** Luz `n` sai do chão rumo ao alto. */
  | 'luz'
  /** Todas as luzes chegam e o maço se fecha. */
  | 'recolhe'
  /** Badalada `n`, de 1 a 12. */
  | 'sino'
  /** O carimbo no céu. */
  | 'selo'
  /** Silêncio de verdade, até `ate`. */
  | 'silencio'
  /** Uivo longo do violoncelo e da lua, até `ate`. */
  | 'uivo'
  /** O fogo corre a linha do dragão de um ponto a outro, até `ate`. */
  | 'fogo'
  /** O olho do dragão se abre. */
  | 'olho'
  /** O sol rompe a serra, até `ate`. */
  | 'sol'
  /** Nota `n` do motivo do prêmio; o título entra com ela. */
  | 'motivo';

export interface Marca {
  tipo: TipoDeMarca;
  em: number;
  n?: number;
  ate?: number;
}

export interface Roteiro {
  ato: NomeDoAto;
  de: Fase;
  para: Fase;
  hora: Hora;
  horaDe: Hora;
  /** Segundos antes do zero em que a virada começa. Quem esperou vê dez; quem chega depois, `CHEGADA`. */
  preludio: number;
  bpm: number;
  batida: number;
  /** Em ordem de tempo. A de tipo `impacto` está sempre em 0. */
  marcas: readonly Marca[];
  /** Título inteiro na tela, texto, botão, e a música da hora nova entrando por baixo. */
  titulo: number;
  texto: number;
  botao: number;
  musica: number;
  /** A peça já se calou e a sala pode voltar. */
  fim: number;
}

/** A contagem de dez a um é o prelúdio de quem está no site na hora. */
export const PRELUDIO = 10;
export const CHEGADA = 3;

/** O ritmo do motivo do prêmio, em batidas (src/som/musica/motivo.ts). */
const MOTIVO = [0, 1.5, 2, 3, 4] as const;
const MOTIVO_COMPLETO = [0, 1.5, 2, 3, 4, 6] as const;

type Desenho = { bpm: number; antes: (b: (batidas: number) => number) => Marca[]; motivo: number; completo?: boolean; cauda: number };

const ATOS: Record<NomeDoAto, Desenho> = {
  /** Crepúsculo, sol menor. O sol cai e o dragão se acende da cauda ao olho, cada vez mais depressa: 23 notas. */
  acender: {
    bpm: 76, motivo: 12, cauda: 5,
    antes: (b) => {
      const quando = [
        2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, // colcheias
        9, 9.5, 9.75, 10, 10.25, 10.5, 10.75, 11, // semicolcheias
        12, // o olho, junto com a primeira nota do motivo
      ];
      return quando.map((q, n) => ({ tipo: 'estrela', em: b(q), n }));
    },
  },
  /** Noite, mi dórico, caixa de música. Doze sussurros sobem do chão, viram luz e se fecham num maço só. */
  recolher: {
    bpm: 72, motivo: 11, cauda: 5,
    antes: (b) => [
      ...[1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7].map((q, n): Marca => ({ tipo: 'luz', em: b(q), n })),
      { tipo: 'recolhe', em: b(9.5) },
    ],
  },
  /** Meia-noite, dó sustenido menor. Doze badaladas; cada uma acende uma casa do zodíaco e dá duas cartas às estrelas. */
  badalar: {
    bpm: 75, motivo: 13, cauda: 6,
    antes: (b) => Array.from({ length: 12 }, (_, i): Marca => ({ tipo: 'sino', em: b(i), n: i + 1 })),
  },
  /** Hora do lobo, ré frígio. O fogo se fecha num lacre, o dragão se apaga do olho à cauda, e no silêncio alguma coisa uiva. */
  selar: {
    bpm: 64, motivo: 11.5, cauda: 6,
    antes: (b) => [
      { tipo: 'selo', em: b(2.5) },
      ...Array.from({ length: 23 }, (_, i): Marca => ({ tipo: 'apaga', em: b(4 + i * 0.15), n: 22 - i })),
      { tipo: 'silencio', em: b(7.4), ate: b(8.4) },
      { tipo: 'uivo', em: b(8.4), ate: b(11.4) },
    ],
  },
  /** Aurora, ré maior. A luz rompe a serra, o fogo corre o dragão da cauda à cabeça e o olho se abre. */
  romper: {
    bpm: 72, motivo: 10, cauda: 6,
    antes: (b) => [{ tipo: 'fogo', em: b(2), ate: b(8) }, { tipo: 'olho', em: b(8) }],
  },
  /** Dia, sol lídio. O sol sobe inteiro, chove ouro, e o motivo enfim ganha a sexta nota. */
  amanhecer: {
    bpm: 80, motivo: 8, completo: true, cauda: 6,
    antes: (b) => [{ tipo: 'sol', em: b(1), ate: b(8) }],
  },
  voltar: { bpm: 60, motivo: 1, cauda: 3, antes: () => [] },
};

const ATO_DA_FASE: Record<Fase, NomeDoAto> = {
  vespera: 'voltar', indicacoes: 'acender', montagem: 'recolher', votacao: 'badalar', apuracao: 'selar', cerimonia: 'romper', encerrado: 'amanhecer',
};
const ORDEM: Fase[] = ['vespera', 'indicacoes', 'montagem', 'votacao', 'apuracao', 'cerimonia', 'encerrado'];

export function escreverRoteiro(de: Fase, para: Fase, preludio: number = PRELUDIO): Roteiro {
  const ato: NomeDoAto = ORDEM.indexOf(para) < ORDEM.indexOf(de) ? 'voltar' : ATO_DA_FASE[para];
  const d = ATOS[ato];
  const batida = 60 / d.bpm;
  const b = (n: number) => n * batida;
  const motivo = (d.completo ? MOTIVO_COMPLETO : MOTIVO).map((q, n): Marca => ({ tipo: 'motivo', em: b(d.motivo + q), n }));
  const ultima = motivo.at(-1)!.em;
  const marcas = ([{ tipo: 'impacto', em: 0 }, ...d.antes(b), ...motivo] satisfies Marca[] as Marca[]).sort((x, y) => x.em - y.em);
  return {
    ato, de, para, hora: HORA_DA_FASE[para], horaDe: HORA_DA_FASE[de], preludio, bpm: d.bpm, batida, marcas,
    titulo: motivo[0]!.em, texto: ultima + 0.35, botao: ultima + 0.9, musica: ultima, fim: ultima + d.cauda,
  };
}

export const marcasDe = (r: Roteiro, tipo: TipoDeMarca) => r.marcas.filter((m) => m.tipo === tipo);
