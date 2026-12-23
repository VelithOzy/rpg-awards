/**
 * O dragão no mapa. Coordenadas de mundo: x 0..1600, y 0..1000.
 * `ESTRELAS[i]` é a categoria de `lugar` i, da ponta da cauda ao olho.
 *
 * As posições saem de scripts/arte/dragao.mjs: quase todas são estrelas que Johannes Hevelius
 * gravou sobre o Draco em 1690. Mexeu na gravura, rode `npm run arte` e copie o que ele imprimir.
 */
export const MUNDO = { largura: 1600, altura: 1000 } as const;

export interface Estrela {
  x: number;
  y: number;
  /** Tamanho relativo, 0.7 a 1.6. */
  brilho: number;
}

export const ESTRELAS: Estrela[] = [
  { x: 204, y: 931, brilho: 1.2 }, // 0, a ponta da cauda
  { x: 90, y: 859, brilho: 0.8 },
  { x: 105, y: 731, brilho: 0.9 },
  { x: 176, y: 586, brilho: 1.1 },
  { x: 308, y: 571, brilho: 0.9 },
  { x: 411, y: 462, brilho: 0.8 },
  { x: 533, y: 453, brilho: 1.25 }, // 6, Thuban, que já foi a estrela do norte
  { x: 648, y: 443, brilho: 0.85 },
  { x: 754, y: 405, brilho: 1.2 }, // 8, o centro da primeira volta
  { x: 846, y: 335, brilho: 1 },
  { x: 937, y: 366, brilho: 1.1 },
  { x: 1085, y: 420, brilho: 1.1 },
  { x: 1158, y: 474, brilho: 0.8 },
  { x: 1019, y: 523, brilho: 1.1 },
  { x: 1178, y: 565, brilho: 0.9 },
  { x: 1312, y: 537, brilho: 1 },
  { x: 1417, y: 537, brilho: 1.1 },
  { x: 1498, y: 430, brilho: 0.8 },
  { x: 1366, y: 460, brilho: 1.15 },
  { x: 1345, y: 264, brilho: 0.9 },
  { x: 1323, y: 166, brilho: 0.8 },
  { x: 1171, y: 188, brilho: 1.2 },
  { x: 1110, y: 114, brilho: 1.6 }, // 22, o olho
];

/** Linhas do desenho, por `lugar`. A espinha liga cada um ao próximo; as extras fecham a cabeça. */
export const LINHAS: [number, number][] = [
  ...Array.from({ length: ESTRELAS.length - 1 }, (_, i) => [i, i + 1] as [number, number]),
  [19, 21],
  [20, 22],
];

/**
 * Gravura do dragão alinhada às estrelas, em coordenadas de mundo. O alfa é a tinta: serve como
 * máscara CSS (cor à escolha) ou como imagem branca. Há também `dragao-900.webp`, para telas pequenas.
 */
export const GRAVURA_DRAGAO: { src: string; srcPequeno: string; x: number; y: number; largura: number; altura: number } | null = {
  src: `${import.meta.env.BASE_URL}arte/dragao-1600.webp`,
  srcPequeno: `${import.meta.env.BASE_URL}arte/dragao-900.webp`,
  x: 59, y: 50, largura: 1482, altura: 900,
};
