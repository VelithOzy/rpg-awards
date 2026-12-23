/** Leituras prontas para as telas. */
import { useMemo } from 'react';
import { ARCANOS } from '@/dados/arcanos';
import { C } from './caminhos';
import { useSessao } from './sessao';
import {
  type Arcano,
  type Config,
  HORA_DA_FASE,
  type Hora,
  type Indicacao,
  type Indicado,
  type ItemElenco,
  type Jogador,
  type LeituraOraculo,
  type Palco,
  type Reacao,
  type Revelado,
  type SobrescritaArcano,
  type Voto,
} from './tipos';
import { type EstadoNo, useNo } from './useNo';

type Mapa<T> = Record<string, T>;

export const CONFIG_PADRAO: Config = { titulo: 'RPG Awards 2027', fase: 'vespera', maxIndicacoes: 0 };

/** Transforma `{id: dados}` em lista com id. */
export function emLista<T extends { id: string }>(mapa: Mapa<Omit<T, 'id'>> | null | undefined): T[] {
  return Object.entries(mapa ?? {}).map(([id, v]) => ({ ...v, id }) as T);
}

export function useConfig(): Config & { carregando: boolean } {
  const { valor, carregando } = useNo<Partial<Config>>(C.config);
  return useMemo(() => ({ ...CONFIG_PADRAO, ...valor, carregando }), [valor, carregando]);
}
export const useHora = (): Hora => HORA_DA_FASE[useConfig().fase];

/** Os 22, na ordem, com o que o mestre mudou. */
export function useTodosArcanos(): Arcano[] {
  const { valor } = useNo<Mapa<SobrescritaArcano>>(C.arcanos);
  return useMemo(() => ARCANOS.map((a) => ({ ...a, ...valor?.[a.id] })), [valor]);
}
/** Só os que valem nesta edição. */
export function useArcanos(): Arcano[] {
  const todos = useTodosArcanos();
  return useMemo(() => todos.filter((a) => a.ativo), [todos]);
}
export function useArcano(id: string | undefined): Arcano | undefined {
  return useTodosArcanos().find((a) => a.id === id);
}

export function useElenco(): ItemElenco[] {
  const { valor } = useNo<Mapa<Omit<ItemElenco, 'id'>>>(C.elenco);
  return useMemo(() => emLista<ItemElenco>(valor).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [valor]);
}
export function useJogadores(): Jogador[] {
  const { valor } = useNo<Mapa<Omit<Jogador, 'id'>>>(C.jogadores);
  return useMemo(() => emLista<Jogador>(valor).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), [valor]);
}
export function useEu(): Jogador | null {
  const id = useSessao((s) => s.jogadorId);
  const { valor } = useNo<Omit<Jogador, 'id'>>(id ? C.jogador(id) : null);
  return useMemo(() => (id && valor ? { ...valor, id } : null), [id, valor]);
}

const lerIndicacoes = (jogadorId: string, porArcano: Mapa<Mapa<Omit<Indicacao, 'id'>>> | null): Indicacao[] =>
  Object.entries(porArcano ?? {})
    .flatMap(([arcanoId, m]) => Object.entries(m).map(([id, v]) => ({ ...v, id, arcanoId, jogadorId })))
    .sort((a, b) => a.em - b.em);

export function useMinhasIndicacoes(): EstadoNo<Indicacao[]> & { valor: Indicacao[] } {
  const id = useSessao((s) => s.jogadorId);
  const no = useNo<Mapa<Mapa<Omit<Indicacao, 'id'>>>>(id ? C.indicacoesDe(id) : null);
  return useMemo(() => ({ ...no, valor: id ? lerIndicacoes(id, no.valor) : [] }), [no, id]);
}
/** Mestre. */
export function useTodasIndicacoes(): Indicacao[] {
  const { valor } = useNo<Mapa<Mapa<Mapa<Omit<Indicacao, 'id'>>>>>(C.todasIndicacoes);
  return useMemo(() => Object.entries(valor ?? {}).flatMap(([j, m]) => lerIndicacoes(j, m)), [valor]);
}

const lerIndicados = (arcanoId: string, m: Mapa<Omit<Indicado, 'id'>> | null | undefined): Indicado[] =>
  emLista<Indicado>(m)
    .map((i) => ({ ...i, arcanoId }))
    .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0) || a.id.localeCompare(b.id));

