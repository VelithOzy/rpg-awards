import { describe, expect, it } from 'vitest';
import { criarSorteio } from '../musica/sorteio';
import { hz } from '../musica/teoria';
import { eficaz } from './base';
import { FOLEY } from './foley';
import { chaveDe, fabricar, type Receita } from './oficina';
import { fft } from './pad';
import { PINCADOS } from './pincados';

const TAXA = 48000;
const pico = (c: Float32Array[]) => c.reduce((m, x) => x.reduce((n, v) => Math.max(n, Math.abs(v)), m), 0);

/** Frequência mais forte perto de `alvo`, por transformada com interpolação. */
function altura(x: Float32Array, taxa: number, alvo: number): number {
  const N = 1 << 15;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const n = Math.min(x.length, N);
  for (let i = 0; i < n; i++) re[i] = x[i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  fft(re, im);
  const m = (k: number) => Math.log(Math.hypot(re[k]!, im[k]!));
  let k0 = 0;
  for (let k = Math.floor((alvo * 0.94 * N) / taxa); k < (alvo * 1.06 * N) / taxa; k++) if (!k0 || m(k) > m(k0)) k0 = k;
  const [a, b, c] = [m(k0 - 1), m(k0), m(k0 + 1)];
  return ((k0 + (a - c) / (2 * (a - 2 * b + c))) * taxa) / N;
}

describe('síntese', () => {
  const foley: Receita[] = (Object.keys(FOLEY) as (keyof typeof FOLEY)[]).map((nome) => ({ feitio: 'foley', nome, variante: 0 }));
  const notas: Receita[] = (['feltro', 'harpa', 'alaude', 'vidro', 'celesta', 'sino', 'timpano', 'pulso', 'metal', 'veu', 'coro', 'caixinha', 'harmonico', 'sininho', 'lira'] as const).map(
    (nome) => ({ feitio: 'nota', nome, midi: nome === 'timpano' || nome === 'pulso' ? 40 : 66 }),
  );
  it.each([...foley, ...notas].map((r) => [chaveDe(r), r] as const))('%s: som são, sem pico, sem corrente contínua e sem pontas que estalam', (_, r) => {
    const a = fabricar(r, TAXA);
    const max = pico(a.canais);
    expect(max).toBeGreaterThan(0.02);
    expect(max).toBeLessThanOrEqual(0.95);
    for (const c of a.canais) {
      expect(c.every(Number.isFinite)).toBe(true);
      expect(Math.abs(c.reduce((s, v) => s + v, 0) / c.length)).toBeLessThan(0.004);
      if (!a.laco) {
        expect(Math.abs(c[0]!)).toBeLessThan(0.01);
        expect(Math.abs(c.at(-1)!)).toBeLessThan(0.002);
      } else {
        // O salto do fim para o começo não é maior que os saltos de dentro.
        let maior = 0;
        for (let i = 1; i < c.length; i++) maior = Math.max(maior, Math.abs(c[i]! - c[i - 1]!));
        expect(Math.abs(c[0]! - c.at(-1)!)).toBeLessThanOrEqual(maior);
      }
    }
  });
  it('é a mesma sempre: o som não muda entre uma visita e outra', () => {
    const r: Receita = { feitio: 'foley', nome: 'virar', variante: 1 };
    expect(fabricar(r, TAXA).canais[0]!.slice(0, 500)).toEqual(fabricar(r, TAXA).canais[0]!.slice(0, 500));
    expect(fabricar({ ...r, variante: 2 }, TAXA).canais[0]!.slice(2000, 2100)).not.toEqual(fabricar(r, TAXA).canais[0]!.slice(2000, 2100));
  });
  it('fica afinada: menos de seis cents de erro', () => {
    for (const nome of ['harpa', 'alaude', 'feltro', 'vidro', 'celesta', 'metal', 'caixinha', 'harmonico', 'sininho', 'lira'] as const) {
      for (const [midi, taxa] of [[55, 48000], [79, 44100]] as const) {
        const a = fabricar({ feitio: 'nota', nome, midi }, taxa);
        const cents = 1200 * Math.log2(altura(a.canais[0]!, a.taxa, hz(midi)) / hz(midi));
        expect(Math.abs(cents), `${nome} ${midi} ${taxa}: ${cents.toFixed(1)}`).toBeLessThan(6);
      }
    }
  }, 30_000);
  it('as cordas morrem: nada fica soando para sempre', () => {
    const x = PINCADOS.harpa(hz(60), TAXA, criarSorteio(1)).canais[0]!;
    expect(eficaz([x], x.length - TAXA * 0.5)).toBeLessThan(eficaz([x], 0, TAXA * 0.5) * 0.05);
  });
  it('a sala tem energia conhecida e termina em silêncio', () => {
    const { canais } = fabricar({ feitio: 'sala', segundos: 1.8, escuro: 8000 }, TAXA);
    const energia = canais.reduce((s, c) => s + c.reduce((t, v) => t + v * v, 0), 0) / 2;
    expect(energia).toBeCloseTo(1, 1);
    expect(eficaz(canais, canais[0]!.length - 2000)).toBeLessThan(eficaz(canais, 0, 20000) * 0.01);
  });
});
