/**
 * O dragão no mapa. Coordenadas de mundo: x 0..1600, y 0..1000.
 * `ESTRELAS[i]` é o arcano de número i, da cauda à cabeça.
 */
export const MUNDO = { largura: 1600, altura: 1000 } as const;

export interface Estrela {
  x: number;
  y: number;
  /** Tamanho relativo, 0.7 a 1.6. */
  brilho: number;
}

// Provisório: o módulo de arte alinha com a gravura.
export const ESTRELAS: Estrela[] = [
  [150, 830], [250, 900], [370, 880], [450, 790], [440, 670], [360, 580], [330, 460], [400, 350], [520, 300], [640, 340], [710, 450],
  [720, 580], [790, 690], [910, 730], [1030, 690], [1090, 580], [1070, 460], [1110, 340], [1210, 260], [1330, 240], [1430, 300], [1400, 400],
].map(([x, y], i) => ({ x: x!, y: y!, brilho: i === 21 ? 1.6 : i % 5 === 0 ? 1.2 : 0.9 }));

/** Linhas do desenho, por número de arcano. A espinha liga cada um ao próximo. */
export const LINHAS: [number, number][] = [...Array.from({ length: 21 }, (_, i) => [i, i + 1] as [number, number]), [19, 21]];

/** Gravura do dragão alinhada às estrelas, em coordenadas de mundo. */
export const GRAVURA_DRAGAO: { src: string; x: number; y: number; largura: number; altura: number } | null = null;