export function useIndicados(arcanoId: string | undefined): EstadoNo<Indicado[]> & { valor: Indicado[] } {
  const no = useNo<Mapa<Omit<Indicado, 'id'>>>(arcanoId ? C.indicadosDe(arcanoId) : null);
  return useMemo(() => ({ ...no, valor: arcanoId ? lerIndicados(arcanoId, no.valor) : [] }), [no, arcanoId]);
}
/** arcanoId para indicados. Jogadores só leem a partir da votação. */
export function useTodosIndicados(): Mapa<Indicado[]> {
  const { valor } = useNo<Mapa<Mapa<Omit<Indicado, 'id'>>>>(C.todosIndicados);
  return useMemo(
    () => Object.fromEntries(Object.entries(valor ?? {}).map(([a, m]) => [a, lerIndicados(a, m)])),
    [valor],
  );
}
export const useMidia = (id: string | undefined) => useNo<string>(id ? C.midia(id) : null).valor;

/** arcanoId para o meu voto. */
export function useMeusVotos(): EstadoNo<Mapa<Voto>> & { valor: Mapa<Voto> } {
  const id = useSessao((s) => s.jogadorId);
  const no = useNo<Mapa<Omit<Voto, 'arcanoId'>>>(id ? C.votosDe(id) : null);
  return useMemo(
    () => ({
      ...no,
      valor: Object.fromEntries(Object.entries(no.valor ?? {}).map(([a, v]) => [a, { ...v, arcanoId: a }])),
    }),
    [no],
  );
}
/** Mestre. jogadorId, depois arcanoId. */
export const useTodosVotos = () => useNo<Mapa<Mapa<Omit<Voto, 'arcanoId'>>>>(C.todosVotos).valor ?? VAZIO;
const VAZIO: Mapa<Mapa<Omit<Voto, 'arcanoId'>>> = {};

export const usePalco = () => useNo<Palco>(C.palco);
export function useRevelados(): Mapa<Revelado> {
  const { valor } = useNo<Mapa<Omit<Revelado, 'arcanoId'>>>(C.revelados);
  return useMemo(
    () => Object.fromEntries(Object.entries(valor ?? {}).map(([a, r]) => [a, { ...r, arcanoId: a }])),
    [valor],
  );
}
/** Ids de quem está com a cerimônia aberta agora. */
export function usePresentes(): string[] {
  const { valor } = useNo<Mapa<Mapa<number>>>(C.presencas);
  return useMemo(() => Object.keys(valor ?? {}), [valor]);
}
export function useReacoes(): Reacao[] {
  const { valor } = useNo<Mapa<Omit<Reacao, 'jogadorId'>>>(C.reacoes);
  return useMemo(() => Object.entries(valor ?? {}).map(([jogadorId, r]) => ({ ...r, jogadorId })), [valor]);
}
/** Mestre. Mais recente primeiro. */
export function useLeituras(): LeituraOraculo[] {
  const { valor } = useNo<Mapa<{ json: string; em: number }>>(C.leituras);
  return useMemo(
    () =>
      Object.values(valor ?? {})
        // O mesmo nó guarda `desempates`, que não é leitura (ver src/mestre/vencedores.ts).
        .filter((l) => typeof l.json === 'string')
        .sort((a, b) => b.em - a.em)
        .flatMap(({ json }) => {
          try {
            return [JSON.parse(json) as LeituraOraculo];
          } catch {
            return [];
          }
        }),
    [valor],
  );
}

/**
 * Votos por indicado num arcano, contando só indicados que ainda existem.
 * Função pura: a apuração e a revelação usam a mesma conta.
 */
export function apurar(
  arcanoId: string,
  indicados: Pick<Indicado, 'id'>[],
  votos: Mapa<Mapa<{ indicadoId: string }>>,
): { placar: Mapa<number>; total: number; lideres: string[] } {
  const placar: Mapa<number> = Object.fromEntries(indicados.map((i) => [i.id, 0]));
  let total = 0;
  for (const doJogador of Object.values(votos)) {
    const v = doJogador[arcanoId];
    if (v && v.indicadoId in placar) {
      placar[v.indicadoId]!++;
      total++;
    }
  }
  const maior = Math.max(0, ...Object.values(placar));
  return { placar, total, lideres: maior ? Object.keys(placar).filter((id) => placar[id] === maior) : [] };
}
