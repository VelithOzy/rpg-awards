import { lerpar } from '../ato';

/**
 * O lobo em silhueta, de perfil para a direita, com as patas em (0, 0) e uns 60 de altura na cernelha.
 * O pescoço e a cabeça giram à parte: é o gesto de erguer o focinho que conta a história.
 */
const CORPO = new Path2D(
  'M-41 -52C-34 -57 -27 -55 -22 -54L-18 -56L-13 -54L-8 -57L-3 -55L3 -59L8 -58L14 -64C26 -68 40 -60 42 -47C43 -41 42 -37 40 -33L41.500 -18L40 -5C43 -4.500 46.500 -3 47.500 0L35.500 0L35 -16L32.500 -27'
  + 'L31 -15L30.500 -5C34 -4 37 -3 38 0L25 0L24 -16L20 -26L15 -23L12 -26C2 -26 -8 -29 -14 -32C-18 -29 -22 -26 -25 -22L-31 -14L-31 -4.500C-27.500 -4 -25 -3 -24.500 0L-36.500 0L-38 -13L-34 -23'
  + 'L-42 -16L-41.500 -4.500C-38 -4 -35.500 -3 -35 0L-47.500 0L-49 -15C-47 -21 -48 -28 -49 -36C-50 -45 -47 -49 -41 -52Z',
);
const RABO = new Path2D('M-42 -52C-51 -50 -57 -42 -58.500 -33L-61 -27L-58.500 -26L-60 -18L-57 -19L-54.500 -11C-52 -17 -50 -23 -49.500 -29C-48 -35 -46 -39 -42 -42Z');
/** Em volta do ombro. A juba tem pontas de pelo. */
const PESCOCO = new Path2D('M-24 -9C-17 -13 -13 -17 -9 -21L-6 -20L-4 -25L-1 -24L2 -29L5 -27L9 -31C17 -31 24 -26 25 -19L22 -15L25 -11L21 -8L23 -3L18 -1L20 5L14 6L15 13L8 14C-2 16 -14 8 -24 -9Z');
/** Em volta da nuca, focinho para a direita. */
const CABECA = new Path2D('M-12 -5L-9 -11L-9.500 -22L-2 -14.500L1 -15L2.500 -20L5 -13C8 -12 9.500 -10 11 -8L21.500 -5C23.500 -4.500 24 -2 22.500 -0.500L12 2C6 7 -4 11 -12 7Z');
const QUEIXO = new Path2D('M-2 0L10 1L17.500 1.500C18.500 3 17 4.500 15.500 4.500L8 6.500C4 8.500 0 9 -4 7Z');

/** Onde fica a boca com a cabeça erguida em `u` (0 a 1), nas mesmas unidades. */
export function bocaDoLobo(u: number) {
  const a = -0.62 * u, b = a - 0.72 * u, nx = 24 + 13 * Math.cos(a) + 17 * Math.sin(a), ny = -50 + 13 * Math.sin(a) - 17 * Math.cos(a);
  return { x: nx + 20 * Math.cos(b), y: ny + 20 * Math.sin(b), giro: b };
}
export function lobo(g: CanvasRenderingContext2D, x: number, y: number, escala: number, u: number, abre: number, cor: string, alfa = 1) {
  if (alfa <= 0.004) return;
  const a = -0.62 * u, b = -0.72 * u;
  g.save();
  g.translate(x, y);
  g.scale(escala, Math.abs(escala));
  g.globalAlpha = alfa;
  g.fillStyle = cor;
  // Um fio da mesma cor fecha a emenda entre as partes.
  g.strokeStyle = cor;
  g.lineWidth = 0.9;
  g.fill(CORPO);
  g.fill(RABO);
  g.translate(24, -50);
  g.rotate(a);
  g.fill(PESCOCO);
  g.stroke(PESCOCO);
  g.translate(13, -17);
  g.rotate(b);
  g.fill(CABECA);
  g.stroke(CABECA);
  g.rotate(lerpar(0, 0.24, abre));
  g.fill(QUEIXO);
  g.restore();
}
