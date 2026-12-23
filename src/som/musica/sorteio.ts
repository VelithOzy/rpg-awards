/** Sorteio com semente: a mesma semente dá a mesma música, o que torna o motor testável. */
export interface Sorteio {
  (): number;
  entre(a: number, b: number): number;
  inteiro(a: number, b: number): number;
  um<T>(lista: readonly T[]): T;
  chance(p: number): boolean;
  /** Em torno de zero, quase sempre dentro de ±1. */
  sino(): number;
}

export function criarSorteio(semente: number): Sorteio {
  let s = semente >>> 0;
  const f = (() => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }) as Sorteio;
  f.entre = (a, b) => a + (b - a) * f();
  f.inteiro = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.um = (lista) => lista[Math.floor(f() * lista.length)]!;
  f.chance = (p) => f() < p;
  f.sino = () => (f() + f() + f() - 1.5) / 1.5;
  return f;
}

/** Semente estável a partir de um texto. */
export function semear(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}
