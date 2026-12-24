import { FAIXA_DO_CEU } from '@/som/musica/afinacao';

/**
 * Cinco estrelas no contorno do motivo do prêmio (1, 5, 4, 6, 5) acordam o dragão.
 * Vale a altura das estrelas no céu, com a folga de quem toca de ouvido.
 */
/** Diferença entre uma estrela e a seguinte, em semitons de céu: [mínimo, máximo]. */
const PASSOS = [[4.5, 10.5], [-4.2, -0.4], [1.6, 6], [-4.2, -0.4]] as const;
/** As duas quintas do motivo são a mesma nota: as estrelas delas ficam quase à mesma altura. */
const FOLGA_DA_QUINTA = 2.6;
/** Silêncio maior que isto, em ms, e a frase recomeça. */
const RESPIRO = 7000;

export function criarOuvido() {
  let frase: { n: number; quem: string }[] = [];
  let ultima = -Infinity;
  return {
    /** `altura` de 0 a 1. Devolve true na quinta nota certa. */
    ouvir(quem: string, altura: number, agora: number): boolean {
      if (agora - ultima > RESPIRO) frase = [];
      ultima = agora;
      if (frase.at(-1)?.quem === quem) return false;
      frase = [...frase, { n: altura * (FAIXA_DO_CEU[1] - FAIXA_DO_CEU[0]), quem }].slice(-5);
      if (frase.length < 5) return false;
      const n = frase.map((f) => f.n) as [number, number, number, number, number];
      const certo = PASSOS.every(([min, max], i) => n[i + 1]! - n[i]! >= min && n[i + 1]! - n[i]! <= max)
        && Math.abs(n[4] - n[1]) <= FOLGA_DA_QUINTA && n[3] > n[1] && n[2] > n[0];
      if (certo) frase = [];
      return certo;
    },
  };
}
