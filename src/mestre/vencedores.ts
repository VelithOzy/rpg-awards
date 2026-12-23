/**
 * Quem venceu cada arcano, já com o desempate do mestre.
 * A apuração grava a decisão aqui; a direção da cerimônia lê daqui e só daqui.
 *
 *   const { decidido, revelado, vencedores } = useVencedores(arcanoId);
 *   if (decidido) await api.dirigir({ tipo: 'revelacao', arcanoId }, palco.seq, revelado);
 *   else // mostre "Falta desempatar" e leve a /mestre/apuracao
 */
import { useMemo } from 'react';
import { armazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { apurar, useConfig, useTodosIndicados, useTodosVotos } from '@/nucleo/dados';
import type { Indicado, Revelado, Voto } from '@/nucleo/tipos';
import { useNo } from '@/nucleo/useNo';

/** `edicoes/2027/oraculo/desempates/{arcanoId}`: só o mestre lê e escreve. */
export interface Desempate {
  vencedores: Record<string, true>;
  /** Entre quem o mestre decidiu. Se o empate mudar, a decisão caduca. */
  entre: Record<string, true>;
  em: number;
}

export interface Veredito {
  /** Ids dos indicados vencedores. Vazio enquanto falta decidir. Dois ou mais: empate assumido. */
  vencedores: string[];
  /** indicadoId para pontos (primeira 1, segunda 0,5), com todos os indicados, inclusive os de zero. */
  placar: Record<string, number>;
  /** indicadoId para quantas primeiras escolhas teve. */
  primeiras: Record<string, number>;
  /** Pessoas que votaram no arcano. Não é a soma dos pontos. */
  total: number;
  /** Quem está na frente. Sem voto nenhum, é vazio. */
  lideres: string[];
  /** Mais de um na frente. Continua `true` depois da decisão. */
  empate: boolean;
  /** Já dá para revelar: vitória limpa, ou o mestre decidiu. */
  decidido: boolean;
  /** A escolha veio do mestre, não dos votos. */
  peloMestre: boolean;
  /** Pronto para `api.dirigir(cena, seq, revelado)`. O placar só vai se `config.mostrarPlacar`. */
  revelado: Omit<Revelado, 'em' | 'arcanoId'>;
}

const caminhoDosDesempates = `${C.leituras}/desempates`;
const conjunto = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, true as const]));
const mesmos = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Função pura: votos mais decisão do mestre dão o veredito. */
export function julgar(
  arcanoId: string,
  indicados: Pick<Indicado, 'id'>[],
  votos: Record<string, Record<string, Pick<Voto, 'primeira' | 'segunda'>>>,
  desempate?: Desempate | null,
  mostrarPlacar = false,
): Veredito {
  const { placar, primeiras, total, lideres } = apurar(arcanoId, indicados, votos);
  // Sem voto nenhum, o mestre pode escolher entre todos.
  const candidatos = total ? lideres : indicados.map((i) => i.id);
  const escolhidos = Object.keys(desempate?.vencedores ?? {}).filter((id) => candidatos.includes(id));
  const vale =
    lideres.length !== 1 && escolhidos.length > 0 && mesmos(Object.keys(desempate?.entre ?? {}), candidatos);
  const vencedores = lideres.length === 1 ? lideres : vale ? escolhidos : [];
  return {
    vencedores, placar, primeiras, total, lideres,
    empate: lideres.length > 1,
    decidido: vencedores.length > 0,
    peloMestre: vale,
    revelado: { vencedores: conjunto(vencedores), ...(mostrarPlacar && total ? { placar, primeiras } : {}) },
  };
}

const NADA: Indicado[] = [];

/** Mestre. Todos os arcanos que têm indicados. */
export function useTodosVencedores(): Record<string, Veredito> {
  const indicados = useTodosIndicados();
  const votos = useTodosVotos();
  const { mostrarPlacar } = useConfig();
  const { valor: desempates } = useNo<Record<string, Desempate>>(caminhoDosDesempates);
  return useMemo(
    () => Object.fromEntries(Object.entries(indicados).map(([id, lista]) => [id, julgar(id, lista, votos, desempates?.[id], mostrarPlacar)])),
    [indicados, votos, desempates, mostrarPlacar],
  );
}

/** Mestre. Um arcano. */
export function useVencedores(arcanoId: string): Veredito {
  const todos = useTodosVencedores();
  return useMemo(() => todos[arcanoId] ?? julgar(arcanoId, NADA, {}), [todos, arcanoId]);
}

/** Um id: o mestre escolheu. Vários: empate assumido. `entre` são os empatados na hora da decisão. */
export const decidirEmpate = (arcanoId: string, vencedores: string[], entre: string[]) =>
  armazem().gravar({
    [`${caminhoDosDesempates}/${arcanoId}`]: { vencedores: conjunto(vencedores), entre: conjunto(entre), em: armazem().carimbo() },
  });
export const reabrirEmpate = (arcanoId: string) => armazem().gravar({ [`${caminhoDosDesempates}/${arcanoId}`]: null });
