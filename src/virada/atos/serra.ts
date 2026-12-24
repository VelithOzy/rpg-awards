import { medidas } from '@/ceu/contrato';
import { sorteio } from '@/ceu/gl';
import type { PalcoDoAto } from '../ato';
import { enquadrar } from '../enquadre';

/**
 * A crista da serra de trás, a mesma que o céu desenha (`serraLonge` em src/ceu/sombras.ts): a luz que nasce atrás dela,
 * o sol que sai e quem está de pé no alto precisam saber onde ela passa, ponto a ponto.
 */

/** Linhas do ruído do céu que a crista lê; o resto da placa não interessa. */
const LINHAS_LIDAS = 39;
let placa: Uint8Array | null = null;
function ruido(x: number, y: number): number {
  if (!placa) {
    const s = sorteio(22);
    placa = new Uint8Array(256 * LINHAS_LIDAS);
    // A placa do céu tem quatro canais; aqui só o vermelho.
    for (let i = 0; i < placa.length; i++) {
      placa[i] = s() * 256;
      s(); s(); s();
    }
  }
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let [u, v] = [x - i, y - j];
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const em = (a: number, b: number) => placa![((j + b) & 255) * 256 + ((i + a) & 255)]!;
  return ((em(0, 0) * (1 - u) + em(1, 0) * u) * (1 - v) + (em(0, 1) * (1 - u) + em(1, 1) * u) * v) / 255;
}
function altura(x: number): number {
  const n = 1 - Math.abs(2 * ruido(x * 2.3 + 3.2, 8.5) - 1), m = 1 - Math.abs(2 * ruido(x * 6.1 + 1.7, 21.5) - 1);
  return 0.012 + 0.082 * n * n + 0.034 * m * m * (0.35 + n) + 0.01 * ruido(x * 19, 33.5) + 0.004 * ruido(x * 61, 37.5);
}

/** Um ponto da crista a cada tantos px. */
const PASSO = 3;
let feita = { largura: 0, altura: 0, y: new Float32Array(0) };
/** Alturas da crista em px, a partir do horizonte, de PASSO em PASSO. */
function crista(largura: number, alturaDaTela: number): Float32Array {
  if (feita.largura === largura && feita.altura === alturaDaTela) return feita.y;
  const cam = (enquadrar(largura, alturaDaTela).ceu.camera.x - 800) / 1000;
  const y = new Float32Array(Math.ceil(largura / PASSO) + 1);
  for (let i = 0; i < y.length; i++) y[i] = altura((i * PASSO - largura / 2) / alturaDaTela + 0.8 + cam * 0.07) * alturaDaTela;
  feita = { largura, altura: alturaDaTela, y };
  return y;
}
type Tela = Pick<PalcoDoAto, 'largura' | 'altura'>;
/** Onde a crista passa em `x`, em px. */
export function serraEm(p: Tela, x: number): number {
  const y = crista(p.largura, p.altura), i = Math.min(y.length - 1.001, Math.max(0, x / PASSO)), k = Math.floor(i);
  return medidas.horizonte * p.altura - (y[k]! + (y[k + 1]! - y[k]!) * (i - k));
}
/** O ponto mais alto entre dois `x`. */
export function picoEntre(p: Tela, a: number, b: number) {
  let x = a;
  for (let i = a; i <= b; i += PASSO) if (serraEm(p, i) < serraEm(p, x)) x = i;
  return { x, y: serraEm(p, x) };
}
/** Traça a crista entre dois `x`, como `lineTo`. */
export function tracarSerra(g: CanvasRenderingContext2D, p: Tela, a = 0, b = p.largura, sobe = 0) {
  const y = crista(p.largura, p.altura), chao = medidas.horizonte * p.altura - sobe;
  g.lineTo(a, serraEm(p, a) - sobe);
  for (let i = Math.floor(a / PASSO) + 1; i * PASSO < b && i < y.length; i++) g.lineTo(i * PASSO, chao - y[i]!);
  g.lineTo(b, serraEm(p, b) - sobe);
}
/** Tudo o que está acima da serra: recorte para o que nasce atrás dela. */
export function recortarNaSerra(g: CanvasRenderingContext2D, p: Tela) {
  g.beginPath();
  g.moveTo(0, -p.altura);
  tracarSerra(g, p);
  g.lineTo(p.largura, -p.altura);
  g.clip();
}
