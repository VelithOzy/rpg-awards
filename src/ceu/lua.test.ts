import { describe, expect, it } from 'vitest';
import { faseDaLua, MES_SINODICO } from './lua';

const em = (iso: string) => faseDaLua(Date.parse(iso));
/** Distância em horas entre a idade achada e a esperada, dando a volta no mês. */
const horas = (idade: number, esperada: number) => {
  const d = Math.abs(idade - esperada) % MES_SINODICO;
  return Math.min(d, MES_SINODICO - d) * 24;
};

describe('a fase da lua sem rede', () => {
  // Instantes de almanaque, em tempo universal.
  it.each(['2000-01-06T18:14Z', '2017-08-21T18:30Z', '2024-04-08T18:21Z', '2024-10-02T18:49Z'])('nova em %s', (t) => {
    const f = em(t);
    expect(horas(f.idade, 0)).toBeLessThan(1.5);
    expect(f.iluminada).toBeLessThan(0.001);
    expect(f.nome).toBe('lua nova');
  });
  it.each(['2000-01-21T04:40Z', '2018-07-27T20:20Z', '2024-04-23T23:49Z', '2024-08-19T18:26Z'])('cheia em %s', (t) => {
    const f = em(t);
    expect(horas(f.idade, MES_SINODICO / 2)).toBeLessThan(1.5);
    expect(f.iluminada).toBeGreaterThan(0.999);
    expect(f.nome).toBe('lua cheia');
  });
  it('os quartos têm meio disco, cada um do seu lado do mês', () => {
    const cresce = em('2024-04-15T19:13Z'), mingua = em('2024-05-01T11:27Z');
    expect(cresce.iluminada).toBeCloseTo(0.5, 1);
    expect(mingua.iluminada).toBeCloseTo(0.5, 1);
    expect([cresce.crescente, mingua.crescente]).toEqual([true, false]);
    expect([cresce.nome, mingua.nome]).toEqual(['quarto crescente', 'quarto minguante']);
  });
  it('entre as fases principais o nome diz se cresce ou mingua', () => {
    expect(['2024-04-11T12:00Z', '2024-04-19T12:00Z', '2024-04-27T12:00Z', '2024-05-05T12:00Z'].map((t) => em(t).nome))
      .toEqual(['lua crescente', 'crescente gibosa', 'minguante gibosa', 'lua minguante']);
  });
  it('anda sempre para a frente, também antes de 2000', () => {
    let antes = faseDaLua(Date.parse('1990-01-01T00:00Z')).idade;
    for (let d = 1; d < 90; d++) {
      const { idade } = faseDaLua(Date.parse('1990-01-01T00:00Z') + d * 86400000);
      const passo = (idade - antes + MES_SINODICO) % MES_SINODICO;
      expect(passo).toBeGreaterThan(0.8);
      expect(passo).toBeLessThan(1.25);
      antes = idade;
    }
  });
});
