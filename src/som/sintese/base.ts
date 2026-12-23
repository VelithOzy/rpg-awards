import type { Sorteio } from '../musica/sorteio';

export interface Amostra {
  canais: Float32Array<ArrayBuffer>[];
  taxa: number;
  /** Toca em laço sem emenda. */
  laco?: boolean;
}

export const TAU = Math.PI * 2;
export const criar = (segundos: number, taxa: number) => new Float32Array(Math.ceil(segundos * taxa));

/** Pontas macias: sem elas, todo começo e fim de buffer estala. */
export function aparar(x: Float32Array, taxa: number, entra = 0.0015, sai = 0.04) {
  const a = Math.min(x.length, Math.floor(entra * taxa));
  const b = Math.min(x.length, Math.floor(sai * taxa));
  for (let i = 0; i < a; i++) x[i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
  for (let i = 0; i < b; i++) x[x.length - 1 - i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / b);
}

export function semContinua(x: Float32Array, taxa: number, corte = 25) {
  const r = Math.exp((-TAU * corte) / taxa);
  let xa = 0;
  let ya = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i]!;
    ya = v - xa + r * ya;
    xa = v;
    x[i] = ya;
  }
}

export function eficaz(canais: readonly Float32Array[], de = 0, ate = Infinity): number {
  let s = 0;
  let n = 0;
  for (const c of canais) {
    const fim = Math.min(c.length, ate);
    for (let i = de; i < fim; i++) s += c[i]! * c[i]!;
    n += Math.max(0, fim - de);
  }
  return Math.sqrt(s / Math.max(1, n));
}

/** Leva o trecho mais forte a um volume eficaz conhecido, com teto de pico. */
export function nivelar(canais: Float32Array[], taxa: number, alvo: number, janela = 0.3, teto = 0.9) {
  const passo = Math.floor((janela * taxa) / 2);
  const total = canais[0]!.length;
  let maior = 0;
  for (let i = 0; i < total; i += passo) maior = Math.max(maior, eficaz(canais, i, i + passo * 2));
  let pico = 0;
  for (const c of canais) for (let i = 0; i < c.length; i++) pico = Math.max(pico, Math.abs(c[i]!));
  const g = Math.min(alvo / (maior || 1), teto / (pico || 1));
  for (const c of canais) for (let i = 0; i < c.length; i++) c[i]! *= g;
}

/** Ruído por um filtro de estado variável com corte, ganho e ressonância que mudam no tempo. */
export function ruidoFiltrado(
  segundos: number, taxa: number, s: Sorteio,
  forma: (t: number) => { corte: number; ganho: number; q?: number }, tipo: 'banda' | 'baixa' | 'alta' = 'banda',
): Float32Array<ArrayBuffer> {
  const x = criar(segundos, taxa);
  let ic1 = 0;
  let ic2 = 0;
  let g = 0;
  let k = 1;
  let ganho = 0;
  let alvoGanho = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % 16 === 0) {
      const f = forma(i / taxa);
      g = Math.tan((Math.PI * Math.min(f.corte, taxa * 0.45)) / taxa);
      k = 1 / (f.q ?? 0.8);
      alvoGanho = f.ganho;
    }
    ganho += (alvoGanho - ganho) * 0.08;
    const v0 = s() * 2 - 1;
    const v3 = v0 - ic2;
    const a1 = 1 / (1 + g * (g + k));
    const v1 = a1 * ic1 + g * a1 * v3;
    const v2 = ic2 + g * v1;
    ic1 = 2 * v1 - ic1;
    ic2 = 2 * v2 - ic2;
    x[i] = ganho * (tipo === 'banda' ? v1 * k : tipo === 'baixa' ? v2 : v0 - k * v1 - v2);
  }
  return x;
}

export interface Parcial {
  hz: number;
  amp: number;
  /** Segundos até cair 60 dB. */
  t60: number;
  /** Segundos para florescer. */
  entra?: number;
  fase?: number;
}

/** Soma de senoides amortecidas: a base de sinos, vidro, piano e tambores. */
export function modal(parciais: readonly Parcial[], segundos: number, taxa: number): Float32Array<ArrayBuffer> {
  const x = criar(segundos, taxa);
  for (const p of parciais) {
    if (p.hz >= taxa * 0.47 || p.amp === 0) continue;
    const r = 10 ** (-3 / (p.t60 * taxa));
    const w = (TAU * p.hz) / taxa;
    const c = 2 * r * Math.cos(w);
    const r2 = r * r;
    const fase = p.fase ?? 0;
    let y1 = p.amp * Math.sin(fase - w) / r;
    let y2 = p.amp * Math.sin(fase - 2 * w) / r2;
    const ae = p.entra ? Math.exp(-1 / (p.entra * taxa)) : 0;
    let falta = 1;
    const fim = Math.min(x.length, Math.ceil(p.t60 * 1.4 * taxa));
    for (let i = 0; i < fim; i++) {
      const y = c * y1 - r2 * y2;
      y2 = y1;
      y1 = y;
      falta *= ae;
      x[i]! += y * (1 - falta);
    }
  }
  return x;
}

export function somar(destino: Float32Array, fonte: Float32Array, ganho = 1, em = 0) {
  const n = Math.min(fonte.length, destino.length - em);
  for (let i = 0; i < n; i++) destino[em + i]! += fonte[i]! * ganho;
}

/** Ressonâncias em paralelo: o corpo de madeira do instrumento. */
export function corpo(x: Float32Array, taxa: number, modos: readonly (readonly [hz: number, q: number, ganho: number])[], seco = 0.7) {
  const y = new Float32Array(x.length);
  for (const [f, q, g] of modos) {
    const w = (TAU * f) / taxa;
    const a = Math.sin(w) / (2 * q);
    const b0 = a / (1 + a);
    const a1 = (-2 * Math.cos(w)) / (1 + a);
    const a2 = (1 - a) / (1 + a);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = x[i]!;
      const s = b0 * (v - x2) - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = s;
      y[i]! += s * g;
    }
  }
  for (let i = 0; i < x.length; i++) x[i] = x[i]! * seco + y[i]!;
}
