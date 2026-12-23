/** O que acontece com cada grupo ao virar indicado. Puro; quem grava é a tela. */
import type { Alvo, GrupoOraculo, Indicacao, Indicado, ItemElenco } from '@/nucleo/tipos';
import { indicadoParecido } from './local';

export type Plano =
  | { grupo: GrupoOraculo; acao: 'feito'; indicado: Indicado }
  /** Já existe uma carta que parece contar a mesma coisa: liga em vez de criar outra. */
  | { grupo: GrupoOraculo; acao: 'ligar'; indicado: Indicado }
  | { grupo: GrupoOraculo; acao: 'criar' };

export function planejar(
  grupos: GrupoOraculo[], indicados: Indicado[], promovidos: Record<string, string> | undefined,
  mapa: Map<string, Indicacao>, alvo: Alvo, elenco: ItemElenco[],
): Plano[] {
  // Promovido cujo indicado foi apagado depois pode ser promovido de novo.
  const ligados = new Map(grupos.flatMap((g) => {
    const i = indicados.find((x) => x.id === promovidos?.[g.id]);
    return i ? [[g.id, i] as const] : [];
  }));
  const tomados = new Set([...ligados.values()].map((i) => i.id));
  return grupos.map((grupo): Plano => {
    const feito = ligados.get(grupo.id);
    if (feito) return { grupo, acao: 'feito', indicado: feito };
    const igual = indicadoParecido(grupo, indicados.filter((i) => !tomados.has(i.id)), mapa, alvo, elenco);
    if (!igual) return { grupo, acao: 'criar' };
    tomados.add(igual.id);
    return { grupo, acao: 'ligar', indicado: igual };
  });
}
