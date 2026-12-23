/*
 * LEIA docs/DESIGN.md, "a pré-indicação é um PERÍODO, não um processo", antes de escrever.
 * Vale mais que o briefing: a pessoa volta várias vezes em 2 ou 3 semanas, vê o que já indicou
 * nesta categoria e soma mais. Sem limite por padrão, sem avanço automático, sem "concluído".
 */
import type { Arcano } from '@/nucleo/tipos';

/** Provisório. */
export default function SalaIndicacao({ arcano }: { arcano: Arcano }) {
  return <h1>{arcano.titulo}</h1>;
}
