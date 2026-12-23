import { describe, expect, it } from 'vitest';
import type { Indicacao } from '@/nucleo/tipos';
import { conferir, editadasDesde, encaixar, novasDesde, problemas, reconciliar } from './conferir';
import { editarGrupo, juntarGrupos, moverGrupos, moverMembros, separar, soltar, trocarArcanos } from './mesa';
import type { GrupoProposto, Leitura, Proposta } from './modelo';

const ind = (id: string, arcanoId = 'louco', em = 1): Indicacao => ({ id, arcanoId, jogadorId: `j-${id}`, texto: `texto ${id}`, em });
const g = (nome: string, membros: string[], extra: Partial<GrupoProposto> = {}): GrupoProposto => ({ nome, membros, confianca: 'alta', ...extra });
const dados = { id: 'l', fonte: 'local' as const, em: 10 };
const cinco = ['a', 'b', 'c', 'd', 'e'].map((x) => ind(x));

describe('conferir: toda indicação em exatamente um lugar', () => {
  it('deixa passar o que está certo', () => {
    const l = conferir({ arcanos: { louco: [g('um', ['a', 'b']), g('dois', ['c', 'd', 'e'])] } }, cinco, dados);
    expect(l.arcanos.louco!.grupos.map((x) => x.membros)).toEqual([['a', 'b'], ['c', 'd', 'e']]);
    expect(l.arcanos.louco!.aConferir).toEqual([]);
    expect(problemas(l, cinco)).toEqual([]);
  });
  it('esquecida vai para a conferir', () => {
    const l = conferir({ arcanos: { louco: [g('um', ['a', 'b'])] } }, cinco, dados);
    expect(l.arcanos.louco!.aConferir).toEqual(['c', 'd', 'e']);
  });
  it('repetida em dois grupos sai dos dois', () => {
    const l = conferir({ arcanos: { louco: [g('um', ['a', 'b']), g('dois', ['b', 'c', 'd', 'e'])] } }, cinco, dados);
    expect(l.arcanos.louco!.grupos.map((x) => x.membros)).toEqual([['a'], ['c', 'd', 'e']]);
    expect(l.arcanos.louco!.aConferir).toEqual(['b']);
  });
  it('repetida dentro do mesmo grupo conta uma vez', () => {
    const l = conferir({ arcanos: { louco: [g('um', ['a', 'a', 'b', 'c', 'd', 'e'])] } }, cinco, dados);
    expect(l.arcanos.louco!.grupos[0]!.membros).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  it('id inventado some e grupo que fica vazio também', () => {
    const l = conferir({ arcanos: { louco: [g('fantasma', ['x', 'y']), g('vazio', []), g('um', ['a', 'zzz'])] } }, cinco, dados);
    expect(l.arcanos.louco!.grupos.map((x) => x.nome)).toEqual(['um']);
    expect(problemas(l, cinco)).toEqual([]);
  });
  it('indicação posta em outra categoria volta para a dela, a conferir', () => {
    const lista = [ind('a'), ind('s', 'sol')];
    const l = conferir({ arcanos: { louco: [g('um', ['a', 's'])], lua: [g('nada', ['a'])] } }, lista, dados);
    expect(l.arcanos.louco!.grupos[0]!.membros).toEqual(['a']);
    expect(l.arcanos.sol!.aConferir).toEqual(['s']);
    expect(l.arcanos.lua).toBeUndefined();
  });
  it('grupo sem nome não vale, e textos longos são cortados no limite do banco', () => {
    const l = conferir({ arcanos: { louco: [g('  ', ['a']), g('n'.repeat(200), ['b'], { detalhe: 'd'.repeat(500), confianca: 'certeza' as never })] } }, cinco, dados);
    expect(l.arcanos.louco!.aConferir).toContain('a');
    expect(l.arcanos.louco!.grupos[0]!.nome).toHaveLength(80);
    expect(l.arcanos.louco!.grupos[0]!.detalhe).toHaveLength(240);
    expect(l.arcanos.louco!.grupos[0]!.confianca).toBe('media');
  });
  it('proposta vazia e lista vazia', () => {
    expect(conferir({ arcanos: {} }, cinco, dados).arcanos.louco!.aConferir).toHaveLength(5);
    expect(conferir({ arcanos: { louco: [g('x', ['a'])] } }, [], dados).arcanos).toEqual({});
  });
});

describe('o período anda: reabrir uma leitura', () => {
  const base = conferir({ arcanos: { louco: [g('um', ['a', 'b']), g('dois', ['c']), g('três', ['d', 'e'])] } }, cinco, dados);
  it('nova vai a conferir, apagada sai, editada é sinalizada', () => {
    const agora = [ind('a'), { ...ind('b'), editadaEm: 99 }, ind('d'), ind('e'), ind('nova', 'louco', 50), ind('sol1', 'sol', 51)];
    const l = reconciliar(base, agora);
    expect(l.arcanos.louco!.grupos.map((x) => x.nome)).toEqual(['um', 'três']);
    expect(l.arcanos.louco!.aConferir).toEqual(['nova']);
    expect(l.arcanos.sol!.aConferir).toEqual(['sol1']);
    expect(novasDesde(l, agora).map((i) => i.id)).toEqual(['nova', 'sol1']);
    expect(editadasDesde(l, agora).map((i) => i.id)).toEqual(['b']);
    expect(problemas(l, agora)).toEqual([]);
  });
  it('encaixa só as novas sem mexer no que o mestre arrumou', () => {
    const [um, dois] = base.arcanos.louco!.grupos;
    let l = juntarGrupos(base, [um!.id, dois!.id]);
    l = editarGrupo(l, um!.id, { nome: 'Nome do mestre' });
    const novas = [ind('n1'), ind('n2'), ind('n3')];
    const todas = [...cinco, ...novas];
    const p: Proposta = { arcanos: { louco: [g('ignorado', ['n1', 'a'], { existente: um!.id }), g('novo', ['n2'])] } };
    const f = encaixar(l, p, novas, todas);
    expect(f.arcanos.louco!.grupos.map((x) => [x.nome, x.membros])).toEqual([['Nome do mestre', ['a', 'b', 'c', 'n1']], ['três', ['d', 'e']], ['novo', ['n2']]]);
    expect(f.arcanos.louco!.aConferir).toEqual(['n3']);
    expect(problemas(f, todas)).toEqual([]);
    expect(novasDesde(f, todas)).toEqual([]);
  });
  it('conserta leitura guardada com repetição', () => {
    const torta: Leitura = structuredClone(base);
    torta.arcanos.louco!.aConferir = ['a', 'fantasma'];
    torta.arcanos.louco!.grupos[1]!.membros = ['c', 'a'];
    expect(problemas(torta, cinco)).not.toEqual([]);
    expect(problemas(reconciliar(torta, cinco), cinco)).toEqual([]);
  });
});

describe('gestos da mesa nunca perdem indicação', () => {
  const lista = [...cinco, ...['s1', 's2', 's3', 's4'].map((x) => ind(x, 'sol'))];
  const base = conferir({ arcanos: { louco: [g('um', ['a', 'b']), g('dois', ['c', 'd'])], sol: [g('três', ['s1', 's2']), g('quatro', ['s3'])] } }, lista, dados);
  it('juntar guarda o nome do primeiro e herda a promoção', () => {
    const [um, dois] = base.arcanos.louco!.grupos;
    const l = juntarGrupos({ ...base, promovidos: { [dois!.id]: 'ind9' } }, [um!.id, dois!.id]);
    expect(l.arcanos.louco!.grupos).toHaveLength(1);
    expect(l.arcanos.louco!.grupos[0]!.nome).toBe('um');
    expect(l.promovidos![um!.id]).toBe('ind9');
  });
  it('refazer uma categoria não toca nas outras nem no que veio de fora', () => {
    const movida = moverGrupos(base, [base.arcanos.sol!.grupos[0]!.id], 'louco');
    const refeita = conferir({ arcanos: { louco: [g('tudo', ['a', 'b', 'c', 'd', 'e'])] } }, cinco, dados);
    const l = trocarArcanos(movida, refeita, ['louco']);
    expect(l.arcanos.louco!.grupos.map((x) => x.nome)).toEqual(['tudo', 'três']);
    expect(problemas(l, lista)).toEqual([]);
  });
  it('mil gestos ao acaso mantêm a regra', () => {
    let s = 42;
    const r = (n: number) => (s = (s * 1103515245 + 12345) & 0x7fffffff) % n;
    let l = base;
    for (let k = 0; k < 1000; k++) {
      const grupos = Object.values(l.arcanos).flatMap((a) => a.grupos);
      const umGrupo = () => grupos[r(Math.max(1, grupos.length))]?.id ?? 'nada';
      const uns = () => lista.filter(() => r(4) === 0).map((i) => i.id).concat(r(5) ? [] : ['inventado']);
      const onde = ['louco', 'sol', 'lua'][r(3)]!;
      l = [
        () => juntarGrupos(l, [umGrupo(), umGrupo(), umGrupo()]),
        () => moverMembros(l, uns(), umGrupo()),
        () => separar(l, uns(), onde, 'novo'),
        () => moverGrupos(l, [umGrupo(), umGrupo()], onde),
        () => soltar(l, uns(), onde),
        () => editarGrupo(l, umGrupo(), { nome: r(2) ? '' : 'x' }),
      ][r(6)]!();
      expect(problemas(l, lista)).toEqual([]);
    }
  });
});
