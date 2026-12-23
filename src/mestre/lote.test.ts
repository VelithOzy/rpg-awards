import { describe, expect, it } from 'vitest';
import type { ItemElenco } from '@/nucleo/tipos';
import { lerLote, lerMesa } from './lote';

describe('colar a mesa', () => {
  it('lê nome e título em vários formatos', () => {
    expect(lerMesa('Lígia, Duquesa Lígia da Casa Penumbra\n- Caju | Visconde Caju, o Breve\n\n3. Dudu\nlígia, repetida')).toEqual([
      { nome: 'Lígia', nobreza: 'Duquesa Lígia da Casa Penumbra' },
      { nome: 'Caju', nobreza: 'Visconde Caju, o Breve' },
      { nome: 'Dudu', nobreza: undefined },
    ]);
  });
  it('aproveita a lista antiga e joga a senha fora', () => {
    const lida = lerMesa("Caju (senha: segredo1, título: Visconde Caju da Casa D'Água)\nDudu (senha: segredo2)\nBia (título: Marquesa Bia, senha: segredo3)\nIris (senha: segredo4, título: Infanta Íris");
    expect(lida).toEqual([
      { nome: 'Caju', nobreza: "Visconde Caju da Casa D'Água" }, { nome: 'Dudu', nobreza: undefined },
      { nome: 'Bia', nobreza: 'Marquesa Bia' }, { nome: 'Iris', nobreza: 'Infanta Íris' },
    ]);
    expect(JSON.stringify(lida)).not.toMatch(/segredo/);
  });
});

describe('colar o Elenco', () => {
  const nomes = (texto: string, tipo: 'campanha' | 'npc') => lerLote(texto, tipo, []).map((l) => [l.nome, l.detalhe]);
  it('nome de campanha fica inteiro, com vírgula, traço e dois-pontos', () => {
    expect(nomes('- O Trono Partido, Parte 2\n- Marés - Hic Sunt Dracones\n- Aço 90k: Sonhos na Lua | Mestrada pela Bia', 'campanha')).toEqual([
      ['O Trono Partido, Parte 2', undefined], ['Marés - Hic Sunt Dracones', undefined], ['Aço 90k: Sonhos na Lua', 'Mestrada pela Bia'],
    ]);
  });
  it('nos outros, a vírgula separa o detalhe', () => {
    expect(nomes('Seu Baltazar, taverneiro\nCeleste: enfermeira', 'npc')).toEqual([['Seu Baltazar', 'taverneiro'], ['Celeste', 'enfermeira']]);
  });
  it('a campanha entre parênteses serve por um pedaço do nome, se só uma tiver', () => {
    const elenco = [['c1', 'Aço 90k: Sonhos na Lua'], ['c2', 'Marés - Hic Sunt Dracones'], ['c3', 'O Trono Partido, Parte 2'], ['c4', 'O Trono de Sal']].map(([id, nome]) => ({ id, nome, tipo: 'campanha' }) as ItemElenco);
    const lidas = lerLote('Pelotão 3 (Aço 90k)\n- Hic Sunt (marés)\nCorujas (Trono Partido)\nReis (Trono)\nOs Sem-Nome (e sem rumo)', 'grupo', elenco);
    expect(lidas.map((l) => [l.nome, l.campanhaId])).toEqual([
      ['Pelotão 3', 'c1'], ['Hic Sunt', 'c2'], ['Corujas', 'c3'], ['Reis (Trono)', undefined], ['Os Sem-Nome (e sem rumo)', undefined],
    ]);
    expect(lerLote('Zé (Aço 90k)', 'npc', elenco)[0]).toMatchObject({ nome: 'Zé', campanhaId: 'c1' });
    expect(lerLote('Aço 90k (Aço 90k)', 'campanha', elenco)[0]!.nome).toBe('Aço 90k (Aço 90k)');
  });
});
