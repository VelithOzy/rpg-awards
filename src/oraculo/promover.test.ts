import { describe, expect, it } from 'vitest';
import type { GrupoOraculo, Indicacao, Indicado, ItemElenco } from '@/nucleo/tipos';
import { origemDoGrupo, type Plano, sugerir } from './promover';

const grupo = (id: string, membros: string[] = [], origem?: string): GrupoOraculo => ({ id, nome: id, membros, confianca: 'alta', origem });
const criar = (id: string): Plano => ({ grupo: grupo(id), acao: 'criar' });
const carta = { id: 'c1', arcanoId: 'louco', nome: 'x', ordem: 0 } as Indicado;

describe('o que a promoção sugere', () => {
  it('para nas cinco cartas e avisa do empate na última vaga', () => {
    const planos = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(criar);
    expect(sugerir(planos, [6, 5, 4, 3, 2, 2, 1], 5)).toEqual({ escolhas: ['criar', 'criar', 'criar', 'criar', 'criar', 'fora', 'fora'], empate: [5] });
    expect(sugerir(planos, [6, 5, 4, 3, 3, 2, 1], 5).empate).toBeNull();
  });
  it('carta que já existe não gasta vaga', () => {
    const planos: Plano[] = [{ grupo: grupo('a'), acao: 'ligar', indicado: carta }, criar('b'), criar('c')];
    expect(sugerir(planos, [4, 3, 2], 1)).toEqual({ escolhas: ['c1', 'criar', 'fora'], empate: null });
  });
  it('uma pessoa só não vira candidato sozinha', () => expect(sugerir([criar('a')], [1], 5).escolhas).toEqual(['fora']));
  it('categoria já cheia não sugere mais nada, e não chama de empate', () => {
    expect(sugerir([criar('a')], [3], 0)).toEqual({ escolhas: ['fora'], empate: null });
  });
});

describe('origem do grupo', () => {
  const elenco = [{ id: 'k1', tipo: 'campanha', nome: 'Sal' }, { id: 'k2', tipo: 'campanha', nome: 'Neon' }] as ItemElenco[];
  const mapa = new Map([['1', 'k1'], ['2', 'k2'], ['3', 'k2'], ['4', 'sumiu']].map(([id, campanhaId]) => [id!, { id, campanhaId } as Indicacao]));
  it('é a campanha mais citada, não o texto livre do Oráculo', () => expect(origemDoGrupo(grupo('g', ['1', '2', '3'], 'algum lugar'), mapa, elenco)).toBe('Neon'));
  it('sem campanha conhecida, vale o que ele escreveu', () => expect(origemDoGrupo(grupo('g', ['4'], 'algum lugar'), mapa, elenco)).toBe('algum lugar'));
});
