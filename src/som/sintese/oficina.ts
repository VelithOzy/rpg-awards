import { hz } from '../musica/teoria';
import { criarSorteio, semear } from '../musica/sorteio';
import type { Amostra } from './base';
import { ESTELARES } from './estelares';
import { FOLEY, impulso } from './foley';
import { PADS_DA_ORQUESTRA, RUIDOS_DA_ORQUESTRA, SINOS_DA_ORQUESTRA } from './orquestra';
import { PADS, tecer } from './pad';
import { PINCADOS } from './pincados';
import { SINOS } from './sinos';

const TEXTURAS = { ...PADS, ...PADS_DA_ORQUESTRA };
const GOLPES = { ...SINOS, ...SINOS_DA_ORQUESTRA };
const RUIDOS = { ...FOLEY, ...RUIDOS_DA_ORQUESTRA };

/** Pedido de som, serializável para atravessar o Worker. */
export type Receita =
  | { feitio: 'nota'; nome: keyof typeof TEXTURAS | keyof typeof PINCADOS | keyof typeof GOLPES | keyof typeof ESTELARES; midi: number }
  | { feitio: 'foley'; nome: keyof typeof RUIDOS; variante: number }
  | { feitio: 'sala'; segundos: number; escuro: number };

export const chaveDe = (r: Receita) =>
  r.feitio === 'nota' ? `${r.nome}:${r.midi}` : r.feitio === 'foley' ? `${r.nome}#${r.variante}` : `sala:${r.segundos}:${r.escuro}`;

const tem = <T extends object>(o: T, k: PropertyKey): k is keyof T => k in o;

export function fabricar(r: Receita, taxa: number): Amostra {
  const s = criarSorteio(semear(chaveDe(r)));
  if (r.feitio === 'sala') return impulso(r.segundos, r.escuro, taxa, s);
  if (r.feitio === 'foley') return RUIDOS[r.nome](taxa, s);
  if (tem(TEXTURAS, r.nome)) return tecer(TEXTURAS[r.nome], hz(r.midi), s);
  if (tem(PINCADOS, r.nome)) return PINCADOS[r.nome](hz(r.midi), taxa, s);
  if (tem(ESTELARES, r.nome)) return ESTELARES[r.nome](hz(r.midi), taxa, s);
  return GOLPES[r.nome](hz(r.midi), taxa, s);
}
