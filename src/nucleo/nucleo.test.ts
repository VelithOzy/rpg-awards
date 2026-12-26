import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarArmazem } from './armazem';
import { criarArmazemDemo, gravarEm, lerEm } from './armazem/demo';
import { api, gerarCodigo, normalizarCodigo } from './api';
import { C } from './caminhos';
import { apurar, emPontos, votoInteiro } from './dados';
import type { Voto } from './tipos';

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
  it('nome novo entra no Elenco; se o banco recusar, vale o que já está lá ou só o texto', async () => {
    const loja = nova();
    usarArmazem(loja);
    const item = (id: string) => ({ novo: true, item: { id, tipo: 'npc' as const, nome: id, campanhaId: 'c', daMesa: true as const } });
    expect(await api.nomear([item('ze')])).toEqual([item('ze')]);
    expect(await loja.ler(C.itemElenco('ze'))).toEqual({ tipo: 'npc', nome: 'ze', campanhaId: 'c', daMesa: true });
    vi.spyOn(loja, 'gravar').mockRejectedValue(new Error('recusado'));
    expect(await api.nomear([{ ...item('ze'), item: { ...item('ze').item, nome: 'Zé!' } }, item('outro'), { ...item('velho'), novo: false }])).toEqual([item('ze'), { ...item('velho'), novo: false }]);
    vi.spyOn(loja, 'gravar').mockRejectedValue(Object.assign(new Error('sem rede'), { codigo: 'sem-conexao' }));
    await expect(api.nomear([item('mais')])).rejects.toThrow('sem rede');
  });
  it('quem a indicação cita entra na lista daquela categoria; se o banco recusar a lista, a indicação fica', async () => {
    const loja = nova();
    usarArmazem(loja);
    const id = await api.indicar('j1', 'sol', { texto: 'Zé', elencoIds: { ze: true } });
    expect(await loja.ler(C.citados)).toEqual({ sol: { ze: true } });
    await api.editarIndicacao({ id, arcanoId: 'sol', jogadorId: 'j1', em: 1 }, { texto: 'Rosa', elencoIds: { rosa: true } });
    expect(await loja.ler(C.citadosDe('sol'))).toEqual({ ze: true, rosa: true });
    const gravar = loja.gravar;
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(loja, 'gravar').mockImplementation((m) => (Object.keys(m).some((c) => c.startsWith(C.citados)) ? Promise.reject(new Error('regras antigas')) : gravar(m)));
    const outra = await api.indicar('j1', 'lua', { texto: 'Zé', elencoIds: { ze: true } });
    expect(await loja.ler(C.indicacao('j1', 'lua', outra))).toMatchObject({ texto: 'Zé' });
    expect(await loja.ler(C.citadosDe('lua'))).toBeNull();
    aviso.mockRestore();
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

describe('carta apagada com votos', () => {
  it('a primeira continua apontada, para a sala avisar; a segunda sai', async () => {
    const loja = nova();
    usarArmazem(loja);
    await loja.gravar({ [C.indicado('sol', 'x')]: { nome: 'X', ordem: 0 }, [C.indicado('sol', 'y')]: { nome: 'Y', ordem: 1 } });
    await api.votar('ana', 'sol', 'x', 'y');
    await api.votar('bento', 'sol', 'y', 'x');
    const votos = (await loja.ler<Record<string, Record<string, Voto>>>(C.todosVotos))!;
    await api.apagarIndicado('sol', 'x', votos);
    expect(await loja.ler(C.voto('ana', 'sol'))).toMatchObject({ primeira: 'x', segunda: 'y' });
    expect(await loja.ler(C.voto('bento', 'sol'))).toEqual({ primeira: 'y', em: expect.any(Number) });
    const depois = (await loja.ler<Record<string, Record<string, Voto>>>(C.todosVotos))!;
    expect(apurar('sol', [{ id: 'y' }], depois)).toMatchObject({ placar: { y: 1.5 }, primeiras: { y: 1 }, total: 2 });
  });
});

describe('falhas de gravação', () => {
  const falhar = (codigo: string) => {
    const loja = nova();
    usarArmazem(loja);
    vi.spyOn(loja, 'gravar').mockRejectedValue(Object.assign(new Error(codigo), { codigo }));
    return vi.spyOn(loja, 'ler');
  };
  it('sem resposta do banco, a indicação não se dá por anotada; recusada, confere se já tinha chegado', async () => {
    for (const codigo of ['sem-conexao', 'conexao-caiu']) {
      const leitura = falhar(codigo).mockResolvedValue({ texto: 'x' });
      await expect(api.indicar('j1', 'sol', { texto: 'x' }, 'i1')).rejects.toThrow(codigo);
      expect(leitura).not.toHaveBeenCalled();
    }
    falhar('permission_denied').mockResolvedValue({ texto: 'x' });
    await expect(api.indicar('j1', 'sol', { texto: 'x' }, 'i1')).resolves.toBe('i1');
    falhar('permission_denied').mockResolvedValue(null);
    await expect(api.indicar('j1', 'sol', { texto: 'x' }, 'i1')).rejects.toThrow('permission_denied');
  });
  it('nome novo com a resposta atrasada segue com a indicação; sem conexão, para antes dela', async () => {
    const nome = { novo: true, item: { id: 'nome-1', tipo: 'npc' as const, nome: 'Zé do Bar', campanhaId: 'c1' } };
    const leitura = falhar('conexao-caiu');
    await expect(api.nomear([nome])).resolves.toEqual([nome]);
    expect(leitura).not.toHaveBeenCalled();
    falhar('sem-conexao');
    await expect(api.nomear([nome])).rejects.toThrow('sem-conexao');
  });
  it('na demonstração, armazenamento cheio não impede escolher quem ser', () => {
    const loja = nova();
    const ouvinte = vi.fn();
    loja.observarIdentidade(ouvinte);
    const cheio = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('cheio', 'QuotaExceededError'); });
    loja.assumirIdentidade('demo-ligia');
    cheio.mockRestore();
    expect(ouvinte).toHaveBeenCalledWith({ uid: 'demo-ligia', anonimo: true });
  });
});

