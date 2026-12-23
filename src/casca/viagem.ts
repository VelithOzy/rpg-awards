import { useCallback, useMemo } from 'react';
import { useLocation } from 'wouter';
import { antesDaVotacao } from '@/nucleo/agenda';
import { C } from '@/nucleo/caminhos';
import { useArcanos, useConfig, useMeusVotos, useMinhasIndicacoes, votoInteiro } from '@/nucleo/dados';
import { jaDefinida } from '@/nucleo/regras';
import type { Arcano } from '@/nucleo/tipos';
import { useNo } from '@/nucleo/useNo';

export interface Viagem {
  /** Voa até a estrela e abre a sala do arcano. */
  irPara(arcanoId: string): void;
  /** Volta ao mapa, com a câmera saindo da estrela atual. */
  voltarAoCeu(): void;
  /** Arcanos já feitos por mim na fase atual (indiquei, ou selei o voto inteiro). A que não recebe indicação já vem acesa. */
  acesas: Set<string>;
  /** Quantas indicações (ou voto inteiro: 0 ou 1) já pus nesta estrela. Mais indicações, mais brilho. */
  quantas(arcanoId: string): number;
  /**
   * Próxima estrela sem nada meu, dando a volta. `null` se não falta nenhuma: na votação, categoria sem cartas não conta.
   * Na votação conduz; nas indicações só sugere (é um período aberto, ver docs/DESIGN.md).
   */
  proximaPendente(depoisDe?: string): Arcano | null;
  /** Quantas ainda esperam por mim, pela mesma conta. */
  faltam: number;
  /** Vizinhas na ordem do dragão, feitas ou não. */
  vizinhas(arcanoId: string): { anterior: Arcano | null; seguinte: Arcano | null };
}

/**
 * Aqui só se decide o destino. O voo, o som e o tempo de céu aberto entre as salas
 * vêm da mudança de rota (ver `dirigirCamera`), então valem também para o botão Voltar.
 */
export function useViagem(): Viagem {
  const [, navegar] = useLocation();
  const arcanos = useArcanos();
  const { fase } = useConfig();
  const indicacoes = useMinhasIndicacoes().valor;
  const votos = useMeusVotos().valor;
  // Antes da votação, os indicados são segredo e o banco nega a leitura.
  const mesas = useNo<Record<string, Record<string, unknown>>>(antesDaVotacao(fase) ? null : C.todosIndicados);

  const contas = useMemo(() => {
    const c = new Map<string, number>();
    if (fase === 'vespera') return c;
    // Na montagem, cada um ainda vê o céu que acendeu.
    if (fase === 'indicacoes' || fase === 'montagem') {
      for (const i of indicacoes) c.set(i.arcanoId, (c.get(i.arcanoId) ?? 0) + 1);
      // Nesta ninguém indica: a estrela já nasce acesa, senão o dragão nunca ficaria inteiro.
      for (const a of arcanos) if (jaDefinida(a)) c.set(a.id, 1);
    }
    // Enquanto as cartas não chegam, o voto gravado vale: melhor que apagar e reacender a estrela.
    else for (const [id, v] of Object.entries(votos)) if (mesas.carregando || votoInteiro(v, Object.keys(mesas.valor?.[id] ?? {}).map((i) => ({ id: i })))) c.set(id, 1);
    // Categoria desligada pelo mestre não conta: ela nem está no mapa.
    const ativos = new Set(arcanos.map((a) => a.id));
    for (const id of c.keys()) if (!ativos.has(id)) c.delete(id);
    return c;
  }, [fase, indicacoes, votos, mesas, arcanos]);
  const acesas = useMemo(() => new Set(contas.keys()), [contas]);
  const quantas = useCallback((id: string) => contas.get(id) ?? 0, [contas]);

  const irPara = useCallback(
    (id: string) => {
      if (arcanos.some((a) => a.id === id)) navegar(`/arcano/${id}`);
    },
    [arcanos, navegar],
  );
  const voltarAoCeu = useCallback(() => navegar('/ceu'), [navegar]);
  const pendente = useCallback(
    (id: string) => !acesas.has(id) && (fase !== 'votacao' || mesas.carregando || !!mesas.valor?.[id]),
    [acesas, fase, mesas],
  );
  const faltam = useMemo(() => arcanos.filter((a) => pendente(a.id)).length, [arcanos, pendente]);
  const proximaPendente = useCallback(
    (depoisDe?: string) => {
      const i = arcanos.findIndex((a) => a.id === depoisDe);
      const volta = [...arcanos.slice(i + 1), ...arcanos.slice(0, i + 1)];
      return volta.find((a) => a.id !== depoisDe && pendente(a.id)) ?? null;
    },
    [arcanos, pendente],
  );
  const vizinhas = useCallback(
    (id: string) => {
      const i = arcanos.findIndex((a) => a.id === id);
      return { anterior: arcanos[i - 1] ?? null, seguinte: i >= 0 ? (arcanos[i + 1] ?? null) : null };
    },
    [arcanos],
  );
  return useMemo(
    () => ({ irPara, voltarAoCeu, acesas, quantas, proximaPendente, faltam, vizinhas }),
    [irPara, voltarAoCeu, acesas, quantas, proximaPendente, faltam, vizinhas],
  );
}
