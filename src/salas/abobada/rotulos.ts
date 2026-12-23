/** Onde cabe o nome de cada estrela, sem um atropelar o outro. Tudo em px de tela. */
export type Lado = 'baixo' | 'cima' | 'direita' | 'esquerda';

export interface Caixa { x: number; y: number; l: number; a: number }
export interface PedidoDeRotulo {
  id: string;
  /** Centro da estrela. */
  x: number;
  y: number;
  /** Raio que o nome não pode invadir. */
  raio: number;
  largura: number;
  altura: number;
  /** Maior primeiro. */
  peso: number;
  /** Onde estava: na dúvida fica, para o nome não pular de lado enquanto o mapa anda. */
  antes?: Lado;
}

const LADOS: Lado[] = ['baixo', 'cima', 'direita', 'esquerda'];

export function caixaDoRotulo(p: PedidoDeRotulo, lado: Lado): Caixa {
  const { x, y, raio, largura: l, altura: a } = p;
  switch (lado) {
    case 'baixo': return { x: x - l / 2, y: y + raio, l, a };
    case 'cima': return { x: x - l / 2, y: y - raio - a, l, a };
    case 'direita': return { x: x + raio, y: y - a / 2, l, a };
    case 'esquerda': return { x: x - raio - l, y: y - a / 2, l, a };
  }
}

const bate = (a: Caixa, b: Caixa, folga: number) =>
  a.x < b.x + b.l + folga && b.x < a.x + a.l + folga && a.y < b.y + b.a + folga && b.y < a.y + a.a + folga;

/**
 * Do mais importante ao menos: cada nome procura um lado livre. Quem não acha some até
 * a pessoa se aproximar. `obstaculos` são os controles do topo e o painel.
 */
export function arrumarRotulos(pedidos: PedidoDeRotulo[], area: Caixa, obstaculos: Caixa[] = [], folga = 5): Map<string, Lado> {
  const postos: Caixa[] = [...obstaculos];
  const estrelas = pedidos.map((p) => ({ id: p.id, c: { x: p.x - p.raio * 0.6, y: p.y - p.raio * 0.6, l: p.raio * 1.2, a: p.raio * 1.2 } }));
  const saida = new Map<string, Lado>();
  for (const p of [...pedidos].sort((a, b) => b.peso - a.peso)) {
    const ordem = p.antes ? [p.antes, ...LADOS.filter((l) => l !== p.antes)] : LADOS;
    for (const lado of ordem) {
      const c = caixaDoRotulo(p, lado);
      if (c.x < area.x || c.y < area.y || c.x + c.l > area.x + area.l || c.y + c.a > area.y + area.a) continue;
      if (postos.some((o) => bate(c, o, folga)) || estrelas.some((e) => e.id !== p.id && bate(c, e.c, 0))) continue;
      postos.push(c);
      saida.set(p.id, lado);
      break;
    }
  }
  return saida;
}
