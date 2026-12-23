/**
 * A regra inviolável: toda indicação aparece exatamente uma vez, num grupo ou em `aConferir`.
 * Os três caminhos do Oráculo, a reabertura e cada gesto da mesa passam por aqui.
 */
import type { GrupoOraculo, Indicacao, LeituraArcano } from '@/nucleo/tipos';
import { type GrupoProposto, type Leitura, novoGrupoId, type Proposta } from './modelo';

/** Editar guarda `em` e grava `editadaEm`: a versão do texto é a mais nova das duas. */
export const versaoDe = (i: Pick<Indicacao, 'em' | 'editadaEm'>) => i.editadaEm ?? i.em;

const limpo = (t: unknown, max: number) => (typeof t === 'string' && t.trim() ? t.trim().replace(/\s+/g, ' ').slice(0, max) : undefined);

/** Proposta crua vira leitura íntegra. Nada que veio de fora é confiável. */
export function conferir(
  proposta: Proposta,
  indicacoes: Indicacao[],
  dados: Pick<Leitura, 'id' | 'fonte' | 'em'> & { modelo?: string },
): Leitura {
  const origem = new Map(indicacoes.map((i) => [i.id, i.arcanoId]));
  const vezes = new Map<string, number>();
  // Repetida até dentro do mesmo grupo não é erro; em dois grupos, é.
  for (const [arcanoId, grupos] of Object.entries(proposta.arcanos))
    for (const g of grupos)
      for (const m of new Set(g.membros)) if (origem.get(m) === arcanoId) vezes.set(m, (vezes.get(m) ?? 0) + 1);

  const arcanos: Record<string, LeituraArcano> = {};
  for (const i of indicacoes) (arcanos[i.arcanoId] ??= { arcanoId: i.arcanoId, grupos: [], aConferir: [] });
  for (const [arcanoId, a] of Object.entries(arcanos)) {
    for (const g of proposta.arcanos[arcanoId] ?? []) {
      const membros = [...new Set(g.membros)].filter((m) => origem.get(m) === arcanoId && vezes.get(m) === 1);
      const nome = limpo(g.nome, 80);
      if (membros.length && nome) a.grupos.push(montar(g, nome, membros));
    }
    const dentro = new Set(a.grupos.flatMap((g) => g.membros));
    a.aConferir = indicacoes.filter((i) => i.arcanoId === arcanoId && !dentro.has(i.id)).map((i) => i.id);
  }
  return semVazios({
    ...dados, resumo: limpo(proposta.resumo, 2000), arcanos,
    vistas: Object.fromEntries(indicacoes.map((i) => [i.id, versaoDe(i)])),
  });
}

function montar(g: GrupoProposto, nome: string, membros: string[]): GrupoOraculo {
  return semVazios({
    id: novoGrupoId(), nome, membros,
    detalhe: limpo(g.detalhe, 240), origem: limpo(g.origem, 120), nota: limpo(g.nota, 400),
    confianca: (['alta', 'media', 'baixa'] as const).find((c) => c === g.confianca) ?? 'media',
  });
}
function semVazios<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

/**
 * Leitura guardada contra as indicações de agora. Apagada sai, nova entra em `aConferir`,
 * repetida fica só na primeira aparição. O que o mestre juntou, moveu e nomeou não muda.
 */
export function reconciliar(leitura: Leitura, indicacoes: Indicacao[]): Leitura {
  const vivas = new Map(indicacoes.map((i) => [i.id, i]));
  const usadas = new Set<string>();
  const pegar = (ids: string[] | undefined) =>
    (ids ?? []).filter((id) => vivas.has(id) && !usadas.has(id) && (usadas.add(id), true));
  const arcanos: Record<string, LeituraArcano> = {};
  // Grupos primeiro: se um id está num grupo e também em `aConferir`, vale o grupo.
  for (const [arcanoId, a] of Object.entries(leitura.arcanos))
    arcanos[arcanoId] = {
      arcanoId, aConferir: [],
      grupos: (a.grupos ?? []).map((g) => ({ ...g, membros: pegar(g.membros) })).filter((g) => g.membros.length),
    };
  for (const [arcanoId, a] of Object.entries(leitura.arcanos)) arcanos[arcanoId]!.aConferir = pegar(a.aConferir);
  for (const i of indicacoes)
    if (!usadas.has(i.id)) (arcanos[i.arcanoId] ??= { arcanoId: i.arcanoId, grupos: [], aConferir: [] }).aConferir.push(i.id);
  for (const [id, a] of Object.entries(arcanos)) if (!a.grupos.length && !a.aConferir.length) delete arcanos[id];
  const grupos = new Set(Object.values(arcanos).flatMap((a) => a.grupos.map((g) => g.id)));
  return semVazios({
    ...leitura, arcanos,
    vistas: Object.fromEntries(Object.entries(leitura.vistas ?? {}).filter(([id]) => vivas.has(id))),
    promovidos: leitura.promovidos && Object.fromEntries(Object.entries(leitura.promovidos).filter(([g]) => grupos.has(g))),
  });
}

