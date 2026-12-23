import { expect, it } from 'vitest';
import type { Indicado, ItemElenco } from '@/nucleo/tipos';
import { acompanham, alvosDeImagem, imagemDaFigura, noElenco, noIndicado, orfas, semContar, sugerirAlvo, usosDeImagem } from './alvos';

const elenco: ItemElenco[] = [
  { id: 'c1', tipo: 'campanha', nome: 'Neon sobre Santos' },
  { id: 'c2', tipo: 'campanha', nome: 'A Coroa de Sal' },
  { id: 'p1', tipo: 'personagem', nome: 'Nix', campanhaId: 'c1' },
  { id: 'p2', tipo: 'npc', nome: 'Seu Baltazar', campanhaId: 'c2', midiaId: 'velha' },
];
const carta = (arcanoId: string, id: string, nome: string, origem: string, midiaId?: string): Indicado => ({ arcanoId, id, nome, origem, midiaId, ordem: 0 });
const usos = usosDeImagem(elenco, {
  sol: [carta('sol', 'a', 'Nix', 'Neon sobre Santos'), carta('sol', 'b', 'Seu Baltazar', 'A Coroa de Sal', 'velha')],
  lua: [carta('lua', 'c', 'nix', 'Neon sobre Santos', 'outra'), carta('lua', 'd', 'Nix', 'A Coroa de Sal')],
});

it('a imagem acompanha a figura onde ela não tem outra escolhida', () => {
  const de = (nome: string, origem: string, caminho: string, antiga?: string) => acompanham(usos, { nome, origem, caminho, antiga }).map((u) => u.caminho);
  // A de lua tem imagem própria, e a Nix da outra campanha é outra pessoa.
  expect(de('Nix', 'Neon sobre Santos', noIndicado('sol', 'a'))).toEqual([noElenco('p1')]);
  expect(de('Seu Baltazar', 'A Coroa de Sal', noIndicado('sol', 'b'), 'velha')).toEqual([noElenco('p2')]);
  expect(de('Seu Baltazar', 'A Coroa de Sal', noIndicado('sol', 'b'))).toEqual([]);
  expect(imagemDaFigura(usos, 'seu baltazar', 'A Coroa de Sal')).toBe('velha');
  expect(imagemDaFigura(usos, 'Nix', 'A Coroa de Sal')).toBeUndefined();
});

it('antes da votação, a imagem não vai para o Elenco, que todos leem', () => {
  const juntos = acompanham(usos, { nome: 'Nix', origem: 'Neon sobre Santos', caminho: noIndicado('sol', 'a') });
  expect(semContar(juntos, 'montagem')).toEqual([]);
  expect(semContar(juntos, 'votacao').map((u) => u.caminho)).toEqual([noElenco('p1')]);
  // Campanha todos já sabem que concorre.
  expect(semContar(usos.filter((u) => u.caminho === noElenco('c1')), 'montagem')).toHaveLength(1);
});

it('só some a imagem que ninguém mais usa', () => {
  expect(orfas(usos, [noIndicado('sol', 'b')])).toEqual([]);
  expect(orfas(usos, [noIndicado('sol', 'b'), noElenco('p2')])).toEqual(['velha']);
  expect(orfas(usos, [noIndicado('sol', 'a')])).toEqual([]);
});

it('o nome do arquivo sugere de quem é a imagem, e na dúvida ninguém', () => {
  const alvos = alvosDeImagem(usos);
  const quem = (arquivo: string) => { const a = sugerirAlvo(arquivo, alvos); return a && `${a.nome}, ${a.origem ?? 'sem origem'}`; };
  expect(alvos.map((a) => a.usos.length)).toEqual([3, 2, 1, 1, 1]);
  expect(quem('seu_baltazar-final.png')).toBe('Seu Baltazar, A Coroa de Sal');
  expect(quem('Baltazar.JPG')).toBe('Seu Baltazar, A Coroa de Sal');
  expect(quem('a coroa de sal.webp')).toBe('A Coroa de Sal, sem origem');
  expect(quem('nix.png')).toBe('Nix, A Coroa de Sal');
  expect(quem('nix neon sobre santos.png')).toBe('Nix, Neon sobre Santos');
  const par = alvosDeImagem([...usos, ...usosDeImagem([], { enamorados: [carta('enamorados', 'e', 'Nix e Seu Baltazar', 'A Coroa de Sal')] })]);
  expect(sugerirAlvo('nix e baltazar.jpg', par)?.nome).toBe('Nix e Seu Baltazar');
  expect(quem('IMG_2041.jpg')).toBeUndefined();
  expect(quem('1.png')).toBeUndefined();
});
