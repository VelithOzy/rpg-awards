import { expect, it } from 'vitest';
import { aproximar, type Corte, deslocar, FOLGA, PROPORCAO, recorte, ZOOM_MAXIMO } from './imagem';

const [L, A] = [1600, 900];
const meio: Corte = { x: 0.5, y: 0.5, zoom: 1 };
const dentro = (c: Corte) => {
  const r = recorte(L, A, c);
  return r.sx >= -1e-6 && r.sy >= -FOLGA * r.h - 1e-6 && r.sx + r.w <= L + 1e-6 && r.sy + r.h <= A + 1e-6 && Math.abs(r.w / r.h - PROPORCAO) < 1e-9;
};

it('o recorte tem a forma da janela e só sai da imagem por cima, até a folga', () => {
  expect(dentro({ x: -3, y: 9, zoom: 1 })).toBe(true);
  expect(dentro({ x: 1, y: 0, zoom: 3 })).toBe(true);
  expect(recorte(L, A, meio).h).toBe(A);
  expect(recorte(L, A, { x: 0.5, y: -9, zoom: 2 }).sy).toBeCloseTo(-FOLGA * (A / 2), 6);
  expect(recorte(L, A, { x: 0.5, y: 9, zoom: 2 }).sy).toBeCloseTo(A / 2, 6);
});

it('aproximar mantém no lugar o ponto sob o dedo', () => {
  const c = aproximar(L, A, meio, 2);
  const alvo = (x: Corte, px: number, py: number) => { const r = recorte(L, A, x); return [r.sx + r.w * px, r.sy + r.h * py]; };
  const antes = alvo(c, 0.7, 0.4), depois = alvo(aproximar(L, A, c, 1.5, 0.7, 0.4), 0.7, 0.4);
  expect(depois[0]).toBeCloseTo(antes[0]!, 6);
  expect(depois[1]).toBeCloseTo(antes[1]!, 6);
  expect(aproximar(L, A, meio, 99).zoom).toBe(ZOOM_MAXIMO);
  expect(aproximar(L, A, meio, 0.1).zoom).toBe(1);
});

it('arrastar leva a imagem junto e para na borda', () => {
  const c = deslocar(L, A, meio, 0.25, 0);
  expect(recorte(L, A, c).sx).toBeCloseTo(recorte(L, A, meio).sx - recorte(L, A, meio).w * 0.25, 6);
  // Solto na borda, o próximo arrasto responde na hora, sem sobra acumulada.
  const borda = deslocar(L, A, meio, 50, 0);
  expect(recorte(L, A, borda).sx).toBeCloseTo(0, 6);
  expect(recorte(L, A, deslocar(L, A, borda, -0.1, 0)).sx).toBeGreaterThan(1);
});
