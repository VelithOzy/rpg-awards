/** Regras desta edição, decididas pelo grupo (ver docs/DESIGN.md). Sem React. */
import { idDaCena } from './nome';
import type { Alvo, Arcano, CenaDaMesa, Indicacao, Indicado, ItemElenco } from './tipos';

/** Cartas por categoria na votação. */
export const CARTAS = { minimo: 2, maximo: 6 } as const;

/** Como a interface fala do que já concorre sem ninguém indicar. */
export const DEFINIDOS = {
  campanha: { concorrem: 'As campanhas já concorrem', os: 'as campanhas', eles: 'Elas', um: 'uma campanha', mais: 'mais uma', novo: 'Nova campanha', nenhum: 'Nenhuma campanha', primeiro: 'a primeira campanha' },
  grupo: { concorrem: 'Os grupos já concorrem', os: 'os grupos', eles: 'Eles', um: 'um grupo', mais: 'mais um', novo: 'Novo grupo', nenhum: 'Nenhum grupo', primeiro: 'o primeiro grupo' },
} as const;
export type Definido = keyof typeof DEFINIDOS;
/** Categoria sem fase de indicação: tudo que é deste tipo no Elenco já concorre, uma carta para cada. */
export const jaDefinida = <A extends { alvo: Alvo }>(a: A): a is A & { alvo: Definido } => a.alvo in DEFINIDOS;

export const campanhasDe = (elenco: ItemElenco[]) => elenco.filter((e) => e.tipo === 'campanha');

/** O que muda para `citados` dizer exatamente quem do Elenco está em alguma indicação de cada categoria. Chave: `arcano/id`. */
export function espelharCitados(indicacoes: Pick<Indicacao, 'arcanoId' | 'elencoIds'>[], elenco: ItemElenco[], citados: Record<string, Record<string, true>>): Record<string, true | null> {
  const existe = new Set(elenco.map((e) => e.id));
  const certos = new Set(indicacoes.flatMap((i) => Object.keys(i.elencoIds ?? {}).filter((id) => existe.has(id)).map((id) => `${i.arcanoId}/${id}`)));
  const la = new Set(Object.entries(citados).flatMap(([a, ids]) => Object.keys(ids).map((id) => `${a}/${id}`)));
  return Object.fromEntries([...[...certos].filter((c) => !la.has(c)).map((c) => [c, true]), ...[...la].filter((c) => !certos.has(c)).map((c) => [c, null])]);
}

/** O que muda para `cenas` mostrar exatamente as cenas indicadas nas categorias `deCena`, só com texto e campanha. Chave: `arcano/id`. */
export function espelharCenas(indicacoes: Pick<Indicacao, 'arcanoId' | 'texto' | 'campanhaId'>[], elenco: ItemElenco[], deCena: ReadonlySet<string>, cenas: Record<string, Record<string, unknown>>): Record<string, Omit<CenaDaMesa, 'id'> | null> {
  const campanhas = new Set(campanhasDe(elenco).map((c) => c.id));
  const certas = new Map<string, Omit<CenaDaMesa, 'id'>>();
  for (const { arcanoId, texto, campanhaId } of indicacoes) {
    // O banco recusa campanha que saiu do Elenco, e a recusa levaria o acerto inteiro.
    if (!campanhaId || !campanhas.has(campanhaId) || !deCena.has(arcanoId)) continue;
    const chave = `${arcanoId}/${idDaCena(texto, campanhaId)}`;
    if (!certas.has(chave)) certas.set(chave, { texto, campanhaId });
  }
  const la = new Set(Object.entries(cenas).flatMap(([a, m]) => Object.keys(m).map((id) => `${a}/${id}`)));
  return Object.fromEntries([...[...certas].filter(([c]) => !la.has(c)), ...[...la].filter((c) => !certas.has(c)).map((c) => [c, null])]);
}

const chave = (nome: string) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * As cartas que faltam gravar para a categoria espelhar as campanhas (ou os grupos) do Elenco. O id da
 * carta é o do item. Nunca apaga: carta escrita à mão continua, e a de mesmo nome não ganha uma gêmea.
 * `criar` falso só atualiza as que já existem (depois da votação, ninguém entra).
 */
export function espelhar({ id: arcanoId, alvo }: Pick<Arcano, 'id' | 'alvo'>, elenco: ItemElenco[], cartas: Indicado[], criar = true): Indicado[] {
  let ordem = Math.max(-1, ...cartas.map((c) => c.ordem ?? 0)) + 1;
  return elenco.filter((e) => e.tipo === alvo).flatMap((c): Indicado[] => {
    const origem = c.campanhaId && elenco.find((e) => e.id === c.campanhaId)?.nome;
    const minha = cartas.find((i) => i.id === c.id);
    if (!minha && (!criar || cartas.some((i) => chave(i.nome) === chave(c.nome)))) return [];
    if (minha && minha.nome === c.nome && (minha.detalhe ?? '') === (c.detalhe ?? '') && (minha.midiaId ?? '') === (c.midiaId ?? '') && (minha.origem ?? '') === (origem ?? '')) return [];
    return [{ id: c.id, arcanoId, nome: c.nome, detalhe: c.detalhe, ...(origem && { origem }), midiaId: c.midiaId, ordem: minha?.ordem ?? ordem++ }];
  });
}
