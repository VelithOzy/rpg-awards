import type { NomeInst } from '../musica/partitura';
import type { Receita } from '../sintese/oficina';

export interface Instrumento {
  /** Semitons entre uma síntese e outra; o resto é velocidade de leitura. */
  passo: number;
  sustenta: boolean;
  ataque: number;
  solta: number;
  /** Corte do filtro da nota mais fraca à mais forte, para toque leve soar escuro. */
  toque?: readonly [number, number];
  vibrato?: number;
  /** Sem laço: não segura além disto. */
  limite?: number;
}

export const INSTRUMENTOS: Record<NomeInst, Instrumento> = {
  feltro: { passo: 2, sustenta: false, ataque: 0.002, solta: 1.4, toque: [1100, 7500] },
  harpa: { passo: 2, sustenta: false, ataque: 0.001, solta: 2.4, toque: [1500, 10000] },
  alaude: { passo: 2, sustenta: false, ataque: 0.001, solta: 1.1, toque: [1400, 8000] },
  vidro: { passo: 4, sustenta: false, ataque: 0.002, solta: 4, toque: [3500, 12000] },
  celesta: { passo: 4, sustenta: false, ataque: 0.001, solta: 3, toque: [3000, 11000] },
  sino: { passo: 4, sustenta: false, ataque: 0.002, solta: 6, toque: [900, 5000] },
  timpano: { passo: 5, sustenta: false, ataque: 0.001, solta: 2, toque: [500, 3200] },
  pulso: { passo: 5, sustenta: false, ataque: 0.001, solta: 0.8 },
  veu: { passo: 3, sustenta: true, ataque: 2.4, solta: 3 },
  cordas: { passo: 3, sustenta: true, ataque: 1.8, solta: 2.4 },
  coro: { passo: 3, sustenta: true, ataque: 2, solta: 2.8 },
  bordao: { passo: 3, sustenta: true, ataque: 1.6, solta: 2.6 },
  armonica: { passo: 4, sustenta: true, ataque: 0.35, solta: 1.6, vibrato: 4 },
  violoncelo: { passo: 3, sustenta: true, ataque: 0.2, solta: 0.7, vibrato: 11 },
  sopro: { passo: 4, sustenta: true, ataque: 0.12, solta: 0.5, vibrato: 9 },
  metal: { passo: 3, sustenta: true, ataque: 0.02, solta: 0.6, limite: 4.4 },
  caixinha: { passo: 4, sustenta: false, ataque: 0.001, solta: 3, toque: [3000, 11000] },
  harmonico: { passo: 4, sustenta: false, ataque: 0.002, solta: 3, toque: [2200, 9000] },
  sininho: { passo: 4, sustenta: false, ataque: 0.002, solta: 3.4, toque: [2600, 10000] },
  lira: { passo: 4, sustenta: false, ataque: 0.001, solta: 1.6, toque: [1800, 9000] },
};

export function receitaDaNota(inst: NomeInst, nota: number): { receita: Receita; ritmo: number } {
  const { passo } = INSTRUMENTOS[inst];
  const raiz = 60 + Math.round((nota - 60) / passo) * passo;
  return { receita: { feitio: 'nota', nome: inst, midi: raiz }, ritmo: 2 ** ((nota - raiz) / 12) };
}
