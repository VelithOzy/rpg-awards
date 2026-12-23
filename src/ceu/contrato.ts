import { create } from 'zustand';
import type { Hora } from '@/nucleo/tipos';

/**
 * Estado do céu. As telas escrevem; `<Ceu/>` lê a cada quadro e anima com mola.
 * A câmera fica em coordenadas de mundo (ver src/dados/constelacao.ts).
 */
export interface EstadoCeu {
  /** `null` segue a fase do evento. A cerimônia pode forçar outra hora. */
  horaForcada: Hora | null;
  camera: { x: number; y: number; zoom: number };
  /** 0 céu aberto, 1 eclipse total. */
  eclipse: number;
  /** 0 a 1: agitação das estrelas e da nebulosa. */
  energia: number;
  /** 0 a 1: escurece o céu para dar palco ao que está na frente. */
  veu: number;
}

export const useCeu = create<EstadoCeu>(() => ({
  horaForcada: null,
  camera: { x: 800, y: 500, zoom: 1 },
  eclipse: 0,
  energia: 0.15,
  veu: 0,
}));

export type EfeitoCeu =
  /** Explosão de partículas num ponto da tela (px). */
  | { tipo: 'explosao'; x: number; y: number; cor?: string; forca?: number }
  /** Estrelas esticam como numa viagem. */
  | { tipo: 'salto'; ms?: number }
  | { tipo: 'cadente' }
  /** Chuva de ouro na tela inteira. */
  | { tipo: 'chuva'; ms?: number; cores?: string[] }
  /** Partícula que sai de um ponto e chega em outro (voto ou bilhete virando estrela). */
  | { tipo: 'cometa'; de: { x: number; y: number }; para: { x: number; y: number }; cor?: string; ms?: number }
  /** Sigilo de reação subindo pela tela. */
  | { tipo: 'faisca'; sigilo: string; x?: number; cor?: string };

const ouvintes = new Set<(e: EfeitoCeu) => void>();

export const ceu = {
  mirar: (x: number, y: number, zoom = 1) => useCeu.setState({ camera: { x, y, zoom } }),
  ajustar: (parte: Partial<Omit<EstadoCeu, 'camera'>>) => useCeu.setState(parte),
  /** Volta tudo ao repouso. Chamar ao sair de uma cena. */
  acalmar: () => useCeu.setState({ horaForcada: null, eclipse: 0, energia: 0.15, veu: 0 }),
  efeito: (e: EfeitoCeu) => ouvintes.forEach((o) => o(e)),
  /** Uso interno do motor. */
  aoEfeito(o: (e: EfeitoCeu) => void) {
    ouvintes.add(o);
    return () => void ouvintes.delete(o);
  },
};
