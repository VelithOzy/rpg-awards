import { useCallback, useMemo } from 'react';
import { useLocation } from 'wouter';
import { ceu } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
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

/** Provisório na parte de voo: o módulo da casca refina câmera, som e tempo. */
export function useViagem(): Viagem {
  const [, navegar] = useLocation();
  const arcanos = useArcanos();
  const { fase } = useConfig();
  const indicacoes = useMinhasIndicacoes().valor;
  const votos = useMeusVotos().valor;

  const acesas = useMemo(
    () => new Set(fase === 'indicacoes' ? indicacoes.map((i) => i.arcanoId) : Object.keys(votos)),
    [fase, indicacoes, votos],
  );
  const quantas = useCallback(
    (id: string) =>
      fase === 'indicacoes' ? indicacoes.filter((i) => i.arcanoId === id).length : Number(id in votos),
    [fase, indicacoes, votos],
  );
  const irPara = useCallback(
    (id: string) => {
      const a = arcanos.find((x) => x.id === id);
      const e = a && ESTRELAS[a.numero];
      if (!e) return;
      ceu.mirar(e.x, e.y, 3);
      navegar(`/arcano/${id}`);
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
  return { irPara, voltarAoCeu, acesas, quantas, proximaPendente, vizinhas };
}
