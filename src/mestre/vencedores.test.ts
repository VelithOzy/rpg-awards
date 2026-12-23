import { describe, expect, it } from 'vitest';
import { type Desempate, julgar } from './vencedores';

const ind = ['a', 'b', 'c'].map((id) => ({ id }));
const votos = (...v: string[]) => Object.fromEntries(v.map((id, k) => [`j${k}`, { sol: { primeira: id } }]));
const decisao = (quem: string[], entre: string[]): Desempate => ({
  vencedores: Object.fromEntries(quem.map((x) => [x, true])), entre: Object.fromEntries(entre.map((x) => [x, true])), em: 1,
});

describe('julgar', () => {
  it('vitória limpa dispensa o mestre', () => {
    expect(julgar('sol', ind, votos('a', 'a', 'b'), decisao(['b'], ['a', 'b']), true)).toMatchObject({
      vencedores: ['a'], empate: false, decidido: true, peloMestre: false, revelado: { vencedores: { a: true }, placar: { a: 2, b: 1, c: 0 }, primeiras: { a: 2, b: 1, c: 0 } },
    });
  });
  it('empate espera a decisão', () => {
    const v = julgar('sol', ind, votos('a', 'b'));
    expect(v).toMatchObject({ vencedores: [], lideres: ['a', 'b'], empate: true, decidido: false });
  });
  it('mestre escolhe um ou assume o empate', () => {
    expect(julgar('sol', ind, votos('a', 'b'), decisao(['b'], ['a', 'b']))).toMatchObject({ vencedores: ['b'], decidido: true, peloMestre: true, empate: true });
    expect(julgar('sol', ind, votos('a', 'b'), decisao(['a', 'b'], ['a', 'b'])).revelado).toEqual({ vencedores: { a: true, b: true } });
  });
  it('voto que muda o empate derruba a decisão velha', () => {
    expect(julgar('sol', ind, votos('a', 'b', 'c'), decisao(['b'], ['a', 'b'])).decidido).toBe(false);
  });
  it('sem voto nenhum, o mestre pode escolher', () => {
    expect(julgar('sol', ind, {})).toMatchObject({ decidido: false, empate: false, total: 0 });
    expect(julgar('sol', ind, {}, decisao(['c'], ['a', 'b', 'c']))).toMatchObject({ vencedores: ['c'], decidido: true });
  });
});
