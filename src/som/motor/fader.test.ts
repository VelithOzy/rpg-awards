import { describe, expect, it } from 'vitest';
import { Fader } from './fader';

const param = () => {
  const pontos: [number, number][] = [];
  const p = {
    value: 0,
    cancelScheduledValues: (t: number) => void pontos.splice(0, pontos.length, ...pontos.filter(([, em]) => em < t)),
    setValueAtTime: (v: number, t: number) => void pontos.push([v, t]),
    linearRampToValueAtTime: (v: number, t: number) => void pontos.push([v, t]),
  };
  return { p: p as unknown as AudioParam, pontos };
};

describe('Fader', () => {
  it('cruza duas músicas sem buraco no meio', () => {
    const entra = new Fader(param().p, 0);
    const sai = new Fader(param().p, 1);
    entra.ir(1, 0, 4);
    sai.ir(0, 0, 4);
    for (let t = 0; t <= 4; t += 0.25) {
      const energia = entra.valorEm(t) ** 2 + sai.valorEm(t) ** 2;
      expect(energia).toBeGreaterThan(0.95);
      expect(energia).toBeLessThan(1.7);
    }
  });
  it('muda de ideia no meio sem salto', () => {
    const { p, pontos } = param();
    const f = new Fader(p, 0);
    f.ir(1, 0, 4);
    const antes = f.valorEm(1.3);
    f.ir(0, 1.3, 2);
    expect(f.valorEm(1.3)).toBeCloseTo(antes, 5);
    expect(pontos.at(-1)).toEqual([0, 3.3]);
    for (let i = 1; i < pontos.length; i++) expect(pontos[i]![1]).toBeGreaterThanOrEqual(pontos[i - 1]![1]);
  });
});
