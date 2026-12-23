import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarArmazem } from './armazem';
import { criarArmazemDemo, gravarEm, lerEm } from './armazem/demo';
import { api, gerarCodigo, normalizarCodigo } from './api';
import { C } from './caminhos';
import { apurar } from './dados';

const nova = () => criarArmazemDemo(() => ({ edicoes: { '2027': { convites: { ABCDEFGHJK: { jogadorId: 'j1' } } } } }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('árvore da demonstração', () => {
  it('grava, lê, apaga e some com nós vazios', () => {
    const a = gravarEm({}, 'a/b/c', 1);
    expect(lerEm(a, 'a/b/c')).toBe(1);
    expect(gravarEm(a, 'a/b/c', null)).toEqual({});
  });
  it('avisa só quem escuta o que mudou e troca o carimbo pela hora', async () => {
    const loja = nova();
    const ouvinte = vi.fn();
    const outro = vi.fn();
    loja.observar('x', ouvinte);
    loja.observar('y', outro);
    await Promise.resolve();
    await loja.gravar({ 'x/quando': loja.carimbo() });
    expect(ouvinte.mock.lastCall![0].quando).toBeTypeOf('number');
    expect(outro).toHaveBeenCalledTimes(1);
  });
  it('recusa vetores, como o banco de verdade convém', async () => {
    await expect(nova().gravar({ x: [1] })).rejects.toThrow('Vetores');
  });
});

describe('api', () => {
  it('entra com convite escrito de qualquer jeito', async () => {
    const loja = nova();
    usarArmazem(loja);
    expect(await api.entrarComConvite(' abcde-fghjk ')).toBe('j1');
    await expect(api.entrarComConvite('ZZZZZZZZZZ')).rejects.toThrow('Não achei');
  });
  it('códigos têm só símbolos sem ambiguidade', () => {
    for (let i = 0; i < 200; i++) expect(gerarCodigo()).toMatch(/^[A-HJKMNP-Z2-9]{10}$/);
    expect(normalizarCodigo('ab-c 1')).toBe('ABC1');
  });
  it('a revelação grava vencedor e cena juntos', async () => {
    const loja = nova();
    usarArmazem(loja);
    const espia = vi.spyOn(loja, 'gravar');
    await api.dirigir({ tipo: 'revelacao', arcanoId: 'sol' }, 4, { vencedores: { i1: true } });
    expect(espia).toHaveBeenCalledTimes(1);
    expect(await loja.ler(C.palco)).toMatchObject({ seq: 5 });
    expect(await loja.ler(C.revelado('sol'))).toMatchObject({ vencedores: { i1: true } });
    expect(() => api.dirigir({ tipo: 'revelacao', arcanoId: 'sol' }, 5)).toThrow('vencedor');
  });
});

describe('apurar', () => {
  const votos = { a: { sol: { indicadoId: 'x' } }, b: { sol: { indicadoId: 'y' } }, c: { sol: { indicadoId: 'x' } }, d: { sol: { indicadoId: 'apagado' } } };
  it('conta, ignora indicado que não existe mais e aponta empate', () => {
    expect(apurar('sol', [{ id: 'x' }, { id: 'y' }], votos)).toEqual({ placar: { x: 2, y: 1 }, total: 3, lideres: ['x'] });
    expect(apurar('sol', [{ id: 'x' }, { id: 'y' }], { a: votos.a, b: votos.b }).lideres).toEqual(['x', 'y']);
    expect(apurar('lua', [{ id: 'x' }], votos).lideres).toEqual([]);
  });
});
