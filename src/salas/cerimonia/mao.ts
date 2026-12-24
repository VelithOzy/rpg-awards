import { ESTRELAS } from '@/dados/constelacao';
import type { Arcano } from '@/nucleo/tipos';

/** O que faz a mão de cada categoria soar diferente das outras, igual em todo aparelho e outra no ano que vem. */
export function maoDe({ id, lugar }: Pick<Arcano, 'id' | 'lugar'>, titulo: string) {
  const ano = Number(/\d{4}/.exec(titulo)?.[0] ?? 0);
  // Uma vez por estrela e uma a mais para a abertura e o final: vizinhas nunca caem no mesmo gesto.
  return { semente: `${id}:${ano}`, palco: ano * (ESTRELAS.length + 2) + lugar };
}
export const ABERTURA = { id: 'abertura', lugar: ESTRELAS.length } as const;
export const FINAL = { id: 'final', lugar: ESTRELAS.length + 1 } as const;
