import { describe, expect, it } from 'vitest';
import { idDe, lerRoteiro, montar, mover, ordenar, posicaoDe, proximoDepois, ROTEIRO_VAZIO } from './roteiro';

const ordem = ['mago', 'lua', 'torre'];
const ids = (p: { id: string }[]) => p.map((x) => x.id);

describe('roteiro guardado', () => {
  it('aceita o que veio pela metade e não quebra com lixo', () => {
    expect(lerRoteiro('{"ordem":["mago"]}')).toEqual({ ordem: ['mago'], pulados: [], intervalos: [], em: 0 });
    expect(lerRoteiro('{"ordem":3,"intervalos":[null,{"id":"i","depois":"abertura"}]}', 7)).toEqual({ ordem: [], pulados: [], intervalos: [{ id: 'i', depois: 'abertura' }], em: 7 });
    expect([lerRoteiro(null), lerRoteiro('{')]).toEqual([null, null]);
  });
});

describe('roteiro da cerimônia', () => {
  it('abre, passa pelas quatro cenas de cada categoria e termina no final', () => {
    const p = montar(ordem, ROTEIRO_VAZIO);
    expect(p).toHaveLength(2 + 3 * 4 + 1);
    expect(ids(p).slice(0, 4)).toEqual(['antessala', 'abertura', 'mago:arcano', 'mago:indicados']);
    expect(p.at(-1)!.cena.tipo).toBe('final');
  });
  it('tira as puladas e as sem indicados, mas guarda o intervalo pendurado nelas', () => {
    const p = montar(ordem, { ...ROTEIRO_VAZIO, pulados: ['lua'], intervalos: [{ id: 'i1', depois: 'lua:revelacao', mensagem: 'Água' }] }, ['torre']);
    expect(ids(p)).toEqual(['antessala', 'abertura', 'mago:arcano', 'mago:indicados', 'mago:suspense', 'mago:revelacao', 'i1', 'final']);
  });
  it('acha a posição pela cena e desempata intervalos iguais pelo palpite', () => {
    const p = montar(ordem, { ...ROTEIRO_VAZIO, intervalos: [{ id: 'i1', depois: 'mago:revelacao' }, { id: 'i2', depois: 'lua:revelacao' }] });
    expect(p[posicaoDe(p, { tipo: 'suspense', arcanoId: 'lua' })]!.id).toBe('lua:suspense');
    expect(p[posicaoDe(p, { tipo: 'intervalo' }, {}, 'i2')]!.id).toBe('i2');
    expect(posicaoDe(p, undefined)).toBe(0);
  });
  it('sem palpite, o intervalo repetido é o que vem depois da última carta revelada', () => {
    const p = montar(ordem, { ...ROTEIRO_VAZIO, intervalos: [{ id: 'i1', depois: 'mago:revelacao' }, { id: 'i2', depois: 'lua:revelacao' }] });
    const cena = { tipo: 'intervalo' } as const;
    const seguinte = (revelados: Record<string, unknown>) => proximoDepois(p, posicaoDe(p, cena, revelados), cena, ordem, revelados)!.id;
    expect(seguinte({ mago: {} })).toBe('lua:arcano');
    expect(seguinte({ mago: {}, lua: {} })).toBe('torre:arcano');
  });
  it('um intervalo criado em outro aparelho não pula para o final', () => {
    const p = montar(ordem, ROTEIRO_VAZIO);
    const cena = { tipo: 'intervalo', mensagem: 'Água' } as const;
    expect(proximoDepois(p, posicaoDe(p, cena, { mago: {} }), cena, ordem, { mago: {} })!.id).toBe('lua:arcano');
    expect(proximoDepois(p, -1, cena, ordem, { mago: {}, lua: {}, torre: {} })!.id).toBe('final');
  });
  it('segue para a categoria seguinte quando a atual foi pulada no meio', () => {
    const p = montar(ordem, { ...ROTEIRO_VAZIO, pulados: ['lua'] });
    const cena = { tipo: 'indicados', arcanoId: 'lua' } as const;
    expect(proximoDepois(p, posicaoDe(p, cena), cena, ordem)!.id).toBe(idDe('torre', 'arcano'));
  });
  it('conserva a ordem guardada e encaixa categoria nova no lugar padrão', () => {
    expect(ordenar(['torre', 'mago', 'sumiu'], ['mago', 'lua', 'torre'], ['mago', 'lua', 'torre'])).toEqual(['torre', 'mago', 'lua']);
    expect(ordenar([], ['torre', 'mago'], ['mago', 'lua', 'torre'])).toEqual(['mago', 'torre']);
    expect(mover(ordem, 'mago', -1)).toEqual(ordem);
    expect(mover(ordem, 'mago', 1)).toEqual(['lua', 'mago', 'torre']);
  });
});
