import type { Regencia } from '@/ceu/contrato';
import type { Ponto } from '@/ceu/projecao';
import type { Roteiro } from './roteiro';

/** O que um ato recebe para desenhar. A tela já vem limpa e na escala de px do CSS. */
export interface PalcoDoAto {
  g: CanvasRenderingContext2D;
  largura: number;
  altura: number;
  /** Onde a estrela do lugar `n` (0 a 22) está na tela agora. É a mesma posição do mapa que vem depois. */
  estrela(n: number): Ponto;
  /** px de tela por unidade de mundo. */
  escala: number;
  /** Lugares com categoria no jogo, em ordem. O mestre pode ter desligado alguma. */
  lugares: ReadonlySet<number>;
  cores: { luz: string; metal: string; texto: string; fundo: string };
  /** Aparelho sofrendo: corte partículas e brilhos, nunca o desenho principal. */
  leve: boolean;
  /** O miolo onde o título vai pousar: não ponha nada forte ali depois de `roteiro.titulo`. */
  miolo: { x: number; y: number; l: number; a: number };
}

/**
 * Um ato é função pura do tempo: pedir o segundo 4.2 sempre dá a mesma imagem, em qualquer ordem.
 * É o que deixa entrar no meio, ensaiar, pular e fotografar para conferir. Acaso, só com semente.
 */
export interface Ato {
  /** `t` em segundos a partir da troca de fase; negativo no prelúdio. */
  desenhar(t: number, p: PalcoDoAto): void;
  /** O céu neste instante. */
  reger(t: number): Partial<Regencia>;
  /** Como a hora nova toma a tela no zero. */
  virar: { modo: 'onda' | 'sobe' | 'desce' | 'fecha'; ms: number; x: number; y: number };
}
export type CriarAto = (r: Roteiro) => Ato;

// ---------- curvas que todo ato usa ----------
export const prender = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** 0 antes de `a`, 1 depois de `b`, macio nas pontas. */
export const passo = (t: number, a: number, b: number) => {
  const x = prender((t - a) / (b - a || 1e-6));
  return x * x * (3 - 2 * x);
};
/** Sobe em `sobe` segundos a partir de `em` e cai com meia-vida `queda`. O desenho de um golpe. */
export const golpe = (t: number, em: number, sobe: number, queda: number) =>
  t < em ? 0 : t < em + sobe ? (t - em) / sobe : 2 ** (-(t - em - sobe) / queda);
export const lerpar = (a: number, b: number, t: number) => a + (b - a) * t;
/** Sorteio com semente: o mesmo `n` dá sempre o mesmo número, de 0 a 1. */
export const acaso = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** Uma mesa de sorteios já feitos: `mesa(k)[i]` é `acaso(i + k)`, para as partículas que perguntam a mesma coisa em todo quadro. */
export const mesa = (k: number, quantos = 512) => Float32Array.from({ length: quantos }, (_, i) => acaso(i + k));

const guardados: (() => void)[] = [];
/** Quem guarda telas prontas entre um quadro e outro diz aqui como largá-las. */
export const aoLargar = (largar: () => void) => void guardados.push(largar);
/** O ato acabou: num celular, as chapas e os pincéis dele são dezenas de megabytes que ninguém volta a ver. */
export const largarPinceis = () => guardados.forEach((largar) => largar());
