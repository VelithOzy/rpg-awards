import { describe, expect, it } from 'vitest';
import { novasDesde, problemas } from './conferir';
import { encaixarLocal, lerLocal } from './local';
import { pessoasDe, porId, ranquear } from './modelo';
import { buscar, entradaDaSemente } from './semente';

const e = entradaDaSemente();
const l = lerLocal(e, 'l', 1);
const grupoDe = (id: string) => Object.values(l.arcanos).flatMap((a) => a.grupos).find((g) => g.membros.includes(id));
const juntas = (...trechos: string[]) => new Set(trechos.map((t) => grupoDe(buscar(e, t))?.id)).size === 1;

describe('agrupamento local na semente bagunçada', () => {
  it('cumpre a regra e dá sempre o mesmo resultado', () => {
    expect(problemas(l, e.indicacoes)).toEqual([]);
    const forma = (x: typeof l) => Object.values(x.arcanos).map((a) => a.grupos.map((g) => [g.nome, g.membros]));
    expect(forma(lerLocal(e, 'l2', 2))).toEqual(forma(l));
  });
  it('junta a mesma coisa dita de jeitos diferentes', () => {
    expect(juntas('As galinhas da Nix', 'soltar 40 galinhas', 'minhas galinhas', '40 galinhas amaldiçoadas')).toBe(true);
    expect(juntas('GROMO', 'Gromo segurando o portão', 'Grommo no portão')).toBe(true);
    expect(juntas('Dona Neide do Pastel', 'NEIDE')).toBe(true);
    expect(juntas('Ferraz e Pipoca, pais', 'Pipoca + Ferraz')).toBe(true);
    expect(juntas('A enfermeira que não pisca', 'Irmã Celeste')).toBe(true);
    expect(juntas('o Dr. Brandão', 'Dr. Aurélio Brandão')).toBe(true);
  });
  it('não junta cenas diferentes do mesmo personagem', () => {
    expect(juntas('pipoca se jogando de catapulta', 'hackear a torre')).toBe(false);
    expect(juntas('Corvina Salgueiro', 'mae 9')).toBe(false);
    expect(juntas('Tonho conversando com a geladeira', 'pipoca x escada')).toBe(false);
  });
  it('o que não diz nada fica a conferir', () => {
    expect(l.arcanos.julgamento!.aConferir).toEqual([buscar(e, 'asdfgh')]);
  });
  it('o ranking conta pessoas, não indicações', () => {
    const topo = ranquear(l.arcanos.morte!.grupos, porId(e.indicacoes))[0]!;
    expect(topo.grupo.nome).toMatch(/Gromo/);
    expect(topo.pessoas).toHaveLength(5);
    const dobrada = [...e.indicacoes, { ...e.indicacoes[0]!, id: 'copia' }];
    expect(pessoasDe([e.indicacoes[0]!.id, 'copia'], porId(dobrada))).toHaveLength(1);
  });
  it('encaixa as novas nos grupos que já existem', () => {
    const novas = [
      { id: 'n1', arcanoId: 'louco', jogadorId: 'dudu', texto: 'as galinhas no convés', campanhaId: 'camp-sal', em: 5 },
      { id: 'n2', arcanoId: 'louco', jogadorId: 'dudu', texto: 'vender o mesmo mapa três vezes', em: 5 },
    ];
    const e2 = { ...e, indicacoes: [...e.indicacoes, ...novas] };
    const f = encaixarLocal(l, e2, novas);
    const galinhas = grupoDe(buscar(e, 'As galinhas da Nix'))!;
    expect(f.arcanos.louco!.grupos.find((g) => g.id === galinhas.id)!.membros).toContain('n1');
    expect(f.arcanos.louco!.grupos.at(-1)!.membros).toEqual(['n2']);
    expect(f.arcanos.sol).toEqual(l.arcanos.sol);
    expect(problemas(f, e2.indicacoes)).toEqual([]);
    expect(novasDesde(f, e2.indicacoes)).toEqual([]);
  });
});
