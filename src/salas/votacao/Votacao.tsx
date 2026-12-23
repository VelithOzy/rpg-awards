import type { Arcano } from '@/nucleo/tipos';

/** Provisório. */
export default function SalaVotacao({ arcano }: { arcano: Arcano }) {
  return <h1>{arcano.titulo}</h1>;
}
