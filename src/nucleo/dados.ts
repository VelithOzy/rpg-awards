/** Leituras prontas para as telas. */
import { useEffect, useMemo } from 'react';
import { ARCANOS } from '@/dados/arcanos';
import { armazem } from './armazem';
import { faseEm } from './agenda';
import { C, CARTA_ABERTA } from './caminhos';
import { seguirAgenda, useVirada } from './relogio';
import { useSessao } from './sessao';
import {
  type Arcano,
  type CenaDaMesa,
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
  PONTOS,
} from './tipos';
import { type EstadoNo, useNo } from './useNo';

type Mapa<T> = Record<string, T>;

export const CONFIG_PADRAO: Config = { titulo: 'RPG Awards 2026', fase: 'vespera', maxIndicacoes: 0 };

/** Transforma `{id: dados}` em lista com id. */
export function emLista<T extends { id: string }>(mapa: Mapa<Omit<T, 'id'>> | null | undefined): T[] {
  return Object.entries(mapa ?? {}).map(([id, v]) => ({ ...v, id }) as T);
}

export function useConfig(): Config & { carregando: boolean } {
  const { valor, carregando } = useNo<Partial<Config>>(C.config);
  const virada = useVirada();
  const agenda = valor?.agenda;
  useEffect(() => seguirAgenda(agenda), [agenda]);
  return useMemo(() => ({ ...CONFIG_PADRAO, ...valor, fase: faseEm(agenda, armazem().agora()), carregando }),
    // `virada` muda quando uma data chega: é a hora de refazer a conta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [valor, agenda, carregando, virada]);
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
/** Ids do Elenco já indicados nesta categoria, por qualquer pessoa. */
export function useCitados(arcanoId: string | undefined): ReadonlySet<string> {
  const { valor } = useNo<Mapa<true>>(arcanoId ? C.citadosDe(arcanoId) : null);
  return useMemo(() => new Set(Object.keys(valor ?? {})), [valor]);
}
/** As cenas que a mesa já indicou nesta categoria. */
export function useCenas(arcanoId: string | undefined): CenaDaMesa[] {
  const { valor } = useNo<Mapa<Omit<CenaDaMesa, 'id'>>>(arcanoId ? C.cenasDe(arcanoId) : null);
  return useMemo(() => emLista<CenaDaMesa>(valor).sort((a, b) => a.texto.localeCompare(b.texto, 'pt-BR')), [valor]);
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
export { useMidia } from './midias';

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
  return useMemo(() => Object.entries(valor ?? {}).filter(([, conexoes]) => Object.keys(conexoes).some((c) => c !== CARTA_ABERTA)).map(([id]) => id), [valor]);
}
/** Quando cada um abriu a carta do dia pela última vez. */
export function useCartasAbertas(): { abertas: Mapa<number>; carregando: boolean } {
  const { valor, carregando } = useNo<Mapa<Mapa<number>>>(C.presencas);
  return useMemo(() => ({ abertas: Object.fromEntries(Object.entries(valor ?? {}).flatMap(([id, c]) => (c[CARTA_ABERTA] ? [[id, c[CARTA_ABERTA]]] : []))), carregando }), [valor, carregando]);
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

export interface Apuracao {
  /** indicadoId para pontos, com todos os indicados, inclusive os de zero. */
  placar: Mapa<number>;
  /** indicadoId para quantas primeiras escolhas teve. */
  primeiras: Mapa<number>;
  /** Pessoas que votaram na categoria. */
  total: number;
  /** Quem tem mais pontos. Mais de um é empate; sem voto nenhum, é vazio. */
  lideres: string[];
}
/** Primeira escolha vale 1, segunda vale 0,5. Escolha em indicado apagado não conta, e a outra continua valendo. */
export function apurar(arcanoId: string, indicados: Pick<Indicado, 'id'>[], votos: Mapa<Mapa<Pick<Voto, 'primeira' | 'segunda'>>>): Apuracao {
  const zero = () => Object.fromEntries(indicados.map((i) => [i.id, 0])) as Mapa<number>;
  const placar = zero(), primeiras = zero();
  let total = 0;
  for (const porArcano of Object.values(votos)) {
    const v = porArcano[arcanoId];
    if (!v) continue;
    const p = v.primeira in placar, s = v.segunda !== undefined && v.segunda in placar;
    if (p) { placar[v.primeira]! += PONTOS.primeira; primeiras[v.primeira]!++; }
    if (s) placar[v.segunda!]! += PONTOS.segunda;
    if (p || s) total++;
  }
  const maior = Math.max(0, ...Object.values(placar));
  return { placar, primeiras, total, lideres: maior ? Object.keys(placar).filter((id) => placar[id] === maior) : [] };
}

/** Quantas escolhas a categoria pede: duas, a não ser que só haja uma carta. */
export const escolhasPedidas = (indicados: readonly unknown[]) => Math.min(2, indicados.length);
/** O voto está inteiro: as escolhas pedidas existem entre os indicados de agora. */
export function votoInteiro(voto: Pick<Voto, 'primeira' | 'segunda'> | undefined, indicados: Pick<Indicado, 'id'>[]): boolean {
  const vale = (id?: string) => indicados.some((i) => i.id === id);
  return !!voto && vale(voto.primeira) && (escolhasPedidas(indicados) < 2 || vale(voto.segunda));
}
/** "3,5 pontos", "1 ponto", "0,5 ponto". */
export const emPontos = (n: number) => `${n.toLocaleString('pt-BR')} ${n > 0 && n < 2 ? 'ponto' : 'pontos'}`;
