/** Tipos do Oráculo. O resultado é a LeituraOraculo de src/nucleo/tipos.ts com o que a mesa precisa lembrar. */
import type { Arcano, GrupoOraculo, Indicacao, ItemElenco, LeituraOraculo } from '@/nucleo/tipos';

export interface Leitura extends LeituraOraculo {
  /** Versão (`editadaEm` ou `em`) de cada indicação quando foi lida. Mudou depois, a mesa avisa que o texto foi editado. */
  vistas?: Record<string, number>;
  /** grupoId para o indicado que ele gerou. */
  promovidos?: Record<string, string>;
}

export interface Entrada {
  arcanos: Pick<Arcano, 'id' | 'numero' | 'titulo' | 'pergunta' | 'alvo'>[];
  indicacoes: Indicacao[];
  elenco: ItemElenco[];
  /** Ao encaixar só as novas: as outras, para dar exemplos dos grupos que já existem. */
  contexto?: Indicacao[];
}

/** O que qualquer caminho devolve antes da conferência: ids reais, mas nada garantido. */
export interface GrupoProposto extends Omit<GrupoOraculo, 'id'> {
  /** Grupo que já existia na leitura e recebe estes membros. */
  existente?: string;
}
export interface Proposta {
  resumo?: string;
  arcanos: Record<string, GrupoProposto[]>;
}

let serie = 0;
export const novoGrupoId = () => `g${Date.now().toString(36)}${(serie++).toString(36)}`;

export const porId = (indicacoes: Indicacao[]) => new Map(indicacoes.map((i) => [i.id, i]));
/** Pessoas distintas: indicar dez vezes a mesma coisa conta uma. */
export const pessoasDe = (membros: string[], mapa: Map<string, Indicacao>) =>
  [...new Set(membros.flatMap((m) => mapa.get(m)?.jogadorId ?? []))];

export interface GrupoNoRanking { grupo: GrupoOraculo; pessoas: string[]; indicacoes: Indicacao[]; posicao: number }
/** Por pessoas distintas; no empate, por número de indicações. A posição repete entre empatados. */
export function ranquear(grupos: GrupoOraculo[], mapa: Map<string, Indicacao>): GrupoNoRanking[] {
  const linhas = grupos
    .map((grupo) => ({ grupo, pessoas: pessoasDe(grupo.membros, mapa), indicacoes: grupo.membros.flatMap((m) => mapa.get(m) ?? []), posicao: 0 }))
    .sort((a, b) => b.pessoas.length - a.pessoas.length || b.indicacoes.length - a.indicacoes.length || a.grupo.nome.localeCompare(b.grupo.nome, 'pt-BR'));
  linhas.forEach((l, i) => {
    const antes = linhas[i - 1];
    l.posicao = antes && antes.pessoas.length === l.pessoas.length ? antes.posicao : i + 1;
  });
  return linhas;
}
