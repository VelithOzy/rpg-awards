import type { Roteiro } from '@/virada/roteiro';
import { ATOS } from './atos';
import { Pauta, type Peca } from './pauta';
import { escreverPreludio } from './preludio';

/** Da partitura de tempo à música: o mesmo roteiro dá sempre a mesma peça, nota por nota. */
export function compor(r: Roteiro): Peca {
  const p = Pauta.nova(r);
  const { compor: escrever, sala, nivel } = ATOS[r.ato];
  p.peca.sala = sala;
  p.peca.nivel = nivel;
  escreverPreludio(p);
  escrever(p);
  p.peca.harmonia.sort((a, b) => a.em - b.em);
  return p.peca;
}
