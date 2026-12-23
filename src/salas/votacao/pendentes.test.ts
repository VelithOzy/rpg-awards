import { describe, expect, it } from 'vitest';
import type { Arcano, Indicado } from '@/nucleo/tipos';
import { pendentes, votoVale } from './pendentes';

const a = (id: string) => ({ id }) as Arcano;
const i = (id: string, arcanoId: string) => ({ id, arcanoId, nome: id, ordem: 0 }) as Indicado;
const todos = ['louco', 'mago', 'sol', 'mundo'].map(a);
const mesa = { louco: [i('l1', 'louco')], mago: [i('m1', 'mago')], mundo: [i('w1', 'mundo')] };
const voto = (arcanoId: string, indicadoId: string) => ({ arcanoId, indicadoId, em: 1 });

describe('pendentes', () => {
  it('segue a ordem do dragão, dá a volta e pula categoria sem cartas', () => {
    expect(pendentes(todos, mesa, {}, 'mago').map((x) => x.id)).toEqual(['mundo', 'louco']);
  });
  it('voto em carta que saiu da mesa volta a ser pendente', () => {
    expect(pendentes(todos, mesa, { louco: voto('louco', 'sumiu'), mundo: voto('mundo', 'w1') }, 'mago').map((x) => x.id)).toEqual(['louco']);
    expect(votoVale(voto('louco', 'sumiu'), mesa.louco)).toBe(false);
  });
  it('tudo votado', () => {
    expect(pendentes(todos, mesa, { louco: voto('louco', 'l1'), mundo: voto('mundo', 'w1') }, 'mago')).toEqual([]);
  });
});
