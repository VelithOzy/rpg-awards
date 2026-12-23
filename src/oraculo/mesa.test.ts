import { describe, expect, it } from 'vitest';
import type { Indicado } from '@/nucleo/tipos';
import { problemas } from './conferir';
import { deixarAConferir, grupoNovo, juntar, mudarDeCategoria, porEm, repartir } from './gestos';
import { comporLocal, novasSoltas, recortar } from './ler';
import { lerLocal } from './local';
import { editarGrupo, marcarPromovido } from './mesa';
import { type Leitura, porId, ranquear } from './modelo';
import { planejar } from './promover';
import { entradaDaSemente } from './semente';

const e = entradaDaSemente();
const mapa = porId(e.indicacoes);
const l0 = lerLocal(e, 'l0', 1000);
const dados = { id: 'x', fonte: 'local' as const, em: 2000 };
const comGrupos = Object.values(l0.arcanos).filter((a) => a.grupos.filter((g) => g.membros.length > 1).length > 1);
const a0 = comGrupos[0]!, outra = comGrupos[1]!.arcanoId;
const integra = (l: Leitura, ind = e.indicacoes) => expect(problemas(l, ind)).toEqual([]);

describe('gestos da mesa', () => {
  const [g1, g2] = ranquear(a0.grupos, mapa).map((r) => r.grupo) as [typeof a0.grupos[0], typeof a0.grupos[0]];
  const depois = (l: Leitura) => l.arcanos[a0.arcanoId]!;
  it('juntar grupos inteiros guarda o nome do maior', () => {
    const l = juntar(l0, [...g2.membros, ...g1.membros], a0.arcanoId, mapa);
    integra(l);
    expect(depois(l).grupos).toHaveLength(a0.grupos.length - 1);
    expect(depois(l).grupos.find((g) => g.id === g1.id)!.membros).toHaveLength(g1.membros.length + g2.membros.length);
  });
  it('juntar pedaços faz um grupo novo', () => {
    const l = juntar(l0, [g1.membros[0]!, g2.membros[0]!], a0.arcanoId, mapa);
    integra(l);
    expect(depois(l).grupos).toHaveLength(a0.grupos.length + 1);
  });
  it('pôr em outro, separar, deixar a conferir', () => {
    const l = porEm(l0, [g2.membros[0]!], g1.id, mapa);
    integra(l);
    expect(depois(l).grupos.find((g) => g.id === g1.id)!.membros).toContain(g2.membros[0]);
    integra(grupoNovo(l, [g2.membros[0]!], a0.arcanoId, mapa));
    const c = deixarAConferir(l, g1.membros, a0.arcanoId, mapa);
    integra(c);
    expect(depois(c).aConferir).toEqual(expect.arrayContaining(g1.membros));
  });
  it('soltar no próprio grupo não muda nada', () => expect(porEm(l0, [g1.membros[0]!], g1.id, mapa)).toBe(l0));
  it('mudar de categoria: grupo inteiro vai com nome, pedaço vira grupo, solta continua solta', () => {
    const base = deixarAConferir(l0, [g2.membros[0]!], a0.arcanoId, mapa);
    const inteiro = mudarDeCategoria(base, g1.membros, outra, mapa);
    integra(inteiro);
    expect(inteiro.arcanos[outra]!.grupos.some((g) => g.id === g1.id && g.nome === g1.nome)).toBe(true);
    const mista = mudarDeCategoria(base, [g1.membros[0]!, g2.membros[0]!], outra, mapa);
    integra(mista);
    expect(mista.arcanos[outra]!.aConferir).toContain(g2.membros[0]);
    expect(mista.arcanos[outra]!.grupos.some((g) => g.membros.length === 1 && g.membros[0] === g1.membros[0])).toBe(true);
  });
  it('separa inteiros de avulsos', () => {
    const r = repartir(l0, [...g1.membros, g2.membros[0]!]);
    expect(r.inteiros.map((g) => g.id)).toEqual([g1.id]);
    expect(r.avulsos).toEqual([g2.membros[0]]);
  });
});

