import { describe, expect, it } from 'vitest';
import { anguloDaRoda, BATIDAS, batidaEm, EMBARALHOU, iniciosDe, type Mesa, type Pose, posesDaRevelacao, posesDoSuspense, posesDosIndicados, RODA } from './poses';

const MESAS: Mesa[] = [{ w: 1920, h: 1080, emPe: false, n: 5 }, { w: 390, h: 844, emPe: true, n: 5 }];
const lista = Array.from({ length: 5 }, () => ({ nome: 'O canhão de Pipoca', detalhe: 'Sem mira.' }));
/** A carta nunca salta: em 1/60 s anda no máximo uma fração do palco. */
function semSaltos(f: (t: number) => Pose, ate: number, m: Mesa) {
  let a = f(0);
  let pior = 0;
  for (let t = 1 / 60; t < ate; t += 1 / 60) {
    const b = f(t);
    expect(Object.values(b).every((v) => v === undefined || Number.isFinite(v))).toBe(true);
    // Apagada, pode mudar de lugar à vontade.
    if (Math.max(a.luz, b.luz) > 0.02) pior = Math.max(pior, Math.hypot(b.x - a.x, b.y - a.y) / Math.hypot(m.w, m.h));
    a = b;
  }
  return pior;
}

describe('coreografia das cartas', () => {
  for (const m of MESAS) {
    it(`não salta em ${m.w}x${m.h}`, () => {
      const inicios = iniciosDe(lista);
      for (let i = 0; i < m.n; i++) {
        expect(semSaltos((t) => posesDosIndicados(t, i, inicios, m), 40, m)).toBeLessThan(0.05);
        expect(semSaltos((t) => posesDoSuspense(t, i, m), 90, m)).toBeLessThan(0.04);
        expect(semSaltos((t) => posesDaRevelacao(t, i, { vence: i === 2, ordem: i > 2 ? i - 1 : i === 2 ? 0 : i, quantas: 1, comPlacar: false }, m), 12, m)).toBeLessThan(0.04);
      }
    });
  }
  it('sustenta o suspense: a roda gira e o coração bate por meia hora', () => {
    for (let t = 1; t < 1800; t += 7) expect(anguloDaRoda(t + 1) - anguloDaRoda(t)).toBeGreaterThan(0.2);
    for (let i = 1; i < BATIDAS.length; i++) expect(BATIDAS[i]! - BATIDAS[i - 1]!).toBeGreaterThan(1 / 3);
    expect(batidaEm(BATIDAS[10]! + 0.01)).toBe(10);
    expect(RODA).toBeGreaterThan(EMBARALHOU);
  });
});
