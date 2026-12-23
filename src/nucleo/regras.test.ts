import { describe, expect, it } from 'vitest';
import { espelhar } from './regras';
import type { Indicado, ItemElenco } from './tipos';

const camp = (id: string, nome: string, mais: Partial<ItemElenco> = {}): ItemElenco => ({ id, tipo: 'campanha', nome, ...mais });
const carta = (id: string, nome: string, ordem = 0, mais: Partial<Indicado> = {}): Indicado => ({ id, arcanoId: 'mundo', nome, ordem, ...mais });

describe('campanhas que já concorrem', () => {
  const elenco = [camp('c1', 'A Coroa de Sal', { detalhe: 'Piratas' }), camp('c2', 'Neon sobre Santos'), { id: 'p1', tipo: 'personagem', nome: 'Nix' } as ItemElenco];
  it('cada campanha do Elenco vira uma carta, com o mesmo id, e só ela', () => {
    expect(espelhar('mundo', elenco, [])).toEqual([
      { id: 'c1', arcanoId: 'mundo', nome: 'A Coroa de Sal', detalhe: 'Piratas', midiaId: undefined, ordem: 0 },
      { id: 'c2', arcanoId: 'mundo', nome: 'Neon sobre Santos', detalhe: undefined, midiaId: undefined, ordem: 1 },
    ]);
  });
  it('em dia, não grava nada', () => {
    const cartas = espelhar('mundo', elenco, []);
    expect(espelhar('mundo', elenco, cartas)).toEqual([]);
    // O banco não guarda campo vazio.
    expect(espelhar('mundo', elenco, [carta('c1', 'A Coroa de Sal', 0, { detalhe: 'Piratas' }), carta('c2', 'Neon sobre Santos', 1)])).toEqual([]);
  });
  it('mudou no Elenco, muda na carta, sem perder o lugar', () => {
    const cartas = [carta('c1', 'A Coroa de Sal', 3, { detalhe: 'Piratas' }), carta('c2', 'Neon', 1)];
    expect(espelhar('mundo', elenco, cartas)).toEqual([carta('c2', 'Neon sobre Santos', 1)]);
    expect(espelhar('mundo', elenco, cartas, false)).toHaveLength(1);
  });
  it('carta escrita à mão com o mesmo nome não ganha uma gêmea', () => {
    expect(espelhar('mundo', elenco, [carta('x', 'a coroa de SAL!', 4)]).map((c) => [c.id, c.ordem])).toEqual([['c2', 5]]);
  });
  it('fechada a votação, ninguém entra', () => expect(espelhar('mundo', elenco, [], false)).toEqual([]));
});
