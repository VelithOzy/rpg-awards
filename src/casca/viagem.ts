import { useCallback, useMemo } from 'react';
import { useLocation } from 'wouter';
import { useArcanos, useConfig, useMeusVotos, useMinhasIndicacoes } from '@/nucleo/dados';
import type { Arcano } from '@/nucleo/tipos';

export interface Viagem {
  /** Voa até a estrela e abre a sala do arcano. */
  irPara(arcanoId: string): void;
  /** Volta ao mapa, com a câmera saindo da estrela atual. */
  voltarAoCeu(): void;
  /** Arcanos já feitos por mim na fase atual (indiquei ou votei). */
  acesas: Set<string>;
  /** Quantas indicações (ou voto: 0 ou 1) já pus nesta estrela. Mais indicações, mais brilho. */
  quantas(arcanoId: string): number;
  /**
   * Próxima estrela sem nada meu, dando a volta. `null` se todas estão acesas.
   * Na votação conduz; nas indicações só sugere (é um período aberto, ver docs/DESIGN.md).
   */
  proximaPendente(depoisDe?: string): Arcano | null;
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

  const contas = useMemo(() => {
    const c = new Map<string, number>();
    if (fase === 'vespera') return c;
    if (fase === 'indicacoes') for (const i of indicacoes) c.set(i.arcanoId, (c.get(i.arcanoId) ?? 0) + 1);
    else for (const id of Object.keys(votos)) c.set(id, 1);
    // Categoria desligada pelo mestre não conta: ela nem está no mapa.
    const ativos = new Set(arcanos.map((a) => a.id));
    for (const id of c.keys()) if (!ativos.has(id)) c.delete(id);
    return c;
  }, [fase, indicacoes, votos, arcanos]);
  const acesas = useMemo(() => new Set(contas.keys()), [contas]);
  const quantas = useCallback((id: string) => contas.get(id) ?? 0, [contas]);

  const irPara = useCallback(
    (id: string) => {
      if (arcanos.some((a) => a.id === id)) navegar(`/arcano/${id}`);
    },
    [arcanos, navegar],
  );
  const voltarAoCeu = useCallback(() => navegar('/ceu'), [navegar]);
  const proximaPendente = useCallback(
    (depoisDe?: string) => {
      const i = arcanos.findIndex((a) => a.id === depoisDe);
      const volta = [...arcanos.slice(i + 1), ...arcanos.slice(0, i + 1)];
      return volta.find((a) => a.id !== depoisDe && !acesas.has(a.id)) ?? null;
    },
    [arcanos, acesas],
  );
  const vizinhas = useCallback(
    (id: string) => {
      const i = arcanos.findIndex((a) => a.id === id);
      return { anterior: arcanos[i - 1] ?? null, seguinte: i >= 0 ? (arcanos[i + 1] ?? null) : null };
    },
    [arcanos],
  );
  return useMemo(
    () => ({ irPara, voltarAoCeu, acesas, quantas, proximaPendente, vizinhas }),
    [irPara, voltarAoCeu, acesas, quantas, proximaPendente, vizinhas],
  );
}
