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

/**
 * O que a folha sugere para cada plano, na ordem do ranking: `criar`, `fora` ou o id da carta que já existe.
 * Com duas ou mais pessoas já é candidato de verdade; se ninguém repetiu, começa tudo desmarcado.
 * `empate`: posições que só ficaram de fora por falta de vaga, com tanta gente quanto a última que entrou.
 */
export function sugerir(planos: Plano[], pessoas: number[], vagas: number): { escolhas: string[]; empate: number[] | null } {
  let ultima = 0;
  const cortados: number[] = [];
  const escolhas = planos.map((p, k) => {
    if (p.acao !== 'criar') return p.acao === 'ligar' ? p.indicado.id : 'fora';
    if (pessoas[k]! < 2) return 'fora';
    if (vagas <= 0) { cortados.push(k); return 'fora'; }
    vagas--;
    ultima = pessoas[k]!;
    return 'criar';
  });
  const empate = cortados.filter((k) => pessoas[k] === ultima);
  return { escolhas, empate: empate.length ? empate : null };
}

/** A campanha mais citada nas indicações do grupo; sem nenhuma, o que o Oráculo escreveu. */
export function origemDoGrupo(grupo: GrupoOraculo, mapa: Map<string, Indicacao>, elenco: ItemElenco[]): string | undefined {
  const vezes = new Map<string, number>();
  for (const m of grupo.membros) {
    const c = mapa.get(m)?.campanhaId;
    if (c && elenco.some((e) => e.id === c)) vezes.set(c, (vezes.get(c) ?? 0) + 1);
  }
  const [mais] = [...vezes].sort((a, b) => b[1] - a[1]);
  return mais ? elenco.find((e) => e.id === mais[0])!.nome : grupo.origem;
}
