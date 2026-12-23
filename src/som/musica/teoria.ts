/** Alturas em MIDI (lá 440 = 69). Graus da escala contam do zero: 0 é a tônica, 7 a oitava. */

export const MODOS = {
  jonio: [0, 2, 4, 5, 7, 9, 11],
  dorico: [0, 2, 3, 5, 7, 9, 10],
  frigio: [0, 1, 3, 5, 7, 8, 10],
  lidio: [0, 2, 4, 6, 7, 9, 11],
  mixolidio: [0, 2, 4, 5, 7, 9, 10],
  eolio: [0, 2, 3, 5, 7, 8, 10],
  harmonico: [0, 2, 3, 5, 7, 8, 11],
} as const satisfies Record<string, readonly number[]>;
export type Modo = keyof typeof MODOS;

export interface Acorde {
  /** Grau da fundamental. */
  r: number;
  /** Terças empilhadas em graus acima da fundamental: [0, 2, 4] é tríade, 6 a sétima, 8 a nona, 3 o sus4. */
  t: readonly number[];
  /** Grau do baixo, quando não é a fundamental. */
  b?: number;
  /** Empréstimo de outro modo sobre a mesma tônica. */
  modo?: Modo;
  /** Quantos compassos dura. */
  c: number;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;
export const classe = (midi: number) => mod(midi, 12);
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export function notaDoGrau(tonica: number, modo: Modo, grau: number): number {
  return tonica + 12 * Math.floor(grau / 7) + MODOS[modo][mod(grau, 7)]!;
}

/** Classes de altura do acorde, da fundamental para cima, sem repetir. */
export function classesDoAcorde(tonica: number, modo: Modo, a: Acorde): number[] {
  return [...new Set(a.t.map((g) => classe(notaDoGrau(tonica, a.modo ?? modo, a.r + g))))];
}

/** A nota da classe pedida mais perto de `alvo`. */
export function maisPerto(cl: number, alvo: number): number {
  const d = mod(cl - alvo, 12);
  return alvo + (d > 6 ? d - 12 : d);
}

export function baixoDoAcorde(tonica: number, modo: Modo, a: Acorde, alvo: number): number {
  return maisPerto(classe(notaDoGrau(tonica, a.modo ?? modo, a.b ?? a.r)), alvo);
}

/** Todas as notas das classes dadas dentro da faixa, em ordem. */
export function notasNaFaixa(classes: readonly number[], [min, max]: readonly [number, number]): number[] {
  const saida: number[] = [];
  for (let n = min; n <= max; n++) if (classes.includes(classe(n))) saida.push(n);
  return saida;
}

/**
 * Escolhe a disposição do próximo acorde andando o mínimo a partir da anterior,
 * cobrindo o máximo de notas do acorde, sem embolar no grave e fugindo de
 * quintas e oitavas paralelas entre as vozes de fora.
 */
export function conduzir(
  anterior: readonly number[] | null, classes: readonly number[], faixa: readonly [number, number], vozes: number,
): number[] {
  const notas = notasNaFaixa(classes, faixa);
  const centro = (faixa[0] + faixa[1]) / 2;
  let melhor: number[] = [];
  let custoMelhor = Infinity;
  const atual: number[] = [];

  const avaliar = () => {
    let custo = 9 * (Math.min(vozes, classes.length) - new Set(atual.map(classe)).size);
    custo += Math.abs(atual.reduce((s, n) => s + n, 0) / vozes - centro) * 0.45;
    if (anterior && anterior.length === vozes) {
      for (let i = 0; i < vozes; i++) {
        const d = Math.abs(atual[i]! - anterior[i]!);
        custo += d > 5 ? d * 2.2 : d;
      }
      const antes = anterior[vozes - 1]! - anterior[0]!;
      const agora = atual[vozes - 1]! - atual[0]!;
      const anda = atual[0] !== anterior[0] && atual[vozes - 1] !== anterior[vozes - 1];
      if (anda && antes % 12 === agora % 12 && (agora % 12 === 7 || agora % 12 === 0)) custo += 7;
    }
    if (custo < custoMelhor) {
      custoMelhor = custo;
      melhor = [...atual];
    }
  };
  const montar = (de: number) => {
    if (atual.length === vozes) return avaliar();
    for (let i = de; i < notas.length; i++) {
      const n = notas[i]!;
      const ant = atual[atual.length - 1];
      if (ant !== undefined) {
        const vao = n - ant;
        if (vao > 10) break;
        // Segunda só no agudo e longe do baixo da disposição.
        if (vao < 3 && (n < 60 || atual.length < 2 || vao < 2)) continue;
      }
      atual.push(n);
      montar(i + 1);
      atual.pop();
    }
  };
  montar(0);
  return melhor.length ? melhor : notas.slice(0, vozes);
}

/**
 * Notas que soam bem soltas sobre o acorde: as do acorde e as da escala que não
 * ficam meio tom acima de nenhuma delas. É daqui que os efeitos tiram seus graus.
 */
export function classesSeguras(tonica: number, modo: Modo, a: Acorde): number[] {
  const doAcorde = classesDoAcorde(tonica, modo, a);
  const escala = MODOS[a.modo ?? modo].map((s) => classe(tonica + s));
  return [...new Set([...doAcorde, ...escala.filter((c) => !doAcorde.includes(classe(c - 1)) && !doAcorde.includes(classe(c + 1)))])];
}

/** Grau 0, 1, 2... vira nota que sobe; perto de duas oitavas, desce e volta (22 cartas não somem no agudo). */
export function notaDeEfeito(classes: readonly number[], grau: number, base = 67): number {
  const notas = notasNaFaixa(classes, [base, base + 26]);
  const topo = Math.max(1, Math.min(11, notas.length - 1));
  const ciclo = topo * 2;
  const g = mod(Math.round(grau), ciclo);
  return notas[Math.min(notas.length - 1, g <= topo ? g : ciclo - g)] ?? base;
}
