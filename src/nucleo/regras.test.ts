import { describe, expect, it } from 'vitest';
import { espelharCenas, espelharCitados, espelhar } from './regras';
import { idDaCena } from './nome';
import type { Indicado, ItemElenco } from './tipos';

const camp = (id: string, nome: string, mais: Partial<ItemElenco> = {}): ItemElenco => ({ id, tipo: 'campanha', nome, ...mais });
const MUNDO = { id: 'mundo', alvo: 'campanha' } as const;
const carta = (id: string, nome: string, ordem = 0, mais: Partial<Indicado> = {}): Indicado => ({ id, arcanoId: 'mundo', nome, ordem, ...mais });

describe('campanhas que já concorrem', () => {
  const elenco = [camp('c1', 'A Coroa de Sal', { detalhe: 'Piratas' }), camp('c2', 'Neon sobre Santos'), { id: 'p1', tipo: 'personagem', nome: 'Nix' } as ItemElenco];
  it('cada campanha do Elenco vira uma carta, com o mesmo id, e só ela', () => {
    expect(espelhar(MUNDO, elenco, [])).toEqual([
      { id: 'c1', arcanoId: 'mundo', nome: 'A Coroa de Sal', detalhe: 'Piratas', midiaId: undefined, ordem: 0 },
      { id: 'c2', arcanoId: 'mundo', nome: 'Neon sobre Santos', detalhe: undefined, midiaId: undefined, ordem: 1 },
    ]);
  });
  it('em dia, não grava nada', () => {
    const cartas = espelhar(MUNDO, elenco, []);
    expect(espelhar(MUNDO, elenco, cartas)).toEqual([]);
    // O banco não guarda campo vazio.
    expect(espelhar(MUNDO, elenco, [carta('c1', 'A Coroa de Sal', 0, { detalhe: 'Piratas' }), carta('c2', 'Neon sobre Santos', 1)])).toEqual([]);
  });
  it('mudou no Elenco, muda na carta, sem perder o lugar', () => {
    const cartas = [carta('c1', 'A Coroa de Sal', 3, { detalhe: 'Piratas' }), carta('c2', 'Neon', 1)];
    expect(espelhar(MUNDO, elenco, cartas)).toEqual([carta('c2', 'Neon sobre Santos', 1)]);
    expect(espelhar(MUNDO, elenco, cartas, false)).toHaveLength(1);
  });
  it('carta escrita à mão com o mesmo nome não ganha uma gêmea', () => {
    expect(espelhar(MUNDO, elenco, [carta('x', 'a coroa de SAL!', 4)]).map((c) => [c.id, c.ordem])).toEqual([['c2', 5]]);
  });
  it('fechada a votação, ninguém entra', () => expect(espelhar(MUNDO, elenco, [], false)).toEqual([]));
  it('os grupos concorrem do mesmo jeito, e a carta diz de qual campanha são', () => {
    const grupo = (campanhaId?: string): ItemElenco => ({ id: 'g1', tipo: 'grupo', nome: 'Os Quatro do Barril', campanhaId });
    const copas = { id: 'copas', alvo: 'grupo' } as const;
    const cartas = espelhar(copas, [...elenco, grupo('c1')], []);
    expect(cartas).toEqual([{ id: 'g1', arcanoId: 'copas', nome: 'Os Quatro do Barril', detalhe: undefined, origem: 'A Coroa de Sal', midiaId: undefined, ordem: 0 }]);
    expect(espelhar(copas, [...elenco, grupo('c1')], cartas)).toEqual([]);
    expect(espelhar(copas, [...elenco, grupo('c2')], cartas).map((c) => c.origem)).toEqual(['Neon sobre Santos']);
    expect(espelhar(MUNDO, [...elenco, grupo('c1')], []).map((c) => c.id)).toEqual(['c1', 'c2']);
  });
});

describe('nomes de cada categoria', () => {
  const elenco = ['ze', 'rosa'].map((id) => ({ id, tipo: 'npc', nome: id }) as ItemElenco);
  const cita = (arcanoId: string, ...ids: string[]) => ({ arcanoId, elencoIds: Object.fromEntries(ids.map((id) => [id, true as const])) });
  it('põe os das indicações antigas, tira os que ninguém mais indica ali e ignora quem saiu do Elenco', () => {
    expect(espelharCitados([cita('sol', 'ze', 'sumiu'), cita('sol', 'ze'), cita('lua', 'rosa'), { arcanoId: 'lua' }], elenco, { lua: { rosa: true, ze: true }, mago: { sumiu: true } }))
      .toEqual({ 'sol/ze': true, 'lua/ze': null, 'mago/sumiu': null });
  });
  it('em dia, nada a gravar', () => expect(espelharCitados([cita('sol', 'ze')], elenco, { sol: { ze: true } })).toEqual({}));
});

it('a escolha rápida mostra as cenas indicadas, antigas inclusive, e larga a que ninguém mais indica', () => {
  const elenco = [camp('c1', 'A Coroa de Sal')];
  const cena = (arcanoId: string, texto: string, campanhaId?: string) => ({ arcanoId, texto, campanhaId, motivo: 'segredo', jogadorId: 'bia' });
  const [ponte, morta] = [idDaCena('A ponte caiu', 'c1'), idDaCena('Outra', 'c1')];
  const indicacoes = [cena('torre', 'A ponte caiu', 'c1'), cena('torre', 'a PONTE caiu!', 'c1'), cena('torre', 'De campanha que saiu', 'c9'), cena('torre', 'Sem campanha'), cena('sol', 'Fulano', 'c1')];
  expect(espelharCenas(indicacoes, elenco, new Set(['torre']), { torre: { [morta]: {} } })).toEqual({ [`torre/${ponte}`]: { texto: 'A ponte caiu', campanhaId: 'c1' }, [`torre/${morta}`]: null });
  expect(espelharCenas(indicacoes, elenco, new Set(['torre']), { torre: { [ponte]: {} } })).toEqual({});
});
