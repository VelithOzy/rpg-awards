import type { Sorteio } from './sorteio';

/** `g` em graus relativos à âncora, `d` em batidas. `null` é respiro. */
export interface Tema {
  g: readonly (number | null)[];
  d: readonly number[];
}

/**
 * O motivo do prêmio: 1, 5, 4, 6, 5 e, só na fanfarra e no triunfo, a oitava.
 * O 4 e o 6 são as notas que mais mudam de um modo para outro, então o mesmo
 * desenho soa diferente em cada hora sem deixar de ser reconhecido.
 */
export const PREMIO_COMPLETO: Tema = { g: [0, 4, 3, 5, 4, 7], d: [1.5, 0.5, 1, 1, 2, 4] };
/** Como as horas o conhecem: para no 5, em aberto. */
export const PREMIO: Tema = { g: PREMIO_COMPLETO.g.slice(0, 5), d: [1.5, 0.5, 1, 1, 4] };

export const VARIACOES = ['igual', 'cauda', 'podar', 'ornar', 'inverter', 'aumentar', 'atrasar'] as const;
export type Variacao = (typeof VARIACOES)[number];

export const duracao = (t: Tema) => t.d.reduce((s, d) => s + d, 0);

export function variar(t: Tema, v: Variacao, s: Sorteio): Tema {
  const g = [...t.g];
  const d = [...t.d];
  const ultimo = g.length - 1;
  switch (v) {
    case 'cauda':
      g[ultimo] = (g[ultimo] ?? 0) + s.um([-2, -1, 1, 2]);
      break;
    case 'podar':
      if (g.length > 3) {
        d[ultimo - 1] = d[ultimo - 1]! + d[ultimo]!;
        g.pop();
        d.pop();
      }
      break;
    case 'ornar': {
      // A nota mais longa antes da última ganha uma bordadura.
      let i = 0;
      for (let k = 1; k < ultimo; k++) if (d[k]! > d[i]!) i = k;
      const n = g[i];
      if (n != null && d[i]! >= 1) {
        const resto = d[i]! - 0.5;
        g.splice(i, 1, n, n + s.um([1, -1]));
        d.splice(i, 1, resto, 0.5);
      }
      break;
    }
    case 'inverter':
      return { g: g.map((n) => (n == null ? n : -n || 0)), d };
    case 'aumentar':
      return { g, d: d.map((x, i) => (i === ultimo ? x : x * 2)) };
    case 'atrasar':
      return { g: [null, ...g], d: [0.5, ...d.slice(0, -1), Math.max(1, d[ultimo]! - 0.5)] };
  }
  return { g, d };
}

/** Escolhe variações sem repetir as duas últimas e trazendo o tema puro de volta com frequência. */
export function criarVariador(s: Sorteio) {
  const recentes: Variacao[] = [];
  let desdePuro = 9;
  return (): Variacao => {
    let v: Variacao = 'igual';
    if (desdePuro < 2 || s.chance(0.45)) {
      const opcoes = VARIACOES.filter((x) => x !== 'igual' && !recentes.includes(x));
      v = s.um(opcoes);
    }
    desdePuro = v === 'igual' ? 0 : desdePuro + 1;
    recentes.push(v);
    if (recentes.length > 2) recentes.shift();
    return v;
  };
}
