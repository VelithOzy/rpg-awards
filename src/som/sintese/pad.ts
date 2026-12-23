import type { Sorteio } from '../musica/sorteio';
import type { Amostra } from './base';

/** FFT complexa no lugar, tamanho potência de dois. */
export function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const a = re[i]!; re[i] = re[j]!; re[j] = a;
      const b = im[i]!; im[i] = im[j]!; im[j] = b;
    }
  }
  const cos = new Float64Array(n / 2);
  const sen = new Float64Array(n / 2);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((2 * Math.PI * i) / n);
    sen[i] = Math.sin((2 * Math.PI * i) / n);
  }
  for (let t = 2; t <= n; t <<= 1) {
    const meio = t >> 1;
    const passo = n / t;
    for (let i = 0; i < n; i += t) {
      for (let k = 0, w = 0; k < meio; k++, w += passo) {
        const a = i + k;
        const b = a + meio;
        const xr = re[b]! * cos[w]! - im[b]! * sen[w]!;
        const xi = re[b]! * sen[w]! + im[b]! * cos[w]!;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a]! += xr;
        im[a]! += xi;
      }
    }
  }
}

export interface PerfilPad {
  /** Amplitude do harmônico `n`, que soa em `f` Hz. */
  amp(n: number, f: number): number;
  /** Espalhamento de cada harmônico, em cents: um naipe inteiro desafinando de leve. */
  cents: number;
  /** Ar em volta dos harmônicos (0 a 1). */
  ar?: number;
  /**
   * Parte da energia que fica parada no centro do harmônico. Faixas muito estreitas
   * flutuam até sumir por segundos inteiros; o núcleo mantém a nota no chão.
   */
  nucleo?: number;
  /** 0 mono, 1 lados independentes. */
  abertura: number;
  teto?: number;
}

/** Taxa baixa de propósito: nada sustentado passa de 10 kHz, e a memória cai pela metade. */
export const TAXA_PAD = 24000;
const TAMANHO = 1 << 17;

/**
 * Textura contínua por síntese espectral (a ideia do PADsynth): cada harmônico vira
 * uma faixa estreita de frequências com fases sorteadas, e a transformada inversa dá
 * um laço perfeito de 5,5 s que já soa como muitas vozes. Uma transformada só rende
 * os dois lados do estéreo, um na parte real e outro na imaginária.
 */
export function tecer(p: PerfilPad, hz: number, s: Sorteio, volume = 0.1): Amostra {
  const N = TAMANHO;
  const amp = new Float64Array(N / 2);
  const teto = Math.min(p.teto ?? 10000, TAXA_PAD * 0.45);
  const porBin = TAXA_PAD / N;
  const largura = 2 ** (p.cents / 1200) - 1;
  for (let n = 1; n * hz < teto; n++) {
    const f = n * hz;
    const a = p.amp(n, f);
    if (a <= 0) continue;
    const sigma = Math.max(1.2, (largura * f) / porBin / 2);
    const c = f / porBin;
    const nucleo = p.nucleo ?? 0;
    amp[Math.round(c)]! += a * Math.sqrt(nucleo * 1.77);
    const g = a * Math.sqrt((1 - nucleo) / sigma);
    for (let b = Math.max(1, Math.floor(c - sigma * 4)); b <= Math.min(N / 2 - 1, Math.ceil(c + sigma * 4)); b++) {
      amp[b]! += g * Math.exp(-0.5 * ((b - c) / sigma) ** 2);
    }
    if (p.ar) {
      const sa = (hz * 0.22) / porBin;
      const ga = (a * p.ar) / Math.sqrt(sa);
      for (let b = Math.max(1, Math.floor(c - sa * 2.4)); b <= Math.min(N / 2 - 1, Math.ceil(c + sa * 2.4)); b++) {
        amp[b]! += ga * Math.exp(-0.5 * ((b - c) / sa) ** 2);
      }
    }
  }
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  for (let k = 1; k < N / 2; k++) {
    const a = amp[k]!;
    if (a < 1e-9) continue;
    const f1 = s() * 2 * Math.PI;
    const f2 = s() * 2 * Math.PI;
    const r1 = a * Math.cos(f1), i1 = a * Math.sin(f1);
    const r2 = a * Math.cos(f2), i2 = a * Math.sin(f2);
    re[k] = r1 - i2;
    im[k] = i1 + r2;
    re[N - k] = r1 + i2;
    im[N - k] = -i1 + r2;
  }
  fft(re, im);
  const e = new Float32Array(N);
  const d = new Float32Array(N);
  const ang = (p.abertura * Math.PI) / 4;
  const c = Math.cos(ang);
  const sn = Math.sin(ang);
  let soma = 0;
  for (let i = 0; i < N; i++) {
    e[i] = c * re[i]! + sn * im[i]!;
    d[i] = c * re[i]! - sn * im[i]!;
    soma += e[i]! * e[i]! + d[i]! * d[i]!;
  }
  const g = volume / Math.sqrt(soma / (2 * N));
  for (let i = 0; i < N; i++) {
    e[i]! *= g;
    d[i]! *= g;
  }
  return { canais: [e, d], taxa: TAXA_PAD, laco: true };
}

const pico = (f: number, centro: number, largura: number) => 1 / (1 + ((f - centro) / largura) ** 2);

/** Formantes de um coro fazendo "u" que abre para "ô". */
const vogal = (f: number) => pico(f, 360, 110) + 0.42 * pico(f, 760, 130) + 0.1 * pico(f, 2600, 300) + 0.09 * pico(f, 3400, 420) + 0.015;
/** Ressonâncias de caixa de madeira dos arcos. */
const madeira = (f: number) => 0.55 + 0.8 * pico(f, 290, 90) + 0.7 * pico(f, 520, 140) + 0.5 * pico(f, 1150, 380) + 0.3 * pico(f, 2400, 700);

export const PADS: Record<'veu' | 'cordas' | 'coro' | 'armonica' | 'bordao' | 'violoncelo' | 'sopro', PerfilPad> = {
  veu: { cents: 24, nucleo: 0.35, abertura: 0.75, amp: (n) => n ** -1.75 * (n % 2 ? 1 : 0.6), teto: 4000 },
  cordas: { cents: 26, nucleo: 0.15, abertura: 0.8, amp: (n, f) => (n ** -1.05 * madeira(f)) / (1 + (f / 4800) ** 3) },
  coro: { cents: 34, abertura: 0.85, ar: 0.07, amp: (n, f) => n ** -0.55 * vogal(f) },
  armonica: { cents: 7, nucleo: 0.6, abertura: 0.6, ar: 0.012, amp: (n) => [0, 1, 0.16, 0.07, 0.025, 0.01][n] ?? 0 },
  // Muitos harmônicos médios: em alto-falante de celular o grave some, e são eles que contam a nota.
  bordao: { cents: 9, nucleo: 0.75, abertura: 0.45, amp: (n, f) => (n ** -0.85 * (0.5 + 0.9 * pico(f, 330, 160))) / (1 + (f / 1500) ** 3), teto: 3500 },
  violoncelo: { cents: 7, nucleo: 0.6, abertura: 0.3, ar: 0.02, amp: (n, f) => (n ** -0.95 * madeira(f)) / (1 + (f / 3800) ** 3) },
  sopro: { cents: 6, nucleo: 0.65, abertura: 0.3, ar: 0.09, amp: (n) => [0, 1, 0.42, 0.2, 0.07, 0.03, 0.015][n] ?? 0 },
};
