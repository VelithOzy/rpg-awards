import { hz } from '../musica/teoria';
import { altura, type Pauta } from './pauta';

export interface Golpe {
  /** Fundamental, entre G1 e F#2. */
  baixo: string;
  metais: string;
  cordas: string;
  coro: string;
  /** Chuva de vidro logo depois do ataque, do agudo ao grave. */
  brilho: string;
  /** 0 a 1: do sussurro ao portal que se abre. */
  peso: number;
  /** Em batidas, até o acorde se desfazer. */
  dura: number;
  /** Quanto do acorde ainda está lá no fim. */
  resta?: number;
  /** Metais claros no topo. */
  trompetes?: string;
}

/** O golpe da troca: transiente seco, chão que cai, acorde inteiro que abre depois do ataque e se desfaz no ar. */
export function golpear(p: Pauta, em: number, g: Golpe) {
  const { peso, dura, resta = 0.12 } = g;
  const raiz = altura(g.baixo);
  const naOitavaDe = (ref: number) => {
    let n = raiz;
    while (n - ref > 6) n -= 12;
    while (ref - n > 6) n += 12;
    return n;
  };
  // As amostras do impacto e do gongo nascem em ré (36,7 e 73,4 Hz) e vêm para o tom.
  p.ruido('impacto', em, 0.95 * peso, { ritmo: hz(naOitavaDe(26)) / 36.7, sala: 0.35, corte: 5200 });
  p.ruido('gongo', em, 0.6 * peso, { ritmo: hz(naOitavaDe(38)) / 73.4, sala: 0.5, corte: 6500 });
  p.ruido('estouro', em, 0.5 * peso, { sala: 0.45, corte: 12000, lado: 0.12 });
  p.toca('sub', naOitavaDe(28), em, 1.7, 0.8 * peso);
  p.toca('timpano', naOitavaDe(43), em, 3, peso);
  p.toca('timpano', naOitavaDe(38), em, 3, 0.85 * peso, { dobra: true });
  p.toca('baixos', `${g.baixo}`, em, dura, 0.95 * peso, { ataque: 0.02, solta: 1.2, curva: [[0, 1], [0.35, 0.6], [1, resta]], lado: 0 });
  // Os metais atacam forte e recuam já, para o acorde abrir por trás deles.
  const morre = [[0, 1], [0.16, 0.78], [0.5, 0.42], [1, resta]] as const;
  const [grave, ...resto] = g.metais.split(' ');
  p.toca('trombone', grave!, em, dura * 0.9, 0.95 * peso, { ataque: 0.022, solta: 0.9, curva: morre });
  if (resto.length) p.toca('trompa', resto.join(' '), em, dura * 0.92, 0.88 * peso, { ataque: 0.028, solta: 1, curva: morre });
  if (g.trompetes) p.toca('trompete', g.trompetes, em, dura * 0.7, 0.8 * peso, { ataque: 0.02, solta: 0.8, curva: morre });
  const abre = [[0, 0.72], [0.14, 1], [0.5, 0.5], [1, resta]] as const;
  const cordas = g.cordas.split(' ');
  p.toca('celos', cordas.slice(0, 2).join(' '), em, dura, 0.85 * peso, { ataque: 0.03, solta: 1.4, curva: abre });
  p.toca('violas', cordas.slice(1, 3).join(' '), em, dura, 0.7 * peso, { ataque: 0.03, solta: 1.4, curva: abre, dobra: true });
  p.toca('violinos', cordas.slice(2).join(' '), em, dura, 0.85 * peso, { ataque: 0.03, solta: 1.6, curva: abre });
  p.toca('coroA', g.coro, em, dura * 1.05, 0.8 * peso, { ataque: 0.07, solta: 1.8, curva: abre });
  p.toca('coro', g.coro, em, dura * 1.15, 0.6 * peso, { ataque: 0.2, solta: 2.2, curva: [[0, 0.4], [0.4, 1], [1, resta * 2]] });
  g.brilho.split(' ').forEach((n, i) => {
    p.toca('vidro', n, em + (i ? 0.03 + i * 0.09 : 0), 3, (0.62 - i * 0.05) * peso, { lado: i % 2 ? 0.5 : -0.5 });
    if (!i || i % 2) p.toca('celesta', n, em + (i ? 0.03 + i * 0.09 : 0), 2, (0.5 - i * 0.04) * peso, { lado: i % 2 ? -0.3 : 0.3 });
  });
  p.toca('harpa', g.cordas, em, 3, 0.7 * peso);
}
