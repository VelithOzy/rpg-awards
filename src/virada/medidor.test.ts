import { expect, it } from 'vitest';
import { criarMedidor } from './medidor';

const andar = (m: ReturnType<typeof criarMedidor>, ms: number, quantos: number, tela = 2, folego: 0 | 1 | 2 = 2, nivel = 0) => {
  let saida = { dpr: 0, leve: false };
  for (let i = 0; i < quantos; i++) saida = m.andar(ms, tela, folego, nivel);
  return saida;
};

it('num aparelho em dia, a tela fica na densidade dela', () => {
  expect(andar(criarMedidor(), 16.7, 600)).toEqual({ dpr: 2, leve: false });
  expect(andar(criarMedidor(), 8.3, 600, 1)).toEqual({ dpr: 1, leve: false });
});

it('um tranco sozinho não muda nada', () => {
  const m = criarMedidor();
  andar(m, 16.7, 20);
  andar(m, 180, 1);
  expect(andar(m, 16.7, 100)).toEqual({ dpr: 2, leve: false });
});

it('desce enquanto descer adianta, um degrau por janela', () => {
  const m = criarMedidor();
  expect(andar(m, 60, 24)).toEqual({ dpr: 1.5, leve: false });
  expect(andar(m, 40, 24)).toEqual({ dpr: 1.25, leve: true });
  expect(andar(m, 16.7, 200)).toEqual({ dpr: 1.25, leve: true });
});

it('na densidade 1, pula os degraus que não mudariam nada', () => {
  expect(andar(criarMedidor(), 40, 24, 1)).toEqual({ dpr: 1, leve: true });
});

it('trinta quadros por gosto do navegador não estragam a imagem até o fim', () => {
  expect(andar(criarMedidor(), 33.3, 600)).toEqual({ dpr: 1.5, leve: false });
});

it('parte do fôlego do aparelho e do que o céu já mediu', () => {
  expect(andar(criarMedidor(), 16.7, 1, 3, 1)).toEqual({ dpr: 1.5, leve: false });
  expect(andar(criarMedidor(), 16.7, 1, 3, 0)).toEqual({ dpr: 1, leve: true });
  expect(andar(criarMedidor(), 16.7, 1, 2, 2, 2)).toEqual({ dpr: 1, leve: true });
});
