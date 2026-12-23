import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import type { ItemElenco } from '@/nucleo/tipos';
import { BuscaElenco, type BuscaElencoProps } from './BuscaElenco';

const itens: ItemElenco[] = [
  { id: 'c1', tipo: 'campanha', nome: 'A Torre de Vidro' },
  { id: 'c2', tipo: 'campanha', nome: 'Mar de Cinzas' },
  { id: 'n1', tipo: 'npc', nome: 'Rosalinda', campanhaId: 'c2' },
  { id: 'n2', tipo: 'npc', nome: 'Zé do Bar', campanhaId: 'c1' },
  { id: 'n3', tipo: 'npc', nome: 'Guarda', campanhaId: 'c1' },
  { id: 'n4', tipo: 'npc', nome: 'Guarda', campanhaId: 'c2' },
  { id: 'j1', tipo: 'jogador', nome: 'Beto' },
];
beforeAll(() => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

/** Escreve, sai pela tecla ou tocando fora, e devolve o que foi escolhido. */
function escrever(texto: string, saida: 'Enter' | 'fora', props: Partial<BuscaElencoProps>) {
  const aoMudar = vi.fn();
  render(<BuscaElenco rotulo="Quem" itens={itens} escolhas={[]} aoMudar={aoMudar} {...props} />);
  const campo = screen.getByRole('combobox');
  act(() => campo.focus());
  fireEvent.change(campo, { target: { value: texto } });
  if (saida === 'Enter') fireEvent.keyDown(campo, { key: 'Enter' });
  else act(() => campo.blur());
  cleanup();
  return aoMudar.mock.calls[0]?.[0][0];
}
const npc = { tipos: ['npc'], nomeia: true } satisfies Partial<BuscaElencoProps>;

it('onde o nome nasce, Enter fica com o que foi escrito, e não com o primeiro parecido', () => {
  expect(escrever('Rosa', 'Enter', npc)).toEqual({ nome: 'Rosa' });
  expect(escrever('Torre', 'Enter', npc)).toEqual({ nome: 'Torre' });
  expect(escrever('ze do bar', 'Enter', npc)).toMatchObject({ id: 'n2' });
  // Dois iguais, de campanhas diferentes: quem decide é a campanha que a pessoa disser.
  expect(escrever('guarda', 'Enter', npc)).toEqual({ nome: 'guarda' });
});
it('sair do campo fica com o nome igual, se for um só', () => {
  expect(escrever('zé do bar', 'fora', npc)).toMatchObject({ id: 'n2' });
  expect(escrever('guarda', 'fora', npc)).toEqual({ nome: 'guarda' });
  expect(escrever('beto', 'fora', { tipos: ['jogador'] })).toMatchObject({ id: 'j1' });
});
it('onde só se escolhe, Enter completa quem começa assim', () => {
  expect(escrever('be', 'Enter', { tipos: ['jogador'] })).toMatchObject({ id: 'j1' });
  expect(escrever('Torre', 'Enter', { tipos: ['npc'], aceitaLivre: false })).toMatchObject({ id: 'n2' });
});
