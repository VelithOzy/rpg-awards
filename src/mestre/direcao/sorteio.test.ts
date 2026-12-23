import { describe, expect, it } from 'vitest';
import { PONTOS, type Indicado } from '@/nucleo/tipos';
import { sortearRevelado } from './sorteio';

const cartas = (n: number) => Array.from({ length: n }, (_, k): Indicado => ({ id: `c${k}`, arcanoId: 'sol', nome: `C${k}`, ordem: k }));
/** Sorteio que se repete, para o teste não depender da sorte. */
const semente = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

describe('sorteio do ensaio', () => {
  it('vence sempre quem tem mais pontos, e a conta fecha com o número de pessoas', () => {
    for (let s = 1; s <= 300; s++) {
      const pessoas = 1 + (s % 12), lista = cartas(2 + (s % 5));
      const { vencedores, placar, primeiras } = sortearRevelado('sol', lista, pessoas, true, semente(s));
      const maior = Math.max(...Object.values(placar!));
      expect(Object.keys(vencedores).sort()).toEqual(lista.map((i) => i.id).filter((id) => placar![id] === maior).sort());
      const soma = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
      expect(soma(primeiras!)).toBe(pessoas);
      expect(soma(placar!)).toBe(pessoas * (PONTOS.primeira + PONTOS.segunda));
    }
  });
  it('com uma carta só, não há segunda escolha', () => {
    expect(sortearRevelado('sol', cartas(1), 5, true)).toMatchObject({ vencedores: { c0: true }, placar: { c0: 5 }, primeiras: { c0: 5 } });
  });
  it('sem placar, não manda número nenhum', () => {
    expect(Object.keys(sortearRevelado('sol', cartas(4), 5, false))).toEqual(['arcanoId', 'vencedores']);
  });
});
