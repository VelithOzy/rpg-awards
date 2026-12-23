import { describe, expect, it } from 'vitest';
import type { Arcano, Indicado } from '@/nucleo/tipos';
import { pendentes } from './pendentes';

const a = (id: string) => ({ id }) as Arcano;
const i = (id: string, arcanoId: string) => ({ id, arcanoId, nome: id, ordem: 0 }) as Indicado;
const todos = ['louco', 'mago', 'sol', 'mundo'].map(a);
const mesa = { louco: [i('l1', 'louco')], mago: [i('m1', 'mago')], mundo: [i('w1', 'mundo')] };
const voto = (arcanoId: string, primeira: string, segunda?: string) => ({ arcanoId, primeira, ...(segunda && { segunda }), em: 1 });

describe('pendentes', () => {
  it('segue a ordem do dragão, dá a volta e pula categoria sem cartas', () => {
    expect(pendentes(todos, mesa, {}, 'mago').map((x) => x.id)).toEqual(['mundo', 'louco']);
  });
  it('voto em carta que saiu da mesa volta a ser pendente', () => {
    expect(pendentes(todos, mesa, { louco: voto('louco', 'sumiu'), mundo: voto('mundo', 'w1') }, 'mago').map((x) => x.id)).toEqual(['louco']);
  });
  it('com duas cartas na mesa, voto sem a segunda escolha é pendente', () => {
    const duas = { ...mesa, louco: [i('l1', 'louco'), i('l2', 'louco')] };
    const mundo = voto('mundo', 'w1');
    expect(pendentes(todos, duas, { louco: voto('louco', 'l1'), mundo }, 'mago').map((x) => x.id)).toEqual(['louco']);
    expect(pendentes(todos, duas, { louco: voto('louco', 'l1', 'sumiu'), mundo }, 'mago').map((x) => x.id)).toEqual(['louco']);
    expect(pendentes(todos, duas, { louco: voto('louco', 'l1', 'l2'), mundo }, 'mago')).toEqual([]);
  });
  it('tudo votado', () => {
    expect(pendentes(todos, mesa, { louco: voto('louco', 'l1'), mundo: voto('mundo', 'w1') }, 'mago')).toEqual([]);
  });
});
