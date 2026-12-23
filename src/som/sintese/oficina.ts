import { hz } from '../musica/teoria';
import { criarSorteio, semear } from '../musica/sorteio';
import type { Amostra } from './base';
import { FOLEY, impulso } from './foley';
import { PADS, tecer } from './pad';
import { PINCADOS } from './pincados';
import { SINOS } from './sinos';

/** Pedido de som, serializável para atravessar o Worker. */
export type Receita =
  | { feitio: 'nota'; nome: keyof typeof PADS | keyof typeof PINCADOS | keyof typeof SINOS; midi: number }
  | { feitio: 'foley'; nome: keyof typeof FOLEY; variante: number }
  | { feitio: 'sala'; segundos: number; escuro: number };

export const chaveDe = (r: Receita) =>
  r.feitio === 'nota' ? `${r.nome}:${r.midi}` : r.feitio === 'foley' ? `${r.nome}#${r.variante}` : `sala:${r.segundos}:${r.escuro}`;

const tem = <T extends object>(o: T, k: PropertyKey): k is keyof T => k in o;

export function fabricar(r: Receita, taxa: number): Amostra {
  const s = criarSorteio(semear(chaveDe(r)));
  if (r.feitio === 'sala') return impulso(r.segundos, r.escuro, taxa, s);
  if (r.feitio === 'foley') return FOLEY[r.nome](taxa, s);
  if (tem(PADS, r.nome)) return tecer(PADS[r.nome], hz(r.midi), s);
  if (tem(PINCADOS, r.nome)) return PINCADOS[r.nome](hz(r.midi), taxa, s);
  return SINOS[r.nome](hz(r.midi), taxa, s);
}
