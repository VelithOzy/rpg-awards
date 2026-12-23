import { expect, it } from 'vitest';
import { compor } from './compor';

it('o nome padrão usa a letra cheia, na mesma quebra que o index.html pinta', () => {
  expect(compor('RPG Awards 2027')).toEqual({ primeira: 'RPG', linhas: ['Awards', '2027'], solta: false, deitada: 1, emPe: 1 });
});
it('nome comprido ganha linhas e encolhe só o que precisa, sem perder palavra', () => {
  const corte = compor('RPG Awards 2027 da Corte');
  expect(corte.linhas).toEqual(['Awards', '2027 da', 'Corte']);
  expect(corte.deitada).toBeGreaterThan(0.8);
  expect(compor('RPG Awards 2027: a grande noite das campanhas e dos jogadores').linhas).not.toContain('das');
  const nome = 'RPG Awards 2027: a noite do Dragão que ninguém esqueceu ainda';
  const { primeira, linhas, deitada, emPe } = compor(nome);
  expect([primeira, ...linhas].join(' ')).toBe(nome);
  expect(Math.min(deitada, emPe)).toBeGreaterThan(0.35);
});
it('palavra única e nome vazio não quebram', () => {
  expect(compor('Premiação')).toMatchObject({ primeira: 'Premiação', linhas: [] });
  expect(compor('Extraordinariamente').deitada).toBeLessThan(0.5);
  expect(compor('')).toMatchObject({ primeira: '', linhas: [], deitada: 1 });
});
