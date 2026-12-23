/** Regras desta edição, decididas pelo grupo (ver docs/DESIGN.md). Sem React. */
import type { Arcano, Indicado, ItemElenco } from './tipos';

/** Cartas por categoria na votação. */
export const CARTAS = { minimo: 2, maximo: 5 } as const;

/** Categoria sem fase de indicação: as campanhas do Elenco já concorrem, uma carta para cada. */
export const jaDefinida = (a: Pick<Arcano, 'alvo'>) => a.alvo === 'campanha';

export const campanhasDe = (elenco: ItemElenco[]) => elenco.filter((e) => e.tipo === 'campanha');

const chave = (nome: string) => nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * As cartas que faltam gravar para a categoria espelhar as campanhas do Elenco. O id da carta é o da
 * campanha. Nunca apaga: carta escrita à mão continua, e a de mesmo nome não ganha uma gêmea.
 * `criar` falso só atualiza as que já existem (depois da votação, ninguém entra).
 */
export function espelhar(arcanoId: string, elenco: ItemElenco[], cartas: Indicado[], criar = true): Indicado[] {
  let ordem = Math.max(-1, ...cartas.map((c) => c.ordem ?? 0)) + 1;
  return campanhasDe(elenco).flatMap((c): Indicado[] => {
    const minha = cartas.find((i) => i.id === c.id);
    if (!minha && (!criar || cartas.some((i) => chave(i.nome) === chave(c.nome)))) return [];
    if (minha && minha.nome === c.nome && (minha.detalhe ?? '') === (c.detalhe ?? '') && (minha.midiaId ?? '') === (c.midiaId ?? '')) return [];
    return [{ id: c.id, arcanoId, nome: c.nome, detalhe: c.detalhe, midiaId: c.midiaId, ordem: minha?.ordem ?? ordem++ }];
  });
}
