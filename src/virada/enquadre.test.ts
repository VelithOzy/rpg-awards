import { afterEach, expect, it } from 'vitest';
import { ceu, useCeu } from '@/ceu/contrato';
import { enquadrar, medirTela, type Posse, telaDoAto, tomarOCeu } from './enquadre';

let posse: Posse | null = null;
afterEach(() => {
  posse?.soltar(true);
  posse = null;
  ceu.acalmar();
});

it('enquanto toca, o céu é dela; ao soltar, vale o último pedido das salas', () => {
  ceu.ajustar({ veu: 0.5 });
  posse = tomarOCeu();
  ceu.ajustar({ veu: 0.3 });
  ceu.mirar(100, 200, 2);
  expect(useCeu.getState().veu).toBe(0);
  expect(useCeu.getState().camera).toEqual(enquadrar().ceu.camera);
  posse.soltar(false);
  expect(useCeu.getState()).toMatchObject({ veu: 0.3, camera: { x: 100, y: 200, zoom: 2 } });
});
it('um pedido igual ao que ela já usa também conta: quem selou no último segundo não deixa o céu agitado', () => {
  ceu.ajustar({ energia: 0.9, caminho: { para: 'lobo', quanto: 0.8 } });
  posse = tomarOCeu();
  ceu.ajustar({ energia: 0.15, caminho: null });
  posse.soltar(false);
  expect(useCeu.getState()).toMatchObject({ energia: 0.15, caminho: null });
});
it('sem pedido nenhum, a sala volta como estava', () => {
  ceu.ajustar({ veu: 0.62, astroEm: { x: 0.1, y: 0.1 } });
  ceu.mirar(300, 300, 3);
  posse = tomarOCeu();
  posse.hora('noite');
  expect(useCeu.getState().horaForcada).toBe('noite');
  posse.soltar(true);
  expect(useCeu.getState()).toMatchObject({ veu: 0.62, horaForcada: null, camera: { x: 300, y: 300, zoom: 3 }, astroEm: { x: 0.1, y: 0.1 } });
});
it('o enquadre só se refaz quando a janela muda, e a tela do ato vale só em cena', () => {
  const de = enquadrar(1366, 768);
  expect(enquadrar(1366, 768)).toBe(de);
  expect(enquadrar(360, 800)).not.toEqual(de);
  medirTela(360, 800, 1.5);
  expect(telaDoAto()).toEqual({ largura: 360, altura: 800, dpr: 1.5 });
  medirTela(0, 0, 1);
  expect(telaDoAto()).toMatchObject({ largura: innerWidth, altura: innerHeight });
});