describe('ler por partes', () => {
  const g = ranquear(a0.grupos, mapa)[0]!.grupo;
  const arrumada = editarGrupo(l0, g.id, { nome: 'Nome do mestre' });
  const base = mapa.get(g.membros[0]!)!;
  const nova = { ...base, id: 'nova1', em: 5000, editadaEm: undefined };
  const estranha = { ...base, id: 'nova2', em: 5001, editadaEm: undefined, texto: 'zxqv wplk jhgt', quem: undefined, motivo: undefined, elencoIds: undefined };
  const tudo = { ...e, indicacoes: [...e.indicacoes, nova, estranha] };
  it('só as novas: entra no grupo renomeado e não mexe no resto', () => {
    expect(recortar({ tipo: 'novas' }, tudo, comporLocal({ tipo: 'novas' }, e, arrumada, dados)).indicacoes).toHaveLength(0);
    const antes = structuredClone(arrumada);
    antes.arcanos[a0.arcanoId]!.aConferir.push('nova1', 'nova2');
    expect(novasSoltas(antes, tudo.indicacoes).map((i) => i.id)).toEqual(['nova1', 'nova2']);
    const l = comporLocal({ tipo: 'novas' }, tudo, antes, dados);
    integra(l, tudo.indicacoes);
    expect(l.id).toBe('l0');
    const dele = l.arcanos[a0.arcanoId]!.grupos.find((x) => x.nome === 'Nome do mestre')!;
    expect(dele.membros).toEqual([...g.membros, 'nova1']);
    for (const [id, a] of Object.entries(arrumada.arcanos)) if (id !== a0.arcanoId) expect(l.arcanos[id]).toEqual(a);
    expect(novasSoltas(l, tudo.indicacoes)).toHaveLength(0);
  });
  it('uma categoria: refaz só ela', () => {
    const l = comporLocal({ tipo: 'categoria', arcanoId: a0.arcanoId }, e, arrumada, dados);
    integra(l);
    expect(l.arcanos[a0.arcanoId]!.grupos.some((x) => x.nome === 'Nome do mestre')).toBe(false);
    expect(l.arcanos[outra]).toEqual(arrumada.arcanos[outra]);
  });
  it('uma categoria: o que o mestre levou para outra fica onde está', () => {
    const levada = mudarDeCategoria(arrumada, g.membros, outra, mapa);
    const l = comporLocal({ tipo: 'categoria', arcanoId: a0.arcanoId }, e, levada, dados);
    integra(l);
    expect(l.arcanos[outra]!.grupos.some((x) => x.nome === 'Nome do mestre')).toBe(true);
  });
});

describe('promover', () => {
  const grupos = ranquear(a0.grupos, mapa).map((r) => r.grupo);
  const alvo = e.arcanos.find((a) => a.id === a0.arcanoId)!.alvo;
  const carta = (id: string, nome: string): Indicado => ({ id, arcanoId: a0.arcanoId, nome, ordem: 0 });
  it('cria, e na segunda vez já está feito', () => {
    expect(planejar(grupos, [], undefined, mapa, alvo, e.elenco).every((p) => p.acao === 'criar')).toBe(true);
    const l = marcarPromovido(l0, grupos[0]!.id, 'c1');
    const p = planejar(grupos, [carta('c1', 'Outro nome qualquer')], l.promovidos, mapa, alvo, e.elenco);
    expect(p[0]).toMatchObject({ acao: 'feito', indicado: { id: 'c1' } });
  });
  it('carta igual feita à mão é ligada uma vez só', () => {
    const p = planejar([grupos[0]!, { ...grupos[0]!, id: 'clone' }], [carta('c1', grupos[0]!.nome)], undefined, mapa, alvo, e.elenco);
    expect(p.map((x) => x.acao)).toEqual(['ligar', 'criar']);
  });
  it('carta apagada deixa promover de novo', () => {
    expect(planejar(grupos, [], { [grupos[0]!.id]: 'sumiu' }, mapa, alvo, e.elenco)[0]!.acao).toBe('criar');
  });
});
