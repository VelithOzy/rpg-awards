import { describe, expect, it } from 'vitest';
import { ARCANOS } from '@/dados/arcanos';
import { falaDoDado, PRESSAGIOS } from './pressagios';
import { ateAmanha, dadoDe, diaDaMesa, guardarVisitas, lerVisitas, somarVisita, sorteDe } from './sorte';

const BARALHO = ARCANOS.map((a) => a.id);

describe('a sorte do dia', () => {
  it('vira à meia-noite de Brasília', () => {
    const antes = Date.parse('2026-12-24T23:59:59-03:00'), depois = Date.parse('2026-12-25T00:00:00-03:00');
    expect(diaDaMesa(depois) - diaDaMesa(antes)).toBe(1);
    expect(ateAmanha(antes)).toBe(1000);
    expect(ateAmanha(depois)).toBe(24 * 3_600_000);
  });
  it('é a mesma em qualquer aparelho, com o baralho em qualquer ordem', () => {
    expect(sorteDe('ligia', 20810, BARALHO)).toEqual(sorteDe('ligia', 20810, [...BARALHO].reverse()));
  });
  it('mostra o baralho inteiro antes de repetir uma carta', () => {
    const comeco = 900 * BARALHO.length;
    const cartas = BARALHO.map((_, i) => sorteDe('bia', comeco + i, BARALHO).carta);
    expect(new Set(cartas).size).toBe(BARALHO.length);
  });
  it('rola um dado honesto', () => {
    const vezes = Array<number>(21).fill(0);
    for (let d = 0; d < 20_000; d++) vezes[dadoDe('caju', d)]!++;
    expect(vezes[0]).toBe(0);
    for (const n of vezes.slice(1)) expect(Math.abs(n - 1000)).toBeLessThan(150);
  });
  it('duas pessoas no mesmo dia não têm a mesma sorte por construção', () => {
    const iguais = Array.from({ length: 2000 }, (_, d) => dadoDe('nando', d) === dadoDe('iris', d)).filter(Boolean).length;
    expect(iguais).toBeGreaterThan(50);
    expect(iguais).toBeLessThan(150);
  });
  it('tem três presságios para cada carta e uma fala para cada número', () => {
    for (const id of BARALHO) expect(new Set(PRESSAGIOS[id]).size, id).toBe(3);
    for (let n = 1; n <= 20; n++) expect(falaDoDado(n)).toBeTruthy();
  });
  it('conta os dias seguidos, e recomeça quando um falta', () => {
    const v = somarVisita(somarVisita(lerVisitas(null), 10), 11);
    expect(v).toEqual({ dia: 11, seguidos: 2 });
    expect(somarVisita(v, 11)).toEqual(v);
    expect(somarVisita(lerVisitas(guardarVisitas(v)), 13)).toEqual({ dia: 13, seguidos: 1 });
    expect(lerVisitas('lixo')).toBeNull();
  });
});
