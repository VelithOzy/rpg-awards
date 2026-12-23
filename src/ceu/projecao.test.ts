import { describe, expect, it } from 'vitest';
import { MUNDO } from '@/dados/constelacao';
import {
  type Camera, CAMERA_PADRAO, escalaDe, limitarCamera, MARGENS_PADRAO, paraMundo, paraTela, transformDoMundo,
  type Viewport, zoomInicial, zoomQueCobre,
} from './projecao';
import { mola } from './relogio';

const JANELAS: Record<string, Viewport> = {
  notebook: { largura: 1440, altura: 900 },
  ultralargo: { largura: 3440, altura: 1440 },
  celular: { largura: 390, altura: 844 },
  deitado: { largura: 780, altura: 360 },
  comMargens: { largura: 1280, altura: 720, margens: { topo: 10, base: 200, lados: 80 } },
  painelAoLado: { largura: 844, altura: 390, margens: { topo: 58, base: 34, lados: 30, direita: 350 } },
};

describe('projeção do mapa', () => {
  it.each(Object.entries(JANELAS))('com zoom 1 o mundo cabe na área útil: %s', (_, v) => {
    const m = v.margens ?? MARGENS_PADRAO;
    const a = paraTela(CAMERA_PADRAO, v, { x: 0, y: 0 });
    const b = paraTela(CAMERA_PADRAO, v, { x: MUNDO.largura, y: MUNDO.altura });
    expect(a.x).toBeGreaterThanOrEqual(m.lados - 1e-6);
    expect(a.y).toBeGreaterThanOrEqual(m.topo - 1e-6);
    expect(b.x).toBeLessThanOrEqual(v.largura - m.lados - (m.direita ?? 0) + 1e-6);
    expect(b.y).toBeLessThanOrEqual(v.altura - m.base + 1e-6);
  });

  it.each(Object.entries(JANELAS))('paraMundo desfaz paraTela: %s', (_, v) => {
    const c: Camera = { x: 1210, y: 260, zoom: 2.7 };
    const p = { x: 437.5, y: 881.25 };
    const volta = paraMundo(c, v, paraTela(c, v, p));
    expect(volta.x).toBeCloseTo(p.x, 6);
    expect(volta.y).toBeCloseTo(p.y, 6);
  });

  it('a câmera cai no meio da área útil', () => {
    const v = JANELAS.notebook!;
    expect(paraTela({ x: 300, y: 700, zoom: 4 }, v, { x: 300, y: 700 })).toEqual({ x: 720, y: (72 + 900 - 104) / 2 });
  });

  it('a transform do contêiner dá o mesmo ponto', () => {
    const v = JANELAS.celular!;
    const c: Camera = { x: 700, y: 400, zoom: 1.8 };
    const [, x, y, e] = /translate3d\((.+)px, (.+)px, 0\) scale\((.+)\)/.exec(transformDoMundo(c, v))!.map(Number);
    const p = paraTela(c, v, { x: 1430, y: 300 });
    expect(x! + 1430 * e!).toBeCloseTo(p.x, 1);
    expect(y! + 300 * e!).toBeCloseTo(p.y, 1);
  });

  it('em pé o mapa abre mais perto, sem passar de cobrir a altura', () => {
    const v = JANELAS.celular!;
    expect(zoomInicial(JANELAS.notebook!)).toBe(1);
    expect(zoomInicial(v)).toBeGreaterThan(1.5);
    expect(zoomInicial(v, 1)).toBeCloseTo(zoomQueCobre(v));
    expect(MUNDO.altura * escalaDe(v, zoomQueCobre(v))).toBeCloseTo(844 - 72 - 104);
  });

  it('janela menor que as margens não inverte a escala', () => {
    expect(escalaDe({ largura: 20, altura: 90 })).toBeGreaterThan(0);
  });

  it('limitarCamera não deixa o mundo sumir', () => {
    const v = JANELAS.notebook!;
    expect(limitarCamera({ x: 99999, y: -99999, zoom: 1 }, v, 0)).toEqual({
      x: expect.closeTo(800, 6), y: expect.closeTo(500, 6), zoom: 1,
    });
    const perto = limitarCamera({ x: 99999, y: 500, zoom: 3 }, v, 0);
    expect(paraTela(perto, v, { x: MUNDO.largura, y: 500 }).x).toBeCloseTo(1440 - 20);
    const livre: Camera = { x: 900, y: 480, zoom: 3 };
    expect(limitarCamera(livre, v)).toEqual(livre);
  });
});

describe('mola', () => {
  it('chega sem passar do alvo e não depende do tamanho do passo', () => {
    const correr = (dt: number) => {
      let x = 0, v = 0, maior = 0;
      for (let t = 0; t < 1.2 - 1e-9; t += dt) {
        [x, v] = mola(x, v, 100, 3.4, dt);
        maior = Math.max(maior, x);
      }
      return { x, maior };
    };
    const fino = correr(1 / 240), grosso = correr(1 / 20);
    expect(fino.maior).toBeLessThanOrEqual(100);
    expect(grosso.x).toBeCloseTo(fino.x, 6);
    let [x, v] = [0, 0];
    for (let i = 0; i < 300; i++) [x, v] = mola(x, v, 100, 3.4, 1 / 60);
    expect(x).toBeCloseTo(100, 3);
  });
});
