import { aoLongo, comprimento, type Ponto } from './desenho';

/** As linhas do dragão como cordas de verdade. Só contas; quem desenha é linhas.ts. */

export interface Toque {
  /** Onde a corda foi tocada, em unidades de mundo a partir da primeira ponta. */
  d: number;
  /** Para que lado da linha a mão ia: -1 ou 1. */
  sentido: 1 | -1;
}

/** Gesto quase paralelo à corda não dedilha: a mão que segue a linha não a faz tremer. */
const RASPAO = 0.2;

/** O gesto de `a` até `b` cruzou o caminho? Perto das pontas quem manda é a estrela, e `vao` a protege. */
export function cruzou(pontos: readonly Ponto[], a: Ponto, b: Ponto, vao: number): Toque | null {
  const [gx, gy] = [b.x - a.x, b.y - a.y];
  let antes = 0;
  const total = comprimento(pontos as Ponto[]);
  for (let i = 1; i < pontos.length; i++) {
    const [p, q] = [pontos[i - 1]!, pontos[i]!];
    const [cx, cy] = [q.x - p.x, q.y - p.y];
    const l = Math.hypot(cx, cy);
    const cruz = gx * cy - gy * cx;
    if (l && Math.abs(cruz) > RASPAO * l * Math.hypot(gx, gy)) {
      const no = ((p.x - a.x) * cy - (p.y - a.y) * cx) / cruz;
      const na = ((p.x - a.x) * gy - (p.y - a.y) * gx) / cruz;
      const d = antes + na * l;
      if (no > 0 && no <= 1 && na >= 0 && na <= 1 && d > vao && d < total - vao) return { d, sentido: cruz > 0 ? -1 : 1 };
    }
    antes += l;
  }
  return null;
}

const MODOS = 5;
/** Quanto a corda leva para se aquietar, em 1/s. Os modos altos morrem antes. */
const PERDA = 1.45;
/** Depois disto não se vê mais nada. */
export const TREMOR = 2.8;

/**
 * Corda pinçada em `a` (0 a 1 do comprimento) há `t` segundos: a força de cada modo próprio, com seu ritmo e sua perda.
 * Começa como o triângulo que o dedo puxou, parte em duas dobras que correm e assenta na onda mais longa.
 */
export function modosDaCorda(t: number, a: number, hz: number): number[] {
  const p = Math.max(0.12, Math.min(0.88, a));
  const escala = 2 / (Math.PI * Math.PI * p * (1 - p));
  return Array.from({ length: MODOS }, (_, i) => {
    const n = i + 1;
    return (escala * Math.sin(n * Math.PI * p) * Math.cos(2 * Math.PI * n * hz * t) * Math.exp(-PERDA * (0.6 + 0.4 * n) * t)) / (n * n);
  });
}
/** Quanto a corda se afasta do repouso no ponto `u` (0 a 1), de -1 a 1. */
export function desvio(u: number, modos: readonly number[]): number {
  // Senos múltiplos por recorrência: isto roda milhares de vezes por quadro.
  const dobro = 2 * Math.cos(Math.PI * u);
  let antes = 0;
  let seno = Math.sin(Math.PI * u);
  let y = 0;
  for (const m of modos) {
    y += m * seno;
    const proximo = dobro * seno - antes;
    antes = seno;
    seno = proximo;
  }
  return y;
}

/** Quanto da corda ainda vibra, de 1 a 0. */
export const resto = (t: number) => (t < 0 || t > TREMOR ? 0 : Math.exp(-PERDA * t));

/** Ponto a `d` do começo e a direção que sai da linha ali. */
export function normalEm(pontos: Ponto[], d: number): { p: Ponto; nx: number; ny: number } {
  const p = aoLongo(pontos, d);
  const a = aoLongo(pontos, Math.max(0, d - 1));
  const b = aoLongo(pontos, d + 1);
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { p, nx: -(b.y - a.y) / l, ny: (b.x - a.x) / l };
}
