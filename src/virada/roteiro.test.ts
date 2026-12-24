import { expect, it } from 'vitest';
import { FASES } from '@/nucleo/tipos';
import { escreverRoteiro, marcasDe } from './roteiro';

it('toda virada tem golpe no zero, marcas em ordem e não passa de vinte segundos', () => {
  for (let i = 1; i < FASES.length; i++) {
    const r = escreverRoteiro(FASES[i - 1]!, FASES[i]!);
    expect(r.marcas[0]).toMatchObject({ tipo: 'impacto', em: 0 });
    expect(r.marcas.map((m) => m.em)).toEqual(r.marcas.map((m) => m.em).sort((a, b) => a - b));
    expect(r.titulo).toBeLessThan(r.texto);
    expect(r.botao).toBeLessThan(16);
    expect(r.fim).toBeLessThan(24);
    expect(r.musica).toBeLessThan(r.fim);
  }
});

it('as vinte e três estrelas acendem da cauda ao olho, e o olho cai na primeira nota do título', () => {
  const r = escreverRoteiro('vespera', 'indicacoes');
  const e = marcasDe(r, 'estrela');
  expect(e.map((m) => m.n)).toEqual(Array.from({ length: 23 }, (_, i) => i));
  expect(e.at(-1)!.em).toBeCloseTo(r.titulo, 5);
});

it('desfazer uma fase é curto', () => {
  const r = escreverRoteiro('votacao', 'montagem');
  expect(r.ato).toBe('voltar');
  expect(r.botao).toBeLessThan(7);
});
