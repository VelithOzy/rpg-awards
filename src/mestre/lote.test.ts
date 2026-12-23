import { describe, expect, it } from 'vitest';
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
});
