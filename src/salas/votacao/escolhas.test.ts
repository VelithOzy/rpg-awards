import { describe, expect, it } from 'vitest';
import { acoesDaCarta, avisoDaMesa, conferirRascunho, depoisDaFalha, inverter, podar, proximoVazio, sentar, tirar } from './escolhas';

const mesa = (...ids: string[]) => ids.map((id) => ({ id }));
const [A, B, C] = ['a', 'b', 'c'];
const tres = mesa(A, B, C);

describe('sentar', () => {
  it('ocupa o vazio e troca o ocupado', () => {
    expect(sentar({}, 'primeira', A)).toEqual({ primeira: A });
    expect(sentar({ primeira: A }, 'segunda', B)).toEqual({ primeira: A, segunda: B });
    expect(sentar({ primeira: A, segunda: B }, 'primeira', C)).toEqual({ primeira: C, segunda: B });
  });
  it('move ou inverte a carta que já estava sentada, e nunca duplica', () => {
    expect(sentar({ primeira: A }, 'segunda', A)).toEqual({ segunda: A });
    expect(sentar({ primeira: A, segunda: B }, 'segunda', A)).toEqual({ primeira: B, segunda: A });
    expect(sentar({ primeira: A, segunda: B }, 'primeira', B)).toEqual({ primeira: B, segunda: A });
    const ja = { primeira: A, segunda: B };
    expect(sentar(ja, 'primeira', A)).toBe(ja);
  });
  it('inverte e tira', () => {
    expect(inverter({ primeira: A })).toEqual({ segunda: A });
    expect(tirar({ primeira: A, segunda: B }, 'primeira')).toEqual({ segunda: B });
    expect(tirar({ primeira: A }, 'primeira')).toEqual({});
  });
  it('o próximo assento é o primeiro vazio, até quantas a categoria pede', () => {
    expect(proximoVazio({}, 2)).toBe('primeira');
    expect(proximoVazio({ segunda: B }, 2)).toBe('primeira');
    expect(proximoVazio({ primeira: A }, 2)).toBe('segunda');
    expect(proximoVazio({ primeira: A }, 1)).toBeNull();
    expect(proximoVazio({}, 0)).toBeNull();
  });
});

describe('ações da carta à frente', () => {
  const ler = (a: Parameters<typeof acoesDaCarta>[0], id: string, pedidas = 2) => acoesDaCarta(a, id, pedidas).map((x) => x.tipo + (x.principal ? '!' : ''));
  it('a principal é o próximo assento vazio', () => {
    expect(ler({}, A)).toEqual(['por!', 'por']);
    expect(ler({ primeira: A }, B)).toEqual(['trocar', 'por!']);
    expect(ler({ primeira: A, segunda: B }, C)).toEqual(['trocar', 'trocar']);
  });
  it('carta sentada sai, passa ou inverte', () => {
    expect(ler({ primeira: A }, A)).toEqual(['tirar', 'passar']);
    expect(ler({ primeira: A, segunda: B }, B)).toEqual(['inverter', 'tirar']);
  });
  it('categoria de uma carta só tem um assento', () => {
    expect(ler({}, A, 1)).toEqual(['por!']);
  });
});

describe('quando a mesa muda', () => {
  it('poda o que sumiu; com uma carta só, ela fica na 1ª', () => {
    expect(podar({ primeira: A, segunda: B }, mesa(B, C))).toEqual({ segunda: B });
    expect(podar({ primeira: A, segunda: B }, mesa(B))).toEqual({ primeira: B });
    expect(podar({ primeira: A, segunda: A }, tres)).toEqual({ primeira: A });
    expect(podar(undefined, tres)).toEqual({});
  });
  it('rascunho igual ao voto, ou com carta que sumiu, é descartado', () => {
    const voto = { primeira: A, segunda: B };
    expect(conferirRascunho({ primeira: A, segunda: B }, voto, tres)).toBeNull();
    expect(conferirRascunho({ primeira: B, segunda: A }, voto, tres)).toEqual({ primeira: B, segunda: A });
    expect(conferirRascunho({ primeira: A, segunda: 'x' }, voto, tres)).toBeNull();
    expect(conferirRascunho({ primeira: 'x' }, undefined, tres)).toBeNull();
    expect(conferirRascunho({}, voto, tres)).toEqual({});
  });
  it('sem voto para voltar, fica a escolha que sobrou', () => {
    expect(conferirRascunho({ primeira: A, segunda: 'x' }, undefined, tres)).toEqual({ primeira: A });
  });
  it('avisa só quando o voto ficou pela metade', () => {
    expect(avisoDaMesa(undefined, tres)).toBeNull();
    expect(avisoDaMesa({ primeira: A, segunda: B }, tres)).toBeNull();
    expect(avisoDaMesa({ primeira: A }, mesa(A))).toBeNull();
    expect(avisoDaMesa({ primeira: A }, tres)).toMatch(/Escolha a 2ª/);
    expect(avisoDaMesa({ primeira: A, segunda: 'x' }, tres)).toMatch(/2ª escolha saiu/);
    expect(avisoDaMesa({ primeira: 'x', segunda: B }, tres)).toMatch(/1ª escolha saiu/);
    expect(avisoDaMesa({ primeira: 'x', segunda: 'y' }, tres)).toMatch(/de novo/);
  });
});

it('conexão caída no meio não promete que o voto anterior ficou', () => {
  expect(depoisDaFalha('conexao-caiu', true)).toBe('A troca ainda está a caminho.');
  expect(depoisDaFalha('permission_denied', true)).toBe('O voto anterior continua valendo.');
  expect(depoisDaFalha(undefined, false)).toBe('A sua escolha continua aqui.');
});