describe('apurar', () => {
  const x = { id: 'x' }, y = { id: 'y' }, z = { id: 'z' };
  const v = (primeira: string, segunda?: string) => ({ sol: { primeira, segunda } });
  it('primeira escolha vale 1, segunda vale meio', () => {
    expect(apurar('sol', [x, y, z], { a: v('x', 'y'), b: v('y', 'x'), c: v('x', 'z') })).toEqual({
      placar: { x: 2.5, y: 1.5, z: 0.5 }, primeiras: { x: 2, y: 1, z: 0 }, total: 3, lideres: ['x'],
    });
  });
  it('as segundas podem virar o resultado', () => {
    const r = apurar('sol', [x, y, z], { a: v('x', 'y'), b: v('x', 'y'), c: v('y', 'z'), d: v('z', 'y') });
    expect(r.placar).toEqual({ x: 2, y: 2.5, z: 1.5 });
    expect(r.lideres).toEqual(['y']);
  });
  it('empate, ninguém votou e escolha em carta apagada', () => {
    expect(apurar('sol', [x, y], { a: v('x', 'y'), b: v('y', 'x') }).lideres).toEqual(['x', 'y']);
    expect(apurar('lua', [x], { a: v('x') }).lideres).toEqual([]);
    expect(apurar('sol', [x, y], { a: v('apagada', 'y'), b: v('apagada') })).toMatchObject({ placar: { x: 0, y: 0.5 }, total: 1 });
  });
  it('o voto só está inteiro com as escolhas que a categoria pede', () => {
    expect(votoInteiro({ primeira: 'x', segunda: 'y' }, [x, y, z])).toBe(true);
    expect(votoInteiro({ primeira: 'x' }, [x, y])).toBe(false);
    expect(votoInteiro({ primeira: 'x' }, [x])).toBe(true);
    expect(votoInteiro({ primeira: 'apagada', segunda: 'y' }, [x, y])).toBe(false);
    expect(votoInteiro(undefined, [x])).toBe(false);
  });
  it('escreve os pontos em português', () => {
    expect([0, 0.5, 1, 1.5, 2, 3.5].map(emPontos)).toEqual(['0 pontos', '0,5 ponto', '1 ponto', '1,5 ponto', '2 pontos', '3,5 pontos']);
  });
});
