import { ESTRELAS, LINHAS } from '@/dados/constelacao';
import type { Arcano } from '@/nucleo/tipos';

export interface Ponto { x: number; y: number }

/** Uma linha do dragão entre duas estrelas visíveis. */
export interface Trecho {
  de: string;
  ate: string;
  /** Inclui os vértices de categorias desligadas: a estrela some, o corpo do dragão não muda. */
  pontos: Ponto[];
}

/**
 * Liga cada estrela à próxima que está no jogo e mantém os traços avulsos do desenho
 * (chifre, asa) quando as duas pontas existem.
 */
export function trechosDoDragao(arcanos: Pick<Arcano, 'id' | 'numero'>[]): Trecho[] {
  const ordem = [...arcanos].sort((a, b) => a.numero - b.numero);
  const porNumero = new Map(ordem.map((a) => [a.numero, a.id]));
  const ponto = (n: number): Ponto => ({ x: ESTRELAS[n]!.x, y: ESTRELAS[n]!.y });
  const trechos: Trecho[] = [];
  for (let i = 0; i < ordem.length - 1; i++) {
    const [a, b] = [ordem[i]!, ordem[i + 1]!];
    const pontos: Ponto[] = [];
    for (let n = a.numero; n <= b.numero; n++) pontos.push(ponto(n));
    trechos.push({ de: a.id, ate: b.id, pontos });
  }
  for (const [a, b] of LINHAS) {
    const [de, ate] = [porNumero.get(a), porNumero.get(b)];
    // Com a do meio desligada, a espinha já liga as duas pontas do traço avulso.
    const naEspinha = trechos.some((t) => (t.de === de && t.ate === ate) || (t.de === ate && t.ate === de));
    if (Math.abs(a - b) !== 1 && de && ate && !naEspinha) trechos.push({ de, ate, pontos: [ponto(a), ponto(b)] });
  }
  return trechos;
}

export const comprimento = (pontos: Ponto[]) =>
  pontos.reduce((t, p, i) => (i ? t + Math.hypot(p.x - pontos[i - 1]!.x, p.y - pontos[i - 1]!.y) : 0), 0);

/** Ponto a `d` unidades do começo do caminho. */
export function aoLongo(pontos: Ponto[], d: number): Ponto {
  for (let i = 1; i < pontos.length; i++) {
    const [a, b] = [pontos[i - 1]!, pontos[i]!];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (d <= l || i === pontos.length - 1) {
      const f = l ? Math.min(1, d / l) : 0;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
    d -= l;
  }
  return pontos[0]!;
}
