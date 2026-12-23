import type { Arcano } from '@/nucleo/tipos';

/** Provisório. */
export default function SalaIndicacao({ arcano }: { arcano: Arcano }) {
  return <h1>{arcano.titulo}</h1>;
}
