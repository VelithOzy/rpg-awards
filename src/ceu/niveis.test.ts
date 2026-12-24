import { afterEach, expect, it } from 'vitest';
import { guardarNivel, lembrarNivel, nivelPara, palpiteDaPlaca, ULTIMO } from './niveis';

afterEach(() => localStorage.clear());

it('o nome da placa só rebaixa as que se sabe serem fracas', () => {
  const de = (n: string) => palpiteDaPlaca(`ANGLE (${n} Direct3D11 vs_5_0 ps_5_0, D3D11)`);
  expect(de('NVIDIA, NVIDIA GeForce RTX 3050')).toBe(0);
  expect(de('AMD, AMD Radeon RX 6600')).toBe(0);
  expect(de('Intel, Intel(R) Iris(R) Xe Graphics')).toBe(0);
  expect(de('Intel, Intel(R) UHD Graphics 620')).toBe(1);
  expect(de('Intel, Intel(R) UHD Graphics')).toBe(1);
  expect(de('Intel, Intel(R) HD Graphics 520')).toBe(1);
  expect(de('Intel, Intel(R) HD Graphics 4000')).toBe(2);
  expect(de('Intel, Intel(R) HD Graphics')).toBe(2);
  expect(palpiteDaPlaca('Apple GPU')).toBe(0);
  expect(palpiteDaPlaca('Adreno (TM) 740')).toBe(0);
  expect(palpiteDaPlaca('Adreno (TM) 610')).toBe(2);
  expect(palpiteDaPlaca('Adreno (TM) 308')).toBe(3);
  expect(palpiteDaPlaca('Mali-G52 MC2')).toBe(2);
  expect(palpiteDaPlaca('Mali-T830')).toBe(3);
});

it('a medição escolhe o melhor nível que cabe em 60 quadros por segundo', () => {
  expect(nivelPara(0.3, 1920, 1080, 1)).toBe(0);
  expect(nivelPara(0.3, 3840, 2160, 1)).toBe(0);
  const degraus = [5, 9, 14, 20, 60].map((ms) => nivelPara(ms, 1366, 768, 1));
  expect(degraus).toEqual([0, 1, 2, 3, ULTIMO]);
  // Tela maior, a mesma placa: mais leve.
  expect(nivelPara(5, 1920, 1080, 1)).toBeGreaterThan(0);
});

it('lembra o nível só para a mesma placa, e desconfia do que está guardado', () => {
  guardarNivel('a', 3);
  expect(lembrarNivel('a')).toBe(3);
  expect(lembrarNivel('b')).toBeNull();
  localStorage.setItem('rpga:ceu', '{"placa":"a","nivel":9}');
  expect(lembrarNivel('a')).toBeNull();
  localStorage.setItem('rpga:ceu', 'lixo');
  expect(lembrarNivel('a')).toBeNull();
});
