/** Só para testes: a semente bagunçada da demonstração no formato que o Oráculo lê. */
import { ARCANOS } from '@/dados/arcanos';
import { semearDemo } from '@/dados/demo';
import type { Indicacao, ItemElenco } from '@/nucleo/tipos';
import type { Entrada } from './modelo';

type Mapa<T> = Record<string, T>;
export function entradaDaSemente(): Entrada {
  const ed = (semearDemo() as { edicoes: Mapa<{ indicacoes: Mapa<Mapa<Mapa<Omit<Indicacao, 'id' | 'arcanoId' | 'jogadorId'>>>>; elenco: Mapa<Omit<ItemElenco, 'id'>> }> }).edicoes['2027']!;
  return {
    arcanos: ARCANOS,
    elenco: Object.entries(ed.elenco).map(([id, v]) => ({ ...v, id })),
    indicacoes: Object.entries(ed.indicacoes).flatMap(([jogadorId, m]) =>
      Object.entries(m).flatMap(([arcanoId, n]) => Object.entries(n).map(([id, v]) => ({ ...v, id, arcanoId, jogadorId })))),
  };
}
export const buscar = (e: Entrada, trecho: string) => e.indicacoes.find((i) => i.texto.includes(trecho))!.id;
