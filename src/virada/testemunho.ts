import { gravar, ler } from '@/casca/guardado';
import { type Fase, FASES } from '@/nucleo/tipos';

const chave = (quem: string) => `rpga:viradas-vistas:${quem}`;

/** As viradas que esta pessoa viu acontecer neste aparelho, na ordem da noite. */
export function viradasVistas(quem: string): Fase[] {
  const guardadas = (ler(chave(quem)) ?? '').split(',');
  return FASES.filter((f) => guardadas.includes(f));
}
export function testemunhar(quem: string, fase: Fase) {
  const vistas = viradasVistas(quem);
  if (!vistas.includes(fase)) gravar(chave(quem), [...vistas, fase].join(','));
}