/** Chegaram depois da leitura e ninguém olhou ainda. */
export const novasDesde = (leitura: Leitura, indicacoes: Indicacao[]) =>
  indicacoes.filter((i) => !(i.id in (leitura.vistas ?? {})));
/** O texto mudou depois de lido. */
export const editadasDesde = (leitura: Leitura, indicacoes: Indicacao[]) =>
  indicacoes.filter((i) => i.id in (leitura.vistas ?? {}) && leitura.vistas![i.id] !== versaoDe(i));

/**
 * Encaixa uma proposta feita só para `quais` numa leitura que já existe.
 * O resto da leitura não se mexe; quem a proposta esqueceu ou repetiu continua a conferir.
 */
export function encaixar(leitura: Leitura, proposta: Proposta, quais: Indicacao[], todas: Indicacao[]): Leitura {
  const base = reconciliar(leitura, todas);
  const alvo = new Set(quais.map((i) => i.id));
  const propostos = conferir(proposta, quais, base);
  const arcanos = Object.fromEntries(
    Object.entries(base.arcanos).map(([id, a]) => [id, { ...a, aConferir: a.aConferir.filter((m) => !alvo.has(m)) }]),
  );
  const agrupadas = new Set(Object.values(base.arcanos).flatMap((a) => a.grupos.flatMap((g) => g.membros)));
  for (const [arcanoId, a] of Object.entries(propostos.arcanos)) {
    const la = (arcanos[arcanoId] ??= { arcanoId, grupos: [], aConferir: [] });
    let grupos = la.grupos;
    for (const g of a.grupos) {
      const membros = g.membros.filter((m) => !agrupadas.has(m));
      if (!membros.length) continue;
      const pedido = proposta.arcanos[arcanoId]?.find((p) => p.existente && p.membros.includes(membros[0]!))?.existente;
      const antigo = grupos.find((x) => x.id === pedido);
      grupos = antigo
        ? grupos.map((x) => (x === antigo ? { ...x, membros: [...x.membros, ...membros] } : x))
        : [...grupos, { ...g, membros }];
    }
    arcanos[arcanoId] = { ...la, grupos, aConferir: [...la.aConferir, ...a.aConferir.filter((m) => !agrupadas.has(m))] };
  }
  return reconciliar({ ...base, arcanos, vistas: { ...base.vistas, ...propostos.vistas } }, todas);
}

/** Devolve o que está errado, ou lista vazia. Serve aos testes e à tela, que se recusa a gravar leitura quebrada. */
export function problemas(leitura: Leitura, indicacoes: Indicacao[]): string[] {
  const saida: string[] = [];
  const conta = new Map<string, number>();
  for (const a of Object.values(leitura.arcanos)) {
    for (const g of a.grupos) if (!g.membros.length) saida.push(`Grupo vazio: ${g.id}`);
    for (const m of [...a.grupos.flatMap((g) => g.membros), ...a.aConferir]) conta.set(m, (conta.get(m) ?? 0) + 1);
  }
  for (const i of indicacoes) if (conta.get(i.id) !== 1) saida.push(`${i.id} aparece ${conta.get(i.id) ?? 0} vezes`);
  const conhecidas = new Set(indicacoes.map((i) => i.id));
  for (const id of conta.keys()) if (!conhecidas.has(id)) saida.push(`${id} não existe`);
  return saida;
}
